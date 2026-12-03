import {readFile,writeFile} from "node:fs/promises";
const source=JSON.parse(await readFile(new URL("../examples/creative-showcase.json",import.meta.url),"utf8"));
const SCALE=.44;
for(const [name,width,height] of [["landscape",1280,720],["square",720,720]]){
 const manifest=structuredClone(source);manifest.width=width;manifest.height=height;
 for(const scene of manifest.scenes){scene.durationInFrames=90;if(scene.transitionIn)scene.transitionIn.durationInFrames=8;
  const map=layers=>layers.map(layer=>{if(layer.tracks)for(const keys of Object.values(layer.tracks))for(const key of keys)key.frame=Math.round(key.frame*SCALE);if(layer.layers)map(layer.layers);return layer});map(scene.props.layers)
 }
 for(const cue of manifest.audio.cues){cue.startFrame=Math.round(cue.startFrame*SCALE);cue.durationInFrames=Math.max(1,Math.round(cue.durationInFrames*SCALE))}
 for(const caption of manifest.captions){caption.startFrame=Math.round(caption.startFrame*SCALE);caption.endFrame=Math.round(caption.endFrame*SCALE)}
 await writeFile(new URL(`../examples/creative-showcase-${name}.json`,import.meta.url),`${JSON.stringify(manifest,null,2)}\n`);
}
