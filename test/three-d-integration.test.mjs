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
  assert.notEqual(renderFrameSvg(plan,15),renderFrameSvg(plan,45));
  assert.notEqual(renderFrameSvg(plan,75),renderFrameSvg(plan,105));
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(prepareVideo({...spec,theme:'light'}),0));
  assert.throws(()=>prepareVideo({...spec,scenes:[{...spec.scenes[0],props:{...spec.scenes[0].props,turns:4}}]}),/turns/);
});

test('3D props validate camera presets, Unicode, shapes and material presets',()=>{
  const base=spec.scenes[0];
  for(const camera of ['hero','orbit']) assert.doesNotThrow(()=>prepareVideo({...spec,scenes:[{...base,props:{...base.props,camera}}]}));
  assert.throws(()=>prepareVideo({...spec,scenes:[{...base,props:{...base.props,camera:'unknown'}}]}),/camera/);
  assert.throws(()=>prepareVideo({...spec,scenes:[{...base,props:{...base.props,material:'url(https://example.test)'}}]}),/Unsupported/);
  assert.throws(()=>prepareVideo({...spec,scenes:[{...base,props:{...base.props,title:'bad\ud800'}}]}),/surrogate/);
  const planHero=prepareVideo({...spec,scenes:[{...base,props:{...base.props,camera:'hero'}}]});
  const planOrbit=prepareVideo({...spec,scenes:[{...base,props:{...base.props,camera:'orbit'}}]});
  assert.notEqual(renderFrameSvg(planHero,12),renderFrameSvg(planOrbit,12));
});

test('3D procedural frame is finite across aspect ratios, frame rates and one-frame scenes',()=>{
  for(const [width,height] of [[720,1280],[1280,720],[720,720]]) for(const fps of [24,30,60]) {
    const one={...spec,width,height,fps,scenes:[{...spec.scenes[0],durationInFrames:1}]};
    assert.doesNotMatch(renderFrameSvg(prepareVideo(one),0),/NaN|Infinity/);
    const plan=prepareVideo({...spec,width,height,fps});
    assert.doesNotMatch(renderFrameSvg(plan,Math.floor(plan.timeline[0].durationInFrames*.25)),/NaN|Infinity/);
  }
});
