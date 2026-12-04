// Trusted authoring helpers for project code. Never load or evaluate these from a manifest.
export {stagger, sequence} from "./composition.mjs";

export const motion = Object.freeze({
  key(frame,value,ease="linear",bezier){
    if(!Number.isSafeInteger(frame)||frame<0||!Number.isFinite(value))throw new RangeError("Keyframe needs a nonnegative integer frame and finite value");
    if(bezier!==undefined)return Object.freeze({frame,value,ease:"cubic-bezier",bezier:Object.freeze([...bezier])});
    return Object.freeze({frame,value,ease});
  },
  track(...keys){return Object.freeze([...keys].sort((a,b)=>a.frame-b.frame));},
  orbit({centerX=.5,centerY=.5,radiusX=.2,radiusY=radiusX,turns=1,phase=0,direction=1}={}){
    if([centerX,centerY,radiusX,radiusY,turns,phase].some(value=>!Number.isFinite(value))||radiusX<0||radiusY<0||Math.abs(turns)>20||![-1,1].includes(direction))throw new RangeError("Invalid orbit parameters");
    return ({progress})=>{if(!Number.isFinite(progress)||progress<0||progress>1)throw new RangeError("Orbit progress must be in [0,1]");const angle=(phase+direction*progress*turns)*Math.PI*2;return{x:centerX+Math.cos(angle)*radiusX,y:centerY+Math.sin(angle)*radiusY};};
  },
});

export const layers = Object.freeze({
  rect:(id,fill,width,height,radius=0,extra={})=>({id,type:"rect",fill,width,height,radius,...extra}),
  ellipse:(id,fill,radiusX,radiusY,extra={})=>({id,type:"ellipse",fill,radiusX,radiusY,...extra}),
  polygon:(id,fill,points,extra={})=>({id,type:"polygon",fill,points,...extra}),
  text:(id,fill,text,size,extra={})=>({id,type:"text",fill,text,size,...extra}),
  group:(id,children,extra={})=>({id,type:"group",layers:children,...extra}),
  particles:(id,seed,count,spread,size,extra={})=>({id,type:"particles",seed,count,spread,size,...extra}),
});

export const transitionIn = (type,durationInFrames)=>({type,durationInFrames});

export {sampleMotion} from "./programmatic.mjs";

export const text = Object.freeze({
  staggerReveal(value,{durationInFrames,mode="word",locale="und",idPrefix="reveal",fill="#ffffff",size=.08,x=.5,y=.5,lineStep=.12,stepFrames=4,entranceFrames=7}={}){
    if(typeof value!=="string"||!value.trim()||!Number.isSafeInteger(durationInFrames)||durationInFrames<1||!Number.isSafeInteger(stepFrames)||stepFrames<0||!Number.isSafeInteger(entranceFrames)||entranceFrames<1||typeof locale!=="string"||!locale||! /^[a-z][a-z0-9-]{0,20}$/.test(idPrefix)||!/^#[0-9a-f]{6}$/i.test(fill)||![size,x,y,lineStep].every(Number.isFinite)||size<=0||size>.25||x<0||x>1||y<0||y>1||lineStep<0)throw new TypeError("Invalid staggerReveal options");
    const segmenter=new Intl.Segmenter(locale,{granularity:mode==="word"?"word":"grapheme"});
    if(!["word","grapheme"].includes(mode))throw new TypeError("mode must be word or grapheme");
    const segments=[...segmenter.segment(value)];
    const positioned=mode==="grapheme"?segments.map(item=>({unit:item.segment,index:item.index})):[];
    if(mode==="word"){
      let prefix="";
      for(const item of segments){
        if(item.isWordLike){positioned.push({unit:`${prefix}${item.segment}`,index:item.index});prefix="";}
        else if(item.segment.trim()){if(positioned.length)positioned.at(-1).unit+=item.segment;else prefix+=item.segment;}
      }
      if(prefix){if(positioned.length)positioned.at(-1).unit+=prefix;else positioned.push({unit:prefix,index:0});}
    }
    const units=positioned.filter(item=>item.unit.trim());
    if(!units.length||units.length>96||units.some(({unit})=>[...unit].length>100))throw new RangeError("Stagger text requires 1-96 units of at most 100 code points");
    if(stepFrames>0&&(units.length-1)*stepFrames>=durationInFrames)throw new RangeError("durationInFrames cannot accommodate the requested text stagger");
    return units.map(({unit,index},unitIndex)=>{
      const start=Math.min(durationInFrames-1,unitIndex*stepFrames),end=Math.min(durationInFrames-1,start+entranceFrames);
      const offset=mode==="word"?{x,y:y+(unitIndex-(units.length-1)/2)*lineStep}:{x:x+(index-(segments.length-1)/2)*Math.min(.8/Math.max(1,segments.length-1),.12),y};
      const tracks={};
      if(end>start){tracks.opacity=[{frame:start,value:0,ease:"ease-out"},{frame:end,value:1}];tracks.scale=[{frame:start,value:.9},{frame:end,value:1}];tracks.y=[{frame:start,value:offset.y+.025,ease:"ease-out"},{frame:end,value:offset.y}];}
      return {id:`${idPrefix}-${index}`,type:"text",fill,text:unit,size,transform:{...offset,...(end===start?{opacity:1}:{})},...(Object.keys(tracks).length?{tracks}:{})};
    });
  },
});

export {layoutTypography} from "./typography.mjs";
export {createStyleBible,layoutZones,zonesOverlap,zoneForRole} from "./art-direction.mjs";

export {validateCameraRig,sampleCameraRig} from "../render/3d/camera-rig.mjs";

const copyData=value=>structuredClone(value);
const geometry=(type,parameters={})=>({type,...copyData(parameters)});
export const threeD=Object.freeze({
  geometry:Object.freeze({
    box:parameters=>geometry('box',parameters),
    sphere:parameters=>geometry('sphere',parameters),
    cylinder:parameters=>geometry('cylinder',parameters),
    cone:parameters=>geometry('cone',parameters),
    torus:parameters=>geometry('torus',parameters),
    icosahedron:parameters=>geometry('icosahedron',parameters),
    dodecahedron:parameters=>geometry('dodecahedron',parameters),
  }),
  object(id,shape,material,{parentId,position,rotation,scale}={}){
    const result={id,geometry:copyData(shape),material:copyData(material)};
    if(parentId!==undefined)result.parentId=parentId;
    if(position!==undefined)result.position=[...position];
    if(rotation!==undefined)result.rotation=[...rotation];
    if(scale!==undefined)result.scale=[...scale];
    return result;
  },
  material:specification=>copyData(specification),
});

export {createMotionPath,routeFlow,dataChart} from "./diagram.mjs";
export {simulateParticleField} from "./simulation.mjs";
