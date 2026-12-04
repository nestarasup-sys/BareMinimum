import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import sharp from "sharp";
import {layers,motion,sampleMotion,text,transitionIn} from "../src/creative/sdk.mjs";
import {renderVideo} from "../src/render/pipeline.mjs";

const fps=24,duration=48,orbit=motion.orbit({centerX:.5,centerY:.5,radiusX:.25,radiusY:.2,turns:1.5});
const tracks=sampleMotion(duration,({progress})=>orbit({progress}),{tolerances:{x:.0015,y:.0015}}).tracks;
const spec={version:1,width:160,height:160,fps,scenes:[
 {id:"motion-a",kind:"composition",durationInFrames:duration,props:{background:"#10121b",layers:[layers.ellipse("orb-a","#63e5d3",.09,.09,{tracks}),...text.staggerReveal("FORM FOLLOWS",{durationInFrames:duration,mode:"word",idPrefix:"word",size:.07,y:.76,stepFrames:5})]}},
 {id:"motion-b",kind:"composition",durationInFrames:duration,transitionIn:transitionIn("crossfade",8),props:{background:"#172033",layers:[layers.ellipse("orb-b","#e6b866",.09,.09,{tracks}),...text.staggerReveal("MOTION MATTERS",{durationInFrames:duration,mode:"word",idPrefix:"next",fill:"#ffffff",size:.065,y:.76,stepFrames:4})]}}
]};
const directory=await mkdtemp(join(tmpdir(),"bareminimum-programmatic-smoke-")),outputs=[join(directory,"first.mp4"),join(directory,"second.mp4")],frames=[0,11,23,35,40,47,63,83,95];
try{
 const results=[];for(const output of outputs)results.push(await renderVideo(spec,output));
 assert.equal(results[0].metadata.frames,96);assert.equal(results[0].metadata.duration,4);assert.equal(results[0].metadata.fps,24);
 for(let run=0;run<outputs.length;run++)await execute("ffmpeg",["-hide_banner","-loglevel","error","-i",outputs[run],"-vf",`select=${frames.map(frame=>`eq(n\\,${frame})`).join("+")}`,"-vsync","0","-y",join(directory,`${run}-%03d.png`)]);
 for(let i=1;i<=frames.length;i++){const left=await sharp(join(directory,`0-${String(i).padStart(3,"0")}.png`)).raw().toBuffer(),right=await sharp(join(directory,`1-${String(i).padStart(3,"0")}.png`)).raw().toBuffer();assert.deepEqual(left,right,`Programmatic smoke frame ${frames[i-1]} changed`);}
 console.log(`Programmatic smoke passed: H.264 ${results[0].metadata.width}x${results[0].metadata.height}, ${fps}fps, 96 frames/4s; ${frames.length} decoded frames identical across runs.`);
}finally{await rm(directory,{recursive:true,force:true});}

function execute(command,args){return new Promise((resolve,reject)=>{let child;try{child=spawn(command,args,{windowsHide:true,stdio:["ignore","ignore","pipe"]});}catch(error){reject(error);return;}let stderr="";child.stderr.setEncoding("utf8");child.stderr.on("data",chunk=>{if(stderr.length<16000)stderr+=chunk;});child.once("error",reject);child.once("close",code=>code===0?resolve():reject(new Error(`${command} failed (${code}): ${stderr.trim()}`)));});}
