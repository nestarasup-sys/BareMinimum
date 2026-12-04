import test from 'node:test';
import assert from 'node:assert/strict';
import {validateThreeDProps,renderThreeD} from '../src/render/3d/three-d.mjs';
const key=(at,azimuth,extra={})=>({at,azimuth,elevation:8,distance:10,fov:40,targetY:0,...extra});
const props={title:'CAMERA / STUDY',shape:'cube',material:'gold',cameraRig:{keys:[key(0,-35,{ease:'smooth'}),key(.5,15,{distance:7,elevation:30,targetY:.3}),key(1,70,{fov:34})]}};
test('camera rig drives CPU preview with finite deterministic geometry',()=>{
  for(const shape of ['cube','octahedron','prism'])for(const [width,height] of [[720,1280],[1280,720],[720,720]]){
    const scene={props:{...props,shape},durationInFrames:90,localFrame:0};validateThreeDProps(scene.props);
    const first=renderThreeD(scene,width,height);assert.match(first,/<polygon /);assert.notEqual(first,renderThreeD({...scene,localFrame:89},width,height));
    for(let localFrame=0;localFrame<90;localFrame++){const s={...scene,localFrame};const a=renderThreeD(s,width,height);assert.doesNotMatch(a,/NaN|Infinity/);assert.equal(a,renderThreeD(s,width,height));}
    assert.equal(first,renderThreeD({...scene,durationInFrames:1},width,height));
  }
});
test('legacy modes remain valid and mixed camera modes are rejected',()=>{
  const {cameraRig,...legacy}=props;validateThreeDProps({...legacy,turns:1,camera:'orbit'});assert.throws(()=>validateThreeDProps({...props,turns:1}),/cannot be combined/);assert.throws(()=>validateThreeDProps({...props,camera:'hero'}),/cannot be combined/);assert.throws(()=>validateThreeDProps(legacy),/turns/);
});
