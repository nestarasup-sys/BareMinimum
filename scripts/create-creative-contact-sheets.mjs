import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,mkdir,readFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import sharp from "sharp";
import {sampleFrames} from "../src/render/qa.mjs";
import {prepareVideo} from "../src/render/scenes.mjs";

const evidence=resolve("orchestration/reports/assets");await mkdir(evidence,{recursive:true});
for(const [format,manifestPath,videoPath,tileWidth] of [
 ["portrait","examples/creative-showcase.json","out/creative-showcase.mp4",270],
 ["landscape","examples/creative-showcase-landscape.json","out/creative-showcase-landscape.mp4",360],
 ["square","examples/creative-showcase-square.json","out/creative-showcase-square.mp4",270],
]){
 const plan=prepareVideo(JSON.parse(await readFile(manifestPath,"utf8"))),frames=sampleFrames(plan,24),dir=await mkdtemp(join(tmpdir(),"bm005-frames-"));
 try{
  const pattern=join(dir,"frame-%03d.png"),select=`select=${frames.map(frame=>`eq(n\\,${frame})`).join("+")}`;
  await run("ffmpeg",["-hide_banner","-loglevel","error","-i",resolve(videoPath),"-vf",select,"-fps_mode","vfr","-vsync","0","-y",pattern]);
  const tileHeight=Math.round(tileWidth*plan.height/plan.width),labelHeight=30,columns=3,rows=Math.ceil(frames.length/columns),tiles=[];
  for(let i=0;i<frames.length;i++){
   const input=await sharp(join(dir,`frame-${String(i+1).padStart(3,"0")}.png`)).resize(tileWidth,tileHeight,{fit:"contain",background:"#0f172a"}).png().toBuffer();
   const label=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tileWidth}" height="${labelHeight}"><rect width="100%" height="100%" fill="#0f172a"/><text x="10" y="21" fill="#f8fafc" font-family="Arial,sans-serif" font-size="15">${format} · frame ${frames[i]}</text></svg>`);
   const tile=await sharp({create:{width:tileWidth,height:tileHeight+labelHeight,channels:3,background:"#0f172a"}}).composite([{input,top:labelHeight,left:0},{input:label,top:0,left:0}]).jpeg({quality:78}).toBuffer();
   tiles.push({input:tile,left:i%columns*tileWidth,top:Math.floor(i/columns)*(tileHeight+labelHeight)});
  }
  const name=`BM-005-${format}-contact.jpg`,output=join(evidence,name);
  await sharp({create:{width:columns*tileWidth,height:rows*(tileHeight+labelHeight),channels:3,background:"#0f172a"}}).composite(tiles).jpeg({quality:78}).toFile(output);
  const size=(await stat(output)).size;assert.ok(size<=500*1024,`${name} exceeds 500 KiB`);console.log(`${output}: ${size} bytes; ${frames.length} decoded frames ${frames.join(",")}`);
 }finally{await rm(dir,{recursive:true,force:true})}
}
function run(command,args){return new Promise((resolvePromise,reject)=>{let child;try{child=spawn(command,args,{windowsHide:true,stdio:["ignore","ignore","pipe"]})}catch(error){reject(error);return}let stderr="";child.stderr.setEncoding("utf8");child.stderr.on("data",chunk=>{if(stderr.length<16000)stderr+=chunk});child.once("error",reject);child.once("close",(code,signal)=>code===0?resolvePromise():reject(new Error(`${command} failed (${signal??`exit ${code}`}): ${stderr.trim()}`)))})}
