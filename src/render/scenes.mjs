import {planVideo, sceneAtFrame} from "../core/timeline.mjs";
import {EXTRA_PROPS, validateExtraProps, renderExtraScene} from "./extra-scenes.mjs";
import {clamp01, easeOutCubic, enterExitOpacity} from "./motion.mjs";

const allowed = Object.freeze({
  typography: ["text"],
  logo: ["text"],
  infographic: ["title", "values"],
});

export function prepareVideo(spec) {
  const plan = planVideo(spec);
  for (const scene of plan.timeline) {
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
      validateText(scene.props.text, `scene ${scene.id} text`);
      if (optionalBrand) validateText(scene.props.brandName, `scene ${scene.id} brandName`);
    } else {
      validateText(scene.props.title, `scene ${scene.id} title`);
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
  return plan;
}

function validateText(text, label) {
  if (typeof text !== "string" || text.trim().length === 0 || text.length > 80) {
    throw new TypeError(`${label} must be a non-empty string of at most 80 characters`);
  }
  if (/[<>\u0000-\u001f]/.test(text) || /(?:\.\.[/\\]|[/\\]\.\.)/.test(text)) {
    throw new TypeError(`${label} contains markup, control characters, or a path traversal sequence`);
  }
}

export function sceneForFrame(plan, frame) {
  return sceneAtFrame(plan, frame);
}

export function renderFrameSvg(plan, frame) {
  const scene = sceneForFrame(plan, frame);
  if (!scene) throw new RangeError(`Frame is outside the video: ${frame}`);
  const {width, height} = plan;
  const common = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#111827"/><stop offset="1" stop-color="#172554"/></linearGradient><linearGradient id="accent"><stop stop-color="#67e8f9"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#bg)"/>`;
  let content;
  if (scene.kind === "typography") content = typography(scene, width, height);
  else if (scene.kind === "logo") content = logo(scene, width, height);
  else if (scene.kind === "infographic") content = infographic(scene, width, height);
  else if (Object.hasOwn(EXTRA_PROPS, scene.kind)) content = renderExtraScene(scene, width, height);
  else throw new Error(`Scene kind has no renderer: ${scene.kind}`);
  return `${common}${content}</svg>`;
}

export function fitFontSize(text, width, maximum, heightCap) {
  const units = Array.from(text, (character) => {
    if (/[MW@%&]/.test(character)) return 0.92;
    if (/[A-Z]/.test(character)) return 0.68;
    if (/[ilI1.,'!:;]/.test(character)) return 0.30;
    if (/\s/.test(character)) return 0.34;
    return 0.58;
  }).reduce((sum, unit) => sum + unit, 0);
  return Math.min(maximum, width * 0.90 / Math.max(units, 0.5), heightCap);
}

function typography(scene, width, height) {
  const {text} = scene.props;
  const t = scene.localFrame;
  const d = scene.durationInFrames;
  const opacity = enterExitOpacity(t, d);
  const font = fitFontSize(text, width, width * 0.12, height * 0.075);
  const y = height * 0.48 + (1 - easeOutCubic(clamp01(t / 12))) * height * 0.025;
  return `<g opacity="${round(opacity)}"><text x="${width / 2}" y="${round(y)}" text-anchor="middle" dominant-baseline="middle" fill="#f8fafc" font-family="Arial, sans-serif" font-size="${round(font)}" font-weight="700" letter-spacing="-1">${escapeXml(text)}</text><rect x="${width * 0.30}" y="${height * 0.56}" width="${width * 0.40 * easeOutCubic(clamp01(t / 24))}" height="${Math.max(4, width * 0.008)}" rx="8" fill="url(#accent)" opacity="${round(opacity)}"/></g>`;
}

function infographic(scene, width, height) {
  const {title, values} = scene.props;
  const t = scene.localFrame;
  const d = scene.durationInFrames;
  const fade = enterExitOpacity(t, d);
  const max = Math.max(...values);
  const barX = width * 0.23;
  const barMax = width * 0.57;
  const barH = height * 0.027;
  const gap = height * 0.088;
  const firstY = height * 0.43;
  const font = fitFontSize(title, width, width * 0.07, height * 0.038);
  const heading = `<text x="${width / 2}" y="${height * 0.30}" text-anchor="middle" dominant-baseline="middle" fill="#f8fafc" font-family="Arial, sans-serif" font-size="${round(font)}" font-weight="700">${escapeXml(title)}</text>`;
  const bars = values.map((value, index) => {
    const y = firstY + gap * index;
    const progress = easeOutCubic(clamp01((t - index * 8) / 30));
    const barWidth = barMax * value / max * progress;
    const labelSize = Math.min(width * 0.034, height * 0.019);
    return `<g opacity="${round(fade)}"><text x="${barX - width * 0.07}" y="${round(y + barH * 0.55)}" text-anchor="middle" dominant-baseline="middle" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="${round(labelSize)}" font-weight="600">${String.fromCharCode(65 + index)}</text><rect x="${barX}" y="${round(y)}" width="${barMax}" height="${round(barH)}" rx="${round(barH / 2)}" fill="#263449"/><rect x="${barX}" y="${round(y)}" width="${round(barWidth)}" height="${round(barH)}" rx="${round(barH / 2)}" fill="url(#accent)"/><text x="${width * 0.95}" y="${round(y + barH * 0.55)}" text-anchor="end" dominant-baseline="middle" fill="#f8fafc" font-family="Arial, sans-serif" font-size="${round(labelSize)}" font-weight="700">${value}</text></g>`;
  }).join("");
  return `<g opacity="${round(fade)}">${heading}</g>${bars}`;
}

function logo(scene, width, height) {
  const {text} = scene.props;
  const t = scene.localFrame;
  const d = scene.durationInFrames;
  const p = easeOutCubic(clamp01(t / 22));
  const fade = enterExitOpacity(t, d, 12, 10);
  const size = Math.min(width * 0.58, height * 0.23);
  const side = size * 0.62;
  const font = Math.min(size * 0.52, size * 1.1 / text.length);
  const cx = width / 2;
  const cy = height * 0.48;
  const rotate = (1 - p) * -12;
  return `<g opacity="${round(fade)}" transform="translate(${cx} ${cy}) rotate(${round(rotate)}) scale(${round(0.82 + p * 0.18)})"><rect x="${round(-side / 2)}" y="${round(-side / 2)}" width="${round(side)}" height="${round(side)}" rx="${round(side * 0.20)}" fill="#111827" stroke="url(#accent)" stroke-width="${round(size * 0.022)}"/><path d="M ${round(-side * 0.30)} ${round(side * 0.34)} L ${round(side * 0.30)} ${round(-side * 0.34)}" stroke="#67e8f9" stroke-width="${round(size * 0.018)}" opacity="0.85"/><text x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="#f8fafc" font-family="Arial, sans-serif" font-size="${round(font)}" font-weight="800" letter-spacing="-2">${escapeXml(text)}</text><text x="0" y="${round(side * 0.79)}" text-anchor="middle" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="${round(fitFontSize(scene.props.brandName ?? text, width * 0.75, width * 0.035, height * 0.019))}" font-weight="600">${escapeXml(scene.props.brandName ?? text)}</text></g>`;
}

function round(value) { return Number(value.toFixed(3)); }
function escapeXml(value) { return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;"); }
