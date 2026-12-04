import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDiagramDemo} from '../examples/diagram-flow.mjs';
import {buildDiagramBaseline} from '../examples/diagram-flow-baseline.mjs';
import {buildScientificField} from '../examples/scientific-field.mjs';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
import {interpolateTrack} from '../src/creative/composition.mjs';
import {createMotionPath,routeFlow,dataChart,simulateParticleField} from '../src/creative/sdk.mjs';
test('BM-010 diagram regression baseline keeps the original six-second manifest',()=>{
  const {manifest,stats}=buildDiagramBaseline(),plan=prepareVideo(manifest),layers=manifest.scenes[0].props.layers;
  assert.equal(plan.width,1280);assert.equal(plan.height,720);assert.equal(plan.fps,30);assert.equal(plan.durationInFrames,180);
  assert.equal(layers.length,37);assert.equal(layers.reduce((n,l)=>n+Object.values(l.tracks??{}).reduce((s,t)=>s+t.length,0),0),235);
  assert.equal(stats.supply.keyframes+stats.sewer.keyframes,235);
  for(const frame of [0,30,60,90,120,150,179])assert.equal(renderFrameSvg(plan,frame),renderFrameSvg(plan,frame));
});
test('water network integrates diagram helpers into a validated audiovisual timeline',()=>{
  const {manifest,stats}=buildDiagramDemo(),plan=prepareVideo(manifest);
  assert.equal(plan.durationInFrames,450);assert.equal(stats.layers,29);
  assert.equal(stats.supply.keyframes+stats.sewer.keyframes,47);assert.ok(stats.connectorPixels>800);
  for(const f of [0,30,59,60,90,120,180,246,300,390,449]){
    const svg=renderFrameSvg(plan,f);assert.doesNotMatch(svg,/NaN|Infinity/);assert.equal(svg,renderFrameSvg(plan,f));
  }
  assert.notEqual(renderFrameSvg(plan,0),renderFrameSvg(plan,60));assert.equal(manifest.scenes[0].props.layers.length<96,true);
  const points=[[.16,.36],[.5,.36],[.84,.36]],options={width:1280,height:720,durationInFrames:330,travelFrames:150,count:4,spacingFrames:28,startFrame:4};
  const path=createMotionPath(points,options),{layers}=routeFlow(points,options),marker=layers.find(layer=>layer.type==='circle'),end=options.startFrame+options.travelFrames-1;
  assert.equal(interpolateTrack(marker.tracks.opacity,options.startFrame-1),0);assert.equal(interpolateTrack(marker.tracks.opacity,end+1),0);
  for(let f=options.startFrame;f<=end;f++){
    const p=path.at((f-options.startFrame)/(options.travelFrames-1));
    for(const k of ['x','y'])assert.ok(Math.abs(interpolateTrack(marker.tracks[k],f)-p[k])<=.00100000001);
  }
  for(let f=options.startFrame;f<=end;f+=6){
    const p=path.at((f-options.startFrame)/(options.travelFrames-1));
    assert.ok(Math.abs(interpolateTrack(marker.tracks.x,f)-p.x)<=.00100000001);
  }
});

test('scientific art combines seeded simulation and synthetic data chart in a valid portrait timeline',()=>{
  const {manifest,stats}=buildScientificField(),plan=prepareVideo(manifest);
  assert.equal(plan.durationInFrames,450);assert.equal(stats.field.seed,73109);assert.equal(stats.chart.points,12);assert.equal(stats.layers,56);
  assert.equal(stats.field.model,'seeded orbital drift (qualitative)');assert.ok(stats.field.maxError<=stats.field.tolerance);
  const rendered=new Map();for(const frame of [0,44,45,90,150,244,344,345,400,449])rendered.set(frame,renderFrameSvg(plan,frame));
  for(const frame of [244,45,90,0,400,150,449,44,345,344])assert.equal(rendered.get(frame),renderFrameSvg(plan,frame));
  assert.ok(dataChart([0,50,100],{width:720,height:1280,minValue:0,maxValue:100}).layers.length<96);
  assert.equal(simulateParticleField({width:720,height:1280,durationInFrames:300,count:18,seed:73109,centerY:.32,spread:.34,turns:1.25,idPrefix:'vortex',color:'#63e5d3',radius:.009,tolerance:.006}).stats.maxError,stats.field.maxError);
});
