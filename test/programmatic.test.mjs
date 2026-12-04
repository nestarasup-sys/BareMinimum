import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMotion} from '../src/creative/programmatic.mjs';
import {interpolateTrack} from '../src/creative/composition.mjs';
const linear=interpolateTrack;
test('exact linear motion and constants, including single frame',()=>{
  let calls=0;const r=sampleMotion(11,({progress})=>{calls++;return {x:progress,opacity:1};});
  assert.equal(calls,11);assert.equal(r.tracks.x.length,2);assert.equal(r.tracks.opacity.length,1);assert.deepEqual(sampleMotion(1,({progress})=>({x:progress})).tracks.x,[{frame:0,value:0}]);
});
test('curved trajectory respects error at every frame and is repeatable',()=>{
  const f=({progress})=>({x:.5+.35*Math.cos(progress*Math.PI*2),y:.5+.2*Math.sin(progress*Math.PI*2),rotation:progress*360});
  const r=sampleMotion(180,f);assert.deepEqual(r,sampleMotion(180,f));
  for(const [property,keys] of Object.entries(r.tracks)){assert.ok(keys.length<=64);assert.equal(keys[0].frame,0);assert.equal(keys.at(-1).frame,179);for(let frame=0;frame<180;frame++){const original=f({progress:frame/179})[property];assert.ok(Math.abs(linear(keys,frame)-original)<=r.stats[property].tolerance+1e-12);}}
});
test('strict limits, property consistency and impossible tolerance',()=>{
  assert.throws(()=>sampleMotion(0,()=>({x:0})));assert.throws(()=>sampleMotion(3601,()=>({x:0})));assert.throws(()=>sampleMotion(2,'code'));assert.throws(()=>sampleMotion(2,()=>({x:Infinity})));assert.throws(()=>sampleMotion(2,()=>({x:3})));assert.throws(()=>sampleMotion(2,()=>({url:0})));assert.throws(()=>sampleMotion(2,({frame})=>frame?{x:0}:{y:0}));assert.throws(()=>sampleMotion(2,()=>({x:0}),{tolerances:{y:.1}}));assert.throws(()=>sampleMotion(100,({frame})=>({x:frame%2}),{tolerances:{x:0},maxKeys:5}),/requires more/);assert.throws(()=>sampleMotion(2,({frame})=>({x:frame}),{maxKeys:1}),/at least two/);
});
test('curves remain within declared tolerances at each supported project frame rate',()=>{
 for(const fps of [24,25,30,50,60]){
  const frames=fps*2,curve=({progress})=>({x:.5+.3*Math.sin(progress*Math.PI*2),y:.5+.2*Math.cos(progress*Math.PI*4)});
  const result=sampleMotion(frames,curve,{tolerances:{x:.0015,y:.0015}});
  assert.deepEqual(result,sampleMotion(frames,curve,{tolerances:{x:.0015,y:.0015}}));
  for(const [property,keys]of Object.entries(result.tracks))for(let frame=0;frame<frames;frame++)assert.ok(Math.abs(linear(keys,frame)-curve({progress:frame/(frames-1)})[property])<=.0015+1e-12,`fps=${fps} ${property} frame=${frame}`);
 }
});
