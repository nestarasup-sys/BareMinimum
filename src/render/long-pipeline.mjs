import {createHash, randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {lstat, mkdir, readFile, readdir, realpath, rename, rm, stat, statfs, writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {basename, dirname, extname, isAbsolute, relative, resolve, sep} from 'node:path';
import sharp from 'sharp';
import {mixAudioWav} from '../audio/media.mjs';
import {captionAtFrame, exportCaptions} from '../audio/captions.mjs';
import {prepareVideo, renderFrameSvg} from './scenes.mjs';
import {prepareVisualResources, getVisualResources, validateVisualResourceBudget} from './visual-resources.mjs';
import {composeTransitionFrame} from './transition-compositor.mjs';
import {renderFrameWindow, planFrameWindows} from './frame-windows.mjs';
import {validateAudioMetadata, SAMPLE_RATE as AUDIO_SAMPLE_RATE} from '../audio/cues.mjs';
import {compareDecodedFrames, validateVideoMetadata} from './qa.mjs';

const JOURNAL = 'journal.json';
const MIB = 1024 * 1024;
const MAX_LONG_STORAGE_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_LONG_VISUAL_BYTES = 128 * MIB;
const SOURCE_FILES = [
  'src/core/timeline.mjs','src/creative/composition.mjs',
  'src/render/scenes.mjs','src/render/frame-windows.mjs','src/render/transition-compositor.mjs',
  'src/render/visual-resources.mjs','src/render/qa.mjs','src/render/budget.mjs',
  'src/render/extra-scenes.mjs','src/render/motion.mjs','src/render/palette.mjs','src/render/text.mjs',
  'src/render/3d/webgl.mjs','src/render/3d/three-d.mjs','src/render/3d/scene-model.mjs','src/render/3d/camera-rig.mjs',
  'src/creative/typography.mjs','src/audio/cues.mjs','src/audio/media.mjs','src/audio/captions.mjs',
  'src/render/long-pipeline.mjs','src/render/long.mjs'
];

export async function renderLongVideo(spec, outputLocation, options = {}) {
  const outputPath = resolve(outputLocation);
  if (extname(outputPath).toLowerCase() !== '.mp4') throw new TypeError('Output file must use the .mp4 extension');
  const plan = prepareVideo(spec, {long: true});
  const maxFramesPerSegment=options.maxFramesPerSegment??900;
  const windows = planFrameWindows(plan,{maxFrames:maxFramesPerSegment});
  const pixels = plan.width * plan.height;
  if (pixels > 4_000_000) throw new RangeError(`Long render uses ${pixels} pixels/frame; budget is 4000000`);
  const captionMode=options.captionMode??'sidecar';
  if(!['sidecar','burn-in'].includes(captionMode))throw new TypeError('captionMode must be sidecar or burn-in');
  const ffmpegPath = options.ffmpegPath ?? 'ffmpeg', ffprobePath = options.ffprobePath ?? 'ffprobe';
  const timeoutMs = options.timeoutMs ?? 600_000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 600_000) throw new RangeError('timeoutMs must be in [1000,600000]');
  const maxElapsedMs=options.maxElapsedMs??24*60*60*1000;
  if(!Number.isSafeInteger(maxElapsedMs)||maxElapsedMs<1_000||maxElapsedMs>24*60*60*1000)throw new RangeError('maxElapsedMs must be in [1000,86400000]');
  const deadline=AbortSignal.timeout(maxElapsedMs);
  const signal=options.signal?AbortSignal.any([options.signal,deadline]):deadline;
  checkAbort(signal);
  await run(ffmpegPath, ['-version'], {timeoutMs, signal});
  await run(ffprobePath, ['-version'], {timeoutMs, signal});
  const outputDir = dirname(outputPath);
  await mkdir(outputDir, {recursive: true});
  await requireFreeSpace(outputDir,128*MIB);
  await ensureAbsent(outputPath, 'Output already exists; long rendering never overwrites a destination');
  const sidecars = plan.captions.length ? {
    srt: `${outputPath.slice(0,-4)}.srt`, vtt: `${outputPath.slice(0,-4)}.vtt`
  } : null;
  if (sidecars) { await ensureAbsent(sidecars.srt, 'Caption sidecar already exists'); await ensureAbsent(sidecars.vtt, 'Caption sidecar already exists'); }
  const workRoot = `${outputPath}.work`;
  await mkdir(workRoot, {recursive: true});
  const workStat = await lstat(workRoot);
  if (!workStat.isDirectory() || workStat.isSymbolicLink()) throw new TypeError('Long render work path must be a real directory');
  const ownerPath=resolve(workRoot,'owner.json');
  try{
    const owner=JSON.parse(await readFile(ownerPath,'utf8'));
    if(owner.application!=='BareMinimum'||owner.purpose!=='verified long-render segments'||owner.version!==1)throw new Error('Long-render work directory has an unknown owner marker; preserve it');
  }catch(error){
    if(error.code!=='ENOENT')throw error;
    if((await readdir(workRoot)).length)throw new Error('Long-render work directory is not empty and has no BareMinimum ownership marker; preserve it');
    await writeFile(ownerPath,JSON.stringify({application:'BareMinimum',purpose:'verified long-render segments',version:1})+'\n',{flag:'wx'});
  }
  if(options.onSegmentComplete!==undefined&&typeof options.onSegmentComplete!=='function')throw new TypeError('onSegmentComplete must be a trusted function');
  const sourceFingerprint = await fingerprint(spec, options.assetRoot, ffmpegPath, ffprobePath, timeoutMs, signal,{backend:options.backend??'cpu',webglDevice:options.webglDevice??'software',maxFramesPerSegment,captionMode});
  const workDir = resolve(workRoot,sourceFingerprint.slice(0,20));
  await mkdir(workDir,{recursive:true});
  const fingerprintStat=await lstat(workDir);
  if(!fingerprintStat.isDirectory()||fingerprintStat.isSymbolicLink())throw new TypeError('Fingerprint work path must be a real directory');
  const journalPath = resolve(workDir, JOURNAL);
  let journal;
  try { journal = JSON.parse(await readFile(journalPath, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw new Error('Long-render journal is unreadable; preserve work directory for recovery', {cause:error}); }
  if (journal && (journal.version !== 1 || journal.fingerprint !== sourceFingerprint)) throw new Error('Long-render journal fingerprint mismatch; preserve work directory for recovery');
  if (!journal) journal = {version:1,fingerprint:sourceFingerprint,segments:{}};
  const phases = {};
  const started = performance.now();
  let peakRssBytes = process.memoryUsage.rss();
  let planWithResources;
  let frameRenderer;
  try {
    let phase = performance.now();
    planWithResources = await prepareVisualResources(plan, {assetRoot:options.assetRoot,signal,captionMode});
    const resources = getVisualResources(planWithResources).stats;
    const budget = {concurrency:2,estimatedWorkingBytes:pixels*4*2+(plan.timeline.some(s=>s.transitionIn)?pixels*12:0)};
    validateVisualResourceBudget(budget, resources);
    const visualWorkingBytes=budget.estimatedWorkingBytes+resources.embeddedBytes*(budget.concurrency+2)+resources.decodedPixels*4+resources.fontBytes+resources.measurementCacheBytes+resources.captionOverlayBytes;
    if(visualWorkingBytes>MAX_LONG_VISUAL_BYTES)throw new RangeError(`Long render visual resources need ${visualWorkingBytes} bytes; budget is ${MAX_LONG_VISUAL_BYTES}`);
    const audioWorkingBytes=spec.audio===undefined?0:(spec.audio.tracks?.length?310*MIB:96*MIB);
    if(visualWorkingBytes+audioWorkingBytes>512*MIB)throw new RangeError(`Long render combined visual/audio budget needs ${visualWorkingBytes+audioWorkingBytes} bytes; budget is ${512*MIB}`);
    phases.visualPrepareMs = Math.round(performance.now()-phase);
    const renderOptions = {plan:planWithResources,signal,timeoutMs,device:options.webglDevice??'software'};
    if (options.backend === 'webgl') {
      const {createWebGLFrameRenderer} = await import('./3d/webgl.mjs');
      frameRenderer = await createWebGLFrameRenderer(renderOptions);
    } else if (options.backend && options.backend !== 'cpu') throw new TypeError('backend must be cpu or webgl');

    phase = performance.now();
    const segmentTimings = [];
    let resumedSegments=0;
    for (const window of windows) {
      checkAbort(signal);
      const key = String(window.index).padStart(3,'0');
      const name = `segment-${key}.mp4`;
      const segmentPath = resolve(workDir,name);
      const saved = journal.segments[key];
      if (saved && await validSegment(segmentPath,saved,window,planWithResources,ffprobePath,ffmpegPath,timeoutMs,signal)) {resumedSegments++;continue;}
      const partial = resolve(workDir,`.${name}.${randomUUID()}.partial.mp4`);
      const segmentStarted = performance.now();
      const boundaryFrames=boundarySampleFrames(planWithResources,window);
      const expectedSamples=boundaryFrames.map(frame=>({frame,path:resolve(workDir,`expected-${key}-f${frame}.png`)}));
      try {
        await encodeSegment({plan:planWithResources,window,path:partial,ffmpegPath,timeoutMs,signal,frameRenderer,expectedSamples,captionMode});
        const metadata = await probeVideo(partial,ffprobePath,timeoutMs,signal,true);
        const segmentPlan = {...planWithResources,durationInFrames:window.frames};
        const summary = validateVideoMetadata(metadata,segmentPlan);
        if (summary.frames !== window.frames) throw new Error(`Segment ${key} has ${summary.frames}/${window.frames} frames`);
        await decodeVideo(partial,ffmpegPath,timeoutMs,signal);
        const digest = await hashFile(partial);
        await rename(partial,segmentPath);
        await enforceStorageBudget(workRoot);
        const samples=[];for(const sample of expectedSamples)samples.push({frame:sample.frame,path:basename(sample.path),sha256:await hashFile(sample.path)});
        journal.segments[key] = {name,sha256:digest,frames:window.frames,profile:profileOf(metadata),samples};
        await writeJournal(journalPath,journal);
        segmentTimings.push({index:window.index,renderEncodeMs:Math.round(performance.now()-segmentStarted)});
        await options.onSegmentComplete?.({index:window.index,window:{...window},path:segmentPath});
      } catch (error) { await rm(partial,{force:true}); throw error; }
      peakRssBytes = Math.max(peakRssBytes,process.memoryUsage.rss());
    }
    phases.segmentRenderEncodeMs = Math.round(performance.now()-phase);
    await frameRenderer?.close?.(); frameRenderer = null;

    phase = performance.now();
    const concatList = resolve(workDir,'concat.txt');
    await writeFile(concatList,windows.map(w=>`file '${`segment-${String(w.index).padStart(3,'0')}.mp4`}'`).join('\n')+'\n',{flag:'w'});
    const silentPath = resolve(workDir,'assembled.partial.mp4');
    await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-y','-protocol_whitelist','file,pipe','-f','concat','-safe','1','-i',concatList,'-map','0:v:0','-c:v','copy','-an','-movflags','+faststart','-f','mp4',silentPath],{timeoutMs,signal});
    await enforceStorageBudget(workRoot);
    let audioPath = null, finalPath = silentPath, audio = null;
    if (spec.audio !== undefined) {
      phase = performance.now();
      const wav = await mixAudioWav(spec.audio,planWithResources,{assetRoot:options.assetRoot,ffmpegPath,ffprobePath,timeoutMs,signal,long:true});
      audioPath = resolve(workDir,'mix.wav');
      await writeFile(audioPath,wav,{flag:'w'});
      phases.audioPrepareMs = Math.round(performance.now()-phase);
      phase = performance.now();
      finalPath = resolve(workDir,'mux.partial.mp4');
      await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-y','-i',silentPath,'-i',audioPath,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-ar',String(AUDIO_SAMPLE_RATE),'-movflags','+faststart','-f','mp4',finalPath],{timeoutMs,signal});
      await enforceStorageBudget(workRoot);
      phases.audioMuxMs = Math.round(performance.now()-phase);
    }
    phase = performance.now();
    const metadata = await probeVideo(finalPath,ffprobePath,timeoutMs,signal,true);
    const video = validateVideoMetadata(metadata,planWithResources);
    if (video.frames !== plan.durationInFrames || Math.abs(video.duration-plan.durationInFrames/plan.fps)>0.001) throw new Error(`Final video frame count/duration mismatch (${video.frames} frames, ${video.duration}s)`);
    await decodeVideo(finalPath,ffmpegPath,timeoutMs,signal,spec.audio!==undefined);
    const boundaryQa=await compareBoundarySamples(finalPath,journal,windows,workDir,ffmpegPath,timeoutMs,signal);
    const timestampStarted=performance.now();
    const timestamps=await validateVideoTimestamps(finalPath,plan,ffprobePath,timeoutMs,signal);
    phases.videoTimestampQaMs=Math.round(performance.now()-timestampStarted);
    if (spec.audio !== undefined) audio = validateAudioMetadata(metadata,planWithResources);
    const audioTimeline=spec.audio===undefined?null:await validateAudioTimeline(finalPath,plan,windows,workDir,ffmpegPath,timeoutMs,signal);
    const visualContact=await createVisualQaContact(finalPath,plan,workDir,ffmpegPath,timeoutMs,signal);
    phases.finalQaMs = Math.round(performance.now()-phase);
    const captionFiles = sidecars ? exportCaptions(plan.captions,plan.fps) : null;
    const finalHash = await hashFile(finalPath), finalBytes = (await stat(finalPath)).size;
    if(finalBytes>MAX_LONG_STORAGE_BYTES)throw new RangeError(`Long-render output exceeds ${MAX_LONG_STORAGE_BYTES} byte storage budget`);
    const publishId = randomUUID(), publishTemp = resolve(outputDir,`.${basename(outputPath)}.${publishId}.partial.mp4`);
    const srtTemp = sidecars ? `${sidecars.srt}.${publishId}.partial` : null;
    const vttTemp = sidecars ? `${sidecars.vtt}.${publishId}.partial` : null;
    let outputPublished=false;
    try {
      await rename(finalPath,publishTemp);
      if (sidecars) {
        await writeFile(srtTemp,captionFiles.srt,{flag:'wx'}); await writeFile(vttTemp,captionFiles.vtt,{flag:'wx'});
        await rename(srtTemp,sidecars.srt); await rename(vttTemp,sidecars.vtt);
      }
      await rename(publishTemp,outputPath);
      outputPublished=true;
      journal.complete = {outputSha256:finalHash,bytes:finalBytes,frames:video.frames,duration:video.duration};
      await writeJournal(journalPath,journal);
    } catch(error) {
      await Promise.all([rm(publishTemp,{force:true}),...(outputPublished?[rm(outputPath,{force:true})]:[]),...(sidecars?[rm(srtTemp,{force:true}),rm(vttTemp,{force:true}),rm(sidecars.srt,{force:true}),rm(sidecars.vtt,{force:true})]:[])]);
      throw error;
    }
    const cleanup=await Promise.allSettled([rm(audioPath??resolve(workDir,'mix.wav'),{force:true}),rm(resolve(workDir,'assembled.partial.mp4'),{force:true})]);
    const cleanupWarnings=cleanup.flatMap((item,index)=>item.status==='rejected'?[index===0?'mix.wav':'assembled.partial.mp4']:[]);
    const temporaryBytes=await enforceStorageBudget(workRoot);
    phases.concatMuxAndPublishMs = Math.round(performance.now()-started - Object.values(phases).reduce((a,b)=>a+b,0));
    peakRssBytes=Math.max(peakRssBytes,process.memoryUsage.rss());
    return {outputPath,sidecars,captionMode,metadata:video,audio,segmentCount:windows.length,resumedSegments,boundaryQa,timestamps,audioTimeline,visualContact,peakRssBytes,temporaryBytes,cleanupWarnings,phases,segmentTimings,backend:options.backend==='webgl'?'webgl/software':'svg-sharp',workDir};
  } finally { await frameRenderer?.close?.(); }
}

async function encodeSegment({plan,window,path,ffmpegPath,timeoutMs,signal,frameRenderer,expectedSamples,captionMode}) {
  const child=spawn(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-y','-f','image2pipe','-vcodec','png','-framerate',String(plan.fps),'-i','pipe:0','-frames:v',String(window.frames),'-an','-c:v','libx264','-preset','medium','-crf','14','-pix_fmt','yuv420p','-g',String(plan.fps*2),'-sc_threshold','0','-video_track_timescale','90000','-movflags','+faststart','-f','mp4',path],{windowsHide:true,stdio:['pipe','ignore','pipe']});
  const state=monitor(child,timeoutMs,signal);
  const renderBase=async frame=>frameRenderer?await frameRenderer(frame):await sharp(Buffer.from(renderFrameSvg(plan,frame,{transitions:false}))).png({compressionLevel:1,effort:1}).toBuffer();
  const overlay=async(png,frame)=>{if(captionMode==='sidecar')return png;const cue=captionAtFrame(plan.captions,frame),caption=cue?getVisualResources(plan).caption(cue):undefined;return caption?sharp(png).composite([caption]).png().toBuffer():png;};
  try {
    for await(const {frame,png} of renderFrameWindow(plan,{...window,concurrency:2,signal,renderBase,compose:composeTransitionFrame,overlay})) {
      const sample=expectedSamples.find(item=>item.frame===frame);if(sample)await writeFile(sample.path,png,{flag:'w'});
      if(state.stdinError)throw state.stdinError;
      if(!child.stdin.write(png)) { const accepted=await Promise.race([state.drained(),state.closed.then(()=>false)]); if(!accepted)throw new Error('FFmpeg closed before accepting every PNG frame'); }
    }
    child.stdin.end();
    const result=await state.closed;
    if(result.error)throw result.error;
    if(result.timedOut)throw new Error(`Segment encode timed out after ${timeoutMs}ms`);
    if(result.code!==0)throw new Error(`Segment FFmpeg failed (${result.signal??result.code}): ${result.stderr}`);
  } finally { if(!child.stdin.destroyed)child.stdin.destroy(); if(!child.killed&&state.code===null)child.kill(); await state.closed; }
}

function monitor(child,timeoutMs,signal) {
  let stderr='',timedOut=false,stdinError=null,code=null,resolveClosed;
  const closed=new Promise(resolve=>resolveClosed=resolve);
  child.stderr.setEncoding('utf8'); child.stderr.on('data',chunk=>{if(stderr.length<16000)stderr+=chunk.slice(0,16000-stderr.length);});
  child.stdin.on('error',error=>{stdinError=error;});
  const timer=setTimeout(()=>{timedOut=true;child.kill();},timeoutMs),abort=()=>child.kill();
  signal?.addEventListener('abort',abort,{once:true});
  const drains=[]; child.stdin.on('drain',()=>drains.shift()?.(true));
  child.once('error',error=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);resolveClosed({error,code:-1,stderr});});
  child.once('close',(exit,signalName)=>{code=exit;clearTimeout(timer);signal?.removeEventListener('abort',abort);resolveClosed({code:exit,signal:signalName,stderr,timedOut});});
  return {closed,get code(){return code;},get stdinError(){return stdinError;},drained:()=>new Promise(resolve=>drains.push(resolve))};
}

