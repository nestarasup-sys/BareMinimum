const palettes = Object.freeze({
  dark: Object.freeze({
    backgroundStart: "#111827", backgroundEnd: "#172554", surface: "#111827", raised: "#1e293b",
    text: "#f8fafc", muted: "#cbd5e1", subtle: "#94a3b8", track: "#263449", line: "#475569",
    accent: "#67e8f9", accentAlt: "#a78bfa",
  }),
  light: Object.freeze({
    backgroundStart: "#f8fafc", backgroundEnd: "#dbeafe", surface: "#f8fafc", raised: "#e2e8f0",
    text: "#0f172a", muted: "#334155", subtle: "#475569", track: "#cbd5e1", line: "#64748b",
    accent: "#0e7490", accentAlt: "#6d28d9",
  }),
});

export const THEME_NAMES = Object.freeze(Object.keys(palettes));

export function paletteFor(theme = "dark") {
  if (!Object.hasOwn(palettes, theme)) throw new RangeError(`Unsupported theme: ${theme}`);
  return palettes[theme];
}
