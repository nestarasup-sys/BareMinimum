import {planVideo, sceneAtFrame} from "../core/timeline.mjs";
import {getVisualResources} from "./visual-resources.mjs";
import {validateComposition,renderComposition} from "../creative/composition.mjs";
import {prepareAudio} from "../audio/cues.mjs";
import {prepareCaptions,prepareCaptionStyle} from "../audio/captions.mjs";
import {validateThreeDProps,renderThreeD} from "./3d/three-d.mjs";
import {threeDComplexity} from "./3d/scene-model.mjs";
import {EXTRA_PROPS, validateExtraProps, renderExtraScene} from "./extra-scenes.mjs";
import {clamp01, easeOutCubic, enterExitOpacity, relativeFrames} from "./motion.mjs";
import {paletteFor} from "./palette.mjs";
import {escapeXml, fitTextSize, validateSafeText} from "./text.mjs";

const allowed = Object.freeze({
  typography: ["text"],
  logo: ["text"],
  infographic: ["title", "values"],
});

export function prepareVideo(spec, {long = false} = {}) {
  const plan = planVideo(spec);
  if (long && plan.durationInFrames / plan.fps > 300) throw new RangeError('Long render exceeds 300 seconds');
  prepareAudio(spec.audio, plan, long ? {maxDurationSeconds: 300, maxTracks: 2} : undefined);
  const theme = Object.hasOwn(spec, "theme") ? spec.theme : "dark";
  paletteFor(theme);
  const captionStyle=prepareCaptionStyle(spec.captionStyle,theme);
  const captions = prepareCaptions(spec.captions, plan, {...(long?{maxCaptions:600}:{}),captionStyle});
  for (const scene of plan.timeline) {
    if (scene.kind === "composition") {
      try{validateComposition(scene.props,scene.durationInFrames);}catch(error){throw new Error(`Scene ${scene.id}: ${error.message}`,{cause:error});}
      continue;
    }
    if (scene.kind === "three-d") {
      validateThreeDProps(scene.props);
      continue;
    }
    if (Object.hasOwn(EXTRA_PROPS, scene.kind)) {
      validateExtraProps(scene.kind, scene.props);
      continue;
    }
    const expected = allowed[scene.kind];
    if (!expected) throw new Error(`Scene kind has no renderer: ${scene.kind}`);
    const keys = Object.keys(scene.props).sort();
    const optionalBrand = scene.kind === "logo" && Object.hasOwn(scene.props, "brandName");
    if (keys.length !== expected.length + Number(optionalBrand) || expected.some((key) => !keys.includes(key))) {
      throw new TypeError(`Invalid props for ${scene.kind} scene ${scene.id}; expected only ${expected.join(", ")}`);
    }
    if (scene.kind === "typography" || scene.kind === "logo") {
      validateSafeText(scene.props.text, `scene ${scene.id} text`, 80);
      if (optionalBrand) validateSafeText(scene.props.brandName, `scene ${scene.id} brandName`, 80);
    } else {
      validateSafeText(scene.props.title, `scene ${scene.id} title`, 80);
      if (!Array.isArray(scene.props.values) || scene.props.values.length < 2 || scene.props.values.length > 5) {
        throw new TypeError(`Scene ${scene.id} values must contain 2-5 numbers`);
      }
      if (scene.props.values.some((value) => !Number.isFinite(value) || value < 0 || value > 1_000_000)) {
        throw new RangeError(`Scene ${scene.id} values must be finite numbers in [0,1000000]`);
      }
      if (!scene.props.values.some((value) => value > 0)) {
        throw new RangeError(`Scene ${scene.id} values must include a positive value`);
      }
    }
  }
  let meshCount=0,triangleCount=0;
  for(const scene of plan.timeline)if(scene.kind==='three-d'){
    const complexity=threeDComplexity(scene.props);meshCount+=complexity.meshes;triangleCount+=complexity.triangles;
  }
  if(meshCount>512)throw new RangeError('Project exceeds the 512 custom 3D mesh budget');
  if(triangleCount>250_000)throw new RangeError('Project exceeds the 250000 custom 3D triangle budget');
  return {...plan, theme, captionStyle, captions};
}

export function sceneForFrame(plan, frame) {
  return sceneAtFrame(plan, frame);
}

