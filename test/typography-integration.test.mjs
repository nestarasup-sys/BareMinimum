import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {prepareVideo,renderFrameSvg} from "../src/render/scenes.mjs";
const spec=JSON.parse(await readFile(new URL("../examples/typography-editorial.json",import.meta.url),"utf8"));
test("styled text integrates without changing legacy text",()=>{
  const plan=prepareVideo(spec);
  assert.equal(plan.durationInFrames,180);
  assert.match(renderFrameSvg(plan,40),/font-family="serif"/);
  assert.match(renderFrameSvg(plan,120),/font-family="sans-serif"/);
  assert.match(renderFrameSvg(plan,40),/<tspan /);
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,40));
  assert.equal(renderFrameSvg(plan,40),renderFrameSvg(plan,40));
  const legacy=structuredClone(spec);delete legacy.scenes[0].props.layers[3].typography;
  assert.match(renderFrameSvg(prepareVideo(legacy),40),/font-family="Arial,sans-serif"/);
  const invalid=structuredClone(spec);invalid.scenes[0].props.layers[0].typography={};
  assert.throws(()=>prepareVideo(invalid),/Invalid layer/);
});
