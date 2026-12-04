import {spawn} from "node:child_process";
import {realpath, stat} from "node:fs/promises";
import {isAbsolute, relative, resolve, sep, extname} from "node:path";
import {SAMPLE_RATE, prepareAudio, synthesizeWav} from "./cues.mjs";

const MAX_TRACKS = 8, MAX_LONG_TRACKS = 2, MAX_ASSET_BYTES = 30 * 1024 * 1024;
const FORMATS = new Set([".wav", ".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac"]);

export async function preflightAudioTracks(audio,plan,{assetRoot,ffprobePath='ffprobe',timeoutMs=120_000,signal,long=false}={}){
  const maxTracks=long?MAX_LONG_TRACKS:MAX_TRACKS,maxDurationSeconds=long?300:120;
  prepareAudio(audio,plan,long?{maxDurationSeconds,maxTracks}:undefined);
  const tracks=audio?.tracks??[];
  if(!tracks.length)return {tracks:0,decoded:false,localAssets:[]};
  if(typeof assetRoot!=='string'||!assetRoot)throw new TypeError('Local audio tracks require an explicit --asset-root directory');
  const root=await realpath(resolve(assetRoot)),localAssets=[];
  for(let index=0;index<tracks.length;index++){
    const track=tracks[index],keys=['path','role','startFrame','gain','durationInFrames','trimStartSeconds','fadeInFrames','fadeOutFrames'];
    if(!track||typeof track!=='object'||Array.isArray(track)||Object.keys(track).some(key=>!keys.includes(key))||!['path','role','startFrame','gain'].every(key=>Object.hasOwn(track,key)))throw new TypeError(`Invalid local audio track ${index}`);
    if(typeof track.path!=='string'||!track.path||isAbsolute(track.path)||track.path.split(/[\\/]/).includes('..')||!FORMATS.has(extname(track.path).toLowerCase()))throw new TypeError(`Track ${index} path must be a relative supported audio file`);
    if(!['narration','music','ambience'].includes(track.role)||!Number.isSafeInteger(track.startFrame)||track.startFrame<0||track.startFrame>=plan.durationInFrames||!Number.isFinite(track.gain)||track.gain<0||track.gain>1)throw new RangeError(`Invalid timing, gain or role for track ${index}`);
    const trim=track.trimStartSeconds??0,durationFrames=track.durationInFrames??plan.durationInFrames-track.startFrame,fadeIn=track.fadeInFrames??0,fadeOut=track.fadeOutFrames??0;
    if(!Number.isSafeInteger(durationFrames)||durationFrames<1||durationFrames>plan.durationInFrames-track.startFrame||!Number.isFinite(trim)||trim<0||trim>maxDurationSeconds||!Number.isSafeInteger(fadeIn)||fadeIn<0||fadeIn>durationFrames||!Number.isSafeInteger(fadeOut)||fadeOut<0||fadeOut>durationFrames)throw new RangeError(`Invalid duration, trim or fade for track ${index}`);
    const path=await realpath(resolve(root,track.path)),rel=relative(root,path);
    if(!rel||rel==='..'||rel.startsWith(`..${sep}`)||isAbsolute(rel))throw new TypeError(`Track ${index} resolves outside authorized asset root`);
    const info=await stat(path);
    if(!info.isFile()||info.size<1||info.size>MAX_ASSET_BYTES)throw new RangeError(`Track ${index} must be a regular file no larger than 30 MiB`);
    const result=await capture(ffprobePath,['-v','error','-protocol_whitelist','file,pipe','-select_streams','a:0','-show_entries','stream=codec_type,duration,sample_rate,channels:format=duration,size','-of','json',path],{timeoutMs,signal});
    if(result.code!==0)throw new Error(`Audio asset ${index} ffprobe failed: ${result.stderr.trim()}`);
    const metadata=JSON.parse(result.stdout),stream=metadata.streams?.[0],sourceDuration=Number(stream?.duration??metadata.format?.duration);
    if(stream?.codec_type!=='audio'||!Number.isFinite(sourceDuration)||sourceDuration<=trim||sourceDuration>maxDurationSeconds)throw new RangeError(`Audio asset ${index} must contain audio lasting 0-${maxDurationSeconds} s and exceed its trim point`);
    localAssets.push({path:track.path,role:track.role,bytes:info.size,durationSeconds:sourceDuration,sampleRate:Number(stream.sample_rate),channels:Number(stream.channels),decoded:false});
  }
  return {tracks:tracks.length,decoded:false,localAssets};
}

