import test from "node:test";
import assert from "node:assert/strict";
import {validateExtraProps,renderExtraScene} from "../src/render/extra-scenes.mjs";
import {compareDecodedFrames,sampleFrames} from "../src/render/qa.mjs";
import {prepareVideo,renderFrameSvg} from "../src/render/scenes.mjs";
const product={name:"Orbit",headline:"Um conceito & infinitas ideias",features:["Design", "Controle"]};
const education={title:"Ciclo da água",steps:[{label:"Evaporação",detail:"A água aquece"},{label:"Condensação",detail:"O vapor forma nuvens"},{label:"Precipitação",detail:"A água retorna"}]};
test("extra scenes validate and escape user text",()=>{
  validateExtraProps("product",product); validateExtraProps("education",education);
  for(const [kind,props] of [["product",{...product,features:[]}],["product",{...product,name:"<script>"}],["product",{...product,headline:"../secret"}],["education",{...education,steps:[null,null]}],["education",{...education,steps:[{label:"a",detail:"b",src:"x"},{label:"a",detail:"b"}]}]]) assert.throws(()=>validateExtraProps(kind,props));
  const svg=renderExtraScene({kind:"product",props:product,localFrame:0,durationInFrames:60},720,1280);
  assert.match(svg,/&amp;/); assert.doesNotMatch(svg,/<script/);
});
test("extra scenes move deterministically and tolerate one frame and varied aspect ratios",()=>{
  for(const [kind,props] of [["product",product],["education",education]]) for(const [width,height] of [[720,1280],[1280,720],[720,720]]) {
    const scene={kind,props,durationInFrames:60,localFrame:0};
    const first=renderExtraScene(scene,width,height), last=renderExtraScene({...scene,localFrame:59},width,height);
    assert.notEqual(first,last); assert.equal(first,renderExtraScene(scene,width,height));
    assert.doesNotMatch(renderExtraScene({...scene,durationInFrames:1},width,height),/NaN|Infinity/);
  }
});
test("QA samples boundaries and midpoint of arbitrary scenes, deduplicates and caps",()=>{
  assert.deepEqual(sampleFrames({timeline:[{startFrame:0,endFrameExclusive:1},{startFrame:1,endFrameExclusive:9}]}),[0,1,4,8]);
  const plan={timeline:Array.from({length:100},(_,i)=>({startFrame:i*10,endFrameExclusive:i*10+10}))};
  const frames=sampleFrames(plan,12); assert.equal(frames.length,12); assert.equal(frames[0],0); assert.equal(frames.at(-1),999); assert.equal(new Set(frames).size,12);
  assert.throws(()=>sampleFrames(plan,1));
});

test("decoded H.264 repeat comparison reports mean and maximum RGB error",()=>{
  assert.deepEqual(compareDecodedFrames(Buffer.from([10,20,30]),Buffer.from([12,18,30])),{meanAbsoluteError:4/3,maxAbsoluteError:2,differentChannels:2,channels:3});
  assert.throws(()=>compareDecodedFrames(Buffer.alloc(0),Buffer.alloc(0)),/non-empty buffers/);
  assert.throws(()=>compareDecodedFrames(Buffer.from([1]),Buffer.from([1,2])),/equal length/);
});
test("new kinds and optional brand integrate with the public renderer",()=>{
  const plan=prepareVideo({version:1,width:720,height:1280,fps:30,scenes:[{id:"p",kind:"product",durationInFrames:90,props:product},{id:"e",kind:"education",durationInFrames:90,props:education},{id:"l",kind:"logo",durationInFrames:60,props:{text:"O",brandName:"Orbit & Co"}}]});
  assert.equal(plan.durationInFrames,240);
  assert.match(renderFrameSvg(plan,0),/Orbit/);
  assert.match(renderFrameSvg(plan,90),/Ciclo da água/);
  assert.match(renderFrameSvg(plan,180),/Orbit &amp; Co/);
  assert.doesNotMatch(renderFrameSvg(plan,180),/BAREMINIMUM/);
});
test("product and education select real responsive profiles with optional themes",()=>{
  for(const [kind,props] of [["product",product],["education",education]]){
    const portrait=renderExtraScene({kind,props,localFrame:0,durationInFrames:30},720,1280,{theme:"dark"});
    const landscape=renderExtraScene({kind,props,localFrame:0,durationInFrames:30},1280,720,{theme:"light"});
    const square=renderExtraScene({kind,props,localFrame:0,durationInFrames:30},720,720,{theme:"light"});
    assert.match(portrait,/viewBox="0 0 800 1000"/);
    assert.match(landscape,/viewBox="0 0 1280 720"/);
    assert.match(square,/viewBox="0 0 800 800"/);
    assert.match(landscape,/#0e7490/);
    assert.notEqual(landscape,portrait);
  }
});
test("extra scene props validate Unicode scalars and reject malformed UTF-16",()=>{
  validateExtraProps("product",{...product,name:"Água 💧"});
  assert.throws(()=>validateExtraProps("product",{...product,name:"Bad\ud800"}),/invalid Unicode surrogate/);
});
