import test from "node:test";
import assert from "node:assert/strict";
import {layers,motion,sequence,stagger,text,threeD,transitionIn} from "../src/creative/sdk.mjs";
import {validateComposition} from "../src/creative/composition.mjs";
import {validateThreeDObjects} from "../src/render/3d/scene-model.mjs";

test("trusted SDK builds closed manifest data and deterministic schedule helpers",()=>{
 const k0=motion.key(0,0,"ease-out"),k1=motion.key(12,1);
 const props={background:"#10121b",layers:[layers.rect("panel","#ffffff",.5,.2),layers.text("label","#10121b","Seguro & claro",.08,{tracks:{opacity:motion.track(k0,k1)}})]};
 validateComposition(props,24);
 assert.deepEqual(stagger(3,5),[0,5,10]);
 assert.deepEqual(sequence([3,4]).map(x=>x.startFrame),[0,3]);
 assert.deepEqual(transitionIn("wipe",8),{type:"wipe",durationInFrames:8});
 assert.throws(()=>motion.key(-1,0));
});

test("procedural orbit is deterministic at endpoints and validates its domain",()=>{
 const orbit=motion.orbit({centerX:.5,centerY:.5,radiusX:.2,radiusY:.1,turns:1});
 assert.deepEqual(orbit({progress:0}),orbit({progress:1}));assert.deepEqual(orbit({progress:0}),{x:.7,y:.5});
 assert.throws(()=>motion.orbit({turns:Infinity}),/orbit parameters/);assert.throws(()=>orbit({progress:1.1}),/progress/);
});

test("staggerReveal keeps Unicode grapheme clusters whole and returns valid composition layers",()=>{
 const graphemes=text.staggerReveal("A👩‍🚀é",{durationInFrames:30,mode:"grapheme",size:.08});
 assert.equal(graphemes.length,3);assert.equal(graphemes[1].text,"👩‍🚀");assert.equal(graphemes[2].text,"é");
 const words=text.staggerReveal("Olá, mundo! amanhã.",{durationInFrames:30,mode:"word",locale:"pt-BR"});
 assert.deepEqual(words.map(layer=>layer.text),["Olá,","mundo!","amanhã."]);assert.equal(words[1].tracks.opacity[0].frame,4);validateComposition({background:"#10121b",layers:words},30);
 assert.throws(()=>text.staggerReveal("abc",{durationInFrames:0}));assert.throws(()=>text.staggerReveal("abc",{durationInFrames:10,idPrefix:"Bad"}));
 assert.throws(()=>text.staggerReveal("many more words",{durationInFrames:3,mode:"word",stepFrames:2}),/cannot accommodate/);assert.throws(()=>text.staggerReveal("large",{durationInFrames:10,size:.3}));
});

test("trusted 3D SDK builders return closed serializable geometry and parent data",()=>{
 const shape=threeD.geometry.torus({radius:1.2,tube:.08});
 const material=threeD.material({color:"#55c7d8",metalness:.6,roughness:.25});
 const object=threeD.object("ring",shape,material,{parentId:"root",position:[0,1,0],rotation:[1.57,0,0]});
 assert.deepEqual(object,{id:"ring",geometry:{type:"torus",radius:1.2,tube:.08},material:{color:"#55c7d8",metalness:.6,roughness:.25},parentId:"root",position:[0,1,0],rotation:[1.57,0,0]});
 assert.doesNotThrow(()=>JSON.parse(JSON.stringify(object)));
 assert.throws(()=>validateThreeDObjects([threeD.object("bad",shape,material,{scale:[0,1,1]})]),/scale/);
});
