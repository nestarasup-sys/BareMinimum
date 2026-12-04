// Original synthesized sound effects, aligned to integer video frames.
export const SAMPLE_RATE = 48000;
const EFFECTS = Object.freeze(['pulse','chime','sweep']);
const MAX_CUES = 64;
export function prepareAudio(audio, plan, {maxDurationSeconds = 120, maxTracks = 8} = {}) {
  if (audio === undefined) return undefined;
  if (!audio || typeof audio !== 'object' || Array.isArray(audio) || Object.keys(audio).some(key => !['cues','tracks'].includes(key)) || !Object.keys(audio).length) throw new TypeError('audio accepts only cues and tracks');
  if (audio.cues === undefined && audio.tracks === undefined) throw new TypeError('audio requires cues or tracks');
  if (audio.cues !== undefined && (!Array.isArray(audio.cues) || audio.cues.length > MAX_CUES || (audio.cues.length < 1 && !Array.isArray(audio.tracks)))) throw new TypeError('audio cues must contain 1-64 entries when provided');
  if (audio.tracks !== undefined && (!Array.isArray(audio.tracks) || audio.tracks.length > maxTracks || (audio.tracks.length < 1 && (!audio.cues || audio.cues.length < 1)))) throw new TypeError(`audio tracks must contain 1-${maxTracks} entries when provided`);
  const cuesInput = audio.cues ?? [];
  if (!Number.isFinite(maxDurationSeconds) || maxDurationSeconds < 1 || maxDurationSeconds > 300 || !Number.isInteger(plan.fps) || SAMPLE_RATE % plan.fps !== 0 || !Number.isSafeInteger(plan.durationInFrames) || plan.durationInFrames < 1 || plan.durationInFrames / plan.fps > maxDurationSeconds) throw new RangeError(`Invalid audio timeline (max ${maxDurationSeconds} s)`);
  const samplesPerFrame = SAMPLE_RATE / plan.fps;
  const cues = cuesInput.map((cue,i) => {
    const keys = ['effect','startFrame','durationInFrames','gain'];
    if (!cue || typeof cue !== 'object' || Array.isArray(cue) || Object.keys(cue).length !== keys.length || keys.some(k=>!Object.hasOwn(cue,k))) throw new TypeError(`Invalid audio cue ${i}`);
    const {effect,startFrame,durationInFrames,gain} = cue;
    if (!EFFECTS.includes(effect)) throw new RangeError(`Unsupported audio effect: ${effect}`);
    if (!Number.isSafeInteger(startFrame) || startFrame < 0 || !Number.isSafeInteger(durationInFrames) || durationInFrames < 1 || durationInFrames > plan.fps * 2 || startFrame + durationInFrames > plan.durationInFrames) throw new RangeError(`Audio cue ${i} outside timeline or longer than 2 s`);
    if (!Number.isFinite(gain) || gain < 0 || gain > 1) throw new RangeError(`Audio cue ${i} gain must be in [0,1]`);
    return {effect,startSample:startFrame*samplesPerFrame,samples:durationInFrames*samplesPerFrame,gain};
  });
  return {sampleRate:SAMPLE_RATE,totalSamples:plan.durationInFrames*samplesPerFrame,cues};
}
function wave(effect,t,d) {
  const tau = 2 * Math.PI;
  if (effect === 'pulse') return Math.sin(tau * 150 * t) * Math.exp(-7*t/d);
  if (effect === 'chime') return (Math.sin(tau*660*t)*0.65 + Math.sin(tau*990*t)*0.25 + Math.sin(tau*1320*t)*0.10) * Math.exp(-4*t/d);
  return Math.sin(tau*(180*t+0.5*700*t*t/d)) * Math.sin(Math.PI*t/d);
}
export function synthesizeWav(audio, plan, options = {}) {
  const prepared = prepareAudio(audio, plan, options);
  if (!prepared) throw new TypeError('Audio is required');
  const mix = new Float32Array(prepared.totalSamples);
  for (const cue of prepared.cues) {
    const fade = Math.max(1, Math.min(240, Math.floor(cue.samples/2)));
    for (let i=0;i<cue.samples;i++) {
      const env = Math.min(1,i/fade,(cue.samples-1-i)/fade);
      mix[cue.startSample+i] += cue.gain*env*wave(cue.effect,i/SAMPLE_RATE,cue.samples/SAMPLE_RATE);
    }
  }
  let peak=0;
  for (const value of mix) peak=Math.max(peak,Math.abs(value));
  const scale=peak>0.85?0.85/peak:1;
  const dataBytes=mix.length*2;
  const wav=Buffer.alloc(44+dataBytes);
  wav.write('RIFF',0); wav.writeUInt32LE(36+dataBytes,4); wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(SAMPLE_RATE,24); wav.writeUInt32LE(SAMPLE_RATE*2,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(dataBytes,40);
  for (let i=0;i<mix.length;i++) wav.writeInt16LE(Math.round(mix[i]*scale*32767),44+i*2);
  return wav;
}
export function validateAudioMetadata(metadata, plan) {
  const streams=metadata?.streams?.filter(s=>s.codec_type==='audio') ?? [];
  if (streams.length!==1) throw new Error('Expected exactly one audio stream');
  const stream=streams[0], duration=Number(stream.duration), start=Number(stream.start_time);
  const expected=plan.durationInFrames/plan.fps, tolerance=Math.max(1/plan.fps,1024/SAMPLE_RATE);
  if (stream.codec_name!=='aac'||Number(stream.sample_rate)!==SAMPLE_RATE||stream.channels!==1||!Number.isFinite(duration)||Math.abs(duration-expected)>tolerance||!Number.isFinite(start)||Math.abs(start)>tolerance) throw new Error('Unexpected audio codec, channels, timing or sample rate');
  return {codec:'aac',sampleRate:SAMPLE_RATE,channels:1,duration,start};
}
