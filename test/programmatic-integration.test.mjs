import test from "node:test";
import assert from "node:assert/strict";
import {buildProgrammaticDemo} from "../examples/programmatic-orbit.mjs";
import {prepareVideo,renderFrameSvg} from "../src/render/scenes.mjs";
import {sampleMotion} from "../src/creative/sdk.mjs";
test("programmatic motion builds normal v1 composition, without runtime callbacks",()=>{
  assert.equal(typeof sampleMotion,"function");
  const {manifest,sampling}=buildProgrammaticDemo();
  assert.deepEqual({manifest,sampling},buildProgrammaticDemo());
  const plan=prepareVideo(JSON.parse(JSON.stringify(manifest)));
  assert.equal(plan.durationInFrames,180);
  assert.equal(plan.timeline[0].props.layers.length,23);
  assert.equal(sampling.reduce((n,s)=>n+s.x.keyframes+s.y.keyframes,0),650);
  assert.ok(sampling.every(s=>s.x.maxError<=.0015&&s.y.maxError<=.0015));
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,35));
  assert.doesNotMatch(renderFrameSvg(plan,35),/NaN|Infinity/);
});
