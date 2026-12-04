import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo} from "./scenes.mjs";
import {compareDecodedFrames,sampleFrames} from "./qa.mjs";
import {renderVideo} from "./pipeline.mjs";

const manifestPath = resolve(process.argv[2] ?? "examples/showcase.json");
const options={};for(const arg of process.argv.slice(3))if(arg.startsWith("--asset-root=")&&arg.length>13&&!Object.hasOwn(options,"assetRoot"))options.assetRoot=arg.slice(13);else throw new Error("Usage: node src/render/smoke.mjs [manifest.json] [--asset-root=DIR]");
const spec = JSON.parse(await readFile(manifestPath, "utf8"));
const plan = prepareVideo(spec);
const frames = sampleFrames(plan, 24);
const directory = await mkdtemp(join(tmpdir(), "bareminimum-smoke-"));
const firstPath = join(directory, "first render.mp4");
const secondPath = join(directory, "second render.mp4");

try {
  const first = await renderVideo(spec, firstPath,options);
  const second = await renderVideo(spec, secondPath,options);
  for (const file of [firstPath, secondPath]) {
    const pattern = join(directory, `${file === firstPath ? "first" : "second"}-%03d.png`);
    const selection = `select=${frames.map((frame) => `eq(n\\,${frame})`).join("+")}`;
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-vf", selection, "-vsync", "0", "-y", pattern]);
  }
  let maxFrameMae=0,maxFrameDelta=0;
  for (let index = 1; index <= frames.length; index++) {
    const firstPixels = await sharp(join(directory, `first-${String(index).padStart(3, "0")}.png`)).raw().toBuffer();
    const secondPixels = await sharp(join(directory, `second-${String(index).padStart(3, "0")}.png`)).raw().toBuffer();
    const comparison=compareDecodedFrames(firstPixels,secondPixels);
    maxFrameMae=Math.max(maxFrameMae,comparison.meanAbsoluteError);maxFrameDelta=Math.max(maxFrameDelta,comparison.maxAbsoluteError);
    assert.ok(comparison.meanAbsoluteError<=2&&comparison.maxAbsoluteError<=8,`Decoded frame ${frames[index - 1]} exceeded repeat-render tolerance: ${JSON.stringify(comparison)} (mean <=2, max <=8 RGB levels)`);
  }
  let audioSummary = "";
  if (spec.audio !== undefined) {
    assert.ok(first.audio && second.audio, "Requested audio must be present in both smoke renders");
    if(spec.captions!==undefined) for (const result of [first,second]) {
      const srt = await readFile(result.captions.srt,"utf8"), vtt = await readFile(result.captions.vtt,"utf8");
      assert.match(srt,/ --> /); assert.match(vtt,/^WEBVTT/m);
    }
    const firstPcm=join(directory,"first-audio.pcm"), secondPcm=join(directory,"second-audio.pcm");
    await run("ffmpeg",["-hide_banner","-loglevel","error","-i",firstPath,"-map","0:a:0","-ac","1","-ar","48000","-f","s16le","-y",firstPcm]);
    await run("ffmpeg",["-hide_banner","-loglevel","error","-i",secondPath,"-map","0:a:0","-ac","1","-ar","48000","-f","s16le","-y",secondPcm]);
    const a=await readFile(firstPcm), b=await readFile(secondPcm);
    assert.equal(a.length,b.length); assert.ok(a.length>0 && a.length%2===0);
    let sum=0, peak=0, maxDelta=0, diffSq=0;
    for(let i=0;i<a.length;i+=2){const x=a.readInt16LE(i),y=b.readInt16LE(i),d=x-y;sum+=x*x;diffSq+=d*d;peak=Math.max(peak,Math.abs(x));maxDelta=Math.max(maxDelta,Math.abs(d));}
    const rms=Math.sqrt(sum/(a.length/2))/32768, diffRms=Math.sqrt(diffSq/(a.length/2))/32768;
    assert.ok(rms>0,"Decoded audio must contain a non-silent signal");
    assert.ok(peak<=31_129,"Decoded audio peak must stay within 0.95 full scale");
    assert.ok(diffRms<=0.01 && maxDelta<=2048,"Repeated decoded audio exceeds normalized RMS 0.01 / 2048-sample peak tolerance");
    audioSummary=`; AAC 48 kHz mono ${first.audio.duration.toFixed(3)}s; decoded RMS ${rms.toFixed(4)}, peak ${peak}, repeat diff RMS ${diffRms.toFixed(5)} (limit 0.01 full scale), max ${maxDelta} (limit 2048); mux ${first.timings.audioMuxMs}/${second.timings.audioMuxMs}ms${spec.captions!==undefined?"; SRT/VTT present":""}`;
  }
  console.log(`Smoke passed: ${first.metadata.codec}/${first.metadata.pixelFormat}, ${first.metadata.width}x${first.metadata.height}, ${first.metadata.fps}fps, ${first.metadata.frames} frames, ${first.metadata.duration.toFixed(3)}s; ${frames.length} arbitrary timeline samples within lossy decode tolerance (max mean ${maxFrameMae.toFixed(4)}, max channel delta ${maxFrameDelta}/8 RGB levels).`);
  if(audioSummary) console.log(`Audio QA passed${audioSummary}.`);
  console.log(`Render times ${first.elapsedMs}ms / ${second.elapsedMs}ms; peak Node RSS ${Math.max(first.peakRssBytes, second.peakRssBytes)} bytes; temporary artifacts ${first.temporaryBytes}/${second.temporaryBytes} bytes; limits ${JSON.stringify(first.limits)}.`);
  console.log(`Visual preparation ${first.timings.visualPrepareMs}/${second.timings.visualPrepareMs}ms; resources ${JSON.stringify(first.visualResources)}.`);
} finally {
  await rm(directory, {recursive: true, force: true});
}

function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    let child;
    try { child = spawn(command, args, {windowsHide: true, stdio: ["ignore", "ignore", "pipe"]}); }
    catch (error) { reject(new Error(`Could not start ${command}: ${error.message}`)); return; }
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => { if (stderr.length < 16_000) stderr += chunk; });
    child.once("error", (error) => reject(new Error(`Could not start ${command}: ${error.message}`)));
    child.once("close", (code, signal) => code === 0 ? resolvePromise() : reject(new Error(`${command} failed (${signal ?? `exit ${code}`}): ${stderr.trim()}`)));
  });
}
