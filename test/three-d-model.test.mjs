import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
import {validateGeometry,validateObjectMaterial,validateThreeDLook,validateThreeDObjects} from '../src/render/3d/scene-model.mjs';
import {threeD} from '../src/creative/sdk.mjs';
import {diagnoseProject} from '../src/production/diagnostics.mjs';

const camera={keys:[{at:0,azimuth:0,elevation:8,distance:8,fov:34,targetY:0},{at:1,azimuth:90,elevation:18,distance:6,fov:40,targetY:.2}]};
const mat={color:'#d4a843',metalness:.7,roughness:.24,clearcoat:.65};
const object=(id,geometry,extra={})=>threeD.object(id,geometry,mat,extra);
const spec=objects=>({version:1,width:320,height:240,fps:24,scenes:[{id:'scene',kind:'three-d',durationInFrames:24,props:{title:'Scene',objects,cameraRig:camera}}]});

test('closed reusable geometries validate parameters and triangle estimates',()=>{
  assert.deepEqual(validateGeometry(threeD.geometry.box({width:2})),{type:'box',width:2,height:1,depth:1});
  assert.equal(validateThreeDObjects([object('base',threeD.geometry.torus({radialSegments:8,tubularSegments:24}))]).triangles,384);
  for(const geometry of [{type:'sphere',widthSegments:999},{type:'torus',tube:2},{type:'box',shader:'void main(){}'},{type:'model',url:'https://x'}])assert.throws(()=>validateGeometry(geometry));
  assert.throws(()=>validateObjectMaterial({color:'red'}));assert.throws(()=>validateObjectMaterial({color:'#ffffff',css:'filter:blur(3px)'}));
});

test('parenting is ordered, identifiers unique, transforms bounded, aggregate mesh budget enforced',()=>{
  const parent=object('root',threeD.geometry.box());
  const child=object('ring',threeD.geometry.torus(),{parentId:'root',position:[0,1,0]});
  assert.deepEqual(validateThreeDObjects([parent,child]),{meshes:2,triangles:1164});
  assert.throws(()=>validateThreeDObjects([child,parent]),/earlier object/);
  assert.throws(()=>validateThreeDObjects([parent,{...parent}]),/unique safe/);
  assert.throws(()=>validateThreeDObjects([object('bad',threeD.geometry.box(),{scale:[0,1,1]})]),/scale/);
  assert.throws(()=>validateThreeDObjects(Array.from({length:33},(_,i)=>object('m'+i,threeD.geometry.box()))),/1-32/);
  const deep=[];for(let i=0;i<9;i++)deep.push(object('d'+i,threeD.geometry.box(),i?{parentId:'d'+(i-1)}:{}));assert.throws(()=>validateThreeDObjects(deep),/parenting depth/);
  assert.throws(()=>prepareVideo({version:1,width:320,height:240,fps:24,scenes:Array.from({length:17},(_,i)=>({id:'s'+i,kind:'three-d',durationInFrames:1,props:{title:'scene',objects:Array.from({length:32},(_,j)=>object('m'+j,threeD.geometry.box())),cameraRig:camera}}))}),/512 custom 3D mesh/);
  const rings=Array.from({length:19},(_,i)=>object('r'+i,threeD.geometry.torus({radialSegments:12,tubularSegments:64})));
  assert.throws(()=>prepareVideo({version:1,width:320,height:240,fps:24,scenes:Array.from({length:9},(_,i)=>({id:'t'+i,kind:'three-d',durationInFrames:1,props:{title:'scene',objects:rings,cameraRig:camera}}))}),/250000 custom 3D triangle/);
});

test('bounded scene lighting, exposure, background and post controls validate',()=>{
  validateThreeDLook({background:'#182238',exposure:1.2,vignette:.22,ground:true,ambient:{color:'#ffffff',intensity:.8},key:{color:'#fff0d9',intensity:3,position:[-4,7,5],castShadow:true}});
  for(const look of [{vignette:.8},{background:'url(https://x)'},{key:{color:'#ffffff',intensity:3,position:[1,2,3],castShadow:'yes'}},{css:'filter:blur(3px)'}])assert.throws(()=>validateThreeDLook(look));
});

test('CPU fallback and preflight report custom compositions as explicitly WebGL-only',async()=>{
  const manifest=spec([object('hero',threeD.geometry.dodecahedron({detail:1}))]);
  const report=await diagnoseProject(manifest,{backend:'cpu'});
  assert.equal(report.environment.backend.requiresWebGL,true);assert.equal(report.environment.backend.ok,false);assert.match(report.environment.backend.error,/requires --backend=webgl/);
  assert.throws(()=>renderFrameSvg(prepareVideo(manifest),0),/requires the explicit WebGL backend/);
});
