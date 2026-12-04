import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
const spec=JSON.parse(await readFile(new URL('../examples/creative.json',import.meta.url),'utf8'));
test('composition kind integrates with the shared timeline and frame renderer',()=>{
  const plan=prepareVideo(spec);
  assert.equal(plan.durationInFrames,180);
  assert.match(renderFrameSvg(plan,0),/#10121b/);
  assert.match(renderFrameSvg(plan,90),/#e9e8df/);
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,30));
  assert.equal(renderFrameSvg(plan,30),renderFrameSvg(plan,30));
  assert.throws(()=>prepareVideo({...spec,scenes:[{...spec.scenes[0],props:{...spec.scenes[0].props,background:'url(x)'}}]}),/#RRGGBB/);
});

test('incoming crossfade and wipe hold the outgoing final frame and preserve global frame numbering',()=>{
 for(const type of ['crossfade','wipe','dip']){
  const manifest={version:1,width:160,height:160,fps:24,scenes:[
   {id:'from',kind:'composition',durationInFrames:12,props:{background:'#001122',layers:[{id:'a',type:'rect',fill:'#ffffff',width:.4,height:.4,radius:0}]}},
   {id:'to',kind:'composition',durationInFrames:12,transitionIn:{type,durationInFrames:4},props:{background:'#223344',layers:[{id:'b',type:'ellipse',fill:'#ffcc00',radiusX:.2,radiusY:.3}]}}
  ]};
  const plan=prepareVideo(manifest);
  assert.equal(plan.durationInFrames,24);assert.equal(plan.timeline[1].startFrame,12);
  const first=renderFrameSvg(plan,12),last=renderFrameSvg(plan,15),after=renderFrameSvg(plan,16);
  if(type==='dip')assert.match(first,/fill="#000000"/);else{assert.match(first,/#001122/);assert.match(first,/#223344/);}
  assert.match(last,type==='dip'?/fill="#000000"/:/#223344/);assert.match(after,/#223344/);
  assert.match(first,type==='wipe'?/transition-wipe/:/opacity=/);
  assert.doesNotMatch(after,/transition-wipe/);
 }
});

test('transitions reject invalid first scene and duration',()=>{
 const scene={id:'a',kind:'composition',durationInFrames:12,props:{background:'#001122',layers:[{id:'a',type:'rect',fill:'#ffffff',width:.4,height:.4,radius:0}]}};
 assert.throws(()=>prepareVideo({version:1,width:160,height:160,fps:24,scenes:[{...scene,transitionIn:{type:'wipe',durationInFrames:2}}]}),/first scene/);
 assert.throws(()=>prepareVideo({version:1,width:160,height:160,fps:24,scenes:[scene,{...scene,id:'b',transitionIn:{type:'wipe',durationInFrames:12}}]}),/shorter/);
});

test('transition-free frame rendering lets the shared compositor mix 2D and 3D backends',async()=>{
 const manifest={version:1,width:160,height:160,fps:24,scenes:[
  {id:'a',kind:'composition',durationInFrames:12,props:{background:'#001122',layers:[{id:'a',type:'rect',fill:'#ffffff',width:.4,height:.4,radius:0}]}},
  {id:'b',kind:'three-d',durationInFrames:12,transitionIn:{type:'crossfade',durationInFrames:4},props:{shape:'cube',material:'cyan',title:'3D',turns:.25}},
  {id:'c',kind:'composition',durationInFrames:12,transitionIn:{type:'wipe',durationInFrames:4},props:{background:'#223344',layers:[{id:'c',type:'rect',fill:'#ffcc00',width:.3,height:.3,radius:0}]}}
 ]};
 const plan=prepareVideo(manifest);
 assert.equal(plan.timeline[1].transitionIn.type,'crossfade');assert.equal(plan.timeline[2].transitionIn.type,'wipe');
 assert.doesNotMatch(renderFrameSvg(plan,12,{transitions:false}),/transition-wipe|opacity="0\.25"/);
});

test('one-frame compositions remain finite at every supported frame rate and seeded output is order-independent',()=>{
 for(const fps of [24,25,30,50,60]){
  const manifest={version:1,width:160,height:160,fps,scenes:[{id:'one',kind:'composition',durationInFrames:1,props:{background:'#10121b',layers:[{id:'dots',type:'particles',seed:9,count:4,spread:.5,size:.02},{id:'shape',type:'ellipse',fill:'#e6b866',radiusX:.2,radiusY:.3}]}}]};
  const plan=prepareVideo(manifest),frame=renderFrameSvg(plan,0);assert.doesNotMatch(frame,/NaN|Infinity/);assert.equal(frame,renderFrameSvg(plan,0));
 }
 const plan=prepareVideo({version:1,width:160,height:160,fps:30,scenes:[{id:'ordered',kind:'composition',durationInFrames:60,props:{background:'#10121b',layers:[{id:'seeded',type:'particles',seed:9,count:4,spread:.5,size:.02}]}}]});
 const later=renderFrameSvg(plan,45);renderFrameSvg(plan,2);assert.equal(renderFrameSvg(plan,45),later);
});
