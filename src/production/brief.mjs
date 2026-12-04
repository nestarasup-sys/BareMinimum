// Structured authoring input -> manifest and storyboard. Not a natural-language model.
import {SCENE_KINDS} from "../core/timeline.mjs";
import {prepareCaptionStyle} from "../audio/captions.mjs";
import {createStyleBible} from "../creative/art-direction.mjs";
const FORMATS=Object.freeze({"portrait":[720,1280],"landscape":[1280,720],"square":[720,720]});
function record(value,required,optional,label){
  if(!value||typeof value!=="object"||Array.isArray(value)||required.some(k=>!Object.hasOwn(value,k))||Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))throw new TypeError("Invalid "+label+" fields");
}

function note(value,max,label){
  if(typeof value!=="string"||!value.trim()||Array.from(value).length>max||/[\u0000-\u001f\u007f\ufffe\uffff\ud800-\udfff]/u.test(value))throw new TypeError("Invalid "+label);
}

function ms(value,min,max,label){
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError(label+" must be integer ms in ["+min+","+max+"]");
}

export function compileBrief(brief){
  record(brief,["version","title","audience","objective","direction","format","fps","beats"],["theme","captionStyle","artDirection"],"brief");
  if(brief.version!==1)throw new RangeError("Unsupported brief version");
  for(const [field,limit] of [["title",100],["audience",160],["objective",300],["direction",400]])note(brief[field],limit,field);
  if(typeof brief.format!=="string"||!Object.hasOwn(FORMATS,brief.format))throw new RangeError("Unknown format");
  if(![24,25,30,50,60].includes(brief.fps))throw new RangeError("Unsupported fps");
  const theme=Object.hasOwn(brief,"theme")?brief.theme:"dark";
  if(!["dark","light"].includes(theme))throw new RangeError("Unsupported theme");
  const captionStyle=Object.hasOwn(brief,"captionStyle")?prepareCaptionStyle(brief.captionStyle,theme):prepareCaptionStyle({version:1,preset:"clean",output:"burn-in"},theme);
  const artDirection=createStyleBible({...brief.artDirection,theme});
  if(!Array.isArray(brief.beats)||brief.beats.length<1||brief.beats.length>24)throw new RangeError("Expected 1-24 beats");
  const [width,height]=FORMATS[brief.format],fps=brief.fps;
  const frameAt=t=>Math.round(t*fps/1000);
  let elapsed=0;
  const ids=new Set(),scenes=[],captions=[],cues=[],shots=[];
  for(const beat of brief.beats){
    try{
    record(beat,["id","kind","durationMs","intent","props"],["caption","transition","sfx"],`beat ${typeof beat?.id==="string"?beat.id:"<unknown>"}`);
    if(typeof beat.id!=="string"||!/^[a-z][a-z0-9-]{0,63}$/.test(beat.id)||ids.has(beat.id))throw new TypeError("Invalid or duplicate beat id");
    ids.add(beat.id);
    if(!SCENE_KINDS.includes(beat.kind))throw new RangeError("Unsupported beat kind");
    ms(beat.durationMs,100,30000,"durationMs");note(beat.intent,300,"intent");
    if(!beat.props||typeof beat.props!=="object"||Array.isArray(beat.props))throw new TypeError("Invalid scene props");
    const startMs=elapsed,endMs=elapsed+beat.durationMs,startFrame=frameAt(startMs),endFrame=frameAt(endMs);
    const durationInFrames=endFrame-startFrame;
    if(endMs>30000||endFrame>900)throw new RangeError("Brief exceeds default render budget (30 s / 900 frames)");
    const scene={id:beat.id,kind:beat.kind,durationInFrames,props:beat.props};
    if(Object.hasOwn(beat,"transition")){
      record(beat.transition,["type","durationMs"],[],"transition");
      if(scenes.length===0||!["crossfade","wipe","dip"].includes(beat.transition.type))throw new RangeError("Invalid incoming transition");
      ms(beat.transition.durationMs,1,beat.durationMs-1,"transition duration");
      const frames=frameAt(startMs+beat.transition.durationMs)-startFrame;
      if(frames<2||frames>=durationInFrames)throw new RangeError("Transition must occupy 2+ frames but not the whole scene");
      scene.transitionIn={type:beat.transition.type,durationInFrames:frames};
    }
    if(Object.hasOwn(beat,"caption")){
      note(beat.caption,240,"caption");
      captions.push({startFrame,endFrame,text:beat.caption});
    }
    if(Object.hasOwn(beat,"sfx")){
      if(!Array.isArray(beat.sfx)||beat.sfx.length<1||beat.sfx.length>8)throw new RangeError("Expected 1-8 SFX per beat");
      for(const cue of beat.sfx){
        record(cue,["effect","offsetMs","durationMs","gain"],[],"SFX");
        if(!["pulse","chime","sweep"].includes(cue.effect)||!Number.isFinite(cue.gain)||cue.gain<0||cue.gain>1)throw new RangeError("Invalid SFX effect or gain");
        ms(cue.offsetMs,0,beat.durationMs-1,"SFX offset");
        ms(cue.durationMs,1,Math.min(2000,beat.durationMs-cue.offsetMs),"SFX duration");
        const from=frameAt(startMs+cue.offsetMs),to=frameAt(startMs+cue.offsetMs+cue.durationMs);
        if(to<=from||to-from>fps*2||to>endFrame||cues.length>=64)throw new RangeError("SFX exceeds frame or cue budget");
        cues.push({effect:cue.effect,startFrame:from,durationInFrames:to-from,gain:cue.gain});
      }
    }
    scenes.push(scene);
    shots.push({id:beat.id,kind:beat.kind,intent:beat.intent,requestedStartMs:startMs,requestedEndMs:endMs,startFrame,endFrame,actualStartMs:startFrame*1000/fps,actualEndMs:endFrame*1000/fps,...(scene.transitionIn?{transitionIn:scene.transitionIn}:{}),...(Object.hasOwn(beat,"caption")?{caption:beat.caption}:{})});
    elapsed=endMs;
    }catch(error){const id=typeof beat?.id==="string"?beat.id:"<unknown>";if(error.message.startsWith(`Beat ${id}:`))throw error;throw new Error(`Beat ${id}: ${error.message}`,{cause:error});}
  }
  const manifest={version:1,width,height,fps,theme,captionStyle,scenes,...(cues.length?{audio:{cues}}:{}),...(captions.length?{captions}:{})};
  const storyboard={version:1,title:brief.title,audience:brief.audience,objective:brief.objective,direction:brief.direction,format:brief.format,fps,width,height,artDirection,requestedDurationMs:elapsed,durationInFrames:frameAt(elapsed),actualDurationMs:frameAt(elapsed)*1000/fps,shots};
  return {manifest,storyboard};
}
