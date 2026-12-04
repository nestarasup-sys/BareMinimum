import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareVideo} from '../src/render/scenes.mjs';
import {validateRenderBudget} from '../src/render/budget.mjs';
import {planFrameWindows} from '../src/render/frame-windows.mjs';
import {renderLongVideo} from '../src/render/long-pipeline.mjs';

function longSpec(){return {version:1,width:160,height:160,fps:24,scenes:[
  {id:'opening',kind:'logo',durationInFrames:290,props:{text:'BareMinimum'}},
  {id:'flow',kind:'education',durationInFrames:300,transitionIn:{type:'crossfade',durationInFrames:20},props:{title:'A shared current',steps:[{label:'Listen',detail:'Notice the rhythm'},{label:'Look',detail:'See the line'}]}},
  {id:'close',kind:'infographic',durationInFrames:154,transitionIn:{type:'wipe',durationInFrames:20},props:{title:'One continuous story',values:[2,5,3]}}
],audio:{cues:[{effect:'chime',startFrame:294,durationInFrames:48,gain:.15}]},captions:[{startFrame:295,endFrame:310,text:'A caption across the segment boundary'}]};}

test('long preparation is opt-in and keeps short audio/caption contracts unchanged',()=>{
  const spec=longSpec();
  const longer={...spec,scenes:[{...spec.scenes[0],durationInFrames:24*121}],audio:{cues:[{effect:'pulse',startFrame:0,durationInFrames:24,gain:.1}]},captions:undefined};
  assert.throws(()=>prepareVideo(longer),/120 s/);
  assert.equal(prepareVideo(longer,{long:true}).durationInFrames,24*121);
  assert.throws(()=>validateRenderBudget(prepareVideo({...spec,audio:undefined,captions:undefined})),/budget is 30/);
  const prepared=prepareVideo(spec,{long:true});
  assert.equal(prepared.durationInFrames,744);
  assert.equal(prepared.captions.length,1);
  assert.deepEqual(planFrameWindows(prepared,{maxFrames:300}).map(w=>w.frames),[300,300,144]);
});