async function validSegment(path,record,window,plan,ffprobePath,ffmpegPath,timeoutMs,signal) {
  try {
    if(record.frames!==window.frames||await hashFile(path)!==record.sha256)return false;
    const metadata=await probeVideo(path,ffprobePath,timeoutMs,signal,true), summary=validateVideoMetadata(metadata,{...plan,durationInFrames:window.frames});
    if(summary.frames!==window.frames||JSON.stringify(profileOf(metadata))!==JSON.stringify(record.profile))return false;
    if(!Array.isArray(record.samples)||!record.samples.length)return false;
    const key=/^segment-(\d{3})\.mp4$/u.exec(basename(path))?.[1];
    if(!key)return false;
    for(const sample of record.samples){
      if(!Number.isSafeInteger(sample.frame)||sample.frame<window.startFrame||sample.frame>=window.endFrameExclusive||sample.path!==`expected-${key}-f${sample.frame}.png`)return false;
      if(await hashFile(resolve(dirname(path),sample.path))!==sample.sha256)return false;
    }
    await decodeVideo(path,ffmpegPath,timeoutMs,signal); return true;
  } catch { return false; }
}

function boundarySampleFrames(plan,window){
  const frames=new Set([window.startFrame,window.endFrameExclusive-1]);
  for(const scene of plan.timeline)if(scene.transitionIn){
    const end=scene.startFrame+scene.transitionIn.durationInFrames;
    for(const frame of [scene.startFrame-1,scene.startFrame, end-1,end])if(frame>=window.startFrame&&frame<window.endFrameExclusive&&frame>=0)frames.add(frame);
  }
  return [...frames].sort((a,b)=>a-b);
}

