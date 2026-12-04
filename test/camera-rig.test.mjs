import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCameraRig,sampleCameraRig} from '../src/render/3d/camera-rig.mjs';
const key=(at,azimuth,extra={})=>({at,azimuth,elevation:0,distance:8,fov:34,targetY:0,...extra});
const rig={keys:[key(0,0,{ease:'smooth'}),key(.5,180,{ease:'hold',distance:6}),key(1,360,{distance:10})],spinTurns:.5};
test('endpoints, unwrapped azimuth, easing and hold',()=>{
  validateCameraRig(rig);assert.equal(sampleCameraRig(rig,0).azimuth,0);assert.equal(sampleCameraRig(rig,.125).azimuth,28.125);assert.equal(sampleCameraRig(rig,.5).distance,6);assert.equal(sampleCameraRig(rig,.9).azimuth,180);assert.equal(sampleCameraRig(rig,1).azimuth,360);assert.equal(sampleCameraRig(rig,1).objectYaw,Math.PI);
});
test('camera radius, look target and reproducibility at five and supported fps',()=>{
  const r={keys:[key(0,-120,{elevation:-30,targetY:-.5}),key(1,400,{elevation:40,targetY:.7,distance:4,fov:20})]};validateCameraRig(r);
  for(const fps of [5,24,25,30,50,60])for(let f=0;f<fps*3;f++){const p=f/(fps*3-1);const x=sampleCameraRig(r,p);assert.deepEqual(x,sampleCameraRig(r,p));assert.ok(Math.abs(Math.hypot(...x.position.map((v,i)=>v-x.target[i]))-x.distance)<1e-10);assert.ok(x.position.every(Number.isFinite));}
});
test('reject unknown fields, invalid key range, duplicate times and invalid progress',()=>{
  for(const bad of [{keys:[]},{keys:[key(.1,0),key(1,0)]},{keys:[key(0,0),key(0,0),key(1,0)]},{keys:[key(0,0),key(1,0,{fov:0})]},{keys:[key(0,0),key(1,0,{distance:Infinity})]},{keys:[key(0,0),key(1,0,{ease:'eval'})]},{...rig,script:'code'},{...rig,spinTurns:4}])assert.throws(()=>validateCameraRig(bad));
  for(const p of [-1,1.01,NaN])assert.throws(()=>sampleCameraRig(rig,p));
});