export async function mixAudioWav(audio, plan, {assetRoot, ffmpegPath = "ffmpeg", ffprobePath = "ffprobe", timeoutMs = 120_000, signal, long = false} = {}) {
  const hasCues = Array.isArray(audio?.cues) && audio.cues.length > 0;
  const tracks = audio?.tracks ?? [];
  const maxTracks = long ? MAX_LONG_TRACKS : MAX_TRACKS;
  const maxDurationSeconds = long ? 300 : 120;
  if (tracks.length === 0) return synthesizeWav(audio, plan, long ? {maxDurationSeconds, maxTracks} : undefined);
  if (tracks.length > maxTracks) throw new RangeError(`audio supports at most ${maxTracks} local tracks in this render mode`);
  const totalSamples = plan.durationInFrames * (SAMPLE_RATE / plan.fps);
  const mixed = new Float32Array(totalSamples);
  if (tracks.length) {
    if (typeof assetRoot !== "string" || !assetRoot) throw new TypeError("Local audio tracks require an explicit --asset-root directory");
    const root = await realpath(resolve(assetRoot));
    const loaded = [];
    for (let index = 0; index < tracks.length; index++) loaded.push(await decodeTrack(tracks[index], index, root, plan, {ffmpegPath, ffprobePath, timeoutMs, signal, maxDurationSeconds}));
    const narration = loaded.filter(t => t.role === "narration");
    const background = loaded.filter(t => t.role === "music" || t.role === "ambience");
    const voiceActive = new Uint8Array(totalSamples);
    for (const track of narration) for (let i = 0; i < track.samples.length; i++) {
      const at = track.startSample + i;
      if (at < totalSamples) { mixed[at] += track.samples[i] * track.gain; if (Math.abs(track.samples[i]) > 0.002) voiceActive[at] = 1; }
    }
    const duck = new Float32Array(totalSamples);
    let level = 0;
    const block = Math.max(1, Math.floor(SAMPLE_RATE / 100));
    for (let start = 0; start < totalSamples; start += block) {
      const end = Math.min(totalSamples, start + block);
      let active = false;
      for (let i = start; i < end; i += 8) if (voiceActive[i]) { active = true; break; }
      const target = active ? 0.32 : 1;
      const step = (target - level) / Math.max(1, end - start);
      for (let i = start; i < end; i++) { level += step; duck[i] = level; }
    }
    for (const track of background) for (let i = 0; i < track.samples.length; i++) {
      const at = track.startSample + i;
      if (at < totalSamples) mixed[at] += track.samples[i] * track.gain * duck[at];
    }
    // Cues are mixed last, remaining independent from narration ducking.
    if (hasCues) {
      const wav = synthesizeWav({cues: audio.cues}, plan, {maxDurationSeconds, maxTracks});
      for (let i = 0; i < totalSamples; i++) mixed[i] += wav.readInt16LE(44 + i * 2) / 32768;
    }
  }
  let peak = 0;
  for (const value of mixed) peak = Math.max(peak, Math.abs(value));
  const scale = peak > 0.85 ? 0.85 / peak : 1;
  const dataBytes = totalSamples * 2;
  const wav = Buffer.alloc(44 + dataBytes);
  wav.write("RIFF",0); wav.writeUInt32LE(36 + dataBytes,4); wav.write("WAVEfmt ",8); wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22); wav.writeUInt32LE(SAMPLE_RATE,24); wav.writeUInt32LE(SAMPLE_RATE*2,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write("data",36); wav.writeUInt32LE(dataBytes,40);
  for (let i = 0; i < totalSamples; i++) wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(mixed[i] * scale * 32767))),44 + i * 2);
  return wav;
}