async function compareBoundarySamples(videoPath,journal,windows,workDir,ffmpegPath,timeoutMs,signal){
  const samples=[];
  for(const window of windows){
    const key=String(window.index).padStart(3,'0'),record=journal.segments[key];
    if(!record?.samples?.length)throw new Error(`Missing boundary evidence for segment ${key}`);
    for(const sample of record.samples){
      if(sample.path!==`expected-${key}-f${sample.frame}.png`)throw new Error(`Unsafe boundary evidence path in segment ${key}`);
      samples.push({...sample,path:resolve(workDir,sample.path)});
    }
  }
  samples.sort((a,b)=>a.frame-b.frame);
  const unique=samples.filter((sample,index)=>index===0||sample.frame!==samples[index-1].frame);
  const sourceImages=new Map();
  for(const window of windows){
    const key=String(window.index).padStart(3,'0'),rows=unique.filter(s=>s.frame>=window.startFrame&&s.frame<window.endFrameExclusive);
    const selection=rows.map(s=>`eq(n\\,${s.frame-window.startFrame})`).join('+');
    const pattern=resolve(workDir,`source-boundary-${key}-%04d.png`);
    await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-i',resolve(workDir,`segment-${key}.mp4`),'-vf',`select=${selection}`,'-vsync','0','-start_number','1','-y',pattern],{timeoutMs,signal,stdoutLimit:1024});
    for(let i=0;i<rows.length;i++)sourceImages.set(rows[i].frame,resolve(workDir,`source-boundary-${key}-${String(i+1).padStart(4,'0')}.png`));
  }
  const selection=unique.map(sample=>`eq(n\\,${sample.frame})`).join('+');
  const pattern=resolve(workDir,'joined-boundary-%04d.png');
  await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-i',videoPath,'-map','0:v:0','-vf',`select=${selection}`,'-vsync','0','-start_number','1','-y',pattern],{timeoutMs,signal,stdoutLimit:1024});
  let maxMae=0,maxDelta=0,concatMismatches=0;
  for(let i=0;i<unique.length;i++){
    const sample=unique[i],expected=await sharp(sample.path).removeAlpha().raw().toBuffer();
    const source=await sharp(sourceImages.get(sample.frame)).removeAlpha().raw().toBuffer();
    const decoded=await sharp(resolve(workDir,`joined-boundary-${String(i+1).padStart(4,'0')}.png`)).removeAlpha().raw().toBuffer();
    const codecDiff=compareDecodedFrames(expected,source);maxMae=Math.max(maxMae,codecDiff.meanAbsoluteError);maxDelta=Math.max(maxDelta,codecDiff.maxAbsoluteError);
    const joinDiff=compareDecodedFrames(source,decoded);
    if(joinDiff.meanAbsoluteError!==0||joinDiff.maxAbsoluteError!==0)concatMismatches++;
  }
  if(concatMismatches)throw new Error(`Stream-copy concat changed ${concatMismatches} decoded boundary frames`);
  return {frames:unique.length,maxPngToDecodeMeanAbsoluteError:Number(maxMae.toFixed(4)),maxPngToDecodeChannelDelta:maxDelta,concatPixelMismatches:concatMismatches,concatTolerance:{mean:0,max:0}};
}

