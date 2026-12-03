export function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(value) {
  const progress = clamp01(value);
  return 1 - (1 - progress) ** 3;
}

export function enterExitOpacity(frame, durationInFrames, enterFrames = 12, exitFrames = enterFrames) {
  const entrance = easeOutCubic(frame / enterFrames);
  const exit = easeOutCubic((durationInFrames - 1 - frame) / exitFrames);
  return 0.55 + 0.45 * Math.min(entrance, exit);
}
