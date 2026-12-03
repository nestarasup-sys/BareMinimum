import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp, mkdir, readFile, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo, renderFrameSvg} from "./scenes.mjs";

const root = process.cwd();
const output = resolve("out/showcase.mp4");
const repeat = resolve("out/showcase-repeat.mp4");
const probe = resolve("out/showcase-probe.json");
const extracted = await mkdtemp(resolve(tmpdir(), "bareminimum-smoke-"));
await mkdir("out", {recursive: true});
try {
  await run("node", ["src/render/render.mjs", "examples/showcase.json", output]);
  await run("node", ["src/render/render.mjs", "examples/showcase.json", repeat]);
  await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height,r_frame_rate,pix_fmt,nb_frames:format=duration", "-of", "json", output], {stdoutFile: probe});
  const metadata = JSON.parse(await readFile(probe, "utf8"));
  const stream = metadata.streams?.[0];
  assert.equal(stream?.codec_name, "h264");
  assert.equal(stream?.width, 1080);
  assert.equal(stream?.height, 1920);
  assert.equal(stream?.r_frame_rate, "30/1");
  assert.equal(stream?.pix_fmt, "yuv420p");
  assert.ok(Math.abs(Number(metadata.format.duration) - 7) <= 1 / 30, `Unexpected duration: ${metadata.format.duration}`);
  assert.ok(Math.abs(Number(stream.nb_frames) - 210) <= 1, `Unexpected frame count: ${stream.nb_frames}`);

  const frameNumbers = [0, 30, 59, 60, 105, 149, 150, 180, 209];
  const selection = `select=${frameNumbers.map((frame) => `eq(n\\,${frame})`).join("+")}`;
  for (const [label, file] of [["first", output], ["repeat", repeat]]) {
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-vf", selection, "-vsync", "0", "-y", resolve(extracted, `${label}-%02d.png`)]);
  }
  for (let index = 1; index <= frameNumbers.length; index++) {
    const first = await sharp(resolve(extracted, `first-${String(index).padStart(2, "0")}.png`)).raw().toBuffer();
    const second = await sharp(resolve(extracted, `repeat-${String(index).padStart(2, "0")}.png`)).raw().toBuffer();
    assert.equal(first.length, second.length);
    assert.deepEqual(first, second, `Encoded frame ${frameNumbers[index - 1]} differs after a repeated render`);
  }
  console.log("Smoke passed: H.264/yuv420p, 1080x1920, 30fps, 210 frames (~7s); nine extracted frames repeat exactly.");
} finally {
  await rm(repeat, {force: true});
  await rm(probe, {force: true});
  await rm(extracted, {recursive: true, force: true});
}

function run(command, args, {stdoutFile} = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {cwd: root, windowsHide: true, stdio: ["ignore", stdoutFile ? "pipe" : "inherit", "inherit"]});
    const chunks = [];
    if (stdoutFile) child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.once("error", (error) => reject(new Error(`Could not start ${command}: ${error.message}`)));
    child.once("exit", async (code, signal) => {
      if (code !== 0) return reject(new Error(`${command} failed (${signal ?? `exit ${code}`})`));
      if (stdoutFile) await writeFile(stdoutFile, Buffer.concat(chunks));
      resolvePromise();
    });
  });
}