async function validateVideoTimestamps(videoPath,plan,ffprobePath,timeoutMs,signal){
  const output=await run(ffprobePath,['-v','error','-select_streams','v:0','-show_packets','-show_entries','packet=pts_time,dts_time','-of','json',videoPath],{timeoutMs,signal,stdoutLimit:32*MIB});
  const packets=JSON.parse(output.stdout).packets??[];
  if(packets.length!==plan.durationInFrames)throw new Error(`Expected ${plan.durationInFrames} video timestamps, got ${packets.length}`);
  let previousDts=-Infinity;for(const packet of packets){const dts=Number(packet.dts_time);if(!Number.isFinite(dts)||dts<=previousDts)throw new Error('Video decode timestamps are not strictly increasing');previousDts=dts;}
  const pts=packets.map(packet=>Number(packet.pts_time)).sort((a,b)=>a-b);
  if(pts.some(value=>!Number.isFinite(value))||Math.abs(pts[0])>0.0002)throw new Error('Video presentation timestamps do not start at zero');
  let minStep=Infinity,maxStep=0;const expected=1/plan.fps;
  for(let i=1;i<pts.length;i++){const step=pts[i]-pts[i-1];minStep=Math.min(minStep,step);maxStep=Math.max(maxStep,step);if(Math.abs(step-expected)>0.0002)throw new Error(`Video timestamp gap or duplicate near frame ${i} (${step}s, expected ${expected}s)`);}
  return {packets:packets.length,start:pts[0],end:pts.at(-1),expectedFrameStep:expected,minFrameStep:minStep,maxFrameStep:maxStep};
}

