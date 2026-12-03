import test from 'node:test';
import assert from 'node:assert/strict';
import {createMesh,visibleFaces,projectPoint,rotatePoint,SHAPES} from '../src/render/3d/mesh.mjs';
import {validateThreeDProps,renderThreeD} from '../src/render/3d/three-d.mjs';
const props={title:'Orbit & Form',shape:'cube',material:'cyan',turns:1};
test('meshes and perspective',()=>{
  for(const shape of SHAPES) {const mesh=createMesh(shape);for(const f of mesh.faces)for(const i of f)assert.ok(mesh.vertices[i]);for(let i=0;i<24;i++){const faces=visibleFaces(mesh,{yaw:i*.27,pitch:-.3});assert.ok(faces.length>0&&faces.length<mesh.faces.length);for(const f of faces){assert.ok(f.shade>=.24&&f.shade<=1.00001);assert.ok(f.points.flat().every(Number.isFinite));}}}
  assert.deepEqual(rotatePoint([1,2,3],0,0),[1,2,3]);assert.ok(projectPoint([1,0,2],6,4.5)[0]>projectPoint([1,0,0],6,4.5)[0]);assert.throws(()=>projectPoint([0,0,6],6,4.5));
});
test('strict input and deterministic frame SVG',()=>{validateThreeDProps(props);for(const bad of [{...props,title:'<script>'},{...props,title:'\ud800'},{...props,shape:'__proto__'},{...props,material:'url(x)'},{...props,turns:Infinity},{...props,extra:1}])assert.throws(()=>validateThreeDProps(bad));for(const [w,h] of [[720,1280],[1280,720],[720,720]]){const s={props,localFrame:0,durationInFrames:90};const a=renderThreeD(s,w,h);assert.equal(a,renderThreeD(s,w,h));assert.notEqual(a,renderThreeD({...s,localFrame:30},w,h));assert.match(a,/Orbit &amp; Form/);assert.doesNotMatch(renderThreeD({...s,durationInFrames:1},w,h,'light'),/NaN|Infinity/);}});