async function decodeTrack(track, index, root, plan, tools) {
  const keys = ["path", "role", "startFrame", "gain", "durationInFrames", "trimStartSeconds", "fadeInFrames", "fadeOutFrames"];
  if (!track || typeof track !== "object" || Array.isArray(track) || Object.keys(track).some(k => !keys.includes(k)) || !["path", "role", "startFrame", "gain"].every(k => Object.hasOwn(track,k))) throw new TypeError(`Invalid local audio track ${index}`);
  if (typeof track.path !== "string" || !track.path || isAbsolute(track.path) || track.path.split(/[\\/]/).includes("..") || !FORMATS.has(extname(track.path).toLowerCase())) throw new TypeError(`Track ${index} path must be a relative supported audio file`);
  if (!["narration", "music", "ambience"].includes(track.role)) throw new TypeError(`Track ${index} role must be narration, music, or ambience`);
  if (!Number.isSafeInteger(track.startFrame) || track.startFrame < 0 || track.startFrame >= plan.durationInFrames || !Number.isFinite(track.gain) || track.gain < 0 || track.gain > 1) throw new RangeError(`Invalid timing or gain for track ${index}`);
  const trim = track.trimStartSeconds ?? 0, fadeIn = track.fadeInFrames ?? 0, fadeOut = track.fadeOutFrames ?? 0;
  const requestedFrames = track.durationInFrames ?? (plan.durationInFrames - track.startFrame);
  if (!Number.isSafeInteger(requestedFrames) || requestedFrames < 1 || requestedFrames > plan.durationInFrames - track.startFrame || !Number.isFinite(trim) || trim < 0 || trim > tools.maxDurationSeconds || !Number.isSafeInteger(fadeIn) || fadeIn < 0 || fadeIn > requestedFrames || !Number.isSafeInteger(fadeOut) || fadeOut < 0 || fadeOut > requestedFrames) throw new RangeError(`Invalid duration, trim or fade for track ${index}`);
  const file = await realpath(resolve(root, track.path));
  const rel = relative(root, file);
  if (rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new TypeError(`Track ${index} resolves outside authorized asset root`);
  const info = await stat(file);
  if (!info.isFile() || info.size < 1 || info.size > MAX_ASSET_BYTES) throw new RangeError(`Track ${index} must be a regular file no larger than 30 MiB`);
  const probe = await capture(tools.ffprobePath, ["-v","error","-protocol_whitelist","file,pipe","-select_streams","a:0","-show_entries","stream=codec_type,duration,sample_rate,channels:format=duration,size","-of","json",file], tools);
  if (probe.code !== 0) throw new Error(`Audio asset ${index} ffprobe failed: ${probe.stderr.trim()}`);
  const metadata = JSON.parse(probe.stdout), stream = metadata.streams?.[0], duration = Number(stream?.duration ?? metadata.format?.duration);
  if (stream?.codec_type !== "audio" || !Number.isFinite(duration) || duration <= trim || duration > tools.maxDurationSeconds) throw new RangeError(`Audio asset ${index} must contain audio lasting 0-${tools.maxDurationSeconds} s and exceed its trim point`);
  const limit = Math.min(requestedFrames / plan.fps, duration - trim);
  const decoded = await capture(tools.ffmpegPath, ["-hide_banner","-loglevel","error","-nostdin","-protocol_whitelist","file,pipe","-i",file,"-ss",String(trim),"-t",String(limit),"-vn","-ac","1","-ar",String(SAMPLE_RATE),"-f","s16le","pipe:1"], {...tools, maxStdout: tools.maxDurationSeconds * SAMPLE_RATE * 2});
  if (decoded.code !== 0) throw new Error(`Audio asset ${index} decode failed: ${decoded.stderr.trim()}`);
  const usable = Math.min(decoded.stdoutBuffer.length & ~1, Math.floor(limit * SAMPLE_RATE) * 2, tools.maxDurationSeconds * SAMPLE_RATE * 2);
  const samples = new Float32Array(usable / 2);
  const fadeInSamples = fadeIn * SAMPLE_RATE / plan.fps, fadeOutSamples = fadeOut * SAMPLE_RATE / plan.fps;
  for (let i = 0; i < samples.length; i++) {
    let gain = 1;
    if (fadeInSamples && i < fadeInSamples) gain = Math.min(gain, i / fadeInSamples);
    if (fadeOutSamples && i >= samples.length - fadeOutSamples) gain = Math.min(gain, (samples.length - 1 - i) / fadeOutSamples);
    samples[i] = decoded.stdoutBuffer.readInt16LE(i * 2) / 32768 * Math.max(0,gain);
  }
  return {role:track.role,startSample:track.startFrame * SAMPLE_RATE / plan.fps,gain:track.gain,samples};
}

function capture(command, args, {timeoutMs = 120_000, signal, maxStdout = 1_000_000} = {}) {
  return new Promise((resolvePromise, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error("Operation aborted"));
    let child;
    try { child = spawn(command,args,{windowsHide:true,stdio:["ignore","pipe","pipe"]}); }
    catch (error) { reject(new Error(`Could not start ${command}: ${error.message}`)); return; }
    const stdout = [], stderr = []; let stdoutLength = 0, stderrLength = 0, overflow = false, timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); },timeoutMs), abort = () => child.kill();
    signal?.addEventListener("abort",abort,{once:true});
    child.stdout.on("data",chunk => { stdoutLength += chunk.length; if (stdoutLength > maxStdout) { overflow = true; child.kill(); } else stdout.push(chunk); });
    child.stderr.on("data",chunk => { if (stderrLength < 16_000) { stderr.push(chunk.subarray(0,16_000-stderrLength)); stderrLength += chunk.length; } });
    child.once("error",error => { clearTimeout(timer); signal?.removeEventListener("abort",abort); reject(new Error(`Could not start ${command}: ${error.message}`)); });
    child.once("close",(code,signalName) => {
      clearTimeout(timer); signal?.removeEventListener("abort",abort);
      if (signal?.aborted) return reject(signal.reason ?? new Error("Operation aborted"));
      if (timedOut) return reject(new Error(`${command} timed out after ${timeoutMs} ms`));
      if (overflow) return reject(new RangeError("Decoded audio exceeds the configured PCM budget"));
      const stdoutBuffer = Buffer.concat(stdout);
      resolvePromise({code,signal:signalName,stdoutBuffer,stdout:stdoutBuffer.toString("utf8"),stderr:Buffer.concat(stderr).toString("utf8")});
    });
  });
}