async function validateAudioTimeline(videoPath,plan,windows,workDir,ffmpegPath,timeoutMs,signal){
  const pcmPath=resolve(workDir,'audio-qa.pcm');
  await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-y','-i',videoPath,'-map','0:a:0','-vn','-ac','1','-ar',String(AUDIO_SAMPLE_RATE),'-f','s16le',pcmPath],{timeoutMs,signal,stdoutLimit:1024});
  try{
    const info=await stat(pcmPath),actualSamples=info.size/2,expectedSamples=plan.durationInFrames*AUDIO_SAMPLE_RATE/plan.fps;
    if(!Number.isSafeInteger(actualSamples)||Math.abs(actualSamples-expectedSamples)>1024)throw new Error(`Decoded PCM length is ${actualSamples} samples; expected ${expectedSamples} ±1024`);
    const pcm=await readFile(pcmPath),boundaryStats=[];
    for(const window of windows.slice(1)){
      const center=Math.round(window.startFrame*AUDIO_SAMPLE_RATE/plan.fps),start=Math.max(0,center-Math.floor(AUDIO_SAMPLE_RATE/200)),end=Math.min(actualSamples,center+Math.floor(AUDIO_SAMPLE_RATE/200));
      let sum=0,peak=0,count=0;
      for(let sample=start;sample<end;sample++){const value=pcm.readInt16LE(sample*2);sum+=value*value;peak=Math.max(peak,Math.abs(value));count++;}
      boundaryStats.push({frame:window.startFrame,samples:count,rms:Number((Math.sqrt(sum/Math.max(1,count))/32768).toFixed(5)),peak});
    }
    return {sampleRate:AUDIO_SAMPLE_RATE,channels:1,expectedSamples,decodedSamples:actualSamples,sampleError:actualSamples-expectedSamples,segmentBoundarySamples:boundaryStats};
  }finally{await rm(pcmPath,{force:true});}
}

