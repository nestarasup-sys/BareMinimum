// Product and education scenes use responsive, normalized 2D compositions.
import {fitTextSize, escapeXml, validateSafeText} from "./text.mjs";
import {paletteFor} from "./palette.mjs";

export const EXTRA_PROPS = Object.freeze({product: ["name", "headline", "features"], education: ["title", "steps"]});
const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => 1 - (1 - clamp(value)) ** 3;
const n = (value) => Number(value.toFixed(3));

function text(value, x, y, maxWidth, maxSize, palette, color = palette.text, weight = 700, anchor = "middle") {
  const string = String(value);
  const size = fitTextSize(string, maxWidth, maxSize);
  return `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-family="Arial,sans-serif" font-size="${n(size)}" font-weight="${weight}" fill="${color}">${escapeXml(string)}</text>`;
}

function validateText(value, label, limit) {
  validateSafeText(value, label, limit);
}

export function validateExtraProps(kind, props) {
  const expected = EXTRA_PROPS[kind];
  if (!expected || !props || typeof props !== "object" || Array.isArray(props) || Object.keys(props).length !== expected.length || expected.some((key) => !Object.hasOwn(props, key))) {
    throw new TypeError(`Invalid props for ${kind}`);
  }
  if (kind === "product") {
    validateText(props.name, "name", 36);
    validateText(props.headline, "headline", 60);
    if (!Array.isArray(props.features) || props.features.length < 2 || props.features.length > 4) throw new TypeError("features must contain 2-4 items");
    for (const feature of props.features) validateText(feature, "feature", 32);
  } else {
    validateText(props.title, "title", 48);
    if (!Array.isArray(props.steps) || props.steps.length < 2 || props.steps.length > 4) throw new TypeError("steps must contain 2-4 items");
    for (const step of props.steps) {
      if (!step || typeof step !== "object" || Array.isArray(step) || Object.keys(step).length !== 2 || !Object.hasOwn(step, "label") || !Object.hasOwn(step, "detail")) throw new TypeError("step requires label and detail");
      validateText(step.label, "step label", 28);
      validateText(step.detail, "step detail", 48);
    }
  }
}

function phone(x, y, scale, p, colors) {
  const intro = ease(p / 0.28);
  const float = Math.sin(p * Math.PI * 2) * 9;
  return `<g transform="translate(${n(x)} ${n(y + float)}) scale(${n(scale * (0.88 + intro * 0.12))})"><ellipse cx="0" cy="207" rx="174" ry="20" fill="${colors.shadow}" opacity=".55"/><rect x="-136" y="-224" width="272" height="424" rx="46" fill="${colors.surface}" stroke="${colors.accent}" stroke-width="4"/><rect x="-117" y="-205" width="234" height="386" rx="33" fill="${colors.raised}"/><circle r="76" cy="-24" fill="none" stroke="${colors.accentAlt}" stroke-width="16" opacity=".9"/><path d="M -44 -24 L -12 12 L 52 -65" fill="none" stroke="${colors.accent}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><rect x="-70" y="103" width="140" height="14" rx="7" fill="${colors.subtle}"/><rect x="-43" y="130" width="86" height="8" rx="4" fill="${colors.line}"/></g>`;
}

function featureCard(feature, x, y, width, height, reveal, palette) {
  return `<g opacity="${n(0.72 + reveal * 0.28)}" transform="translate(${n((1 - reveal) * 14)} 0)"><rect x="${x}" y="${n(y - height / 2)}" width="${width}" height="${height}" rx="14" fill="${palette.raised}"/><circle cx="${x + 26}" cy="${y}" r="5" fill="${palette.accent}"/>${text(feature, x + 48, y + 6, width - 70, Math.min(26, height * 0.38), palette, palette.muted, 600, "start")}</g>`;
}

function product(props, p, profile, palette) {
  const intro = ease(p / 0.25);
  const colors = {...palette, shadow: palette.theme === "light" ? "#64748b" : "#020617"};
  let header;
  let device;
  let cards;
  if (profile === "landscape") {
    header = `${text(props.name, 74, 86, 510, 54, palette)}${text(props.headline, 74, 135, 530, 29, palette, palette.accentAlt, 500)}`;
    device = phone(360, 430, 0.67, p, colors);
    cards = props.features.map((feature, index) => featureCard(feature, 670, 225 + index * 112, 540, 82, ease((p - index * 0.10) / 0.28), palette)).join("");
  } else if (profile === "square") {
    header = `${text(props.name, 400, 78, 700, 58, palette)}${text(props.headline, 400, 124, 700, 29, palette, palette.accentAlt, 500)}`;
    device = phone(400, 348, 0.56, p, colors);
    cards = props.features.map((feature, index) => featureCard(feature, 90, 548 + index * 56, 620, 46, ease((p - index * 0.10) / 0.28), palette)).join("");
  } else {
    header = `${text(props.name, 400, 116, 680, 68, palette)}${text(props.headline, 400, 169, 670, 30, palette, palette.accentAlt, 500)}`;
    device = phone(400, 420, 1, p, colors);
    cards = props.features.map((feature, index) => featureCard(feature, 70, 726 + index * 57, 660, 46, ease((p - index * 0.08) / 0.25), palette)).join("");
  }
  return `${header}<g opacity="${n(0.55 + intro * 0.45)}">${device}</g>${cards}`;
}

