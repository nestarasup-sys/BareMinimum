import {mkdir, readFile} from "node:fs/promises";
import {resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo, renderFrameSvg} from "./scenes.mjs";
import {captionAtFrame,captionSvg} from "../audio/captions.mjs";
import {sampleFrames} from "./qa.mjs";

const manifestPath = resolve(process.argv[2] ?? "examples/showcase.json");
const plan = prepareVideo(JSON.parse(await readFile(manifestPath, "utf8")));
const frames = sampleFrames(plan);
const tileWidth = 270;
const tileHeight = Math.max(1, Math.min(480, Math.round(tileWidth * plan.height / plan.width)));
const labelHeight = 34;
const columns = 3;
const rows = Math.ceil(frames.length / columns);
const composites = [];

for (let index = 0; index < frames.length; index++) {
  const frame = frames[index];
  const caption=captionSvg(captionAtFrame(plan.captions,frame),plan.width,plan.height);
  const source=caption?await sharp(Buffer.from(renderFrameSvg(plan,frame))).composite([{input:caption}]).png().toBuffer():Buffer.from(renderFrameSvg(plan,frame));
  const image = await sharp(source).resize(tileWidth, tileHeight, {fit: "contain", background: "#0f172a"}).png().toBuffer();
  const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tileWidth}" height="${labelHeight}"><rect width="100%" height="100%" fill="#0f172a"/><text x="12" y="23" fill="#f8fafc" font-family="Arial,sans-serif" font-size="16">Frame ${frame}</text></svg>`);
  composites.push({input: image, left: (index % columns) * tileWidth, top: Math.floor(index / columns) * (tileHeight + labelHeight)});
  composites.push({input: label, left: (index % columns) * tileWidth, top: Math.floor(index / columns) * (tileHeight + labelHeight) + tileHeight});
}

const output = resolve(process.argv[3] ?? "out/showcase-preview.png");
await mkdir(resolve(output, ".."), {recursive: true});
await sharp({create: {width: columns * tileWidth, height: rows * (tileHeight + labelHeight), channels: 3, background: "#0f172a"}}).composite(composites).png().toFile(output);
console.log(`CPU preview frames ${frames.join(", ")} saved to ${output}; WebGL output is not represented.`);