export function renderFrameSvg(plan, frame, {transitions = true} = {}) {
  const scene = sceneForFrame(plan, frame);
  if (!scene) throw new RangeError(`Frame is outside the video: ${frame}`);
  if(transitions&&scene.transitionIn&&frame<scene.startFrame+scene.transitionIn.durationInFrames){
    const previous=plan.timeline[plan.timeline.findIndex(item=>item.id===scene.id)-1];
    const outgoing={...previous,localFrame:previous.durationInFrames-1};
    const progress=Math.max(0,Math.min(1,(frame-scene.startFrame+1)/scene.transitionIn.durationInFrames));
    const oldContent=renderSceneContent(plan,outgoing),newContent=renderSceneContent(plan,scene);
    const wipe=scene.transitionIn.type==="wipe"?`<clipPath id="transition-wipe"><rect x="0" y="0" width="${round(plan.width*progress)}" height="${plan.height}"/></clipPath>`:"";
    const layer=scene.transitionIn.type==="crossfade"?`<g>${oldContent}</g><g opacity="${round(progress)}">${newContent}</g>`:scene.transitionIn.type==="dip"?`<g opacity="${round(progress<.5?1-progress*2:0)}">${oldContent}</g><g opacity="${round(progress>.5?(progress-.5)*2:0)}">${newContent}</g>`:`<g>${oldContent}</g><g clip-path="url(#transition-wipe)">${newContent}</g>`;
    return wrapFrame(plan,scene,`${wipe?`<defs>${wipe}</defs>`:""}${layer}`,scene.transitionIn.type==="dip");
  }
  return wrapFrame(plan,scene,renderSceneContent(plan,scene));
}

function wrapFrame(plan,scene,content,dip=false){
  const {width,height}=plan,palette=paletteFor(plan.theme);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="${palette.backgroundStart}"/><stop offset="1" stop-color="${palette.backgroundEnd}"/></linearGradient><linearGradient id="accent"><stop stop-color="${palette.accent}"/><stop offset="1" stop-color="${palette.accentAlt}"/></linearGradient></defs><rect width="${width}" height="${height}" fill="${dip?"#000000":"url(#bg)"}"/>${content}</svg>`;
}

function renderSceneContent(plan,scene){
  const {width, height} = plan;
  const themedScene = {...scene, theme: plan.theme};
  let content;
  if (scene.kind === "typography") content = typography(themedScene, width, height);
  else if (scene.kind === "logo") content = logo(themedScene, width, height);
  else if (scene.kind === "infographic") content = infographic(themedScene, width, height);
  else if (scene.kind === "three-d") content = renderThreeD(scene, width, height, plan.theme);
  else if (scene.kind === "composition") content = renderComposition(scene,width,height,`scene-${scene.id}`,getVisualResources(plan));
  else if (Object.hasOwn(EXTRA_PROPS, scene.kind)) content = renderExtraScene(scene, width, height, {theme: plan.theme});
  else throw new Error(`Scene kind has no renderer: ${scene.kind}`);
  return content;
}

export const fitFontSize = (text, width, maximum, heightCap) => Math.min(fitTextSize(text, width, maximum), heightCap);

function typography(scene, width, height) {
  const {text} = scene.props;
  const t = scene.localFrame;
  const d = scene.durationInFrames;
  const span = relativeFrames(d, 0.25, 12);
  const opacity = enterExitOpacity(t, d, span);
  const font = fitFontSize(text, width, width * 0.12, height * 0.075);
  const y = height * 0.48 + (1 - easeOutCubic(clamp01(t / span))) * height * 0.025;
  const underline = easeOutCubic(clamp01(t / relativeFrames(d, 0.4, 24)));
  const palette = paletteFor(scene.theme);
  return `<g opacity="${round(opacity)}"><text x="${width / 2}" y="${round(y)}" text-anchor="middle" dominant-baseline="middle" fill="${palette.text}" font-family="Arial, sans-serif" font-size="${round(font)}" font-weight="700" letter-spacing="-1">${escapeXml(text)}</text><rect x="${width * 0.30}" y="${height * 0.56}" width="${width * 0.40 * underline}" height="${Math.max(4, width * 0.008)}" rx="8" fill="url(#accent)" opacity="${round(opacity)}"/></g>`;
}

