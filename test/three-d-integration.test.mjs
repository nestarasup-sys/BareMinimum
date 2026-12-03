import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
import {readFile} from 'node:fs/promises';
const spec=JSON.parse(await readFile(new URL('../examples/three-d.json',import.meta.url),'utf8'));
test('3D scene dispatch, timeline and theme',()=>{
  const plan=prepareVideo(spec);
  assert.equal(plan.durationInFrames,180);
  for(const frame of [0,15,59,60,75,119,120,135,179]) {
    const svg=renderFrameSvg(plan,frame);
    assert.match(svg,/<polygon /);
    assert.doesNotMatch(svg,/NaN|Infinity/);
    assert.equal(svg,renderFrameSvg(plan,frame));
  }
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,15));
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(prepareVideo({...spec,theme:'light'}),0));
  assert.throws(()=>prepareVideo({...spec,scenes:[{...spec.scenes[0],props:{...spec.scenes[0].props,turns:4}}]}),/turns/);
});
