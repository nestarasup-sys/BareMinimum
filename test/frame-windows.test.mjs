import test from 'node:test';
import assert from 'node:assert/strict';
import {planFrameWindows,renderFrameWindow} from '../src/render/frame-windows.mjs';
const plan={width:160,height:160,fps:30,durationInFrames:20,timeline:[{id:'a',startFrame:0,endFrameExclusive:7},{id:'b',startFrame:7,endFrameExclusive:14,transitionIn:{type:'wipe',durationInFrames:4}},{id:'c',startFrame:14,endFrameExclusive:20,transitionIn:{type:'crossfade',durationInFrames:3}}]};
const adapters={renderBase:async f=>`base:${f}`,compose:async(a,b,o)=>`${a}|${b}|${o.type}:${o.progress}`,overlay:async(p,f)=>`${p}|caption:${f}`};
async function collect(options){const result=[];for await(const item of renderFrameWindow(plan,{...adapters,...options}))result.push(item);return result;}
test('five minutes partition exactly across all supported rates without increasing short-render limits',()=>{
  for(const fps of [24,25,30,50,60]){const p={fps,durationInFrames:300*fps};const windows=planFrameWindows(p);assert.equal(windows[0].startFrame,0);assert.equal(windows.at(-1).endFrameExclusive,p.durationInFrames);assert.equal(windows.reduce((sum,w)=>sum+w.frames,0),p.durationInFrames);for(const [i,w] of windows.entries()){assert.ok(w.frames<=900&&w.frames/fps<=30);assert.equal(w.index,i);if(i)assert.equal(w.startFrame,windows[i-1].endFrameExclusive);}}
  assert.equal(planFrameWindows({fps:30,durationInFrames:9000}).length,10);
  for(const opts of [{maxFrames:901},{maxFrames:0},{maxSeconds:31},{maxSeconds:.001},{maxTotalSeconds:301},{maxFrames:1}])assert.throws(()=>planFrameWindows({fps:30,durationInFrames:9000},opts));
  assert.throws(()=>planFrameWindows({fps:30,durationInFrames:9001}));
});
test('every split point preserves global motion, outgoing transition context and captions',async()=>{
  const full=await collect({concurrency:4});assert.equal(full.length,20);assert.equal(full[7].png,'base:6|base:7|wipe:0.25|caption:7');assert.equal(full[16].png,'base:13|base:16|crossfade:1|caption:16');
  for(let split=1;split<20;split++){const a=await collect({endFrameExclusive:split,concurrency:3}),b=await collect({startFrame:split,concurrency:4});assert.deepEqual([...a,...b],full);}
  assert.deepEqual(await collect({startFrame:9,endFrameExclusive:10}),[full[9]]);
  assert.deepEqual(await collect({concurrency:1}),full);
});
test('bounded concurrency, ordered delivery and failure drains in-flight work',async()=>{
  let active=0,peak=0,finished=0;const renderBase=async f=>{active++;peak=Math.max(peak,active);try{await new Promise(r=>setTimeout(r,(4-f%4)*2));if(f===2)throw Error('injected');return String(f);}finally{active--;finished++;}};
  await assert.rejects(collect({renderBase,concurrency:4}),/injected/);assert.equal(active,0);assert.equal(finished,4);assert.equal(peak,4);
  const out=await collect({renderBase:async f=>{await new Promise(r=>setTimeout(r,(4-f%4)*2));return `base:${f}`;},concurrency:4});assert.deepEqual(out,await collect({concurrency:1}));
});
test('abort and invalid intervals never publish more frames',async()=>{
  const controller=new AbortController();let delivered=0;
  await assert.rejects(async()=>{for await(const item of renderFrameWindow(plan,{...adapters,concurrency:3,signal:controller.signal})){delivered++;controller.abort(new Error('stop'));}},/stop/);assert.equal(delivered,1);
  for(const opts of [{startFrame:-1},{endFrameExclusive:21},{startFrame:4,endFrameExclusive:4},{concurrency:5}])await assert.rejects(collect(opts));
});
