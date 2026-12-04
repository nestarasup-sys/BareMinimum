// Trusted SDK: compile reusable, pixel-distance paths into ordinary composition layers.
import {sampleMotion} from './programmatic.mjs';
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const range=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);

export function createMotionPath(points,{width,height}={}){
  if(!integer(width,16,4096)||!integer(height,16,4096))throw new RangeError('Path requires canvas dimensions in [16,4096]');
  if(!Array.isArray(points)||points.length<2||points.length>16)throw new RangeError('Path requires 2-16 points');
  const vertices=points.map(p=>{
    if(!Array.isArray(p)||p.length!==2||!range(p[0],0,1)||!range(p[1],0,1))throw new RangeError('Path points must be normalized [x,y] pairs in [0,1]');
    return Object.freeze([...p]);
  });
  let length=0;
  const segments=[];
  for(let i=1;i<vertices.length;i++){
    const from=vertices[i-1],to=vertices[i],dx=(to[0]-from[0])*width,dy=(to[1]-from[1])*height;
    const pixels=Math.hypot(dx,dy);
    if(pixels<.01)throw new RangeError('Path contains a zero-length or subpixel segment');
    segments.push(Object.freeze({from,to,pixels,start:length,end:length+pixels,angle:Math.atan2(dy,dx)*180/Math.PI}));
    length+=pixels;
  }
  function at(progress){
    if(!range(progress,0,1))throw new RangeError('Path progress must be in [0,1]');
    if(progress===0)return {x:vertices[0][0],y:vertices[0][1],angle:segments[0].angle};
    if(progress===1)return {x:vertices.at(-1)[0],y:vertices.at(-1)[1],angle:segments.at(-1).angle};
    const distance=progress*length,segment=segments.find(s=>distance<s.end)??segments.at(-1);
    const t=Math.max(0,Math.min(1,(distance-segment.start)/segment.pixels));
    return {x:segment.from[0]+(segment.to[0]-segment.from[0])*t,y:segment.from[1]+(segment.to[1]-segment.from[1])*t,angle:segment.angle};
  }
  return Object.freeze({length,width,height,points:Object.freeze(vertices),segments:Object.freeze(segments),at});
}

// Finite packets rather than endless wrap: hidden before entry and after exit.
// This models a diagram's visual flow, not fluid dynamics or a physical rate.
export function routeFlow(points,options={}){
  const allowed=['width','height','durationInFrames','travelFrames','spacingFrames','count','startFrame','radius','lineWidth','routeColor','markerColor','idPrefix','tolerance'];
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!allowed.includes(k)))throw new TypeError('Invalid routeFlow options');
  const {width,height,durationInFrames,travelFrames,spacingFrames=10,count=4,startFrame=0,radius=.012,lineWidth=.006,routeColor='#35536b',markerColor='#63d9ed',idPrefix='flow',tolerance=.001}=options;
  if(!integer(durationInFrames,2,3600)||!integer(travelFrames,2,durationInFrames)||!integer(spacingFrames,0,durationInFrames)||!integer(count,1,12)||!integer(startFrame,0,durationInFrames-1))throw new RangeError('Invalid routeFlow timing or count');
  if(startFrame+(count-1)*spacingFrames+travelFrames>durationInFrames)throw new RangeError('Flow packets do not fit in the scene');
  if(typeof idPrefix!=='string'||!/^[a-z][a-z0-9-]{0,19}$/.test(idPrefix)||!color(routeColor)||!color(markerColor)||!range(radius,.001,.1)||!range(lineWidth,.001,.1)||!range(tolerance,0,.02))throw new TypeError('Invalid routeFlow style');
  const path=createMotionPath(points,{width,height}),unit=Math.min(width,height),layers=[];
  for(const [i,s] of path.segments.entries()){
    const length=s.pixels/unit;
    if(!range(length,.001,2))throw new RangeError('Route segment is outside line primitive limits; split long segments');
    layers.push({id:`${idPrefix}-line-${i}`,type:'line',fill:routeColor,length,strokeWidth:lineWidth,transform:{x:(s.from[0]+s.to[0])/2,y:(s.from[1]+s.to[1])/2,rotation:s.angle}});
  }
  const sampled=sampleMotion(travelFrames,({progress})=>{const {x,y}=path.at(progress);return {x,y};},{tolerances:{x:tolerance,y:tolerance}});
  for(let i=0;i<count;i++){
    const start=startFrame+i*spacingFrames,end=start+travelFrames-1;
    const tracks=Object.fromEntries(Object.entries(sampled.tracks).map(([k,keys])=>[k,keys.map(key=>({...key,frame:key.frame+start}))]));
    const opacity=[];
    if(start>0)opacity.push({frame:0,value:0,ease:'hold'});
    opacity.push({frame:start,value:1,ease:'hold'});
    if(end+1<durationInFrames)opacity.push({frame:end+1,value:0});
    tracks.opacity=opacity;
    layers.push({id:`${idPrefix}-dot-${i}`,type:'circle',fill:markerColor,radius,tracks});
  }
  const keyframes=layers.reduce((n,l)=>n+Object.values(l.tracks??{}).reduce((a,t)=>a+t.length,0),0);
  return {layers,stats:{pathPixels:path.length,segments:path.segments.length,markers:count,keyframes,maxError:Math.max(sampled.stats.x.maxError,sampled.stats.y.maxError)}};
}