test('long render resumes verified segments and creates one exact video with global audio and captions',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-test-'));
  const output=join(root,'long output.mp4'),spec=longSpec();
  try{
    let interrupted=false;
    await assert.rejects(renderLongVideo(spec,output,{maxFramesPerSegment:300,onSegmentComplete:({index})=>{if(index===0&&!interrupted){interrupted=true;throw new Error('intentional resume fixture interruption');}}}),/intentional resume fixture interruption/);
    const result=await renderLongVideo(spec,output,{maxFramesPerSegment:300});
    assert.equal(result.metadata.frames,744);
    assert.equal(result.metadata.fps,24);
    assert.equal(result.metadata.duration,31);
    assert.equal(result.audio.codec,'aac');
    assert.equal(result.segmentCount,3);
    assert.equal(result.resumedSegments,1);
    assert.equal(result.captionMode,'sidecar');
    assert.equal(result.boundaryQa.concatPixelMismatches,0);
    assert.ok(result.boundaryQa.frames>=6);
    assert.equal(result.timestamps.packets,744);
    assert.ok(Math.abs(result.timestamps.minFrameStep-1/24)<.0002);
    assert.equal(result.audioTimeline.sampleRate,48000);
    assert.ok(Math.abs(result.audioTimeline.decodedSamples-result.audioTimeline.expectedSamples)<=1024);
    assert.equal(result.audioTimeline.segmentBoundarySamples.length,2);
    assert.ok((await stat(output)).size>0);
    assert.deepEqual(result.cleanupWarnings,[]);
    assert.ok(result.temporaryBytes>0);
    await assert.rejects(stat(join(result.workDir,'mix.wav')),{code:'ENOENT'});
    await assert.rejects(stat(join(result.workDir,'assembled.partial.mp4')),{code:'ENOENT'});
    const srt=await readFile(`${output.slice(0,-4)}.srt`,'utf8');
    assert.match(srt,/00:00:12,292 --> 00:00:12,917/);
    assert.equal((srt.match(/ --> /g)??[]).length,1);
    assert.match(await readFile(`${output.slice(0,-4)}.vtt`,'utf8'),/^WEBVTT/m);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('segmented stream-copy concat preserves timestamps and frames at every supported fps',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-fps-'));
  try{
    for(const fps of [24,25,30,50,60]){
      const spec={version:1,width:160,height:160,fps,scenes:[
        {id:'before',kind:'logo',durationInFrames:fps*2,props:{text:'Before'}},
        {id:'after',kind:'typography',durationInFrames:fps*2,transitionIn:{type:'wipe',durationInFrames:2},props:{text:'After'}}
      ],audio:{cues:[{effect:'pulse',startFrame:1,durationInFrames:Math.min(fps,48),gain:.1}]},captions:[{startFrame:fps-1,endFrame:fps+3,text:'A cue across a segment boundary'},{startFrame:fps*2-1,endFrame:fps*2+3,text:'One global caption interval'}]};
      const result=await renderLongVideo(spec,join(root,`fps-${fps}.mp4`),{maxFramesPerSegment:fps});
      assert.equal(result.metadata.frames,fps*4,`fps=${fps}`);
      assert.equal(result.metadata.fps,fps,`fps=${fps}`);
      assert.equal(result.metadata.duration,4,`fps=${fps}`);
      assert.equal(result.segmentCount,4,`fps=${fps}`);
      assert.equal(result.boundaryQa.concatPixelMismatches,0,`fps=${fps}`);
      assert.equal(result.audio.codec,'aac',`fps=${fps}`);
    }
  }finally{await rm(root,{recursive:true,force:true});}
});

test('a corrupted cached segment is discarded and rendered again',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-corrupt-'));
  const output=join(root,'corrupt.mp4'),spec=longSpec();let cachedPath;
  try{
    await assert.rejects(renderLongVideo(spec,output,{maxFramesPerSegment:300,onSegmentComplete:({index,path})=>{if(index===0){cachedPath=path;throw new Error('fixture interruption');}}}),/fixture interruption/);
    await writeFile(cachedPath,'invalid cached bytes',{flag:'w'});
    const result=await renderLongVideo(spec,output,{maxFramesPerSegment:300});
    assert.equal(result.resumedSegments,0);
    assert.equal(result.metadata.frames,744);
    assert.ok((await stat(cachedPath)).size>100);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('a changed manifest receives an isolated fingerprint and does not reuse stale segments',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-change-'));
  const output=join(root,'changed.mp4'),first=longSpec(),second=longSpec();let oldSegment;
  second.scenes[0].props.text='Different input';
  try{
    await assert.rejects(renderLongVideo(first,output,{maxFramesPerSegment:300,onSegmentComplete:({index,path})=>{if(index===0){oldSegment=path;throw new Error('fixture interruption');}}}),/fixture interruption/);
    const result=await renderLongVideo(second,output,{maxFramesPerSegment:300});
    assert.equal(result.resumedSegments,0);
    assert.notEqual(result.workDir,join(root,'changed.mp4.work',oldSegment.split(/[\\/]/).at(-2)));
    assert.equal(result.metadata.frames,744);
    assert.ok((await stat(oldSegment)).size>0);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('an existing destination is preserved and never reused as a long-render target',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-destination-'));
  const output=join(root,'existing.mp4'),original=Buffer.from('user-owned existing output');
  try{
    await writeFile(output,original);
    await assert.rejects(renderLongVideo(longSpec(),output,{maxFramesPerSegment:300}),/must be a new file|already exists/i);
    assert.deepEqual(await readFile(output),original);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('a corrupt freshly committed segment cannot publish a concatenated output',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-concat-failure-'));
  const output=join(root,'concat-failure.mp4');
  try{
    await assert.rejects(renderLongVideo(longSpec(),output,{maxFramesPerSegment:300,onSegmentComplete:async({index,path})=>{if(index===2)await writeFile(path,'corrupt after segment validation');}}));
    await assert.rejects(stat(output),{code:'ENOENT'});
    assert.ok((await readFile(join(root,'concat-failure.mp4.work','owner.json'),'utf8')).includes('BareMinimum'));
  }finally{await rm(root,{recursive:true,force:true});}
});

test('an invalid local audio track fails after video concat without publishing a partial',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bareminimum-long-mux-failure-'));
  const assets=join(root,'assets'),output=join(root,'mux-failure.mp4'),spec=longSpec();
  const {mkdir}=await import('node:fs/promises');
  try{
    await mkdir(assets);await writeFile(join(assets,'invalid.wav'),'not an audio file');
    spec.audio={tracks:[{path:'invalid.wav',role:'narration',startFrame:0,gain:.5}]};
    await assert.rejects(renderLongVideo(spec,output,{maxFramesPerSegment:300,assetRoot:assets}));
    await assert.rejects(stat(output),{code:'ENOENT'});
    assert.ok((await stat(join(root,'mux-failure.mp4.work'))).isDirectory());
  }finally{await rm(root,{recursive:true,force:true});}
});