async function createVisualQaContact(videoPath,plan,workDir,ffmpegPath,timeoutMs,signal){
  const frames=new Set();
  for(const scene of plan.timeline){
    const last=scene.endFrameExclusive-1,duration=last-scene.startFrame;
    for(const fraction of [0,.25,.5,.75,1])frames.add(scene.startFrame+Math.round(duration*fraction));
    if(scene.transitionIn){const end=scene.startFrame+scene.transitionIn.durationInFrames;for(const frame of [scene.startFrame-1,scene.startFrame,scene.startFrame+Math.floor((scene.transitionIn.durationInFrames-1)/2),end-1,end])if(frame>=0&&frame<plan.durationInFrames)frames.add(frame);}
  }
  const ordered=[...frames].sort((a,b)=>a-b),pattern=resolve(workDir,'visual-qa-%03d.png');
  const selection=ordered.map(frame=>`eq(n\\,${frame})`).join('+');
  await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-i',videoPath,'-map','0:v:0','-vf',`select=${selection}`,'-vsync','0','-start_number','1','-y',pattern],{timeoutMs,signal,stdoutLimit:1024});
  const tiles=[],files=[];const tileWidth=360,tileHeight=Math.max(1,Math.round(tileWidth*plan.height/plan.width)),labelHeight=30,columns=5;
  for(let i=0;i<ordered.length;i++){
    const frame=ordered[i],file=resolve(workDir,`visual-qa-${String(i+1).padStart(3,'0')}.png`),meta=await sharp(file).metadata();
    if(meta.width!==plan.width||meta.height!==plan.height)throw new Error(`Visual QA sample ${frame} has an unexpected resolution`);
    const thumbnail=await sharp(file).resize(tileWidth,tileHeight,{fit:'contain',background:'#111923'}).png().toBuffer();
    const seconds=frame/plan.fps,label=`F${String(frame).padStart(5,'0')}  ${Math.floor(seconds/60)}:${String(Math.floor(seconds)%60).padStart(2,'0')}.${String(Math.round((seconds%1)*1000)).padStart(3,'0')}`;
    const labelPng=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tileWidth}" height="${labelHeight}"><rect width="100%" height="100%" fill="#111923"/><text x="10" y="20" fill="#f3f4f6" font-family="Arial,sans-serif" font-size="13">${label}</text></svg>`);
    const left=(i%columns)*tileWidth,top=Math.floor(i/columns)*(tileHeight+labelHeight);tiles.push({input:thumbnail,left,top},{input:labelPng,left,top:top+tileHeight});
    files.push({frame,seconds:Number(seconds.toFixed(3)),path:file,width:meta.width,height:meta.height});
  }
  const rows=Math.ceil(ordered.length/columns),contact=resolve(workDir,'visual-contact.jpg');
  await sharp({create:{width:columns*tileWidth,height:rows*(tileHeight+labelHeight),channels:3,background:'#111923'}}).composite(tiles).jpeg({quality:88}).toFile(contact);
  return {frameCount:files.length,resolution:`${plan.width}x${plan.height}`,thumbnailWidth:tileWidth,contactSheet:contact,frames:files};
}

