import {spawn} from "node:child_process";
import {prepareVisualResources,getVisualResources} from "./visual-resources.mjs";
import {mkdir, rm, stat, writeFile} from "node:fs/promises";
import {mixAudioWav} from "../audio/media.mjs";
import {validateAudioMetadata} from "../audio/cues.mjs";
import {captionAtFrame, captionSvg, exportCaptions} from "../audio/captions.mjs";
import {basename, dirname, extname, resolve} from "node:path";
import {randomUUID} from "node:crypto";
import sharp from "sharp";
import {prepareVideo, renderFrameSvg} from "./scenes.mjs";
import {validateRenderBudget, RENDER_DEFAULTS} from "./budget.mjs";
import {validateVideoMetadata} from "./qa.mjs";
import {publishRenderFiles} from "./publication.mjs";
import {composeTransitionFrame} from "./transition-compositor.mjs";
import {sceneForFrame} from "./scenes.mjs";

export async function renderVideo(spec, outputLocation, options = {}) {
  let plan = prepareVideo(spec);
  const budgets = validateRenderBudget(plan, {...RENDER_DEFAULTS, ...options});
  const outputPath = resolve(outputLocation);
  if (extname(outputPath).toLowerCase() !== ".mp4") throw new TypeError("Output file must use the .mp4 extension");
  const outputDir = dirname(outputPath);
  const ffmpegPath = options.ffmpegPath ?? "ffmpeg";
  const ffprobePath = options.ffprobePath ?? "ffprobe";

  throwIfAborted(options.signal);
  await preflightTool(ffmpegPath, "FFmpeg", budgets.timeoutMs, options.signal);
  throwIfAborted(options.signal);
  await preflightTool(ffprobePath, "ffprobe", budgets.timeoutMs, options.signal);
  throwIfAborted(options.signal);
  await mkdir(outputDir, {recursive: true});
  try {
    if ((await stat(outputPath)).isDirectory()) throw new TypeError("Output path is a directory");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  let frameRenderer = null;
  const temporaryPath = resolve(outputDir, `.${basename(outputPath, ".mp4")}.${process.pid}.${randomUUID()}.partial.mp4`);
  const audioPath = `${temporaryPath}.wav`;
  const muxedPath = `${temporaryPath}.audio.mp4`;
  const captionFiles = plan.captions.length ? exportCaptions(plan.captions, plan.fps) : null;
  const captionSrtPath = `${outputPath.slice(0, -4)}.srt`, captionVttPath = `${outputPath.slice(0, -4)}.vtt`;
  const captionSrtTemp = `${temporaryPath}.srt`, captionVttTemp = `${temporaryPath}.vtt`;
  const captionSrtBackup = `${temporaryPath}.previous.srt`, captionVttBackup = `${temporaryPath}.previous.vtt`;
  const startedAt = performance.now();
  const controller = new AbortController();
  const externalSignal = options.signal;
  const abortFromExternal = () => controller.abort(externalSignal.reason ?? new Error("Render aborted"));
  if (externalSignal?.aborted) abortFromExternal();
  else externalSignal?.addEventListener("abort", abortFromExternal, {once: true});
  let timeoutHit = false;
  const timer = setTimeout(() => {
    timeoutHit = true;
    controller.abort(new Error(`Render timed out after ${budgets.timeoutMs} ms`));
  }, budgets.timeoutMs);
  let peakRssBytes = process.memoryUsage.rss();
  let encodedMetadata;
  let audioMetadata;
  let preservedBackupPaths=[];
  const timings = {};

  try {
    throwIfAborted(controller.signal);
    let phaseStarted = performance.now();
    plan=await prepareVisualResources(plan,{assetRoot:options.assetRoot,signal:controller.signal});
    const visual=getVisualResources(plan).stats;
    if(budgets.estimatedWorkingBytes+visual.embeddedBytes*(budgets.concurrency+2)+visual.decodedPixels*4>512*1024*1024)throw new RangeError("Combined frame and visual resource budget exceeded");
    timings.visualPrepareMs=Math.round(performance.now()-phaseStarted);
    throwIfAborted(controller.signal);
    phaseStarted=performance.now();
    frameRenderer = options.createFrameRenderer ? await options.createFrameRenderer({plan, signal: controller.signal, timeoutMs: budgets.timeoutMs}) : null;
    timings.backendStartupMs = Math.round(performance.now()-phaseStarted);
    throwIfAborted(controller.signal);
    phaseStarted = performance.now();
    const preparedAudio = spec.audio !== undefined
      ? await mixAudioWav(spec.audio, plan, {assetRoot: options.assetRoot, ffmpegPath, ffprobePath, timeoutMs: budgets.timeoutMs, signal: controller.signal})
      : null;
    if(spec.audio!==undefined) timings.audioPrepareMs = Math.round(performance.now()-phaseStarted);
    phaseStarted = performance.now();
    const child = spawn(ffmpegPath, [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "image2pipe", "-vcodec", "png", "-framerate", String(plan.fps), "-i", "pipe:0",
      "-frames:v", String(plan.durationInFrames), "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      "-f", "mp4", temporaryPath,
    ], {stdio: ["pipe", "ignore", "pipe"], windowsHide: true});
    const processState = monitorChild(child);
    const abortChild = () => { if (!child.killed) child.kill(); };
    controller.signal.addEventListener("abort", abortChild, {once: true});

    try {
      let transitionState=null,previousFrameCache=null;
      for (let start = 0; start < plan.durationInFrames;) {
        throwIfAborted(controller.signal);
        const incoming=sceneForFrame(plan,start);
        if(incoming?.transitionIn&&start===incoming.startFrame){
          if(previousFrameCache?.frame!==start-1)throw new Error(`Missing cached outgoing frame for transition ${incoming.id}`);
          transitionState={sceneId:incoming.id,png:previousFrameCache.png};previousFrameCache=null;
        }
        const boundary=plan.timeline.flatMap(scene=>scene.transitionIn?[scene.startFrame,scene.startFrame+scene.transitionIn.durationInFrames]:[]).filter(frame=>frame>start).sort((a,b)=>a-b)[0];
        const inTransition=Boolean(incoming?.transitionIn&&start<incoming.startFrame+incoming.transitionIn.durationInFrames);
        const batchLimit=inTransition?1:budgets.concurrency;
        const end = Math.min(plan.durationInFrames, start + batchLimit, boundary??plan.durationInFrames);
        const batch = await Promise.all(Array.from({length: end - start}, async (_, offset) => {
          const frame = start + offset;
          let png = frameRenderer
            ? await frameRenderer(frame)
            : await sharp(Buffer.from(renderFrameSvg(plan, frame,{transitions:false}))).png({compressionLevel: 1, effort: 1}).toBuffer();
          peakRssBytes = Math.max(peakRssBytes, process.memoryUsage.rss());
          const scene=sceneForFrame(plan,frame);
          if(scene?.transitionIn&&frame<scene.startFrame+scene.transitionIn.durationInFrames){
            if(transitionState?.sceneId!==scene.id)throw new Error(`Missing frozen frame for transition ${scene.id}`);
            png=await composeTransitionFrame(transitionState.png,png,{type:scene.transitionIn.type,progress:(frame-scene.startFrame+1)/scene.transitionIn.durationInFrames,width:plan.width,height:plan.height});
          }
          const basePng=png;
          const caption = captionAtFrame(plan.captions, frame);
          const overlay = captionSvg(caption, plan.width, plan.height);
          return {frame,basePng,png: overlay ? await sharp(png).composite([{input:overlay}]).png().toBuffer() : png};
        }));
        const upcoming=plan.timeline.find(scene=>scene.startFrame===end);
        if(upcoming?.transitionIn)previousFrameCache={frame:end-1,png:batch.at(-1).basePng};
        for (const {png} of batch) {
          throwIfAborted(controller.signal);
          if (processState.stdinError) throw processState.stdinError;
          let accepted;
          try { accepted = child.stdin.write(png); }
          catch (error) { throw new Error(`FFmpeg input failed: ${error.message}`); }
          if (!accepted) {
            const drained = await Promise.race([processState.nextDrain(), processState.closed.then(() => false)]);
            if (!drained) throw new Error("FFmpeg closed before all frame data was written");
          }
        }
        if(transitionState&&end>=plan.timeline.find(scene=>scene.id===transitionState.sceneId).startFrame+plan.timeline.find(scene=>scene.id===transitionState.sceneId).transitionIn.durationInFrames)transitionState=null;
        start=end;
      }
      throwIfAborted(controller.signal);
      child.stdin.end();
      const result = await processState.closed;
      if (timeoutHit) throw new Error(`Render timed out after ${budgets.timeoutMs} ms`);
      throwIfAborted(controller.signal);
      if (result.error) throw new Error(`Could not start FFmpeg: ${result.error.message}`);
      if (result.code !== 0) throw new Error(`FFmpeg failed (${result.signal ?? `exit ${result.code}`}): ${result.stderr.trim()}`);
      if (processState.stdinError) throw new Error(`FFmpeg input failed: ${processState.stdinError.message}`);
      timings.videoEncodeMs = Math.round(performance.now()-phaseStarted);
    } finally {
      controller.signal.removeEventListener("abort", abortChild);
      if (!child.stdin.destroyed) child.stdin.destroy();
      if (!child.killed && processState.code === null) child.kill();
      await processState.closed;
    }

    phaseStarted = performance.now();
    const probeResult = await capture(ffprobePath, [
      "-v", "error", "-select_streams", "v:0", "-show_entries",
      "stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,pix_fmt,nb_frames,duration:format=duration",
      "-of", "json", temporaryPath,
    ], {timeoutMs: budgets.timeoutMs, signal: controller.signal});
    if (probeResult.code !== 0) throw new Error(`ffprobe failed: ${probeResult.stderr.trim()}`);
    encodedMetadata = validateVideoMetadata(JSON.parse(probeResult.stdout), plan);
    timings.videoProbeMs = Math.round(performance.now()-phaseStarted);
    throwIfAborted(controller.signal);
    let temporaryBytes = (await stat(temporaryPath)).size;
    let finalPath = temporaryPath;
    if (spec.audio !== undefined) {
      await writeFile(audioPath, preparedAudio, {flag:"wx"});
      peakRssBytes = Math.max(peakRssBytes, process.memoryUsage.rss());
      throwIfAborted(controller.signal);
      phaseStarted = performance.now();
      const mux = await capture(options.audioMuxPath ?? ffmpegPath, [
        ...(options.audioMuxArgsPrefix ?? []),
        "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
        "-i", temporaryPath, "-i", audioPath, "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-f", "mp4", muxedPath
      ], {timeoutMs: options.audioMuxTimeoutMs ?? budgets.timeoutMs, signal: controller.signal});
      if (mux.code !== 0) throw new Error(`Audio mux failed: ${mux.stderr.trim()}`);
      timings.audioMuxMs = Math.round(performance.now()-phaseStarted);
      phaseStarted = performance.now();
      const probe = await capture(options.audioFfprobePath ?? ffprobePath, [
        "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,pix_fmt,nb_frames,duration,start_time,sample_rate,channels:format=duration",
        "-of", "json", muxedPath
      ], {timeoutMs: budgets.timeoutMs, signal: controller.signal});
      if (probe.code !== 0) throw new Error(`Audio ffprobe failed: ${probe.stderr.trim()}`);
      const metadata = JSON.parse(probe.stdout);
      encodedMetadata = validateVideoMetadata(metadata, plan);
      audioMetadata = validateAudioMetadata(metadata, plan);
      timings.audioProbeMs = Math.round(performance.now()-phaseStarted);
      temporaryBytes += preparedAudio.length + (await stat(muxedPath)).size;
      finalPath = muxedPath;
    }
    throwIfAborted(controller.signal);
    await publishRenderFiles({finalPath,outputPath,captionFiles,captionSrtPath,captionVttPath,captionSrtTemp,captionVttTemp,captionSrtBackup,captionVttBackup});
    return {
      plan, metadata: encodedMetadata, ...(audioMetadata ? {audio: audioMetadata} : {}), ...(captionFiles ? {captions:{srt:captionSrtPath,vtt:captionVttPath}} : {}), outputPath, temporaryBytes, backend: frameRenderer?.backend ?? "svg-sharp",
      elapsedMs: Math.round(performance.now() - startedAt), peakRssBytes, timings,
      limits: {maxPixels: budgets.maxPixels, maxFrames: budgets.maxFrames, maxDurationSeconds: budgets.maxDurationSeconds, concurrency: budgets.concurrency,transitionOverheadBytes:budgets.transitionOverheadBytes,estimatedWorkingBytes:budgets.estimatedWorkingBytes},
    };
  } catch (error) {
    if(Array.isArray(error.preservedBackupPaths))preservedBackupPaths=error.preservedBackupPaths;
    if (timeoutHit) throw new Error(`Render timed out after ${budgets.timeoutMs} ms`, {cause: error});
    throw error;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", abortFromExternal);
    try { await Promise.all([temporaryPath,audioPath,muxedPath,captionSrtTemp,captionVttTemp,...[captionSrtBackup,captionVttBackup].filter(path=>!preservedBackupPaths.includes(path))].map(path=>rm(path,{force:true}))); }
    finally { try { await frameRenderer?.close?.(); } catch {} }
  }
}

export async function preflightTool(command, label, timeoutMs, signal, args = ["-version"]) {
  const result = await capture(command, args, {timeoutMs, signal});
  if (result.code !== 0) throw new Error(`${label} preflight failed (${result.signal ?? `exit ${result.code}`})`);
}

function capture(command, args, {timeoutMs, signal} = {}) {
  return new Promise((resolvePromise, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error("Operation aborted"));
    let child;
    try { child = spawn(command, args, {stdio: ["ignore", "pipe", "pipe"], windowsHide: true}); }
    catch (error) { reject(new Error(`Could not start ${command}: ${error.message}`)); return; }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const kill = () => { if (!child.killed) child.kill(); };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    const onAbort = () => kill();
    signal?.addEventListener("abort", onAbort, {once: true});
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { if (stdout.length < 1_000_000) stdout += chunk; });
    child.stderr.on("data", (chunk) => { if (stderr.length < 16_000) stderr += chunk; });
    child.once("error", (error) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new Error(`Could not start ${command}: ${error.message}`));
    });
    child.once("close", (code, signalName) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (timedOut) return reject(new Error(`${command} timed out after ${timeoutMs} ms`));
      if (signal?.aborted) return reject(signal.reason ?? new Error("Operation aborted"));
      resolvePromise({code, signal: signalName, stdout, stderr});
    });
  });
}

function monitorChild(child) {
  const state = {code: null, stdinError: null, stderr: "", nextDrain: null};
  state.closed = new Promise((resolvePromise) => {
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => { if (state.stderr.length < 16_000) state.stderr += chunk; });
    child.stdin.on("error", (error) => { state.stdinError = error; });
    child.once("error", (error) => resolvePromise({error, code: null, signal: null, stderr: state.stderr}));
    child.once("close", (code, signalName) => {
      state.code = code;
      resolvePromise({code, signal: signalName, stderr: state.stderr});
    });
  });
  state.nextDrain = () => new Promise((resolvePromise) => child.stdin.once("drain", () => resolvePromise(true)));
  return state;
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : new Error("Render aborted");
}