function stepCard(step, index, active, x, y, width, height, palette, compact = false) {
  const selected = index === active;
  const completed = index < active;
  const stroke = selected ? palette.accent : completed ? palette.accentAlt : palette.line;
  const labelSize = compact ? 26 : 32;
  const detailSize = compact ? 20 : 23;
  const labelY = y - (compact ? 7 : 7);
  const detailY = y + (compact ? 24 : 29);
  const left = x + (compact ? 66 : 84);
  return `<g opacity="${selected || completed ? 1 : 0.78}"><rect x="${x}" y="${n(y - height / 2)}" width="${width}" height="${height}" rx="18" fill="${palette.raised}" stroke="${stroke}" stroke-width="${selected ? 3 : 1}"/><circle cx="${x + 34}" cy="${y}" r="24" fill="${palette.surface}" stroke="${stroke}" stroke-width="3"/>${text(index + 1, x + 34, y + 9, 36, 23, palette, stroke)}${text(step.label, left, labelY, width - (left - x) - 18, labelSize, palette, palette.text, 700, "start")}${text(step.detail, left, detailY, width - (left - x) - 18, detailSize, palette, palette.muted, 500, "start")}</g>`;
}

function progressTrack(p, x, y, width, palette) {
  return `<rect x="${x}" y="${y}" width="${width}" height="12" rx="6" fill="${palette.track}"/><rect x="${x}" y="${y}" width="${n(width * p)}" height="12" rx="6" fill="${palette.accent}"/>`;
}

function education(props, p, profile, palette) {
  const count = props.steps.length;
  const active = Math.min(count - 1, Math.floor(p * count));
  if (profile === "landscape") {
    const cardWidth = 540;
    const cardHeight = 150;
    const cards = props.steps.map((step, index) => stepCard(step, index, active, 75 + (index % 2) * 590, 242 + Math.floor(index / 2) * 202, cardWidth, cardHeight, palette, true)).join("");
    return `${text(props.title, 640, 92, 1130, 48, palette)}<path d="M 105 242 H 1175 M 105 444 H 1175" fill="none" stroke="${palette.line}" stroke-width="3"/>${cards}${progressTrack(p, 75, 656, 1130, palette)}`;
  }
  if (profile === "square") {
    const gap = 550 / count;
    const cardHeight = Math.min(116, gap - 12);
    const cards = props.steps.map((step, index) => stepCard(step, index, active, 144, 184 + gap * index, 586, cardHeight, palette)).join("");
    return `${text(props.title, 400, 76, 700, 48, palette)}<path d="M 112 184 V ${n(184 + gap * (count - 1))}" fill="none" stroke="${palette.line}" stroke-width="3"/>${cards}${progressTrack(p, 70, 756, 660, palette)}`;
  }
  const gap = 600 / count;
  const cardHeight = Math.min(126, gap - 16);
  const cards = props.steps.map((step, index) => stepCard(step, index, active, 124, 250 + gap * index, 606, cardHeight, palette)).join("");
  return `${text(props.title, 400, 115, 680, 52, palette)}<path d="M 76 250 V ${n(250 + gap * (count - 1))}" fill="none" stroke="${palette.line}" stroke-width="3"/>${cards}${progressTrack(p, 70, 892, 660, palette)}`;
}

export function renderExtraScene(scene, width, height, {theme = "dark"} = {}) {
  const p = scene.durationInFrames <= 1 ? 1 : clamp(scene.localFrame / (scene.durationInFrames - 1));
  const ratio = width / height;
  const profile = ratio >= 1.25 ? "landscape" : ratio >= 0.8 ? "square" : "portrait";
  const [viewWidth, viewHeight] = profile === "landscape" ? [1280, 720] : profile === "square" ? [800, 800] : [800, 1000];
  const palette = {...paletteFor(theme), theme};
  const body = scene.kind === "product" ? product(scene.props, p, profile, palette) : scene.kind === "education" ? education(scene.props, p, profile, palette) : null;
  if (body === null) throw new Error(`Unknown extra scene: ${scene.kind}`);
  return `<svg x="${n(width * 0.05)}" y="${n(height * 0.05)}" width="${n(width * 0.90)}" height="${n(height * 0.90)}" viewBox="0 0 ${viewWidth} ${viewHeight}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
}
