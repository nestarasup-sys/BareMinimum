import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {diagnoseProject,qaRenderedProject,runDiagnosticCommand} from "../src/production/diagnostics.mjs";
import {renderVideo} from "../src/render/pipeline.mjs";
import {prepareProduction,validateProject} from "../src/production/project.mjs";

const brief={version:1,title:"QA",audience:"Teste",objective:"Verificar o pipeline",direction:"Tipografia simples",format:"square",fps:24,beats:[{id:"one",kind:"typography",durationMs:500,intent:"Validar um render curto",props:{text:"QA"}}]};
const manifest=prepareProduction(brief).manifest;
const hasMediaTools=["ffmpeg","ffprobe"].every(command=>spawnSync(command,["-version"],{stdio:"ignore"}).status===0);

test("preflight separates manifest validity, tool availability, optional Chrome and asset checks",async()=>{
  const report=await diagnoseProject(manifest,{ffmpegPath:"bareminimum-missing-ffmpeg",ffprobePath:"bareminimum-missing-ffprobe"});
  assert.equal(report.status,"manifest-valid");assert.equal(report.renderApproved,false);
  assert.equal(report.environment.ffmpeg.ok,false);assert.equal(report.environment.ffmpeg.h264Encoder.ok,false);assert.equal(report.environment.ffprobe.ok,false);
  assert.equal(report.environment.chrome.optional,true);assert.equal(report.environment.assets.ok,true);
  const tracks={...manifest,audio:{tracks:[{path:"missing.wav",role:"music",startFrame:0,gain:0.5}]}};
  const assetReport=await diagnoseProject(tracks,{assetRoot:tmpdir()});
  assert.equal(assetReport.environment.assets.ok,false);
  const assetRoot=await mkdtemp(join(tmpdir(),"bm-preflight-assets-"));
  try{await writeFile(join(assetRoot,"payload.txt"),"data");const unsupported={...manifest,audio:{tracks:[{path:"payload.txt",role:"music",startFrame:0,gain:0.5}]}};assert.equal((await diagnoseProject(unsupported,{assetRoot})).environment.assets.ok,false);}
  finally{await rm(assetRoot,{recursive:true,force:true});}
});

test("WebGL validation permits shared CPU/WebGL transitions while preflight still requires Chrome",async()=>{
 const transitionManifest={version:1,width:160,height:160,fps:24,scenes:[
  {id:"two-d",kind:"composition",durationInFrames:12,props:{background:"#10121b",layers:[{id:"shape-a",type:"rect",fill:"#ffffff",width:.2,height:.2,radius:0}]}},
  {id:"three-d",kind:"three-d",durationInFrames:12,transitionIn:{type:"crossfade",durationInFrames:4},props:{shape:"cube",material:"cyan",title:"MIX",turns:.25}},
 ]};
 assert.equal(validateProject(transitionManifest,{backend:"webgl"}).backend,"webgl");
 const report=await diagnoseProject(transitionManifest,{backend:"webgl"});
 assert.equal(report.environment.backend.compatible,report.environment.chrome.available);assert.equal(report.environment.backend.ok,report.environment.chrome.available);
});

test("media QA rejects an invalid video and never calls it a render pass",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"bm-diagnostics-invalid-"));
  try{
    const file=join(dir,"bad.mp4");await writeFile(file,"not a video");
    const reportDir=join(dir,"report");await assert.rejects(qaRenderedProject(manifest,file,reportDir),/ffprobe failed/);
    await assert.rejects(readFile(reportDir),/ENOENT/);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("diagnostic subprocesses enforce a timeout",async()=>{
  await assert.rejects(runDiagnosticCommand(process.execPath,["-e","setTimeout(()=>{},5000)"],{timeoutMs:25}),/timed out after 25 ms/);
});

test("brief errors retain beat context and the machine-readable schema documents the fixture",async()=>{
  const bad={...brief,beats:[{...brief.beats[0],props:{wrong:"field"}}]};
  assert.throws(()=>prepareProduction(bad),/Beat one \(typography\):/);
  const badLayer={...brief,beats:[{...brief.beats[0],kind:"composition",props:{background:"#101010",layers:[{id:"bad-layer",type:"unknown"}]}}]};
  assert.throws(()=>prepareProduction(badLayer),/Beat one \(composition\): Scene one: Layer bad-layer: Unknown layer type/);
  const schema=JSON.parse(await readFile(new URL("../.agents/skills/bareminimum-video/references/brief.schema.json",import.meta.url),"utf8"));
  assert.equal(schema.properties.version.const,1);assert.deepEqual(schema.properties.fps.enum,[24,25,30,50,60]);
  assert.equal(schema.$defs.beat.properties.props.type,"object");
});

test("media QA decodes sampled frames, validates metadata and writes a bounded contact sheet/report",{skip:!hasMediaTools,timeout:30000},async()=>{
  const dir=await mkdtemp(join(tmpdir(),"bm-diagnostics-valid-"));
  try{
    const video=join(dir,"actual output.mp4"),reportDir=join(dir,"qa report");
    await renderVideo(manifest,video);
    const report=await qaRenderedProject(manifest,video,reportDir);
    assert.equal(report.status,"render-approved");assert.equal(report.video.width,720);assert.equal(report.video.height,720);assert.equal(report.video.frames,12);
    assert.ok(report.sampledFrames.length>=2);assert.ok(report.contactSheet.bytes<=500*1024);
    assert.equal(JSON.parse(await readFile(join(reportDir,"qa-report.json"),"utf8")).renderApproved,true);
  }finally{await rm(dir,{recursive:true,force:true});}
});
