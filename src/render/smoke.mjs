import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo} from "./scenes.mjs";
import {sampleFrames} from "./qa.mjs";
import {renderVideo} from "./pipeline.mjs";

const manifestPath = resolve(process.argv[2] ?? "examples/showcase.json");
if (process.argv.length > 3) throw new Error("Usage: node src/render/smoke.mjs [manifest.json]");
const spec = JSON.parse(await readFile(manifestPath, "utf8"));
const plan = prepareVideo(spec);
const frames = sampleFrames(plan, 24);
const directory = await mkdtemp(join(tmpdir(), "bareminimum-smoke-"));
const firstPath = join(directory, "first render.mp4");
const secondPath = join(directory, "second render.mp4");

try {
  const first = await renderVideo(spec, firstPath);
  const second = await renderVideo(spec, secondPath);
  for (const file of [firstPath, secondPath]) {
    const pattern = join(directory, `${file === firstPath ? "first" : "second"}-%03d.png`);
    const selection = `select=${frames.map((frame) => `eq(n\\,${frame})`).join("+")}`;
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-vf", selection, "-vsync", "0", "-y", pattern]);
  }
  for (let index = 1; index <= frames.length; index++) {
    const firstPixels = await sharp(join(directory, `first-${String(index).padStart(3, "0")}.png`)).raw().toBuffer();
    const secondPixels = await sharp(join(directory, `second-${String(index).padStart(3, "0")}.png`)).raw().toBuffer();
    assert.equal(firstPixels.length, secondPixels.length);
    assert.deepEqual(firstPixels, secondPixels, `Decoded frame ${frames[index - 1]} changed across repeated renders`);
  }
  console.log(`Smoke passed: ${first.metadata.codec}/${first.metadata.pixelFormat}, ${first.metadata.width}x${first.metadata.height}, ${first.metadata.fps}fps, ${first.metadata.frames} frames, ${first.metadata.duration.toFixed(3)}s; ${frames.length} arbitrary timeline samples identical.`);
  console.log(`Render times ${first.elapsedMs}ms / ${second.elapsedMs}ms; peak Node RSS ${Math.max(first.peakRssBytes, second.peakRssBytes)} bytes.`);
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
