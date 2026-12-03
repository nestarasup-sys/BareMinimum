import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
const spec=JSON.parse(await readFile(new URL('../examples/creative.json',import.meta.url),'utf8'));
test('composition kind integrates with the shared timeline and frame renderer',()=>{
  const plan=prepareVideo(spec);
  assert.equal(plan.durationInFrames,180);
  assert.match(renderFrameSvg(plan,0),/#10121b/);
  assert.match(renderFrameSvg(plan,90),/#e9e8df/);
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,30));
  assert.equal(renderFrameSvg(plan,30),renderFrameSvg(plan,30));
  assert.throws(()=>prepareVideo({...spec,scenes:[{...spec.scenes[0],props:{...spec.scenes[0].props,background:'url(x)'}}]}),/#RRGGBB/);
});
