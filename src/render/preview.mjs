import {mkdir, readFile} from "node:fs/promises";
import {resolve} from "node:path";
import sharp from "sharp";
import {prepareVideo, renderFrameSvg} from "./scenes.mjs";
import {captionAtFrame,captionSvg} from "../audio/captions.mjs";
import {sampleFrames} from "./qa.mjs";
import {prepareVisualResources,getVisualResources,validateVisualResourceBudget} from "./visual-resources.mjs";
import {validateRenderBudget} from "./budget.mjs";

const positional=[],options={};
for(const arg of process.argv.slice(2)){
  if(!arg.startsWith("--"))positional.push(arg);
  else if(arg.startsWith("--asset-root=")&&arg.length>13&&!Object.hasOwn(options,"assetRoot"))options.assetRoot=arg.slice(13);
  else throw new TypeError("Unknown or duplicate preview option: "+arg);
}
if(positional.length>2)throw new TypeError("Usage: preview [manifest.json] [output.png] [--asset-root=DIR]");
const manifestPath = resolve(positional[0] ?? "examples/showcase.json");
const validated=prepareVideo(JSON.parse(await readFile(manifestPath,"utf8")));
const budget=validateRenderBudget(validated);
const plan=await prepareVisualResources(validated,options);
validateVisualResourceBudget(budget,getVisualResources(plan).stats);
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

const output = resolve(positional[1] ?? "out/showcase-preview.png");
await mkdir(resolve(output, ".."), {recursive: true});
await sharp({create: {width: columns * tileWidth, height: rows * (tileHeight + labelHeight), channels: 3, background: "#0f172a"}}).composite(composites).png().toFile(output);
console.log(`CPU preview frames ${frames.join(", ")} saved to ${output}; WebGL output is not represented.`);
