import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo} from "./scenes.mjs";
import {sampleFrames} from "./qa.mjs";
import {renderVideo} from "./pipeline.mjs";
import {createWebGLFrameRenderer} from "./3d/webgl.mjs";

const manifestPath=resolve(process.argv[2]??"examples/three-d-webgl.json");
const options={};
for(const arg of process.argv.slice(3))if(arg.startsWith("--asset-root=")&&arg.length>13&&!Object.hasOwn(options,"assetRoot"))options.assetRoot=arg.slice(13);else throw new Error("Usage: node src/render/smoke-webgl.mjs [manifest.json] [--asset-root=DIR]");
const spec=JSON.parse(await readFile(manifestPath,"utf8"));
const frames=sampleFrames(prepareVideo(spec),24);
const directory=await mkdtemp(join(tmpdir(),"bareminimum-webgl-smoke-"));
const files=[join(directory,"first.mp4"),join(directory,"second.mp4")];
try{
 const first=await renderVideo(spec,files[0],{...options,createFrameRenderer:createWebGLFrameRenderer});
 const second=await renderVideo(spec,files[1],{...options,createFrameRenderer:createWebGLFrameRenderer});
 if(spec.audio!==undefined){assert.ok(first.audio&&second.audio,"WebGL smoke must preserve requested AAC audio");if(spec.captions!==undefined)for(const result of [first,second]){assert.match(await readFile(result.captions.srt,"utf8"),/ --> /);assert.match(await readFile(result.captions.vtt,"utf8"),/^WEBVTT/m)}}
 for(let runIndex=0;runIndex<files.length;runIndex++){
  const pattern=join(directory,`${runIndex+1}-%03d.png`);
  const filter=`select=${frames.map(frame=>`eq(n\\,${frame})`).join("+")}`;
  await run("ffmpeg",["-hide_banner","-loglevel","error","-i",files[runIndex],"-vf",filter,"-vsync","0","-y",pattern]);
 }
 for(let index=1;index<=frames.length;index++){
  const a=await sharp(join(directory,`1-${String(index).padStart(3,"0")}.png`)).raw().toBuffer();
  const b=await sharp(join(directory,`2-${String(index).padStart(3,"0")}.png`)).raw().toBuffer();
  assert.deepEqual(a,b,`WebGL frame ${frames[index-1]} changed across repeated renders`);
 }
 console.log(`WebGL smoke passed: ${first.metadata.codec}/${first.metadata.pixelFormat}, ${first.metadata.width}x${first.metadata.height}, ${first.metadata.fps}fps, ${first.metadata.frames} frames, ${first.metadata.duration.toFixed(3)}s; ${frames.length} decoded samples identical.`);
 console.log(`Backend ${first.backend}; render times ${first.elapsedMs}ms / ${second.elapsedMs}ms; peak Node RSS ${Math.max(first.peakRssBytes,second.peakRssBytes)} bytes; temporary artifacts ${first.temporaryBytes}/${second.temporaryBytes} bytes; limits ${JSON.stringify(first.limits)}.`);
 console.log(`Visual preparation ${first.timings.visualPrepareMs}/${second.timings.visualPrepareMs}ms; resources ${JSON.stringify(first.visualResources)}.`);
 if(first.audio)console.log(`AAC ${first.audio.sampleRate} Hz mono ${first.audio.duration.toFixed(3)}s${spec.captions!==undefined?"; caption SRT/VTT present":""}.`);
}finally{await rm(directory,{recursive:true,force:true})}

function run(command,args){return new Promise((resolvePromise,reject)=>{
 let child;try{child=spawn(command,args,{windowsHide:true,stdio:["ignore","ignore","pipe"]})}catch(error){reject(new Error(`Could not start ${command}: ${error.message}`));return}
 let stderr="";child.stderr.setEncoding("utf8");child.stderr.on("data",chunk=>{if(stderr.length<16000)stderr+=chunk});
 child.once("error",error=>reject(new Error(`Could not start ${command}: ${error.message}`)));
 child.once("close",(code,signal)=>code===0?resolvePromise():reject(new Error(`${command} failed (${signal??`exit ${code}`}): ${stderr.trim()}`)));
})}
