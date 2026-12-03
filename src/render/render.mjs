import {spawn} from "node:child_process";
import {mkdir, mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo, renderFrameSvg} from "./scenes.mjs";

const root = process.cwd();
const manifestPath = resolve(process.argv[2] ?? "examples/showcase.json");
const outputPath = resolve(process.argv[3] ?? "out/showcase.mp4");
const spec = JSON.parse(await readFile(manifestPath, "utf8"));
const plan = prepareVideo(spec);
const frameDir = await mkdtemp(join(tmpdir(), "bareminimum-frames-"));
const outputDir = resolve(outputPath, "..");
await mkdir(outputDir, {recursive: true});

try {
  let nextFrame = 0;
  const worker = async () => {
    while (nextFrame < plan.durationInFrames) {
      const frame = nextFrame++;
      const filename = join(frameDir, `frame-${String(frame).padStart(6, "0")}.png`);
      await sharp(Buffer.from(renderFrameSvg(plan, frame))).png({compressionLevel: 1, effort: 1}).toFile(filename);
    }
  };
  await Promise.all(Array.from({length: Math.min(4, plan.durationInFrames)}, worker));
  await run("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-framerate", String(plan.fps), "-i", join(frameDir, "frame-%06d.png"),
    "-frames:v", String(plan.durationInFrames), "-an",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    outputPath,
  ]);
  console.log(`Rendered ${plan.width}x${plan.height} ${plan.fps}fps, ${plan.durationInFrames} frames to ${outputPath}`);
} finally {
  await rm(frameDir, {recursive: true, force: true});
}

function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {cwd: root, stdio: "inherit", windowsHide: true});
    child.once("error", (error) => reject(new Error(`Could not start ${command}: ${error.message}`)));
    child.once("exit", (code, signal) => code === 0 ? resolvePromise() : reject(new Error(`${command} failed (${signal ?? `exit ${code}`})`)));
  });
}
