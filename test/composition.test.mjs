import test from 'node:test';
import assert from 'node:assert/strict';
import {validateComposition,interpolateTrack,layerTransform,renderComposition,stagger,sequence} from '../src/creative/composition.mjs';
const rect={id:'card',type:'rect',fill:'#abcdef',width:.5,height:.2,radius:.03,tracks:{x:[{frame:0,value:0,ease:'ease-out'},{frame:10,value:1}]}};
const props={background:'#000000',layers:[rect]};
test('keyframes clamp, exact boundaries, easing and hold',()=>{const k=rect.tracks.x;assert.equal(interpolateTrack(k,-1),0);assert.equal(interpolateTrack(k,5),.875);assert.equal(interpolateTrack(k,10),1);assert.equal(interpolateTrack(k,99),1);assert.equal(interpolateTrack([{frame:0,value:0,ease:'hold'},{frame:10,value:1}],9),0);assert.equal(layerTransform(rect,5).opacity,1);});
test('strict validation rejects unsafe inputs, limits and duplicate IDs',()=>{validateComposition(props,11);for(const bad of [{...props,background:'url(x)'},{...props,layers:[rect,rect]},{...props,layers:[{...rect,fill:'red'}]},{...props,layers:[{...rect,tracks:{x:[{frame:11,value:0}]}}]},{...props,layers:[{...rect,tracks:{x:[{frame:1,value:0},{frame:1,value:1}]}}]},{...props,layers:[{...rect,tracks:{x:[{frame:0,value:Infinity}]}}]},{...props,layers:[{...rect,transform:{foo:1}}]},{...props,layers:[{id:'text',type:'text',fill:'#ffffff',size:.1,text:'<script>'}]}])assert.throws(()=>validateComposition(bad,11));});
test('composition deterministic, ordered, Unicode escaped and frame dependent',()=>{const p={...props,layers:[rect,{id:'label',type:'text',fill:'#ffffff',size:.1,text:'A & B — ação'}]};validateComposition(p,11);for(const [w,h] of [[720,1280],[1280,720],[720,720]]){const s={props:p,localFrame:0};const a=renderComposition(s,w,h);assert.equal(a,renderComposition(s,w,h));assert.notEqual(a,renderComposition({...s,localFrame:5},w,h));assert.match(a,/A &amp; B — ação/);assert.doesNotMatch(a,/NaN|Infinity/);assert.ok(a.indexOf('#abcdef')<a.indexOf('A &amp; B'));}});

test('safe primitives, gradients, stroke, bounded groups, reveals and seeded particles render deterministically',()=>{
 const rich={background:'#080d1a',layers:[
  {id:'oval',type:'ellipse',fill:'#35d4c6',radiusX:.2,radiusY:.1,stroke:{color:'#ffffff',width:.01},glow:8},
  {id:'shape',type:'polygon',gradient:{angle:35,stops:[{offset:0,color:'#ffb454'},{offset:1,color:'#ff4f83'}]},points:[[-.2,-.1],[.2,-.1],[0,.2]],reveal:{shape:'wipe'}},
  {id:'group',type:'group',layers:[{id:'inside',type:'rect',fill:'#ffffff',width:.1,height:.1,radius:0}]},
  {id:'dust',type:'particles',seed:42,count:32,spread:.8,size:.009,fill:'#a5efff'}
 ]};
 validateComposition(rich,30);const a=renderComposition({id:'test',props:rich,localFrame:9,durationInFrames:30},720,1280);
 assert.equal(a,renderComposition({id:'test',props:rich,localFrame:9,durationInFrames:30},720,1280));
 assert.match(a,/linearGradient/);assert.match(a,/clipPath/);assert.match(a,/feGaussianBlur/);assert.equal((a.match(/<circle cx=/g)||[]).length,32);
 assert.notEqual(a,renderComposition({id:'test',props:rich,localFrame:10,durationInFrames:30},720,1280));
});

test('composition rejects coerced layer types and combined complexity overflow',()=>{
 assert.throws(()=>validateComposition({...props,layers:[{...rect,type:1}]},11),/type must be a string/);
 assert.throws(()=>validateComposition({...props,layers:Array.from({length:97},(_,i)=>({...rect,id:`layer-${i}`}))},11),/96/);
 assert.throws(()=>validateComposition({...props,layers:[{...rect,gradient:{stops:[{offset:0,color:'#000000'},{offset:0,color:'#ffffff'}]}}]},11),/increasing/);
 assert.throws(()=>validateComposition({...props,layers:[{id:'poly',type:'polygon',fill:'#ffffff',points:[[0,0],[1,1],[Infinity,0]]}]},11));
 assert.throws(()=>validateComposition({...props,layers:[{id:'dots',type:'particles',seed:1,count:1,spread:.2,size:.01,stroke:{color:'#ffffff',width:.01}}]},11),/stroke is not supported/);
});

test('group children use a local center instead of being pushed off-canvas',()=>{
 const grouped={background:'#000000',layers:[{id:'group',type:'group',transform:{x:.5,y:.5},layers:[{id:'child',type:'rect',fill:'#ffffff',width:.2,height:.2,radius:0}]}]};
 validateComposition(grouped,1);const svg=renderComposition({id:'group-test',props:grouped,localFrame:0,durationInFrames:1},160,160);
 assert.match(svg,/translate\(80 80\)[^>]*>\s*<g opacity="1" transform="translate\(0 0\)/);
});

test('easing helpers support analytic cubic bezier and stable frame scheduling',()=>{
 const keys=[{frame:0,value:0,ease:'cubic-bezier',bezier:[.25,.1,.25,1]},{frame:10,value:1}];
 assert.ok(interpolateTrack(keys,5)>.5);assert.equal(interpolateTrack(keys,0),0);assert.equal(interpolateTrack(keys,10),1);
 assert.deepEqual(stagger(4,3,2),[2,5,8,11]);assert.deepEqual(sequence([2,3]),[{startFrame:0,durationInFrames:2,endFrameExclusive:2},{startFrame:2,durationInFrames:3,endFrameExclusive:5}]);
 assert.throws(()=>stagger(2,-1));assert.throws(()=>sequence([1,0]));
});
