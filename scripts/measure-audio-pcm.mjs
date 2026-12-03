import {spawn} from "node:child_process";
import {resolve} from "node:path";

const path=resolve(process.argv[2]??"");
if(process.argv.length>4||!process.argv[2])throw new Error("Usage: node scripts/measure-audio-pcm.mjs <video-or-audio-file> [window-seconds]");
const chunks=[];let bytes=0,stderr="";
const child=spawn(process.env.FFMPEG_PATH??"ffmpeg",["-hide_banner","-loglevel","error","-i",path,"-map","0:a:0","-ac","1","-ar","48000","-f","s16le","pipe:1"],{windowsHide:true,stdio:["ignore","pipe","pipe"]});
child.stdout.on("data",chunk=>{bytes+=chunk.length;if(bytes>120*48000*2)child.kill();else chunks.push(chunk)});
child.stderr.setEncoding("utf8");child.stderr.on("data",chunk=>{if(stderr.length<16000)stderr+=chunk});
child.once("error",error=>{throw error});
const [code,signal]=await new Promise(resolvePromise=>child.once("close",(code,signal)=>resolvePromise([code,signal])));
if(code!==0)throw new Error(`Audio decode failed (${signal??`exit ${code}`}): ${stderr.trim()}`);
const pcm=Buffer.concat(chunks);
if(!pcm.length||pcm.length%2)throw new Error("Decoded PCM is empty or truncated");
const windowSeconds=Number(process.argv[3]??1);
if(!Number.isFinite(windowSeconds)||windowSeconds<=0)throw new Error("window-seconds must be positive");
let globalSum=0,globalPeak=0;
for(let i=0;i<pcm.length;i+=2){const sample=pcm.readInt16LE(i);globalSum+=sample*sample;globalPeak=Math.max(globalPeak,Math.abs(sample));}
const frames=pcm.length/2,windowSamples=Math.round(windowSeconds*48000),windows=[];
for(let start=0;start<frames;start+=windowSamples){const end=Math.min(frames,start+windowSamples);let sum=0,peak=0;for(let i=start;i<end;i++){const s=pcm.readInt16LE(i*2);sum+=s*s;peak=Math.max(peak,Math.abs(s));}windows.push({startSeconds:Number((start/48000).toFixed(3)),endSeconds:Number((end/48000).toFixed(3)),rms:Number((Math.sqrt(sum/(end-start))/32768).toFixed(4)),peak});}
console.log(JSON.stringify({path,sampleRate:48000,channels:1,durationSeconds:Number((frames/48000).toFixed(6)),rms:Number((Math.sqrt(globalSum/frames)/32768).toFixed(4)),peak:globalPeak,windowSeconds,windows},null,2));
