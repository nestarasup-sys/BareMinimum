// Trusted authoring helpers for project code. Never load or evaluate these from a manifest.
export {stagger, sequence} from "./composition.mjs";

export const motion = Object.freeze({
  key(frame,value,ease="linear",bezier){
    if(!Number.isSafeInteger(frame)||frame<0||!Number.isFinite(value))throw new RangeError("Keyframe needs a nonnegative integer frame and finite value");
    if(bezier!==undefined)return Object.freeze({frame,value,ease:"cubic-bezier",bezier:Object.freeze([...bezier])});
    return Object.freeze({frame,value,ease});
  },
  track(...keys){return Object.freeze([...keys].sort((a,b)=>a.frame-b.frame));},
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
