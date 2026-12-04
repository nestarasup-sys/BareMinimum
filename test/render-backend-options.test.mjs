import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRenderArgs} from '../src/render/budget.mjs';

test('WebGL device selection is explicit and cannot silently alter CPU/default mode',()=>{
  assert.equal(parseRenderArgs(['--backend=webgl']).options.webglDevice,undefined);
  assert.equal(parseRenderArgs(['--backend=webgl','--webgl-device=software']).options.webglDevice,'software');
  assert.equal(parseRenderArgs(['--backend=webgl','--webgl-device=hardware']).options.webglDevice,'hardware');
  assert.throws(()=>parseRenderArgs(['--backend=cpu','--webgl-device=hardware']),/requires --backend=webgl/);
  assert.throws(()=>parseRenderArgs(['--backend=webgl','--webgl-device=gpu']),/webglDevice must be/);
  assert.throws(()=>parseRenderArgs(['--backend=webgl','--webgl-device=hardware','--webgl-device=hardware']),/Duplicate render option/);
});
