import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDiagramDemo} from '../examples/diagram-flow.mjs';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
import {interpolateTrack} from '../src/creative/composition.mjs';
import {createMotionPath,routeFlow} from '../src/creative/sdk.mjs';
test('diagram SDK compiles to valid v1 composition and real interpolator matches path',()=>{
  const {manifest,stats}=buildDiagramDemo(),plan=prepareVideo(manifest);
  assert.equal(plan.durationInFrames,180);assert.equal(manifest.scenes[0].props.layers.length,37);
  assert.equal(stats.supply.keyframes+stats.sewer.keyframes,235);
  for(const f of [0,30,60,90,120,150,179]){
    const svg=renderFrameSvg(plan,f);assert.doesNotMatch(svg,/NaN|Infinity/);assert.equal(svg,renderFrameSvg(plan,f));
  }
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,60));
  const points=[[.1,.2],[.7,.2],[.7,.8],[.9,.8]],options={width:1280,height:720,durationInFrames:180,travelFrames:100,count:6,spacingFrames:12,startFrame:5};
  const path=createMotionPath(points,options),{layers}=routeFlow(points,options);
  for(const [i,l] of layers.filter(l=>l.type==='circle').entries()){
    const start=5+i*12,end=start+99;
    assert.equal(interpolateTrack(l.tracks.opacity,start-1),0);assert.equal(interpolateTrack(l.tracks.opacity,end+1),0);
    for(let f=start;f<=end;f++){const p=path.at((f-start)/99);for(const k of ['x','y'])assert.ok(Math.abs(interpolateTrack(l.tracks[k],f)-p[k])<=.00100000001);assert.equal(interpolateTrack(l.tracks.opacity,f),1);}
  }
});
