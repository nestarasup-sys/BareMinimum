import {prepareVideo} from "../render/scenes.mjs";
import {validateRenderBudget} from "../render/budget.mjs";
import {compileBrief} from "./brief.mjs";

export function validateProject(manifest, options = {}) {
  const plan = prepareVideo(manifest);
  const budget = validateRenderBudget(plan, options);
  const backend = options.backend ?? "cpu";
  if (!["cpu","webgl"].includes(backend)) throw new RangeError("Unknown backend");
  const hasImages=layers=>layers.some(layer=>layer.type==="image"||(layer.type==="group"&&hasImages(layer.layers)));
  const needsAssetRoot = (manifest.audio?.tracks?.length ?? 0) > 0 || plan.timeline.some(scene=>scene.kind==="composition"&&hasImages(scene.props.layers));
  return {status:"manifest-valid",width:plan.width,height:plan.height,fps:plan.fps,durationInFrames:plan.durationInFrames,durationSeconds:budget.seconds,sceneCount:plan.timeline.length,backend,needsAssetRoot,hasAudio:manifest.audio!==undefined,captionCount:plan.captions.length,assetFilesChecked:false,rendered:false};
}

export function prepareProduction(brief,options={}) {
  const result = compileBrief(brief);
  let validation;
  try{validation=validateProject(result.manifest,options);}
  catch(error){
    const scene=result.manifest.scenes.find(item=>error.message.includes(item.id));
    if(scene)throw new Error(`Beat ${scene.id} (${scene.kind}): ${error.message}`,{cause:error});
    throw error;
  }
  return {...result,sourceBrief:brief,validation};
}
