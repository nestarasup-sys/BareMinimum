// Global frame windows: do not slice scenes, captions or motion tracks.
export function planFrameWindows(plan,{maxFrames=900,maxSeconds=30,maxTotalSeconds=300}={}){
  if(!Number.isSafeInteger(plan?.durationInFrames)||plan.durationInFrames<1||![24,25,30,50,60].includes(plan.fps))throw new RangeError('Invalid global timeline');
  if(!Number.isSafeInteger(maxFrames)||maxFrames<1||maxFrames>900||!Number.isFinite(maxSeconds)||maxSeconds<=0||maxSeconds>30||!Number.isFinite(maxTotalSeconds)||maxTotalSeconds<=0||maxTotalSeconds>300)throw new RangeError('Invalid window limits');
  if(plan.durationInFrames>Math.floor(maxTotalSeconds*plan.fps))throw new RangeError('Long project exceeds global duration limit');
  const step=Math.min(maxFrames,Math.floor(maxSeconds*plan.fps));
  if(step<1)throw new RangeError('Window must contain at least one frame');
  const count=Math.ceil(plan.durationInFrames/step);
  if(count>600)throw new RangeError('Long project exceeds 600 windows');
  return Array.from({length:count},(_,index)=>{
    const startFrame=index*step,endFrameExclusive=Math.min(plan.durationInFrames,startFrame+step);
    return {index,startFrame,endFrameExclusive,frames:endFrameExclusive-startFrame};
  });
}

const abort=signal=>{if(signal?.aborted)throw signal.reason instanceof Error?signal.reason:new Error('Render aborted');};
// All callbacks are trusted renderer adapters, never values read from JSON.
// The outgoing last frame of a transition is always outside its own transition,
// because validation requires transition duration < scene duration.
export async function* renderFrameWindow(plan,{startFrame=0,endFrameExclusive=plan.durationInFrames,concurrency=1,signal,renderBase,compose,overlay}={}){
  if(!Number.isSafeInteger(startFrame)||!Number.isSafeInteger(endFrameExclusive)||startFrame<0||endFrameExclusive<=startFrame||endFrameExclusive>plan.durationInFrames)throw new RangeError('Invalid global frame window');
  if(!Number.isSafeInteger(concurrency)||concurrency<1||concurrency>4||![renderBase,compose,overlay].every(fn=>typeof fn==='function'))throw new TypeError('Invalid frame window renderer');
  const timeline=plan.timeline;
  const boundaries=timeline.flatMap(s=>s.transitionIn?[s.startFrame,s.startFrame+s.transitionIn.durationInFrames]:[]).sort((a,b)=>a-b);
  let frozen=null,previous=null;
  for(let start=startFrame;start<endFrameExclusive;){
    abort(signal);
    const scene=timeline.find(s=>start>=s.startFrame&&start<s.endFrameExclusive);
    if(!scene)throw new Error('Frame window outside timeline');
    const active=scene.transitionIn&&start<scene.startFrame+scene.transitionIn.durationInFrames;
    if(active&&frozen?.sceneId!==scene.id){
      const outgoing=scene.startFrame-1;
      const png=previous?.frame===outgoing?previous.png:await renderBase(outgoing);
      abort(signal);frozen={sceneId:scene.id,png};previous=null;
    }
    const boundary=boundaries.find(f=>f>start)??endFrameExclusive;
    const end=Math.min(endFrameExclusive,start+(active?1:concurrency),boundary);
    // Wait for every started task even if one rejects, before caller closes backend.
    const settled=await Promise.allSettled(Array.from({length:end-start},async(_,offset)=>{
      const frame=start+offset;
      let basePng=await renderBase(frame);abort(signal);
      if(active)basePng=await compose(frozen.png,basePng,{type:scene.transitionIn.type,progress:(frame-scene.startFrame+1)/scene.transitionIn.durationInFrames,width:plan.width,height:plan.height});
      abort(signal);const png=await overlay(basePng,frame);abort(signal);
      return {frame,basePng,png};
    }));
    const failure=settled.find(r=>r.status==='rejected');if(failure)throw failure.reason;
    const batch=settled.map(r=>r.value);
    if(timeline.some(s=>s.startFrame===end&&s.transitionIn))previous={frame:end-1,png:batch.at(-1).basePng};
    if(active&&end>=scene.startFrame+scene.transitionIn.durationInFrames)frozen=null;
    for(const {frame,png} of batch){abort(signal);yield {frame,png};}
    start=end;
  }
}
