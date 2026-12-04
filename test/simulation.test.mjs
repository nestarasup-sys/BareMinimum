import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateParticleField} from '../src/creative/sdk.mjs';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';

const options={width:720,height:1280,durationInFrames:180,count:12,seed:41021,centerX:.5,centerY:.32,spread:.34,turns:.8,idPrefix:'eddy'};
function value(track,frame){if(frame<=track[0].frame)return track[0].value;for(let i=1;i<track.length;i++)if(frame<track[i].frame){const a=track[i-1],b=track[i];return a.value+(b.value-a.value)*(frame-a.frame)/(b.frame-a.frame)}return track.at(-1).value;}

test('seeded qualitative field is deterministic and frame-order independent',()=>{
  const a=simulateParticleField(options),b=simulateParticleField(options);
  assert.deepEqual(a,b);assert.equal(a.layers.length,12);assert.equal(a.stats.seed,41021);assert.ok(a.stats.keyframes<=1536);assert.ok(a.stats.maxError<=.004);
  for(const frame of [0,45,90,179])for(const layer of a.layers){const x=value(layer.tracks.x,frame),y=value(layer.tracks.y,frame);assert.ok(x>=0&&x<=1&&y>=0&&y<=1)}
  const manifest={version:1,width:720,height:1280,fps:30,scenes:[{id:'field',kind:'composition',durationInFrames:180,props:{background:'#061928',layers:a.layers}}]};
  const plan=prepareVideo(manifest),middle=renderFrameSvg(plan,90);renderFrameSvg(plan,179);renderFrameSvg(plan,0);
  assert.equal(middle,renderFrameSvg(plan,90));assert.notEqual(renderFrameSvg(plan,0),middle);
});

test('simulation rejects missing seeds, unsafe timing, style injection and budget overflow',()=>{
  for(const bad of [{seed:0},{durationInFrames:901},{count:25},{seed:1.5},{idPrefix:'../x'},{color:'url(x)'},{unknown:true}])assert.throws(()=>simulateParticleField({...options,...bad}));
  assert.throws(()=>simulateParticleField({...options,spread:.8,centerX:.8}),/canvas bounds/);
  assert.throws(()=>simulateParticleField({...options,centerY:.1,spread:.16}),/canvas bounds/);
  assert.throws(()=>simulateParticleField({...options,count:24,durationInFrames:900,turns:4,tolerance:.001}),/keys|keyframes/);
});