async function probeVideo(path,ffprobePath,timeoutMs,signal,countFrames=false) {
  const args=['-v','error']; if(countFrames)args.push('-count_frames');
  args.push('-show_entries','stream=codec_type,codec_name,profile,width,height,avg_frame_rate,r_frame_rate,pix_fmt,nb_frames,nb_read_frames,time_base,duration,start_time,sample_rate,channels:format=duration','-of','json',path);
  const result=await run(ffprobePath,args,{timeoutMs,signal,stdoutLimit:2_000_000});
  return JSON.parse(result.stdout);
}
function profileOf(metadata){const s=metadata.streams?.find(x=>x.codec_type==='video')??metadata.streams?.[0];return {codec:s.codec_name,profile:s.profile,width:s.width,height:s.height,fps:s.avg_frame_rate,timeBase:s.time_base,pixFmt:s.pix_fmt};}
async function decodeVideo(path,ffmpegPath,timeoutMs,signal,allStreams=false){await run(ffmpegPath,['-hide_banner','-loglevel','error','-nostdin','-i',path,'-map',allStreams?'0':'0:v:0','-f','null','-'],{timeoutMs,signal,stdoutLimit:1024});}
async function run(command,args,{timeoutMs,signal,stdoutLimit=100_000}={}) {
  checkAbort(signal);
  return await new Promise((resolvePromise,reject)=>{
    let child; try{child=spawn(command,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});}catch(error){reject(error);return;}
    let stdout=[],stdoutBytes=0,stderr='',overflow=false,timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;child.kill();},timeoutMs),abort=()=>child.kill(); signal?.addEventListener('abort',abort,{once:true});
    child.stdout.on('data',chunk=>{stdoutBytes+=chunk.length;if(stdoutBytes>stdoutLimit){overflow=true;child.kill();}else stdout.push(chunk);});
    child.stderr.setEncoding('utf8');child.stderr.on('data',chunk=>{if(stderr.length<16000)stderr+=chunk.slice(0,16000-stderr.length);});
    child.once('error',error=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(error);});
    child.once('close',(code,signalName)=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);if(signal?.aborted)return reject(signal.reason??new Error('Render aborted'));if(timedOut)return reject(new Error(`${command} timed out after ${timeoutMs}ms`));if(overflow)return reject(new RangeError(`${command} output exceeded ${stdoutLimit} bytes`));if(code!==0)return reject(new Error(`${command} failed (${signalName??code}): ${stderr.trim()}`));resolvePromise({stdout:Buffer.concat(stdout).toString('utf8'),stderr});});
  });
}

