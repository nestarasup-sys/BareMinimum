// Choose representative frames from the actual timeline, not a fixture.
export function sampleFrames(plan, maxFrames = 24) {
  if (!Number.isInteger(maxFrames) || maxFrames < 2 || maxFrames > 300) throw new RangeError("maxFrames must be an integer in [2,300]");
  const candidates = [...new Set(plan.timeline.flatMap(({startFrame,endFrameExclusive,kind}) => {
    const duration = endFrameExclusive - startFrame;
    const frames = [startFrame,Math.floor((startFrame+endFrameExclusive-1)/2),endFrameExclusive-1];
    if (kind === "three-d" && duration > 1) frames.push(startFrame+Math.round((duration-1)*0.25),startFrame+Math.round((duration-1)*0.75));
    const scene=plan.timeline.find(candidate=>candidate.startFrame===startFrame);
    if(scene?.transitionIn){const count=scene.transitionIn.durationInFrames;frames.push(startFrame,startFrame+Math.floor((count-1)/2),startFrame+count-1);}
    return frames;
  }))].sort((a,b)=>a-b);
  if (candidates.length <= maxFrames) return candidates;
  return Array.from({length:maxFrames},(_,i)=>candidates[Math.round(i*(candidates.length-1)/(maxFrames-1))]);
}

// H.264 is lossy; different FFmpeg builds may decode a few RGB levels apart.
// Keep repeat-render smoke comparisons strict enough to catch visible drift.
export function compareDecodedFrames(first, second) {
  if (!(first instanceof Uint8Array) || !(second instanceof Uint8Array) || first.length === 0 || first.length !== second.length) {
    throw new TypeError("Decoded frames must be non-empty buffers of equal length");
  }
  let absoluteError = 0, maxAbsoluteError = 0, differentChannels = 0;
  for (let i = 0; i < first.length; i++) {
    const delta = Math.abs(first[i] - second[i]);
    absoluteError += delta;
    maxAbsoluteError = Math.max(maxAbsoluteError, delta);
    if (delta > 0) differentChannels++;
  }
  return {meanAbsoluteError: absoluteError / first.length, maxAbsoluteError, differentChannels, channels: first.length};
}

export function validateVideoMetadata(metadata, plan) {
  const stream = metadata?.streams?.find(({codec_type}) => codec_type === "video") ?? metadata?.streams?.[0];
  if (!stream) throw new Error("ffprobe found no video stream");
  if (stream.codec_name !== "h264") throw new Error(`Expected H.264, got ${stream.codec_name ?? "unknown codec"}`);
  if (stream.pix_fmt !== "yuv420p") throw new Error(`Expected yuv420p, got ${stream.pix_fmt ?? "unknown format"}`);
  if (stream.width !== plan.width || stream.height !== plan.height) throw new Error(`Expected ${plan.width}x${plan.height}, got ${stream.width}x${stream.height}`);
  const [rateNum, rateDen = "1"] = String(stream.avg_frame_rate && stream.avg_frame_rate !== "0/0" ? stream.avg_frame_rate : stream.r_frame_rate).split("/");
  const actualFps = Number(rateNum) / Number(rateDen);
  if (!Number.isFinite(actualFps) || Math.abs(actualFps - plan.fps) > 0.001) throw new Error(`Expected ${plan.fps} fps, got ${stream.r_frame_rate ?? "unknown rate"}`);
  const frames = Number(stream.nb_frames ?? stream.nb_read_frames);
  if (!Number.isFinite(frames) || Math.abs(frames - plan.durationInFrames) > 1) throw new Error(`Expected ${plan.durationInFrames} frames, got ${stream.nb_frames ?? stream.nb_read_frames ?? "unknown count"}`);
  const duration = Number(metadata.format?.duration ?? stream.duration);
  const expectedDuration = plan.durationInFrames / plan.fps;
  if (!Number.isFinite(duration) || Math.abs(duration - expectedDuration) > 1 / plan.fps) throw new Error(`Expected ${expectedDuration.toFixed(3)}s, got ${metadata.format?.duration ?? stream.duration ?? "unknown duration"}s`);
  return {codec: stream.codec_name, pixelFormat: stream.pix_fmt, width: stream.width, height: stream.height, fps: actualFps, frames, duration};
}
