import {spawn} from "node:child_process";
import {access, mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {extname, isAbsolute, join, relative, resolve, sep} from "node:path";
import sharp from "sharp";
import {prepareVideo} from "../render/scenes.mjs";
import {prepareVisualResources,getVisualResources,validateVisualResourceBudget} from "../render/visual-resources.mjs";
import {validateRenderBudget} from "../render/budget.mjs";
import {sampleFrames, validateVideoMetadata} from "../render/qa.mjs";
import {findChromeExecutable} from "../render/3d/webgl.mjs";
import {exportCaptions} from "../audio/captions.mjs";
import {validateAudioMetadata} from "../audio/cues.mjs";
import {layerTransform} from "../creative/composition.mjs";

const AUDIO_EXTENSIONS=new Set([".wav",".mp3",".m4a",".aac",".ogg",".opus",".flac"]);
const luminance=hex=>{const rgb=[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
const contrast=(a,b)=>{const [bright,dark]=[luminance(a),luminance(b)].sort((x,y)=>y-x);return(bright+.05)/(dark+.05);};

export function lintVisualStructure(manifest,{allowIntentional=[]}={}){
  if(!Array.isArray(allowIntentional)||allowIntentional.some(id=>typeof id!=='string'||id.length>96))throw new TypeError('Visual lint overrides must be layer or scene IDs');
  const plan=prepareVideo(manifest),allowed=new Set(allowIntentional),issues=[],add=(id,frame,severity,code,message)=>{if(!allowed.has(id))issues.push({id,frame,seconds:Number((frame/plan.fps).toFixed(3)),severity,code,message});},overlaps=(a,b)=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
  const headline=scene=>scene.props?.text??scene.props?.title??scene.props?.brandName;
  for(let index=0;index<plan.timeline.length;index++){
    const scene=plan.timeline[index],title=headline(scene);
    for(const cue of plan.captions)if(title&&cue.text.trim()===title.trim())add(`${scene.id}/${cue.startFrame}`,cue.startFrame,'error','duplicate-headline-caption','Caption repeats the exact on-screen headline.');
    if(scene.transitionIn&&scene.transitionIn.type!=='dip'&&index>0){
      const before=plan.timeline[index-1],prior=headline(before);
      if(prior&&title&&prior!==title)add(`${before.id}->${scene.id}`,scene.startFrame,'warning','competing-transition-headlines','Two different known headlines share this transition window.');
    }
    const style=plan.captionStyle;
    for(const cue of plan.captions){
      if(cue.startFrame>=scene.endFrameExclusive||cue.endFrame<=scene.startFrame||scene.kind!=='composition')continue;
      const treatment=cue.style?.treatment??style.treatment,color=cue.style?.color&&cue.style.color!=='auto'?cue.style.color:style.color;
      if(treatment==='none'&&contrast(color,scene.props.background)<4.5)add(`${scene.id}/caption-${cue.startFrame}`,Math.max(cue.startFrame,scene.startFrame),'warning','caption-low-contrast','Caption ink against the flat scene background is below 4.5:1; imagery/overlays are not sampled.');
    }
    if(scene.kind!=='composition')continue;
    const flattened=[];const visit=(layers,parentTransform={x:0,y:0,scale:1,opacity:1},local=false)=>{for(const layer of layers){const t=layerTransform(layer,0,local),combined={x:parentTransform.x+t.x*parentTransform.scale,y:parentTransform.y+t.y*parentTransform.scale,scale:parentTransform.scale*t.scale,opacity:parentTransform.opacity*t.opacity};if(layer.type==='group')visit(layer.layers,combined,true);else flattened.push({layer,transform:combined});}};
    visit(scene.props.layers);
    if(flattened.length&&flattened.every(({transform})=>transform.opacity<=.01))add(`${scene.id}/entry`,scene.startFrame,'warning','empty-content-frame','No foreground layer is visible at scene entry; verify that this is an intentional pause/fade.');
    const hasMotion=layers=>layers.some(layer=>Object.keys(layer.tracks??{}).some(key=>(layer.tracks[key]?.length??0)>1)||Object.hasOwn(layer,'reveal')||(layer.type==='group'&&hasMotion(layer.layers)));
    if(scene.durationInFrames>=plan.fps*4&&!hasMotion(scene.props.layers))add(`${scene.id}/static-hold`,scene.startFrame,'info','static-hold','Composition holds without known tracks/reveals for at least four seconds; intentional static design is allowed.');
    const textBoxes=[];
    for(const {layer,transform} of flattened){
      if(layer.type!=='text'&&layer.type!=='image'&&!['rect','circle','ellipse','polygon','line'].includes(layer.type))continue;
      const t=transform,scale=t.scale,min=Math.min(plan.width,plan.height),textWidth=layer.type==='text'?Math.min(layer.typography?.maxWidth??.86,Math.max(.035,[...layer.text].reduce((sum,char)=>sum+(/[ilI1.,'!:;]/u.test(char)?.36:/\s/u.test(char)?.34:char.codePointAt(0)>0x2e80?1:.59),0)*layer.size*min/plan.width)):0;
      const halfW=layer.type==='rect'?layer.width/2:layer.type==='image'?layer.width/2:layer.type==='circle'?layer.radius*min/plan.width:layer.type==='ellipse'?layer.radiusX*min/plan.width:layer.type==='line'?layer.length/2*min/plan.width:layer.type==='text'?textWidth/2:.5;
      const textHeight=layer.type==='text'?Math.min(layer.typography?.maxHeight??.35,layer.size*min/plan.height*1.2*layer.text.split('\n').length):0;
      const halfH=layer.type==='rect'?layer.height/2:layer.type==='image'?layer.height/2:layer.type==='circle'?layer.radius*min/plan.height:layer.type==='ellipse'?layer.radiusY*min/plan.height:layer.type==='line'?layer.strokeWidth*min/plan.height/2:layer.type==='text'?textHeight/2:.5;
      const box={id:layer.id,type:layer.type,x:t.x-halfW*scale,right:t.x+halfW*scale,y:t.y-halfH*scale,bottom:t.y+halfH*scale};
      if(box.x<-.001||box.right>1.001||box.y<-.001||box.bottom>1.001)add(`${scene.id}/${layer.id}`,scene.startFrame,'warning','content-bounds','Layer bounds may extend outside the frame; text metrics, shape rotation and animated extrema are approximate.');
      if(layer.type==='text')textBoxes.push({layer,box});
    }
    for(let a=0;a<textBoxes.length;a++)for(let b=a+1;b<textBoxes.length;b++)if(overlaps(textBoxes[a].box,textBoxes[b].box))add(`${scene.id}/${textBoxes[a].layer.id}|${textBoxes[b].layer.id}`,scene.startFrame,'warning','text-overlap','Estimated text blocks overlap at the scene entrance; inspect native frames and suppress this lint only when intentional.');
    for(const cue of plan.captions){
      if(cue.startFrame>=scene.endFrameExclusive||cue.endFrame<=scene.startFrame)continue;
      const margin=style.safeMargin??.055,width=Math.min(style.maxWidth??.82,1-2*margin),height=Math.min(style.maxHeight??.2,1-2*margin),align=style.align??'center',position=cue.style?.position??style.position??'bottom';
      const x=align==='left'?margin:align==='right'?1-margin-width:(1-width)/2,y=position==='top'?margin:position==='middle'?(1-height)/2:1-margin-height;
      const band={x,right:x+width,y,bottom:y+height};
      for(const {layer,box} of textBoxes)if(overlaps(box,band))add(`${scene.id}/${layer.id}|caption-${cue.startFrame}`,Math.max(cue.startFrame,scene.startFrame),'warning','caption-title-overlap','Estimated title bounds intersect the caption safe area.');
    }
  }
  return {status:issues.some(item=>item.severity==='error')?'needs-review':issues.length?'warnings':'clear',automatedAestheticApproval:false,issues};
}

export const runDiagnosticCommand = (command,args,{timeoutMs=15000,maxBytes=4*1024*1024}={}) => new Promise((resolvePromise,reject)=>{
  let child;try{child=spawn(command,args,{windowsHide:true,stdio:["ignore","pipe","pipe"]});}catch(error){reject(new Error(`Could not start ${command}: ${error.message}`));return;}
  const out=[],err=[];let size=0,timedOut=false,overflow=false;
  const timer=setTimeout(()=>{timedOut=true;child.kill();},timeoutMs);
  for(const [stream,parts] of [[child.stdout,out],[child.stderr,err]])stream.on("data",chunk=>{size+=chunk.length;if(size>maxBytes){overflow=true;child.kill();}else parts.push(chunk);});
  child.on("error",error=>{clearTimeout(timer);reject(new Error(`Could not start ${command}: ${error.message}`));});
  child.on("close",code=>{clearTimeout(timer);const stdout=Buffer.concat(out),stderr=Buffer.concat(err).toString("utf8");if(timedOut)return reject(new Error(`${command} timed out after ${timeoutMs} ms`));if(overflow)return reject(new Error(`${command} output exceeded ${maxBytes} bytes`));resolvePromise({code,stdout,stderr});});
});

export async function diagnoseProject(manifest, {backend="cpu",assetRoot,ffmpegPath="ffmpeg",ffprobePath="ffprobe",timeoutMs=15000}={}) {
  const plan=prepareVideo(manifest),budget=validateRenderBudget(plan);
  const [nodeMajor,nodeMinor]=process.versions.node.split(".").map(Number);
  const checks={node:{version:process.version,ok:nodeMajor>22||(nodeMajor===22&&nodeMinor>=12)},sharp:{version:sharp.versions.sharp,ok:true}};
  for(const [key,command] of [["ffmpeg",ffmpegPath],["ffprobe",ffprobePath]]){
    try{const result=await runDiagnosticCommand(command,["-version"],{timeoutMs,maxBytes:50000});checks[key]={available:result.code===0,version:result.stdout.toString("utf8").split(/\r?\n/,1)[0],ok:result.code===0};}
    catch(error){checks[key]={available:false,error:error.message,ok:false};}
  }
  try{const encoders=await runDiagnosticCommand(ffmpegPath,["-hide_banner","-encoders"],{timeoutMs,maxBytes:2*1024*1024});const list=encoders.stdout.toString("utf8")+encoders.stderr;checks.ffmpeg.h264Encoder={available:encoders.code===0&&/\blibx264\b/.test(list),ok:encoders.code===0&&/\blibx264\b/.test(list)};}
  catch(error){checks.ffmpeg.h264Encoder={available:false,ok:false,error:error.message};}
  try{checks.chrome={available:true,path:await findChromeExecutable(),optional:true,ok:true};}catch(error){checks.chrome={available:false,error:error.message,optional:true,ok:true};}
  if(!["cpu","webgl"].includes(backend))throw new TypeError("backend must be cpu or webgl");
  const needsWebGL=plan.timeline.some(scene=>scene.kind==="three-d"&&(Object.hasOwn(scene.props,"objects")||Object.hasOwn(scene.props,"look")));
  const backendCompatible=backend==="webgl"?checks.chrome.available:!needsWebGL;
  checks.backend={selected:backend,compatible:backendCompatible,requiresWebGL:needsWebGL,ok:backendCompatible,...(!backendCompatible&&needsWebGL?{error:"This 3D scene uses closed object/PBR/post features and requires --backend=webgl"}:{})};
  const assets=[];
  if(manifest.audio?.tracks?.length){
    if(!assetRoot){assets.push({ok:false,error:"Local audio tracks require an explicit assetRoot"});}
    else for(const [index,track] of manifest.audio.tracks.entries()){
      try{
        if(typeof track.path!=="string"||isAbsolute(track.path)||track.path.split(/[\\/]/).includes("..")||!AUDIO_EXTENSIONS.has(extname(track.path).toLowerCase()))throw new Error("Asset path must be relative and use a supported audio format");
        const root=await realpath(resolve(assetRoot)),path=await realpath(resolve(root,track.path)),rel=relative(root,path);
        if(rel===".."||rel.startsWith(`..${sep}`)||isAbsolute(rel))throw new Error("Asset path escapes authorized root");
        const info=await stat(path);if(!info.isFile()||info.size>30*1024*1024)throw new Error("Asset must be a regular file <=30 MiB");
        assets.push({index,path:track.path,bytes:info.size,ok:true});
      }catch(error){assets.push({index,path:track?.path,ok:false,error:error.message});}
    }
  }
  let visual;
  try {
    const prepared=await prepareVisualResources(plan,{assetRoot,signal:AbortSignal.timeout(timeoutMs),captionMode:plan.captionStyle.output});
    visual={ok:true,...getVisualResources(prepared).stats};
    validateVisualResourceBudget(budget,visual);
  }catch(error){visual={ok:false,error:error.message};}
  checks.visual=visual;
  checks.assets={required:manifest.audio?.tracks?.length??0,checked:assets.length,ok:assets.every(item=>item.ok)&&visual.ok,items:assets};
  return {status:"manifest-valid",renderApproved:false,visualLint:lintVisualStructure(manifest),environment:checks,budget:{width:plan.width,height:plan.height,fps:plan.fps,frames:plan.durationInFrames,durationSeconds:budget.seconds,estimatedWorkingBytes:budget.estimatedWorkingBytes},limits:{manifestPropsValidated:true,localAssetsChecked:visual.ok&&assets.every(item=>item.ok)&&(assets.length>0||visual.imageLayers>0),rendered:false,visualInspectionAutomated:false}};
}
export async function qaRenderedProject(manifest, videoPath, outputDir, {ffprobePath="ffprobe",ffmpegPath="ffmpeg",timeoutMs=30000}={}) {
  const plan=prepareVideo(manifest);
  const video=resolve(videoPath),info=await stat(video);if(!info.isFile()||info.size===0)throw new Error("Rendered video must be a non-empty regular file");
  const probe=await runDiagnosticCommand(ffprobePath,["-v","error","-protocol_whitelist","file,pipe","-show_streams","-show_format","-of","json",video],{timeoutMs});
  if(probe.code!==0)throw new Error(`ffprobe failed (exit ${probe.code}): ${probe.stderr.trim()}`);
  const metadata=JSON.parse(probe.stdout.toString("utf8")),media=validateVideoMetadata(metadata,plan);
  const audio=metadata.streams.filter(stream=>stream.codec_type==="audio");
  const videoStream=metadata.streams.find(stream=>stream.codec_type==="video");
  if(!Number.isFinite(Number(videoStream.start_time))||Math.abs(Number(videoStream.start_time))>1/plan.fps)throw new Error("Rendered video must start at timeline time zero");
  if(Boolean(manifest.audio))validateAudioMetadata(metadata,plan);
  if(!manifest.audio&&audio.length)throw new Error("Unexpected audio stream for silent manifest");
  const sidecars={};
  const expectedCaptions=manifest.captions?.length?exportCaptions(plan.captions,plan.fps):undefined;
  for(const ext of ["srt","vtt"]){const path=video.replace(/\.[^.]+$/,"."+ext);sidecars[ext]=manifest.captions?.length?{exists:(await access(path).then(()=>true,()=>false)),path}:{exists:false,required:false};if(manifest.captions?.length&&!sidecars[ext].exists)throw new Error(`Missing ${ext.toUpperCase()} caption sidecar`);if(expectedCaptions&&(await readFile(path,"utf8"))!==expectedCaptions[ext])throw new Error(`${ext.toUpperCase()} captions do not match the manifest timeline`);}
  const temp=await mkdtemp(join(tmpdir(),"bm-qa-"));
  try{
    const frames=sampleFrames(plan,12),select=frames.map(n=>`eq(n\\,${n})`).join("+");
    const pattern=join(temp,"frame-%02d.png");
    const decoded=await runDiagnosticCommand(ffmpegPath,["-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-i",video,"-vf",`select='${select}',scale=360:-1`,"-vsync","0","-frames:v",String(frames.length),pattern],{timeoutMs});
    if(decoded.code!==0)throw new Error(`Frame decode failed (exit ${decoded.code}): ${decoded.stderr.trim()}`);
    const paths=(await readdir(temp)).filter(name=>name.endsWith(".png")).sort().map(name=>join(temp,name));
    if(paths.length!==frames.length)throw new Error(`Expected ${frames.length} decoded sample frames, got ${paths.length}`);
    const images=await Promise.all(paths.map(path=>sharp(path).png().toBuffer()));
    const meta=await sharp(images[0]).metadata(),cols=Math.min(4,images.length),rows=Math.ceil(images.length/cols),cellW=meta.width,cellH=meta.height;
    let contact=sharp({create:{width:cellW*cols,height:cellH*rows,channels:3,background:"#10121b"}}).composite(images.map((input,index)=>({input,left:(index%cols)*cellW,top:Math.floor(index/cols)*cellH}))).jpeg({quality:78,mozjpeg:true});
    let contactBuffer=await contact.toBuffer(),contactWidth=Math.min(1000,cellW*cols);
    while(contactBuffer.length>500*1024&&contactWidth>320){contactWidth=Math.max(320,Math.floor(contactWidth*.8));contactBuffer=await sharp(contactBuffer).resize({width:contactWidth}).jpeg({quality:55,mozjpeg:true}).toBuffer();}
    if(contactBuffer.length>500*1024)throw new Error("Contact sheet exceeds 500 KiB after downscaling");
    const reportDir=resolve(outputDir);await mkdir(reportDir,{recursive:false});const contactPath=join(reportDir,"contact.jpg");
    const report={status:"render-approved",renderApproved:true,video:{path:video,bytes:info.size,...media,audio:audio.map(({codec_name,sample_rate,channels,duration,start_time})=>({codec:codec_name,sampleRate:Number(sample_rate),channels:Number(channels),duration:Number(duration),start:Number(start_time)}))},captions:sidecars,sampledFrames:frames,contactSheet:{path:contactPath,bytes:contactBuffer.length,automatedVisualInspection:false}};
    try{await writeFile(contactPath,contactBuffer,{flag:"wx"});await writeFile(join(reportDir,"qa-report.json"),JSON.stringify(report,null,2)+"\n",{flag:"wx"});}catch(error){await rm(reportDir,{recursive:true,force:true});throw error;}return report;
  }finally{await rm(temp,{recursive:true,force:true});}
}
