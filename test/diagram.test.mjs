import test from 'node:test';
import assert from 'node:assert/strict';
import {createMotionPath,dataChart,routeFlow} from '../src/creative/diagram.mjs';
const points=[[.1,.2],[.7,.2],[.7,.8],[.9,.8]];
const opts={width:1280,height:720,durationInFrames:180,travelFrames:100,count:6,spacingFrames:12,startFrame:5};
const value=(keys,f)=>{if(f<=keys[0].frame)return keys[0].value;for(let i=1;i<keys.length;i++)if(f<keys[i].frame){const a=keys[i-1],b=keys[i];return a.ease==='hold'?a.value:a.value+(b.value-a.value)*(f-a.frame)/(b.frame-a.frame);}return keys.at(-1).value;};
test('length and tangent use pixel aspect, with exact endpoints',()=>{
  const path=createMotionPath([[0,0],[1,0],[1,1]],{width:1280,height:720});
  assert.equal(path.length,2000);assert.deepEqual(path.at(0),{x:0,y:0,angle:0});assert.deepEqual(path.at(1),{x:1,y:1,angle:90});assert.deepEqual(path.at(.64),{x:1,y:0,angle:90});assert.equal(path.at(.82).y,.5);
  assert.ok(Object.isFrozen(path.points[0]));
});
test('flow tracks stay within error, hide between packets and are deterministic',()=>{
  for(const [width,height] of [[1280,720],[720,1280],[720,720]]){
    const options={...opts,width,height},result=routeFlow(points,options),path=createMotionPath(points,options);
    assert.deepEqual(result,routeFlow(points,options));assert.equal(result.layers.length,9);assert.ok(result.stats.maxError<=.001);assert.ok(result.stats.keyframes<=2048);
    for(const [i,layer] of result.layers.filter(l=>l.type==='circle').entries()){
      const start=opts.startFrame+i*opts.spacingFrames,end=start+opts.travelFrames-1;
      assert.equal(value(layer.tracks.opacity,start-1),0);assert.equal(value(layer.tracks.opacity,end+1),0);
      for(let f=start;f<=end;f++){const p=path.at((f-start)/(opts.travelFrames-1));assert.ok(Math.abs(value(layer.tracks.x,f)-p.x)<=.00100000001);assert.ok(Math.abs(value(layer.tracks.y,f)-p.y)<=.00100000001);assert.equal(value(layer.tracks.opacity,f),1);}
      for(const track of Object.values(layer.tracks))assert.ok(track.length<=64&&track.every((k,j)=>k.frame<opts.durationInFrames&&(j===0||k.frame>track[j-1].frame)));
    }
  }
});
test('reject invalid geometry, timing, styles and overlong routes',()=>{
  for(const p of [[],[[0,0],[0,0]],[[0,0],[2,0]],[[0,0],[NaN,0]],[[0,0],[,0]]])assert.throws(()=>createMotionPath(p,opts));
  for(const bad of [{count:13},{travelFrames:180},{startFrame:-1},{markerColor:'url(x)'},{idPrefix:'a/b'},{tolerance:NaN},{script:'x'}])assert.throws(()=>routeFlow(points,{...opts,...bad}));
  assert.throws(()=>routeFlow([[0,0],[1,0]],{...opts,width:4096,height:16}),/line primitive/);assert.throws(()=>createMotionPath(points,opts).at(1.1));
});
test('dataChart maps bounded synthetic values into labeled scalable v1 layers',()=>{
  const chart=dataChart([12,24,30,19],{width:720,height:1280,minValue:0,maxValue:40,units:'u.a.',seriesLabel:'Índice sintético',minLabel:'t0',maxLabel:'t3'});
  assert.deepEqual(chart.stats,{points:4,segments:3,layers:17,domain:[0,40]});
  assert.equal(chart.layers.filter(l=>l.type==='line').length,8);
  assert.deepEqual(chart,dataChart([12,24,30,19],{width:720,height:1280,minValue:0,maxValue:40,units:'u.a.',seriesLabel:'Índice sintético',minLabel:'t0',maxLabel:'t3'}));
  for(const bad of [[1],[0,Number.NaN],[2,3,4,11]])assert.throws(()=>dataChart(bad,{minValue:0,maxValue:10}));
  const base={width:720,height:1280};
  assert.throws(()=>dataChart([1,2],{...base,minValue:4,maxValue:4}),/increasing/);
  assert.throws(()=>dataChart([1,2],{...base,x:.9,chartWidth:.2}),/bounds/);
  assert.throws(()=>dataChart([1,2],{...base,units:'\n<bad>'}),/units/);
  assert.throws(()=>dataChart([1,2],{...base,seriesLabel:'A very long label that cannot fit above a narrow plot',chartWidth:.3}),/series label/);
  assert.throws(()=>dataChart([1,2],{...base,x:.08,chartWidth:.68,minValue:-1000000,maxValue:1000000}),/left margin/);
  assert.throws(()=>dataChart([1,2],{...base,minLabel:'endpoint label that exceeds its canvas margin'}),/endpoint labels/);
  assert.throws(()=>dataChart([1,2],{...base,unknown:true}),/options/);
});
