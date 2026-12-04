import {mkdir, readFile} from "node:fs/promises";
import {resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo, renderFrameSvg} from "./scenes.mjs";
import {captionAtFrame} from "../audio/captions.mjs";
import {sampleFrames} from "./qa.mjs";
import {prepareVisualResources,getVisualResources,validateVisualResourceBudget} from "./visual-resources.mjs";
import {validateRenderBudget} from "./budget.mjs";
import {composeTransitionFrame} from "./transition-compositor.mjs";
import {sceneForFrame} from "./scenes.mjs";

const positional=[],options={backend:"cpu",webglDevice:"software",scale:1},seen=new Set();
for(const arg of process.argv.slice(2)){
  if(!arg.startsWith("--"))positional.push(arg);
  else{
    const split=arg.indexOf("="),name=arg.slice(0,split),value=arg.slice(split+1);
    if(split<0||!value||seen.has(name))throw new TypeError("Unknown, empty or duplicate preview option: "+arg);
    seen.add(name);
    if(name==="--asset-root")options.assetRoot=value;
    else if(name==="--backend")options.backend=value;
    else if(name==="--webgl-device")options.webglDevice=value;
    else if(name==="--captions")options.captionMode=value;
    else if(name==="--scale")options.scale=Number(value);
    else throw new TypeError("Unknown preview option: "+name);
  }
}
if(positional.length>2)throw new TypeError("Usage: preview [manifest.json] [output.png] [--backend=cpu|webgl] [--webgl-device=software|hardware] [--captions=burn-in|sidecar] [--scale=0.5..1] [--asset-root=DIR]");
if(!["cpu","webgl"].includes(options.backend))throw new TypeError("preview backend must be cpu or webgl");
if(!["software","hardware"].includes(options.webglDevice)||options.webglDevice==="hardware"&&options.backend!=="webgl")throw new TypeError("webgl-device hardware requires backend=webgl");
if(options.captionMode!==undefined&&!['burn-in','sidecar'].includes(options.captionMode))throw new TypeError("captions must be burn-in or sidecar");
if(!Number.isFinite(options.scale)||options.scale<.25||options.scale>1)throw new RangeError("preview scale must be in [.25,1]");
const manifestPath = resolve(positional[0] ?? "examples/showcase.json");
const validated=prepareVideo(JSON.parse(await readFile(manifestPath,"utf8")));
const previewSize=n=>Math.max(16,Math.floor(n*options.scale/2)*2);
const resized={...validated,width:previewSize(validated.width),height:previewSize(validated.height)};
const budget=validateRenderBudget(resized);
const captionMode=options.captionMode??resized.captionStyle.output;
const plan=await prepareVisualResources(resized,{...options,captionMode});
validateVisualResourceBudget(budget,getVisualResources(plan).stats);
const frames = sampleFrames(plan);
const samples=new Set(frames),needed=new Set(frames);
for(const scene of plan.timeline)if(scene.transitionIn){needed.add(scene.startFrame-1);for(let frame=scene.startFrame;frame<scene.startFrame+scene.transitionIn.durationInFrames;frame++)needed.add(frame);}
const ordered=[...needed].filter(frame=>frame>=0&&frame<plan.durationInFrames).sort((a,b)=>a-b),rendered=new Map();
let frameRenderer=null,previousFrameCache=null,transitionState=null;
try{
  if(options.backend==="webgl"){
    const {createWebGLFrameRenderer}=await import("./3d/webgl.mjs");
    frameRenderer=await createWebGLFrameRenderer({plan,device:options.webglDevice});
  }
  for(const frame of ordered){
    const scene=sceneForFrame(plan,frame);
    if(scene?.transitionIn&&frame===scene.startFrame){
      if(previousFrameCache?.frame!==frame-1)throw new Error(`Missing outgoing preview frame for transition ${scene.id}`);
      transitionState={sceneId:scene.id,png:previousFrameCache.png};previousFrameCache=null;
    }
    let base=frameRenderer?await frameRenderer(frame):await sharp(Buffer.from(renderFrameSvg(plan,frame,{transitions:false}))).png({compressionLevel:1,effort:1}).toBuffer();
    if(scene?.transitionIn&&frame<scene.startFrame+scene.transitionIn.durationInFrames){
      if(transitionState?.sceneId!==scene.id)throw new Error(`Missing transition preview state for ${scene.id}`);
      base=await composeTransitionFrame(transitionState.png,base,{type:scene.transitionIn.type,progress:(frame-scene.startFrame+1)/scene.transitionIn.durationInFrames,width:plan.width,height:plan.height});
    }
    const next=plan.timeline.find(item=>item.startFrame===frame+1);
    if(next?.transitionIn)previousFrameCache={frame,png:base};
    if(transitionState&&frame+1>=plan.timeline.find(item=>item.id===transitionState.sceneId).startFrame+plan.timeline.find(item=>item.id===transitionState.sceneId).transitionIn.durationInFrames)transitionState=null;
    if(samples.has(frame)){
      const cue=captionMode==='burn-in'?captionAtFrame(plan.captions,frame):undefined;
      const caption=cue?getVisualResources(plan).caption(cue):undefined;
      rendered.set(frame,caption?await sharp(base).composite([caption]).png().toBuffer():base);
    }
  }
}finally{await frameRenderer?.close?.();}
const tileWidth = 270;
const tileHeight = Math.max(1, Math.min(480, Math.round(tileWidth * plan.height / plan.width)));
const labelHeight = 34;
const columns = 3;
const rows = Math.ceil(frames.length / columns);
const composites = [];

for (let index = 0; index < frames.length; index++) {
  const frame = frames[index];
  const source=rendered.get(frame);
  const image = await sharp(source).resize(tileWidth, tileHeight, {fit: "contain", background: "#0f172a"}).png().toBuffer();
  const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tileWidth}" height="${labelHeight}"><rect width="100%" height="100%" fill="#0f172a"/><text x="12" y="23" fill="#f8fafc" font-family="Arial,sans-serif" font-size="16">Frame ${frame}</text></svg>`);
  composites.push({input: image, left: (index % columns) * tileWidth, top: Math.floor(index / columns) * (tileHeight + labelHeight)});
  composites.push({input: label, left: (index % columns) * tileWidth, top: Math.floor(index / columns) * (tileHeight + labelHeight) + tileHeight});
}

const output = resolve(positional[1] ?? "out/showcase-preview.png");
await mkdir(resolve(output, ".."), {recursive: true});
await sharp({create: {width: columns * tileWidth, height: rows * (tileHeight + labelHeight), channels: 3, background: "#0f172a"}}).composite(composites).png().toFile(output);
console.log(`${frameRenderer?.backend??"CPU svg-sharp"} preview frames ${frames.join(", ")} at ${plan.width}x${plan.height} saved to ${output}.`);
