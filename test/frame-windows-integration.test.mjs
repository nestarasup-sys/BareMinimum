import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
import {renderFrameWindow,planFrameWindows} from '../src/render/frame-windows.mjs';
import {composeTransitionFrame} from '../src/render/transition-compositor.mjs';
import {captionAtFrame,captionSvg} from '../src/audio/captions.mjs';
import {prepareVisualResources} from '../src/render/visual-resources.mjs';
test('actual CPU raster windows preserve global frames across both transition types',async()=>{
  const spec={version:1,width:160,height:160,fps:30,scenes:[
    {id:'intro',kind:'logo',durationInFrames:7,props:{text:'A'}},
    {id:'middle',kind:'typography',durationInFrames:7,transitionIn:{type:'crossfade',durationInFrames:4},props:{text:'B'}},
    {id:'outro',kind:'logo',durationInFrames:6,transitionIn:{type:'dip',durationInFrames:3},props:{text:'C'}}
  ],captions:[{startFrame:6,endFrame:12,text:'Global'},{startFrame:13,endFrame:18,text:'Continuity'}]};
  const plan=await prepareVisualResources(prepareVideo(spec));
  const adapters={
    renderBase:f=>sharp(Buffer.from(renderFrameSvg(plan,f,{transitions:false}))).png({compressionLevel:1,effort:1}).toBuffer(),
    compose:composeTransitionFrame,
    overlay:async(p,f)=>{const c=captionSvg(captionAtFrame(plan.captions,f),plan.width,plan.height);return c?sharp(p).composite([{input:c}]).png().toBuffer():p;},
    concurrency:3
  };
  const full=[];for await(const item of renderFrameWindow(plan,adapters))full.push(item.png);
  for(const maxFrames of [5,8,9]){
    let seen=0;
    for(const window of planFrameWindows(plan,{maxFrames})){
      for await(const {frame,png} of renderFrameWindow(plan,{...adapters,...window})){
        assert.equal(frame,seen++);assert.deepEqual(await sharp(png).raw().toBuffer(),await sharp(full[frame]).raw().toBuffer());
      }
    }
    assert.equal(seen,20);
  }
});

test('CPU window output matches continuous output at every supported rate and split point',async()=>{
  for(const fps of [24,25,30,50,60]){
    const spec={version:1,width:160,height:160,fps,scenes:[
      {id:'intro',kind:'logo',durationInFrames:4,props:{text:'A'}},
      {id:'middle',kind:'typography',durationInFrames:3,transitionIn:{type:'crossfade',durationInFrames:2},props:{text:'B'}},
      {id:'outro',kind:'logo',durationInFrames:4,transitionIn:{type:'wipe',durationInFrames:2},props:{text:'C'}}
    ],captions:[{startFrame:2,endFrame:5,text:'Crosses cut'},{startFrame:6,endFrame:11,text:'Through wipe'}]};
    const plan=await prepareVisualResources(prepareVideo(spec));
    const adapters={
      renderBase:f=>sharp(Buffer.from(renderFrameSvg(plan,f,{transitions:false}))).png({compressionLevel:1,effort:1}).toBuffer(),
      compose:composeTransitionFrame,
      overlay:async(p,f)=>{const c=captionSvg(captionAtFrame(plan.captions,f),plan.width,plan.height);return c?sharp(p).composite([{input:c}]).png().toBuffer():p;},
      concurrency:3
    };
    const full=[];for await(const item of renderFrameWindow(plan,adapters))full.push(item.png);
    for(let split=1;split<plan.durationInFrames;split++){
      let seen=0;
      for(const {startFrame,endFrameExclusive} of [{startFrame:0,endFrameExclusive:split},{startFrame:split,endFrameExclusive:plan.durationInFrames}]){
        for await(const {frame,png} of renderFrameWindow(plan,{...adapters,startFrame,endFrameExclusive})){
          assert.equal(frame,seen++);assert.deepEqual(await sharp(png).raw().toBuffer(),await sharp(full[frame]).raw().toBuffer(),`fps=${fps}, split=${split}, frame=${frame}`);
        }
      }
      assert.equal(seen,plan.durationInFrames);
    }
  }
});
