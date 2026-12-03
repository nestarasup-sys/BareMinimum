export function validateSafeText(value, label, limit) {
  if (typeof value !== "string" || !value.trim() || Array.from(value).length > limit) {
    throw new TypeError(`${label} must be non-empty text of at most ${limit} Unicode code points`);
  }
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if ((code >= 0xd800 && code <= 0xdbff && !(value.charCodeAt(index + 1) >= 0xdc00 && value.charCodeAt(index + 1) <= 0xdfff)) ||
        (code >= 0xdc00 && code <= 0xdfff && !(value.charCodeAt(index - 1) >= 0xd800 && value.charCodeAt(index - 1) <= 0xdbff))) {
      throw new TypeError(`${label} contains an invalid Unicode surrogate`);
    }
  }
  if (/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(value) || /(?:\.\.[/\\]|[/\\]\.\.)/.test(value)) {
    throw new TypeError(`${label} contains markup, invalid XML characters, or a path traversal sequence`);
  }
}

export function fitTextSize(text, maxWidth, maxSize) {
  const units = Array.from(text, (character) => {
    if (character.codePointAt(0) > 0x2e80) return 1;
    if (/[MW@%&]/.test(character)) return 0.92;
    if (/[A-Z]/.test(character)) return 0.68;
    if (/[ilI1.,'!:;]/.test(character)) return 0.30;
    if (/\s/.test(character)) return 0.34;
    return 0.58;
  }).reduce((sum, unit) => sum + unit, 0);
  return Math.min(maxSize, maxWidth * 0.90 / Math.max(units, 0.5));
}

export function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}