function infographic(scene, width, height) {
  const {title, values} = scene.props;
  const t = scene.localFrame;
  const d = scene.durationInFrames;
  const fade = enterExitOpacity(t, d, relativeFrames(d, 0.22, 12));
  const palette = paletteFor(scene.theme);
  const max = Math.max(...values);
  const barX = width * 0.23;
  const barMax = width * 0.57;
  const barH = height * 0.027;
  const gap = height * 0.088;
  const firstY = height * 0.43;
  const font = fitFontSize(title, width, width * 0.07, height * 0.038);
  const heading = `<text x="${width / 2}" y="${height * 0.30}" text-anchor="middle" dominant-baseline="middle" fill="${palette.text}" font-family="Arial, sans-serif" font-size="${round(font)}" font-weight="700">${escapeXml(title)}</text>`;
  const stagger = relativeFrames(d, 0.18, Math.max(1, values.length * 4));
  const barSpan = relativeFrames(d, 0.36, 30);
  const bars = values.map((value, index) => {
    const y = firstY + gap * index;
    const delay = Math.round(stagger * index / Math.max(1, values.length - 1));
    const progress = d <= 1 ? 1 : easeOutCubic(clamp01((t - delay) / barSpan));
    const barWidth = barMax * value / max * progress;
    const labelSize = Math.min(width * 0.034, height * 0.019);
    return `<g opacity="${round(fade)}"><text x="${barX - width * 0.07}" y="${round(y + barH * 0.55)}" text-anchor="middle" dominant-baseline="middle" fill="${palette.muted}" font-family="Arial, sans-serif" font-size="${round(labelSize)}" font-weight="600">${String.fromCharCode(65 + index)}</text><rect x="${barX}" y="${round(y)}" width="${barMax}" height="${round(barH)}" rx="${round(barH / 2)}" fill="${palette.track}"/><rect x="${barX}" y="${round(y)}" width="${round(barWidth)}" height="${round(barH)}" rx="${round(barH / 2)}" fill="url(#accent)"/><text x="${width * 0.95}" y="${round(y + barH * 0.55)}" text-anchor="end" dominant-baseline="middle" fill="${palette.text}" font-family="Arial, sans-serif" font-size="${round(labelSize)}" font-weight="700">${value}</text></g>`;
  }).join("");
  return `<g opacity="${round(fade)}">${heading}</g>${bars}`;
}

function logo(scene, width, height) {
  const {text} = scene.props;
  const t = scene.localFrame;
  const d = scene.durationInFrames;
  const reveal = relativeFrames(d, 0.4, 22);
  const p = d <= 1 ? 1 : easeOutCubic(clamp01(t / reveal));
  const fade = enterExitOpacity(t, d, relativeFrames(d, 0.22, 12), relativeFrames(d, 0.18, 10));
  const palette = paletteFor(scene.theme);
  const size = Math.min(width * 0.58, height * 0.23);
  const side = size * 0.62;
  const font = fitFontSize(text, side * 0.88, size * 0.52, size * 0.52);
  const cx = width / 2;
  const cy = height * 0.48;
  const rotate = (1 - p) * -12;
  const brandName = scene.props.brandName ?? text;
  return `<g opacity="${round(fade)}" transform="translate(${cx} ${cy}) rotate(${round(rotate)}) scale(${round(0.82 + p * 0.18)})"><rect x="${round(-side / 2)}" y="${round(-side / 2)}" width="${round(side)}" height="${round(side)}" rx="${round(side * 0.20)}" fill="${palette.surface}" stroke="url(#accent)" stroke-width="${round(size * 0.022)}"/><path d="M ${round(-side * 0.30)} ${round(side * 0.34)} L ${round(side * 0.30)} ${round(-side * 0.34)}" stroke="${palette.accent}" stroke-width="${round(size * 0.018)}" opacity="0.85"/><text x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="${palette.text}" font-family="Arial, sans-serif" font-size="${round(font)}" font-weight="800" letter-spacing="-2">${escapeXml(text)}</text><text x="0" y="${round(side * 0.79)}" text-anchor="middle" fill="${palette.muted}" font-family="Arial, sans-serif" font-size="${round(fitFontSize(brandName, width * 0.75, width * 0.035, height * 0.019))}" font-weight="600">${escapeXml(brandName)}</text></g>`;
}

function round(value) { return Number(value.toFixed(3)); }
