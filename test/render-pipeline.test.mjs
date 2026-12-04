import assert from "node:assert/strict";
import {mkdtemp, readFile, readdir, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import sharp from "sharp";
import {preflightTool, renderVideo} from "../src/render/pipeline.mjs";
import {validateRenderBudget} from "../src/render/budget.mjs";
import {prepareVideo} from "../src/render/scenes.mjs";

const short = JSON.parse(await readFile(new URL("../examples/short.json", import.meta.url), "utf8"));

test("transition plans reserve compositor memory without changing legacy budgets",()=>{
 const plain=validateRenderBudget(prepareVideo(short));
 const manifest={version:1,width:160,height:160,fps:24,scenes:[
  {id:"old",kind:"composition",durationInFrames:12,props:{background:"#10121b",layers:[{id:"old-layer",type:"rect",fill:"#ffffff",width:.2,height:.2,radius:0}]}},
  {id:"new",kind:"composition",durationInFrames:12,transitionIn:{type:"crossfade",durationInFrames:4},props:{background:"#10121b",layers:[{id:"new-layer",type:"rect",fill:"#ffffff",width:.3,height:.3,radius:0}]}}
 ]};
 const transitioned=validateRenderBudget(prepareVideo(manifest));
 assert.equal(plain.transitionOverheadBytes,0);assert.equal(transitioned.transitionOverheadBytes,160*160*12);
 assert.equal(transitioned.estimatedWorkingBytes,160*160*4*4+160*160*12);
});

test("abort closes the optional frame renderer and removes its partial output", async () => {
  const directory=await mkdtemp(join(tmpdir(),"bareminimum renderer-cleanup-")), output=join(directory,"preserved.mp4");
  const previous=Buffer.from("keep old renderer output"), controller=new AbortController();
  const png=await sharp({create:{width:short.width,height:short.height,channels:3,background:"#336699"}}).png().toBuffer();
  let closed=false, abortScheduled=false;
  const createFrameRenderer=async()=>{
    const frame=async()=>{if(!abortScheduled){abortScheduled=true;setTimeout(()=>controller.abort(new Error("abort renderer cleanup")),20)}return png};
    frame.backend="test-renderer";frame.close=async()=>{closed=true};return frame;
  };
  try{
    await writeFile(output,previous);
    await assert.rejects(renderVideo(short,output,{signal:controller.signal,createFrameRenderer}),/abort renderer cleanup/);
    assert.equal(closed,true);assert.deepEqual(await readFile(output),previous);assert.deepEqual(await readdir(directory),["preserved.mp4"]);
  }finally{await rm(directory,{recursive:true,force:true});}
});

test("render uses a spaced destination and atomically replaces an existing MP4", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum output with spaces-"));
  const output = join(directory, "final video.mp4");
  try {
    await writeFile(output, "old output");
    const result = await renderVideo(short, output, {concurrency: 2});
    const bytes = await readFile(output);
    assert.equal(result.metadata.frames, short.scenes.reduce((total, scene) => total + scene.durationInFrames, 0));
    assert.notEqual(bytes.toString("utf8"), "old output");
    assert.equal((await readdir(directory)).length, 1);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("invalid manifests and over-budget plans fail before touching the destination", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-budget-"));
  const output = join(directory, "missing", "video.mp4");
  try {
    await assert.rejects(renderVideo({...short, width: 17}, output), /even integer/);
    await assert.rejects(renderVideo(short, output, {maxFrames: 5}), /budget is 5/);
    await assert.rejects(readFile(output));
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("encoder and abort failures preserve an existing destination and clean partials", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum failure-"));
  const output = join(directory, "keep.mp4");
  const previous = Buffer.from("preserve this output");
  try {
    await writeFile(output, previous);
    await assert.rejects(renderVideo(short, output, {ffmpegPath: process.execPath}), /FFmpeg/);
    assert.deepEqual(await readFile(output), previous);
    const controller = new AbortController();
    controller.abort(new Error("test cancellation"));
    await assert.rejects(renderVideo(short, output, {signal: controller.signal}), /test cancellation/);
    assert.deepEqual(await readFile(output), previous);
    assert.deepEqual(await readdir(directory), ["keep.mp4"]);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("an abort during an active render kills the encoder and leaves no partial output", async () => {
  const fullShowcase = JSON.parse(await readFile(new URL("../examples/showcase.json", import.meta.url), "utf8"));
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-abort-"));
  const output = join(directory, "previous.mp4");
  const previous = Buffer.from("old valid media placeholder");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("mid-render cancellation")), 500);
  try {
    await writeFile(output, previous);
    await assert.rejects(renderVideo(fullShowcase, output, {signal: controller.signal}), /mid-render cancellation/);
    assert.deepEqual(await readFile(output), previous);
    assert.deepEqual(await readdir(directory), ["previous.mp4"]);
  } finally {
    clearTimeout(timer);
    await rm(directory, {recursive: true, force: true});
  }
});

test("missing FFmpeg fails preflight before creating the output directory", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-no-ffmpeg-"));
  const output = join(directory, "not-created", "video.mp4");
  try {
    await assert.rejects(renderVideo(short, output, {ffmpegPath: join(directory, "missing-ffmpeg.exe")}), /Could not start/);
    await assert.rejects(readFile(output));
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("a failed ffprobe preflight is reported and preserves existing output", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-no-ffprobe-"));
  const output = join(directory, "existing-video.mp4");
  const previous = Buffer.from("keep output on probe failure");
  const failingCommand = process.platform === "win32" ? join(process.env.SystemRoot, "System32", "where.exe") : "/usr/bin/false";
  try {
    await writeFile(output, previous);
    await assert.rejects(renderVideo(short, output, {ffprobePath: failingCommand}), /ffprobe preflight failed \(exit \d+\)/);
    assert.deepEqual(await readFile(output), previous);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("an abort before preflight starts without creating output", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-preflight-abort-"));
  const output = join(directory, "existing-video.mp4");
  const previous = Buffer.from("keep output on preflight abort");
  const controller = new AbortController();
  controller.abort(new Error("preflight cancelled"));
  try {
    await writeFile(output, previous);
    await assert.rejects(renderVideo(short, output, {signal: controller.signal}), /preflight cancelled/);
    assert.deepEqual(await readFile(output), previous);
    assert.deepEqual(await readdir(directory), ["existing-video.mp4"]);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("an abort during tool preflight terminates the child process", async () => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("preflight cancelled while probing")), 25);
  try {
    await assert.rejects(preflightTool(process.execPath, "FFmpeg", 5_000, controller.signal, ["-e", "setTimeout(()=>{},5000)"]), /preflight cancelled while probing/);
  } finally {
    clearTimeout(timer);
  }
});
