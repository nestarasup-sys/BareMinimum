// Deterministic, closed SVG composition primitives. Manifest values never become markup.
import {escapeXml, fitTextSize, validateSafeText} from "../render/text.mjs";
import {validateTypography,renderTypography} from "./typography.mjs";
import {validateImageLayer,renderImageLayer} from "./image-layer.mjs";

const LIMITS = Object.freeze({x:[-1,2],y:[-1,2],scale:[0,4],rotation:[-1440,1440],opacity:[0,1]});
const EASINGS = Object.freeze(["linear","ease-in","ease-out","ease-in-out","hold","sine-in-out","back-out","cubic-bezier"]);
const DEFAULTS = Object.freeze({x:0.5,y:0.5,scale:1,rotation:0,opacity:1});
const BASE_TYPES = Object.freeze({rect:["width","height","radius"],circle:["radius"],ellipse:["radiusX","radiusY"],text:["text","size"],line:["length","strokeWidth"],polygon:["points"],particles:["count","seed","spread","size"]});
const MAX_LAYERS=96, MAX_DEPTH=3, MAX_POINTS=32, MAX_STOPS=8, MAX_PARTICLES=300, MAX_TRACK_KEYS=64;
const n = v => Number(v.toFixed(4));
const object = (value,allowed,required,label) => {
  if (!value || typeof value!=="object" || Array.isArray(value) || Object.keys(value).some(k=>!allowed.includes(k)) || required.some(k=>!Object.hasOwn(value,k))) throw new TypeError(`Invalid ${label}`);
};
const range = (v,lo,hi,label) => {if(!Number.isFinite(v)||v<lo||v>hi)throw new RangeError(`${label} must be in [${lo},${hi}]`)};
const color = v => {if(typeof v!=="string"||!/^#[0-9a-f]{6}$/i.test(v))throw new TypeError("Expected #RRGGBB color")};
function validateFill(layer) {
  const hasGradient=Object.hasOwn(layer,"gradient");
  if(hasGradient){
    object(layer.gradient,["stops","angle"],["stops"],"gradient");
    if(!Array.isArray(layer.gradient.stops)||layer.gradient.stops.length<2||layer.gradient.stops.length>MAX_STOPS)throw new RangeError("Gradient requires 2-8 stops");
    let prev=-1;
    for(const stop of layer.gradient.stops){object(stop,["offset","color"],["offset","color"],"gradient stop");range(stop.offset,0,1,"gradient offset");if(stop.offset<=prev)throw new RangeError("Gradient stops must be strictly increasing");prev=stop.offset;color(stop.color)}
    if(Object.hasOwn(layer.gradient,"angle"))range(layer.gradient.angle,0,360,"gradient angle");
  } else color(layer.fill);
  if(Object.hasOwn(layer,"stroke")){object(layer.stroke,["color","width"],["color","width"],"stroke");color(layer.stroke.color);range(layer.stroke.width,.001,.1,"stroke width")}
}
function validateTracks(tracks,duration,state){
  object(tracks,Object.keys(LIMITS),[],"tracks");
  for(const [property,keys] of Object.entries(tracks)){
    if(!Array.isArray(keys)||keys.length<1||keys.length>MAX_TRACK_KEYS)throw new RangeError(`Expected 1-${MAX_TRACK_KEYS} keyframes per track`);
    let previous=-1;
    for(const key of keys){
      state.keys++;if(state.keys>2048)throw new RangeError("Composition keyframe budget is 2048");
      object(key,["frame","value","ease","bezier"],["frame","value"],"keyframe");
      if(!Number.isSafeInteger(key.frame)||key.frame<=previous||key.frame>=duration)throw new RangeError("Keyframe frames must be strictly increasing inside scene");previous=key.frame;
      range(key.value,...LIMITS[property],property);
      if(Object.hasOwn(key,"ease")&&!EASINGS.includes(key.ease))throw new TypeError("Unknown easing");
      if(key.ease==="cubic-bezier"){
        if(!Array.isArray(key.bezier)||key.bezier.length!==4)throw new TypeError("cubic-bezier requires four numbers");
        key.bezier.forEach((v,i)=>range(v,i%2===0?0:-2,i%2===0?1:2,"bezier control"));
      } else if(Object.hasOwn(key,"bezier")) throw new TypeError("bezier is only valid with cubic-bezier easing");
    }
  }
}
function validateLayer(layer,duration,depth,state){
  try{validateLayerFields(layer,duration,depth,state);}
  catch(error){throw new Error(`Layer ${typeof layer?.id==="string"?layer.id:"<unknown>"}: ${error.message}`,{cause:error});}
}
function validateLayerFields(layer,duration,depth,state){
  state.layers++;if(state.layers>MAX_LAYERS)throw new RangeError(`Composition complexity exceeds ${MAX_LAYERS} layers`);
  if(typeof layer?.type!=="string"||!(["group","image",...Object.keys(BASE_TYPES)].includes(layer.type)))throw new TypeError("Unknown layer type; type must be a string");
  const common=["id","type","fill","gradient","stroke","transform","tracks","reveal","glow"];
  if(layer.type==="group"){
    object(layer,["id","type","layers","transform","tracks","reveal","glow"],["id","type","layers"],"group");
    if(depth>=MAX_DEPTH)throw new RangeError(`Group depth exceeds ${MAX_DEPTH}`);
    if(!Array.isArray(layer.layers)||layer.layers.length<1||layer.layers.length>MAX_LAYERS)throw new RangeError("Group requires 1-96 layers");
    layer.layers.forEach(child=>validateLayer(child,duration,depth+1,state));
  } else if(layer.type==="image"){
    object(layer,["id","type","path","width","height","fit","focus","transform","tracks","reveal","glow"],["id","type","path","width","height","fit"],"image layer");
    validateImageLayer(layer);
  } else {
    object(layer,[...common,...BASE_TYPES[layer.type],...(layer.type==="text"?["typography"]:[])],["id","type",...BASE_TYPES[layer.type]],"layer");
    const type=layer.type;
    if(type!=="particles"&& !Object.hasOwn(layer,"fill")&&!Object.hasOwn(layer,"gradient"))throw new TypeError("Shape requires fill or gradient");
    if(type==="rect"){range(layer.width,.001,2,"width");range(layer.height,.001,2,"height");range(layer.radius,0,.5,"radius")}
    if(type==="circle")range(layer.radius,.001,1,"radius");
    if(type==="ellipse"){range(layer.radiusX,.001,1,"radiusX");range(layer.radiusY,.001,1,"radiusY")}
    if(type==="line"){range(layer.length,.001,2,"length");range(layer.strokeWidth,.001,.1,"strokeWidth")}
    if(type==="text"){
      validateSafeText(layer.text,"composition text",Object.hasOwn(layer,"typography")?240:100);
      if(Object.hasOwn(layer,"typography"))validateTypography(layer.text,layer.typography);
      if(Object.hasOwn(layer,"typography")&&layer.typography.fontId&&(layer.stroke||layer.gradient))throw new TypeError("Custom fontId currently requires text fill without stroke or gradient");
      if(!layer.text.trim())throw new TypeError("Composition text cannot be blank");range(layer.size,.01,.25,"size");
    }
    if(type==="polygon"){
      if(!Array.isArray(layer.points)||layer.points.length<3||layer.points.length>MAX_POINTS)throw new RangeError(`Polygon requires 3-${MAX_POINTS} points`);
      for(const point of layer.points){if(!Array.isArray(point)||point.length!==2)throw new TypeError("Polygon points must be [x,y]");point.forEach((v,i)=>range(v,-1,1,`point ${i}`))}
    }
    if(type==="particles"){
      if(!Number.isSafeInteger(layer.seed)||layer.seed<0||layer.seed>0xffffffff)throw new RangeError("Particle seed must be an unsigned 32-bit integer");
      if(Object.hasOwn(layer,"fill"))color(layer.fill);
      range(layer.count,1,MAX_PARTICLES,"particle count");range(layer.spread,.001,1,"particle spread");range(layer.size,.001,.08,"particle size");
      state.particles+=layer.count;if(state.particles>MAX_PARTICLES)throw new RangeError(`Composition particle budget is ${MAX_PARTICLES}`);
    }
    if(Object.hasOwn(layer,"fill")||Object.hasOwn(layer,"gradient"))validateFill(layer);
    if(Object.hasOwn(layer,"stroke")&&!['rect','circle','ellipse','polygon','text'].includes(type))throw new TypeError(`stroke is not supported on ${type}`);
  }
  if(typeof layer.id!=="string"||! /^[a-z][a-z0-9-]{0,31}$/.test(layer.id)||state.ids.has(layer.id))throw new TypeError("Invalid or duplicate layer id");state.ids.add(layer.id);
  if(Object.hasOwn(layer,"transform")){object(layer.transform,Object.keys(LIMITS),[],"transform");for(const [k,v] of Object.entries(layer.transform))range(v,...LIMITS[k],k)}
  if(Object.hasOwn(layer,"tracks"))validateTracks(layer.tracks,duration,state);
  if(Object.hasOwn(layer,"reveal")){object(layer.reveal,["shape","start","end"],["shape"],"reveal");if(!["wipe","circle"].includes(layer.reveal.shape))throw new TypeError("Reveal shape must be wipe or circle");range(layer.reveal.start??0,0,1,"reveal start");range(layer.reveal.end??1,0,1,"reveal end");if((layer.reveal.end??1)<=(layer.reveal.start??0))throw new RangeError("Reveal end must follow start")}
  if(Object.hasOwn(layer,"glow"))range(layer.glow,0,12,"glow radius");
}
export function validateComposition(props,duration){
  object(props,["background","layers"],["background","layers"],"composition props");color(props.background);
  if(!Number.isSafeInteger(duration)||duration<1)throw new RangeError("Invalid composition duration");
  if(!Array.isArray(props.layers)||props.layers.length<1||props.layers.length>MAX_LAYERS)throw new RangeError(`Expected 1-${MAX_LAYERS} layers`);
  const state={ids:new Set(),particles:0,layers:0,keys:0};props.layers.forEach(layer=>validateLayer(layer,duration,0,state));
}
function cubicBezier(t,points){
  const [x1,y1,x2,y2]=points, curve=(u,a,b)=>3*(1-u)**2*u*a+3*(1-u)*u*u*b+u**3;
  let lo=0,hi=1,u=t;
  for(let i=0;i<16;i++){const x=curve(u,x1,x2);if(Math.abs(x-t)<1e-6)break;if(x<t)lo=u;else hi=u;u=(lo+hi)/2}
  return curve(u,y1,y2);
}
function ease(t,key){switch(key?.ease){case"hold":return 0;case"ease-in":return t**3;case"ease-out":return 1-(1-t)**3;case"ease-in-out":return t*t*(3-2*t);case"sine-in-out":return (1-Math.cos(Math.PI*t))/2;case"back-out":{const c=1.70158;return 1+(c+1)*(t-1)**3+c*(t-1)**2}case"cubic-bezier":return cubicBezier(t,key.bezier);default:return t}}
export function interpolateTrack(keys,frame){
  if(frame<=keys[0].frame)return keys[0].value;
  for(let i=1;i<keys.length;i++)if(frame<keys[i].frame){const a=keys[i-1],b=keys[i],t=(frame-a.frame)/(b.frame-a.frame);return a.value+(b.value-a.value)*ease(t,a)}
  return keys.at(-1).value;
}
export function layerTransform(layer,frame,local=false){const result={...DEFAULTS,...(local?{x:0,y:0}:{}),...layer.transform};for(const [k,keys]of Object.entries(layer.tracks??{}))result[k]=interpolateTrack(keys,frame);return result}
export function stagger(count,step=1,start=0){if(!Number.isSafeInteger(count)||count<0||count>10_000||!Number.isSafeInteger(step)||step<0||!Number.isSafeInteger(start)||start<0)throw new RangeError("Invalid stagger arguments");return Array.from({length:count},(_,i)=>start+i*step)}
export function sequence(durations){if(!Array.isArray(durations)||durations.length>10_000||durations.some(n=>!Number.isSafeInteger(n)||n<1))throw new RangeError("Sequence durations must be positive frame counts");let cursor=0;return durations.map(duration=>{const result={startFrame:cursor,durationInFrames:duration,endFrameExclusive:cursor+duration};cursor+=duration;return result})}
function stableRandom(seed,index){let x=(seed+Math.imul(index+1,0x9e3779b9))>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;return x/4294967296}
function paint(layer,id){if(layer.gradient){const stops=layer.gradient.stops.map(s=>`<stop offset="${n(s.offset*100)}%" stop-color="${s.color}"/>`).join("");return`url(#${id}-gradient)`}return layer.fill}
function shapeMarkup(layer,width,height,frame,defs,prefix,duration,preparedLayout){
  const size=Math.min(width,height),fillId=`${prefix}-${layer.id}`,fill=paint(layer,fillId);if(layer.gradient){const angle=(layer.gradient.angle??0)*Math.PI/180,x=Math.cos(angle),y=Math.sin(angle),stops=layer.gradient.stops.map(s=>`<stop offset="${n(s.offset*100)}%" stop-color="${s.color}"/>`).join("");defs.push(`<linearGradient id="${fillId}-gradient" x1="${n(.5-x/2)}" y1="${n(.5-y/2)}" x2="${n(.5+x/2)}" y2="${n(.5+y/2)}">${stops}</linearGradient>`)}
  let mark="";
  if(layer.type==="rect"){const w=layer.width*width,h=layer.height*height;mark=`<rect x="${n(-w/2)}" y="${n(-h/2)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(layer.radius*size,w/2,h/2))}" fill="${fill}"/>`}
  else if(layer.type==="circle")mark=`<circle r="${n(layer.radius*size)}" fill="${fill}"/>`;
  else if(layer.type==="ellipse")mark=`<ellipse rx="${n(layer.radiusX*size)}" ry="${n(layer.radiusY*size)}" fill="${fill}"/>`;
  else if(layer.type==="line")mark=`<line x1="${n(-layer.length*size/2)}" x2="${n(layer.length*size/2)}" stroke="${fill}" stroke-width="${n(layer.strokeWidth*size)}" stroke-linecap="round"/>`;
  else if(layer.type==="polygon")mark=`<polygon points="${layer.points.map(([x,y])=>`${n(x*size)} ${n(y*size)}`).join(" ")}" fill="${fill}"/>`;
  else if(layer.type==="text"&&Object.hasOwn(layer,"typography"))mark=renderTypography(layer,width,height,fill,preparedLayout);
  else if(layer.type==="text"){const font=fitTextSize(layer.text,Math.min(width*.86,layer.size*size*10),layer.size*size);mark=`<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-weight="700" font-size="${n(font)}" fill="${fill}">${escapeXml(layer.text)}</text>`}
  else if(layer.type==="particles"){
    const p=duration<=1?0:frame/(duration-1), colorValue=layer.fill??"#ffffff";
    mark=Array.from({length:layer.count},(_,i)=>{const a=stableRandom(layer.seed,i),b=stableRandom(layer.seed^0xa511e9b3,i),c=stableRandom(layer.seed^0x63d83595,i);const x=(a-.5)*layer.spread*size,y=(b-.5)*layer.spread*size+(p-.5)*layer.spread*size;return`<circle cx="${n(x)}" cy="${n(y)}" r="${n(layer.size*size*(.45+c*.55))}" fill="${colorValue}" opacity="${n(.3+.7*(1-Math.abs(p-.5))) }"/>`}).join("");
  }
  if(layer.stroke){const sw=layer.stroke.width*size,attrs=`stroke="${layer.stroke.color}" stroke-width="${n(sw)}" stroke-linejoin="round" paint-order="stroke fill"`;if(layer.type==="text")mark=mark.replace("<text ",`<text ${attrs} `);else mark=mark.replace(/fill="([^"]+)"/,`fill="$1" ${attrs}`)}
  if(layer.glow>0){defs.push(`<filter id="${fillId}-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${n(layer.glow/2)}" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`)}
  return mark;
}
function renderLayers(layers,width,height,frame,defs,duration,prefix,local=false,resources,sceneId){
  return layers.map(layer=>{
    const t=layerTransform(layer,frame,local);let content,clip;
    if(layer.type==="group")content=renderLayers(layer.layers,width,height,frame,defs,duration,prefix,true,resources,sceneId);
    else if(layer.type==="image")content=renderImageLayer(layer,width,height,resources?.image(sceneId,layer.id));
    else content=shapeMarkup(layer,width,height,frame,defs,prefix,duration,resources?.layout(sceneId,layer.id));
    if(layer.glow>0&&!defs.some(def=>def.includes(`id="${prefix}-${layer.id}-glow"`)))defs.push(`<filter id="${prefix}-${layer.id}-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${n(layer.glow/2)}" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    if(layer.reveal){const p=duration<=1?1:frame/(duration-1),start=layer.reveal.start??0,end=layer.reveal.end??1,progress=Math.max(0,Math.min(1,(p-start)/(end-start)));clip=`${prefix}-reveal-${layer.id}`;if(layer.reveal.shape==="wipe")defs.push(`<clipPath id="${clip}" clipPathUnits="userSpaceOnUse"><rect x="0" y="0" width="${n(width*progress)}" height="${height}"/></clipPath>`);else defs.push(`<clipPath id="${clip}" clipPathUnits="userSpaceOnUse"><circle cx="${width/2}" cy="${height/2}" r="${n(Math.hypot(width,height)*progress)}"/></clipPath>`);}
    const filter=layer.glow>0?` filter="url(#${prefix}-${layer.id}-glow)"`:"";
    const transformed=`<g opacity="${n(t.opacity)}" transform="translate(${n(t.x*width)} ${n(t.y*height)}) rotate(${n(t.rotation)}) scale(${n(t.scale)})"${filter}>${content}</g>`;
    return clip?`<g clip-path="url(#${clip})">${transformed}</g>`:transformed;
  }).join("");
}
export function renderComposition(scene,width,height,prefix=scene.id,resources){const defs=[];const content=renderLayers(scene.props.layers,width,height,scene.localFrame,defs,scene.durationInFrames,prefix,false,resources,scene.id);return`${defs.length?`<defs>${defs.join("")}</defs>`:""}<rect width="${width}" height="${height}" fill="${scene.props.background}"/>${content}`}
