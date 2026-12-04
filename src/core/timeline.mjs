// Frame intervals are half-open: [startFrame, endFrameExclusive).
const kinds = Object.freeze(["typography","logo","infographic","education","product","three-d","composition"]);
export const SCENE_KINDS = kinds;
export function planVideo(spec) {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) throw new TypeError("spec must be an object");
  const {version,width,height,fps,scenes}=spec;
  if (version!==1) throw new RangeError("unsupported version");
  for (const [key,n] of [["width",width],["height",height]]) {
    if (!Number.isInteger(n)||n<16||n>4096||n%2!==0) throw new RangeError(key+" must be an even integer in [16,4096]");
  }
  if (![24,25,30,50,60].includes(fps)) throw new RangeError("unsupported fps");
  if (!Array.isArray(scenes)||scenes.length<1||scenes.length>200) throw new RangeError("expected 1-200 scenes");
  const seen=new Set();
  let cursor=0;
  const timeline=scenes.map((scene,index)=>{
    if (!scene||typeof scene!=="object"||Array.isArray(scene)) throw new TypeError("invalid scene at "+index);
    const {id,kind,durationInFrames,props}=scene;
    if (typeof id!=="string"||! /^[a-z][a-z0-9-]{0,63}$/.test(id)||seen.has(id)) throw new RangeError("invalid or duplicate scene id at "+index);
    if (!kinds.includes(kind)) throw new RangeError("unsupported scene kind: "+kind);
    if (!Number.isInteger(durationInFrames)||durationInFrames<1||durationInFrames>fps*600) throw new RangeError("invalid duration: "+id);
    if (!props||typeof props!=="object"||Array.isArray(props)) throw new TypeError("props must be an object: "+id);
    let transitionIn;
    if (Object.hasOwn(scene,"transitionIn")) {
      if (index===0) throw new RangeError("The first scene cannot have an incoming transition");
      transitionIn=scene.transitionIn;
      if (!transitionIn||typeof transitionIn!=="object"||Array.isArray(transitionIn)||Object.keys(transitionIn).some(k=>!['type','durationInFrames'].includes(k))||!['type','durationInFrames'].every(k=>Object.hasOwn(transitionIn,k))) throw new TypeError(`Invalid transitionIn for ${id}`);
      if (!['crossfade','wipe','dip'].includes(transitionIn.type)) throw new TypeError(`Unsupported transition type for ${id}`);
      if (!Number.isSafeInteger(transitionIn.durationInFrames)||transitionIn.durationInFrames<2||transitionIn.durationInFrames>=durationInFrames) throw new RangeError(`Transition duration for ${id} must be 2 frames or more and shorter than its scene`);
    }
    seen.add(id);
    const startFrame=cursor;
    cursor+=durationInFrames;
    if (cursor>fps*3600) throw new RangeError("total duration exceeds one hour");
    return {id,kind,startFrame,endFrameExclusive:cursor,durationInFrames,props,...(transitionIn?{transitionIn}:{})};
  });
  return {version,width,height,fps,durationInFrames:cursor,timeline};
}

export function sceneAtFrame(plan,frame){
  if (!Number.isInteger(frame)||frame<0||frame>=plan.durationInFrames) return null;
  const scene=plan.timeline.find(s=>frame>=s.startFrame&&frame<s.endFrameExclusive);
  return scene?{...scene,localFrame:frame-scene.startFrame}:null;
}
