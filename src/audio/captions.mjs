import {escapeXml} from "../render/text.mjs";

const MAX_CAPTIONS = 80;

export function prepareCaptions(captions, plan, {maxCaptions = MAX_CAPTIONS} = {}) {
  if (captions === undefined) return [];
  if (!Number.isSafeInteger(maxCaptions) || maxCaptions < MAX_CAPTIONS || maxCaptions > 600 || !Array.isArray(captions) || captions.length < 1 || captions.length > maxCaptions) throw new TypeError(`captions must contain 1-${maxCaptions} entries`);
  const result = captions.map((caption, index) => {
    if (!caption || typeof caption !== "object" || Array.isArray(caption) || Object.keys(caption).length !== 3 || !["startFrame", "endFrame", "text"].every(key => Object.hasOwn(caption, key))) throw new TypeError(`Invalid caption ${index}`);
    const {startFrame, endFrame, text} = caption;
    if (!Number.isSafeInteger(startFrame) || !Number.isSafeInteger(endFrame) || startFrame < 0 || endFrame <= startFrame || endFrame > plan.durationInFrames) throw new RangeError(`Caption ${index} must use a valid half-open frame interval`);
    if (typeof text !== "string" || !text.trim() || Array.from(text).length > 240 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(text) || /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(text)) throw new TypeError(`Caption ${index} text must be valid Unicode of at most 240 code points`);
    const maxChars = Math.max(12, Math.floor(plan.width / (Math.min(plan.width * 0.045, plan.height * 0.04) * 0.58)));
    if (wrap(text,maxChars).length > 2) throw new RangeError(`Caption ${index} must fit within two safe lines`);
    return {startFrame, endFrame, text};
  }).sort((a,b) => a.startFrame - b.startFrame);
  for (let i = 1; i < result.length; i++) if (result[i].startFrame < result[i-1].endFrame) throw new RangeError("Caption intervals may not overlap");
  return result;
}

export function captionAtFrame(captions, frame) { return captions.find(({startFrame,endFrame}) => frame >= startFrame && frame < endFrame); }

export function captionSvg(caption, width, height) {
  if (!caption) return undefined;
  const maxChars = Math.max(12, Math.floor(width / (Math.min(width * 0.045, height * 0.04) * 0.58)));
  const lines = wrap(caption.text, maxChars);
  const size = Math.min(width * 0.045, height * 0.04);
  const lineHeight = size * 1.25;
  const boxWidth = width * 0.88;
  const boxHeight = lines.length * lineHeight + size * 1.15;
  const x = (width - boxWidth) / 2;
  const y = height * 0.88 - boxHeight;
  const texts = lines.map((line, i) => `<text x="${width / 2}" y="${y + size * 0.8 + i * lineHeight}" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="${size}" font-weight="700">${escapeXml(line)}</text>`).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="${x}" y="${y}" width="${boxWidth}" height="${boxHeight}" rx="${size * 0.45}" fill="#07111e" fill-opacity="0.88" stroke="#8be9ff" stroke-opacity="0.6"/><g>${texts}</g></svg>`);
}

export function exportCaptions(captions, fps) {
  const timestamp = frame => {
    const ms = Math.round(frame * 1000 / fps);
    const hours = Math.floor(ms / 3_600_000), minutes = Math.floor(ms / 60_000) % 60, seconds = Math.floor(ms / 1000) % 60, millis = ms % 1000;
    return `${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")},${String(millis).padStart(3,"0")}`;
  };
  const safeText = value => value.replace(/[\t\r\n\u2028\u2029]+/gu," ").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const srt = captions.map((c,i) => `${i+1}\n${timestamp(c.startFrame)} --> ${timestamp(c.endFrame)}\n${safeText(c.text)}\n`).join("\n");
  const vtt = `WEBVTT\n\n${captions.map(c => `${timestamp(c.startFrame).replace(",", ".")} --> ${timestamp(c.endFrame).replace(",", ".")}\n${safeText(c.text)}\n`).join("\n")}`;
  return {srt, vtt};
}

function wrap(text, limit) {
  const words = text.split(/\s+/u), lines = [];
  let line = "";
  for (const word of words) {
    if (Array.from(word).length > limit) {
      if (line) { lines.push(line); line = ""; }
      const points=Array.from(word);
      for(let i=0;i<points.length;i+=limit) lines.push(points.slice(i,i+limit).join(""));
      continue;
    }
    if (line && Array.from(`${line} ${word}`).length > limit) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}