async function fingerprint(spec,assetRoot,ffmpegPath,ffprobePath,timeoutMs,signal,renderConfig) {
  const code=[];for(const file of [...SOURCE_FILES,'package.json','package-lock.json'])code.push([file,await hashFile(resolve(file))]);
  const assets=[];
  if(assetRoot) {
    const root=await realpath(resolve(assetRoot));
    for(const ref of [...new Set(collectAssets(spec))].sort()){
      const candidates=ref.startsWith('@font:')?['ttf','otf'].map(ext=>`fonts/${ref.slice(6)}.${ext}`):[ref];
      const found=[];
      for(const rel of candidates){
        if(isAbsolute(rel)||rel.split(/[\\/]/).includes('..'))throw new TypeError('Long-render asset path must be relative and contained');
        try{const path=await realpath(resolve(root,rel)),from=relative(root,path);if(!from||from==='..'||from.startsWith(`..${sep}`)||isAbsolute(from))throw new TypeError('Long-render asset resolves outside the asset root');found.push([rel,path]);}catch(error){if(error.code!=='ENOENT')throw error;}
      }
      if(found.length!==1)throw new Error(ref.startsWith('@font:')?'Long-render custom font must resolve to one TTF or OTF file':'Long-render asset is missing');
      assets.push([found[0][0],await hashFile(found[0][1])]);
    }
  } else if(collectAssets(spec).length) throw new TypeError('Long render with local media requires --asset-root=DIR');
  const ffmpeg=await run(ffmpegPath,['-version'],{timeoutMs,signal});
  const ffprobe=await run(ffprobePath,['-version'],{timeoutMs,signal});
  return createHash('sha256').update(JSON.stringify({spec,code,assets,renderConfig,node:process.version,ffmpeg:ffmpeg.stdout.split(/\r?\n/u)[0],ffprobe:ffprobe.stdout.split(/\r?\n/u)[0]})).digest('hex');
}
function collectAssets(spec){const paths=[];for(const track of spec.audio?.tracks??[])if(track.path)paths.push(track.path);const visit=layers=>{for(const layer of layers??[]){if(layer.type==='image'&&layer.path)paths.push(layer.path);if(layer.typography?.fontId)paths.push(`@font:${layer.typography.fontId}`);if(layer.type==='group')visit(layer.layers);}};for(const scene of spec.scenes??[])if(scene.kind==='composition')visit(scene.props?.layers);return paths;}
async function hashFile(path){
  const hash=createHash('sha256');
  await new Promise((resolvePromise,reject)=>{const stream=createReadStream(path);stream.on('data',chunk=>hash.update(chunk));stream.once('error',reject);stream.once('end',resolvePromise);});
  return hash.digest('hex');
}
async function writeJournal(path,journal){const temp=`${path}.${randomUUID()}.tmp`;await writeFile(temp,JSON.stringify(journal,null,2)+'\n',{flag:'wx'});await rename(temp,path);}
async function ensureAbsent(path,message){try{await lstat(path);throw new Error(message);}catch(error){if(error.code!=='ENOENT')throw error;}}
async function requireFreeSpace(path,minimum){const fs=await statfs(path);const available=Number(fs.bavail??fs.bfree)*Number(fs.bsize);if(!Number.isFinite(available)||available<minimum)throw new RangeError(`Long render needs at least ${minimum} bytes free; ${Math.max(0,Math.floor(available||0))} available`);}
async function enforceStorageBudget(root){
  let bytes=0;
  const walk=async dir=>{for(const entry of await readdir(dir,{withFileTypes:true})){const path=resolve(dir,entry.name);if(entry.isSymbolicLink())throw new TypeError('Unexpected symlink in long-render work directory');if(entry.isDirectory())await walk(path);else if(entry.isFile()){bytes+=(await stat(path)).size;if(bytes>MAX_LONG_STORAGE_BYTES)throw new RangeError(`Long-render work directory exceeds ${MAX_LONG_STORAGE_BYTES} byte storage budget`);}}};
  await walk(root);await requireFreeSpace(root,16*MIB);return bytes;
}
function checkAbort(signal){if(signal?.aborted)throw signal.reason instanceof Error?signal.reason:new Error('Render aborted');}
