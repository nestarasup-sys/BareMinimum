// Trusted SDK: compile reusable, pixel-distance paths into ordinary composition layers.
import {sampleMotion} from './programmatic.mjs';
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const range=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const safeLabel=(v,label)=>{if(typeof v!=='string'||!v.trim()||[...v].length>48||/[\u0000-\u001f\u007f]/.test(v))throw new TypeError('Invalid '+label);return v};
const labelWidth=(value,size,width,height)=>[...value].length*size*.48*height/width;

function lineLayer(id,from,to,{width,height,color:fill,strokeWidth}){
  const path=createMotionPath([from,to],{width,height}),segment=path.segments[0];
  return {id,type:'line',fill,length:segment.pixels/Math.min(width,height),strokeWidth,transform:{x:(from[0]+to[0])/2,y:(from[1]+to[1])/2,rotation:segment.angle}};
}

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

// Build a bounded line chart as ordinary v1 composition layers.
export function dataChart(values,options={}){
  const allowed=['width','height','x','y','chartWidth','chartHeight','minValue','maxValue','idPrefix','seriesLabel','minLabel','maxLabel','units','seriesColor','gridColor','strokeWidth'];
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!allowed.includes(k)))throw new TypeError('Invalid dataChart options');
  const {width,height,x=.16,y=.25,chartWidth=.68,chartHeight=.38,minValue=0,maxValue=100,idPrefix='chart',seriesLabel='Measured value',minLabel='Start',maxLabel='End',units='',seriesColor='#63d9ed',gridColor='#38505d',strokeWidth=.004}=options;
  if(!integer(width,16,4096)||!integer(height,16,4096))throw new RangeError('Chart requires canvas dimensions in [16,4096]');
  if(!range(minValue,-1e6,1e6)||!range(maxValue,-1e6,1e6)||maxValue<=minValue)throw new RangeError('Chart requires a finite increasing value domain');
  if(!Array.isArray(values)||values.length<2||values.length>24||values.some(v=>!range(v,minValue,maxValue)))throw new RangeError('Chart values must contain 2-24 finite points inside the declared range');
  if(!/^[a-z][a-z0-9-]{0,19}$/.test(idPrefix)||![x,y,chartWidth,chartHeight].every(Number.isFinite)||x<.08||y<.12||chartWidth<.3||chartHeight<.16||x+chartWidth>.92||y+chartHeight>.78||!range(strokeWidth,.001,.025)||!color(seriesColor)||!color(gridColor))throw new RangeError('Invalid chart bounds, ID, width or colors');
  safeLabel(seriesLabel,'series label');safeLabel(minLabel,'minimum label');safeLabel(maxLabel,'maximum label');if(units!=='')safeLabel(units,'units');
  const valueMin=`${minValue} ${units}`.trim(),valueMax=`${maxValue} ${units}`.trim();
  if(labelWidth(units?`${seriesLabel} (${units})`:seriesLabel,.026,width,height)>chartWidth*.92)throw new RangeError('Chart series label does not fit above the plot');
  if(labelWidth(valueMin,.022,width,height)>2*(x-.055)||labelWidth(valueMax,.022,width,height)>2*(x-.055))throw new RangeError('Chart value labels do not fit in the left margin');
  if(labelWidth(minLabel,.021,width,height)>2*x||labelWidth(maxLabel,.021,width,height)>2*(1-x-chartWidth))throw new RangeError('Chart endpoint labels do not fit inside the canvas');
  const points=values.map((v,i)=>[x+chartWidth*i/(values.length-1),y+chartHeight*(1-(v-minValue)/(maxValue-minValue))]);
  const layers=[];
  for(let i=0;i<=2;i++){
    const gy=y+chartHeight*i/2;
    layers.push(lineLayer(`${idPrefix}-grid-${i}`,[x,gy],[x+chartWidth,gy],{width,height,color:gridColor,strokeWidth:.0015}));
  }
  layers.push(lineLayer(`${idPrefix}-axis-x`,[x,y+chartHeight],[x+chartWidth,y+chartHeight],{width,height,color:'#9cb4bf',strokeWidth:.002}));
  layers.push(lineLayer(`${idPrefix}-axis-y`,[x,y],[x,y+chartHeight],{width,height,color:'#9cb4bf',strokeWidth:.002}));
  for(let i=1;i<points.length;i++)layers.push(lineLayer(`${idPrefix}-series-${i-1}`,points[i-1],points[i],{width,height,color:seriesColor,strokeWidth}));
  for(let i=0;i<points.length;i++)layers.push({id:`${idPrefix}-point-${i}`,type:'circle',radius:.009,fill:seriesColor,transform:{x:points[i][0],y:points[i][1]}});
  layers.push({id:`${idPrefix}-series-label`,type:'text',text:units?`${seriesLabel} (${units})`:seriesLabel,size:.026,fill:'#d6e8ef',transform:{x:x+chartWidth/2,y:y-.06}});
  layers.push({id:`${idPrefix}-min-label`,type:'text',text:valueMin,size:.022,fill:'#a9bec8',transform:{x:x-.055,y:y+chartHeight}});
  layers.push({id:`${idPrefix}-max-label`,type:'text',text:valueMax,size:.022,fill:'#a9bec8',transform:{x:x-.055,y}});
  layers.push({id:`${idPrefix}-x-min`,type:'text',text:minLabel,size:.021,fill:'#a9bec8',transform:{x,y:y+chartHeight+.055}});
  layers.push({id:`${idPrefix}-x-max`,type:'text',text:maxLabel,size:.021,fill:'#a9bec8',transform:{x:x+chartWidth,y:y+chartHeight+.055}});
  return {layers,stats:{points:values.length,segments:values.length-1,layers:layers.length,domain:[minValue,maxValue]}};
}
