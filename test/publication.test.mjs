import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rename,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {publishRenderFiles} from "../src/render/publication.mjs";

test("caption sidecar publication rolls back both sidecars when final video replacement fails",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"bareminimum-publication-"));
 const paths={finalPath:join(dir,"new.mp4"),outputPath:join(dir,"video.mp4"),captionFiles:{srt:"new srt",vtt:"new vtt"},captionSrtPath:join(dir,"video.srt"),captionVttPath:join(dir,"video.vtt"),captionSrtTemp:join(dir,"new.srt"),captionVttTemp:join(dir,"new.vtt"),captionSrtBackup:join(dir,"old.srt"),captionVttBackup:join(dir,"old.vtt")};
 try{
  await Promise.all([[paths.finalPath,"new video"],[paths.outputPath,"old video"],[paths.captionSrtPath,"old srt"],[paths.captionVttPath,"old vtt"]].map(([path,value])=>writeFile(path,value)));
  const renameFile=async(from,to)=>{if(from===paths.finalPath){const error=new Error("injected output replacement failure");error.code="EACCES";throw error}return rename(from,to)};
  await assert.rejects(publishRenderFiles(paths,{renameFile}),/injected output replacement failure/);
  assert.equal(await readFile(paths.outputPath,"utf8"),"old video");
  assert.equal(await readFile(paths.captionSrtPath,"utf8"),"old srt");
  assert.equal(await readFile(paths.captionVttPath,"utf8"),"old vtt");
 }finally{await rm(dir,{recursive:true,force:true})}
});

test("failed sidecar restore reports and preserves its backup for manual recovery",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"bareminimum-publication-restore-"));
 const paths={finalPath:join(dir,"new.mp4"),outputPath:join(dir,"video.mp4"),captionFiles:{srt:"new srt",vtt:"new vtt"},captionSrtPath:join(dir,"video.srt"),captionVttPath:join(dir,"video.vtt"),captionSrtTemp:join(dir,"new.srt"),captionVttTemp:join(dir,"new.vtt"),captionSrtBackup:join(dir,"old.srt"),captionVttBackup:join(dir,"old.vtt")};
 try{
  await Promise.all([[paths.finalPath,"new video"],[paths.outputPath,"old video"],[paths.captionSrtPath,"old srt"],[paths.captionVttPath,"old vtt"]].map(([path,value])=>writeFile(path,value)));
  const renameFile=async(from,to)=>{if(from===paths.finalPath){const error=new Error("injected output replacement failure");error.code="EACCES";throw error}if(from===paths.captionSrtBackup){const error=new Error("injected sidecar restore failure");error.code="EACCES";throw error}return rename(from,to)};
  await assert.rejects(publishRenderFiles(paths,{renameFile}),error=>error instanceof AggregateError&&error.message.includes(paths.captionSrtBackup));
  assert.equal(await readFile(paths.outputPath,"utf8"),"old video");assert.equal(await readFile(paths.captionSrtBackup,"utf8"),"old srt");
  await assert.rejects(readFile(paths.captionSrtPath));assert.equal(await readFile(paths.captionVttPath,"utf8"),"old vtt");
 }finally{await rm(dir,{recursive:true,force:true})}
});
