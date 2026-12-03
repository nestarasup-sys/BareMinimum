// Pure vector scenes: normalized design coordinates and frame-relative motion.
export const EXTRA_PROPS = Object.freeze({"product":["name","headline","features"],"education":["title","steps"]});
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;
const n = (x) => Number(x.toFixed(3));
const xml = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
function txt(s, x, y, maxWidth, maxSize, color = "#f8fafc", weight = 700, anchor = "middle") {
  const size = Math.min(maxSize, maxWidth / Math.max(1, Array.from(s).length * 0.85));
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial,sans-serif" font-size="${n(size)}" font-weight="${weight}" fill="${color}">${xml(s)}</text>`;
}
function string(s, label, limit) {
  if (typeof s !== "string" || !s.trim() || Array.from(s).length > limit || /[<>\u0000-\u001f]/.test(s) || /(?:\.\.[/\\]|[/\\]\.\.)/.test(s)) throw new TypeError(`${label} must be safe non-empty text (max ${limit})`);
}
export function validateExtraProps(kind, props) {
  const expected = EXTRA_PROPS[kind];
  if (!expected || !props || typeof props !== "object" || Array.isArray(props) || Object.keys(props).length !== expected.length || expected.some((k) => !Object.hasOwn(props,k))) throw new TypeError(`Invalid props for ${kind}`);
  if (kind === "product") {
    string(props.name, "name", 36); string(props.headline, "headline", 60);
    if (!Array.isArray(props.features) || props.features.length < 2 || props.features.length > 4) throw new TypeError("features must contain 2-4 items");
    for (const feature of props.features) string(feature, "feature", 32);
  } else {
    string(props.title, "title", 48);
    if (!Array.isArray(props.steps) || props.steps.length < 2 || props.steps.length > 4) throw new TypeError("steps must contain 2-4 items");
    for (const step of props.steps) {
      if (!step || typeof step !== "object" || Array.isArray(step) || Object.keys(step).length !== 2 || !Object.hasOwn(step,"label") || !Object.hasOwn(step,"detail")) throw new TypeError("step requires label and detail");
      string(step.label, "step label", 28); string(step.detail, "step detail", 48);
    }
  }
}
function product(props, p) {
  const intro = ease(p / 0.25), float = Math.sin(p * Math.PI * 2) * 12;
  const items = props.features.map((feature, i) => {
    const y = 726 + i * 57, reveal = ease((p - i * 0.08) / 0.25);
    return `<g opacity="${n(0.55 + 0.45 * reveal)}" transform="translate(${n((1-reveal)*18)} 0)"><rect x="70" y="${y-35}" width="660" height="46" rx="12" fill="#1e293b"/><circle cx="100" cy="${y-12}" r="5" fill="#67e8f9"/>${txt(feature,122,y-3,570,25,"#e2e8f0",600,"start")}</g>`;
  }).join("");
  return `${txt(props.name,400,116,680,68)}${txt(props.headline,400,169,670,30,"#a5b4fc",500)}<g transform="translate(400 ${n(420+float)}) scale(${n(0.82+0.18*intro)})"><ellipse cx="0" cy="205" rx="175" ry="21" fill="#020617" opacity=".6"/><rect x="-136" y="-224" width="272" height="424" rx="46" fill="#0f172a" stroke="#67e8f9" stroke-width="4"/><rect x="-117" y="-205" width="234" height="386" rx="33" fill="#1e293b"/><circle r="76" cy="-24" fill="none" stroke="#a78bfa" stroke-width="16" opacity=".8"/><path d="M -44 -24 L -12 12 L 52 -65" fill="none" stroke="#67e8f9" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><rect x="-70" y="103" width="140" height="14" rx="7" fill="#64748b"/><rect x="-43" y="130" width="86" height="8" rx="4" fill="#475569"/></g>${items}`;
}
function education(props, p) {
  const count = props.steps.length;
  const active = Math.min(count - 1, Math.floor(p * count));
  const gap = 600 / count;
  const rows = props.steps.map((step, i) => {
    const y = 250 + gap*i, selected = i === active, completed = i < active;
    const stroke = selected ? "#67e8f9" : completed ? "#a78bfa" : "#475569";
    return `<g opacity="${selected || completed ? 1 : 0.72}"><rect x="124" y="${n(y-50)}" width="606" height="${n(Math.min(126,gap-16))}" rx="19" fill="#1e293b" stroke="${stroke}" stroke-width="${selected?3:1}"/><circle cx="76" cy="${n(y)}" r="28" fill="#0f172a" stroke="${stroke}" stroke-width="3"/>${txt(String(i+1),76,n(y+10),40,26,stroke)}${txt(step.label,150,n(y-6),550,34,"#f8fafc",700,"start")}${txt(step.detail,150,n(y+30),550,24,"#cbd5e1",500,"start")}</g>`;
  }).join("");
  return `${txt(props.title,400,115,680,52)}<path d="M 76 250 V ${n(250+gap*(count-1))}" fill="none" stroke="#475569" stroke-width="3"/>${rows}<rect x="70" y="892" width="660" height="12" rx="6" fill="#334155"/><rect x="70" y="892" width="${n(660*p)}" height="12" rx="6" fill="#67e8f9"/>`;
}
export function renderExtraScene(scene, width, height) {
  const p = scene.durationInFrames <= 1 ? 1 : clamp(scene.localFrame / (scene.durationInFrames-1));
  const body = scene.kind === "product" ? product(scene.props,p) : scene.kind === "education" ? education(scene.props,p) : null;
  if (body === null) throw new Error(`Unknown extra scene: ${scene.kind}`);
  return `<svg x="${n(width*.05)}" y="${n(height*.05)}" width="${n(width*.90)}" height="${n(height*.90)}" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
}
