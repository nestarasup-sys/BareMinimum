import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareAudio,synthesizeWav,validateAudioMetadata} from '../src/audio/cues.mjs';
const plan={fps:30,durationInFrames:60};
const cue={effect:'chime',startFrame:15,durationInFrames:12,gain:0.6};
const audio={cues:[cue]};
test('frame-accurate WAV, silence, deterministic cues and exact length',()=>{
  const p=prepareAudio(audio,plan); assert.equal(p.cues[0].startSample,24000); assert.equal(p.totalSamples,96000);
  const wav=synthesizeWav(audio,plan); assert.deepEqual(wav,synthesizeWav(audio,plan)); assert.equal(wav.toString('ascii',0,4),'RIFF'); assert.equal(wav.readUInt32LE(24),48000); assert.equal(wav.length,44+96000*2);
  assert.ok(wav.subarray(44,44+24000*2).every(v=>v===0)); assert.ok(wav.subarray(44+24000*2,44+43200*2).some(v=>v!==0)); assert.ok(wav.subarray(44+43200*2).every(v=>v===0));
  const silent=synthesizeWav({cues:[{...cue,gain:0}]},plan);assert.ok(silent.subarray(44).every(value=>value===0));
  const oneFrame=synthesizeWav({cues:[{effect:'pulse',startFrame:0,durationInFrames:1,gain:1}]},{fps:60,durationInFrames:1});assert.equal(oneFrame.length,44+800*2);assert.ok(oneFrame.subarray(44).some(value=>value!==0));
});
test('validation rejects arbitrary inputs and out-of-range cues',()=>{
  assert.equal(prepareAudio(undefined,plan),undefined);
  for(const bad of [null,{cues:[]},{cues:[{...cue,effect:'url(x)'}]},{cues:[{...cue,startFrame:-1}]},{cues:[{...cue,durationInFrames:61}]},{cues:[{...cue,gain:Infinity}]},{cues:[{...cue,path:'x'}]},{cues:Array(65).fill(cue)}]) assert.throws(()=>prepareAudio(bad,plan));
  assert.throws(()=>prepareAudio(audio,{fps:30,durationInFrames:3601}));
});
test('overlapping cues bounded, every supported fps aligns samples',()=>{
  const wav=synthesizeWav({cues:Array(64).fill({...cue,gain:1})},plan); for(let i=44;i<wav.length;i+=2) assert.ok(Math.abs(wav.readInt16LE(i))<=27852);
  for(const fps of [24,25,30,50,60]) assert.equal(prepareAudio({cues:[{...cue,startFrame:0,durationInFrames:1}]},{fps,durationInFrames:fps}).totalSamples,48000);
});
test('ffprobe audio contract',()=>{
  const s={codec_type:'audio',codec_name:'aac',sample_rate:'48000',channels:1,start_time:'0.000000',duration:'2.000000'};
  assert.equal(validateAudioMetadata({streams:[s]},plan).duration,2);
  for(const bad of [[],[{...s,codec_name:'mp3'}],[{...s,duration:'1'}],[{...s,start_time:'0.5'}],[s,s]]) assert.throws(()=>validateAudioMetadata({streams:bad},plan));
  assert.doesNotThrow(()=>validateAudioMetadata({streams:[{...s,duration:String(2+1024/48000)}]},plan));
  assert.throws(()=>validateAudioMetadata({streams:[{...s,duration:String(2+1/30+0.001)}]},plan),/Unexpected audio/);
});
