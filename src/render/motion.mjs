export function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(value) {
  const progress = clamp01(value);
  return 1 - (1 - progress) ** 3;
}

export function relativeFrames(durationInFrames, fraction, maximum) {
  if (!Number.isInteger(durationInFrames) || durationInFrames < 1) throw new RangeError("durationInFrames must be positive");
  return Math.max(1, Math.min(maximum, Math.ceil(durationInFrames * fraction)));
}

export function enterExitOpacity(frame, durationInFrames, enterFrames = relativeFrames(durationInFrames, 0.25, 12), exitFrames = enterFrames) {
  if (durationInFrames <= 1) return 1;
  const entrance = easeOutCubic(frame / enterFrames);
  const exit = easeOutCubic((durationInFrames - 1 - frame) / exitFrames);
  return 0.55 + 0.45 * Math.min(entrance, exit);
}
