import assert from 'node:assert/strict';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderLongVideo} from '../src/render/long-pipeline.mjs';

const root=await mkdtemp(join(tmpdir(),'bareminimum-long-smoke-'));
const output=join(root,'integrated-long-smoke.mp4');
const scenes=[
  {id:'opening',kind:'composition',durationInFrames:26,props:{background:'#10121b',layers:[{id:'opening-dot',type:'ellipse',fill:'#76d6c3',radiusX:.08,radiusY:.08,transform:{x:.3,y:.5},tracks:{x:[{frame:0,value:.3},{frame:25,value:.7}]}}]}},
  {id:'crossing-dip',kind:'composition',durationInFrames:34,transitionIn:{type:'dip',durationInFrames:8},props:{background:'#17202c',layers:[{id:'line',type:'rect',fill:'#f4f1e8',width:.5,height:.012,radius:0,transform:{x:.5,y:.5}}]}},
  {id:'crossing-wipe',kind:'composition',durationInFrames:30,transitionIn:{type:'wipe',durationInFrames:8},props:{background:'#141b27',layers:[{id:'ring',type:'ellipse',fill:'#141b27',radiusX:.15,radiusY:.15,stroke:{color:'#76d6c3',width:.008},transform:{x:.5,y:.5}}]}},
  {id:'closing',kind:'composition',durationInFrames:34,transitionIn:{type:'crossfade',durationInFrames:8},props:{background:'#10121b',layers:[{id:'closing-text',type:'text',fill:'#f4f1e8',text:'Global timeline',size:.1,transform:{x:.5,y:.5}}]}}
];
const spec={version:1,width:160,height:160,fps:24,scenes,audio:{cues:[{effect:'sweep',startFrame:25,durationInFrames:24,gain:.12}]},captions:[{startFrame:22,endFrame:46,text:'One caption crosses the window boundary'},{startFrame:58,endFrame:82,text:'A second global caption'}]};
try{
  let interrupted=false;
  await assert.rejects(renderLongVideo(spec,output,{maxFramesPerSegment:24,onSegmentComplete:({index})=>{if(index===0&&!interrupted){interrupted=true;throw new Error('intentional long smoke interruption');}}}),/intentional long smoke interruption/);
  const result=await renderLongVideo(spec,output,{maxFramesPerSegment:24});
  assert.equal(result.metadata.frames,124);
  assert.equal(result.segmentCount,6);
  assert.equal(result.resumedSegments,1);
  assert.equal(result.boundaryQa.concatPixelMismatches,0);
  assert.equal(result.timestamps.packets,124);
  assert.equal(result.audio.codec,'aac');
  assert.ok(result.audioTimeline.sampleError<=1024);
  assert.equal((await stat(output)).size>0,true);
  assert.match(await (await import('node:fs/promises')).readFile(`${output.slice(0,-4)}.vtt`,'utf8'),/^WEBVTT/m);
  console.log(`Long smoke passed: ${result.metadata.frames} frames, ${result.segmentCount} segments, resumed ${result.resumedSegments}, dip/wipe/crossfade, AAC, global captions and exact video continuity.`);
}finally{await rm(root,{recursive:true,force:true});}
