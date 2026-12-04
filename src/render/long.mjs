import {lstat, mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {prepareVideo, renderFrameSvg, sceneForFrame} from './scenes.mjs';
import {prepareVisualResources, getVisualResources} from './visual-resources.mjs';
import {captionAtFrame} from '../audio/captions.mjs';
import {composeTransitionFrame} from './transition-compositor.mjs';
import {renderLongVideo} from './long-pipeline.mjs';
import {preflightAudioTracks} from '../audio/media.mjs';

const command=process.argv[2]??'help',manifestArg=process.argv[3];
const needsOutput=['preview','render'].includes(command),outputArg=needsOutput?process.argv[4]:undefined;
const rawOptions=process.argv.slice(needsOutput?5:4);
const options={backend:'cpu',webglDevice:'software',captionMode:'sidecar'},seen=new Set();
for(const arg of rawOptions){
  const split=arg.indexOf('=');if(!arg.startsWith('--')||split<0)throw new TypeError(`Invalid option: ${arg}`);
  const key=arg.slice(0,split),value=arg.slice(split+1);if(!value||seen.has(key))throw new TypeError(`Empty or duplicate option: ${key}`);seen.add(key);
  if(key==='--asset-root')options.assetRoot=value;
  else if(key==='--backend')options.backend=value;
  else if(key==='--webgl-device')options.webglDevice=value;
  else if(key==='--ffmpeg')options.ffmpegPath=value;
  else if(key==='--ffprobe')options.ffprobePath=value;
  else if(key==='--timeout-ms')options.timeoutMs=Number(value);
  else if(key==='--captions')options.captionMode=value;
  else throw new TypeError(`Unknown option: ${key}`);
}
if(!['validate','preflight','preview','render','help'].includes(command))throw new TypeError('Command must be validate, preflight, preview, render, or help');
if(command==='help'){
  console.log('Usage: node src/render/long.mjs <validate|preflight|preview|render> <manifest.json> [output] [--asset-root=DIR] [--backend=cpu|webgl] [--webgl-device=software|hardware] [--captions=sidecar|burn-in]');
}else{
  if(!manifestArg)throw new TypeError('A manifest path is required');
  if(!['cpu','webgl'].includes(options.backend))throw new TypeError('backend must be cpu or webgl');
  if(!['sidecar','burn-in'].includes(options.captionMode))throw new TypeError('captions must be sidecar or burn-in');
  const manifestPath=resolve(manifestArg),spec=JSON.parse(await readFile(manifestPath,'utf8'));
  const plan=prepareVideo(spec,{long:true});
  if(command==='validate'){
    console.log(JSON.stringify({status:'valid',rendered:false,width:plan.width,height:plan.height,fps:plan.fps,durationInFrames:plan.durationInFrames,durationSeconds:plan.durationInFrames/plan.fps,sceneCount:plan.timeline.length,captions:plan.captions.length,captionMode:options.captionMode,audio:spec.audio!==undefined,backend:options.backend},null,2));
  } else if(command==='preflight'){
    const prepared=await prepareVisualResources(plan,{assetRoot:options.assetRoot,captionMode:options.captionMode});
    const resources=getVisualResources(prepared).stats;
    const audio=await preflightAudioTracks(spec.audio,plan,{assetRoot:options.assetRoot,ffprobePath:options.ffprobePath??'ffprobe',long:true});
    const ffmpeg=await version(options.ffmpegPath??'ffmpeg'),ffprobe=await version(options.ffprobePath??'ffprobe');
    let backend=options.backend;
    if(options.backend==='webgl'){
      const renderer=await (await import('./3d/webgl.mjs')).createWebGLFrameRenderer({plan:prepared,device:options.webglDevice});
      backend=renderer.backend;await renderer.close?.();
    }
    console.log(JSON.stringify({status:'preflight-passed',rendered:false,backend,captionMode:options.captionMode,ffmpeg,ffprobe,resources,audio},null,2));
  } else if(command==='preview'){
    if(!outputArg)throw new TypeError('Preview requires a new output directory');
    const directory=resolve(outputArg);
    try{await lstat(directory);throw new Error('Preview output directory already exists; choose a new directory');}catch(error){if(error.code!=='ENOENT')throw error;}
    const prepared=await prepareVisualResources(plan,{assetRoot:options.assetRoot,captionMode:options.captionMode});
    const frameRenderer=options.backend==='webgl'?await (await import('./3d/webgl.mjs')).createWebGLFrameRenderer({plan:prepared,device:options.webglDevice}):null;
    try{await mkdir(directory,{recursive:true});await createStyleFrames(prepared,directory,frameRenderer,options.captionMode);}finally{await frameRenderer?.close?.();}
  } else {
    if(!outputArg)throw new TypeError('Render requires an MP4 output path');
    const result=await renderLongVideo(spec,resolve(outputArg),options);
    console.log(JSON.stringify(result,null,2));
  }
}

async function createStyleFrames(plan,directory,frameRenderer,captionMode){
  const selected=new Set([0,Math.floor((plan.durationInFrames-1)*.25),Math.floor((plan.durationInFrames-1)*.5),Math.floor((plan.durationInFrames-1)*.75),plan.durationInFrames-1]);
  for(const scene of plan.timeline)if(scene.transitionIn)selected.add(scene.startFrame+scene.transitionIn.durationInFrames-1);
  const frames=[...selected].sort((a,b)=>a-b).slice(0,24),images=[];
  const renderBase=async frame=>frameRenderer?await frameRenderer(frame):await sharp(Buffer.from(renderFrameSvg(plan,frame,{transitions:false}))).png().toBuffer();
  for(let i=0;i<frames.length;i++){
    const frame=frames[i],scene=sceneForFrame(plan,frame);let png=await renderBase(frame);
    if(scene?.transitionIn&&frame<scene.startFrame+scene.transitionIn.durationInFrames){
      const outgoing=await renderBase(scene.startFrame-1);
      png=await composeTransitionFrame(outgoing,png,{type:scene.transitionIn.type,progress:(frame-scene.startFrame+1)/scene.transitionIn.durationInFrames,width:plan.width,height:plan.height});
    }
    const cue=captionMode==='burn-in'?captionAtFrame(plan.captions,frame):undefined;
    const caption=cue?getVisualResources(plan).caption(cue):undefined;
    if(caption)png=await sharp(png).composite([caption]).png().toBuffer();
    const file=resolve(directory,`style-frame-${String(i+1).padStart(2,'0')}-f${frame}.png`);
    await writeFile(file,png,{flag:'wx'});
    const thumb=await sharp(png).resize(360,202,{fit:'contain',background:'#111827'}).png().toBuffer();
    const label=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="30"><rect width="100%" height="100%" fill="#111827"/><text x="12" y="21" fill="#f9fafb" font-family="Arial,sans-serif" font-size="14">Frame ${frame}</text></svg>`);
    images.push({thumb,label});
  }
  const rows=Math.ceil(images.length/3),tiles=[];
  for(let i=0;i<images.length;i++){const left=(i%3)*360,top=Math.floor(i/3)*232;tiles.push({input:images[i].thumb,left,top},{input:images[i].label,left,top:top+202});}
  await sharp({create:{width:1080,height:rows*232,channels:3,background:'#111827'}}).composite(tiles).jpeg({quality:88}).toFile(resolve(directory,'contact.jpg'));
  console.log(`Preview ${plan.width}x${plan.height}, ${images.length} frames: ${resolve(directory,'contact.jpg')}`);
}

async function version(command){
  const {spawn}=await import('node:child_process');
  return await new Promise((resolvePromise,reject)=>{const child=spawn(command,['-version'],{windowsHide:true,stdio:['ignore','pipe','pipe']});let text='';child.stdout.on('data',c=>{if(text.length<2048)text+=c.toString();});child.once('error',reject);child.once('close',code=>code===0?resolvePromise(text.split(/\r?\n/u)[0]):reject(new Error(`${command} version check exited ${code}`)));});
}
