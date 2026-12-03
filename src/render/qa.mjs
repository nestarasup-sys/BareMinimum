// Choose representative frames from the actual timeline, not a fixture.
export function sampleFrames(plan, maxFrames = 24) {
  if (!Number.isInteger(maxFrames) || maxFrames < 2 || maxFrames > 300) throw new RangeError("maxFrames must be an integer in [2,300]");
  const candidates = [...new Set(plan.timeline.flatMap(({startFrame,endFrameExclusive}) => [startFrame,Math.floor((startFrame+endFrameExclusive-1)/2),endFrameExclusive-1]))].sort((a,b)=>a-b);
  if (candidates.length <= maxFrames) return candidates;
  return Array.from({length:maxFrames},(_,i)=>candidates[Math.round(i*(candidates.length-1)/(maxFrames-1))]);
}
