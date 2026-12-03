import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mixAudioWav} from '../src/audio/media.mjs';

const plan={fps:24,durationInFrames:48};
test('local tracks stay frame-aligned, are trimmed, and softly duck music under narration',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'bm-audio-mix-'));
  try {
    const root=join(dir,'root'); await mkdir(root);
    await writeFile(join(root,'music.wav'),toneWav(440,0.30,2));
    await writeFile(join(root,'voice.wav'),toneWav(880,0.30,1));
    const wav=await mixAudioWav({tracks:[
      {path:'music.wav',role:'music',startFrame:0,gain:1,durationInFrames:48},
      {path:'voice.wav',role:'narration',startFrame:24,gain:1,durationInFrames:24}
    ]},plan,{assetRoot:root});
    assert.equal(wav.length,44+2*48000*2);
    assert.ok(wav.subarray(44,44+2*48000*2).some(value=>value!==0));
    const before=toneProjection(wav,440,0.2,0.8), during=toneProjection(wav,440,1.1,1.8);
    assert.ok(before>0.28 && before<0.32,`expected un-ducked bed ~0.30, received ${before}`);
    assert.ok(during<before*0.45,`music should duck by over 55% under narration, received ${during}/${before}`);
    let peak=0;for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));
    assert.ok(peak<=27852,`mixed peak must not exceed 0.85 full scale, received ${peak}`);
    assert.ok(wav.readInt16LE(44+47999*2) !== 0);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('local file tracks require an asset root and reject symlinks resolving outside it',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'bm-audio-root-'));
  try {
    const root=join(dir,'authorized'),outside=join(dir,'outside'); await mkdir(root); await mkdir(outside);
    await writeFile(join(outside,'voice.wav'),toneWav(440,0.2,1));
    const link=join(root,'external');
    try { await symlink(outside,link,'junction'); }
    catch (error) { if(['EPERM','EACCES','ENOTSUP'].includes(error.code)) return; throw error; }
    const audio={tracks:[{path:'external/voice.wav',role:'narration',startFrame:0,gain:1}]};
    await assert.rejects(mixAudioWav(audio,plan),/explicit --asset-root/);
    await assert.rejects(mixAudioWav(audio,plan,{assetRoot:root}),/outside authorized asset root/);
  } finally {await rm(dir,{recursive:true,force:true});}
});

function toneWav(frequency, amplitude, seconds) {
  const rate=48000,count=rate*seconds,pcm=Buffer.alloc(count*2),header=Buffer.alloc(44);
  for(let i=0;i<count;i++) pcm.writeInt16LE(Math.round(Math.sin(2*Math.PI*frequency*i/rate)*amplitude*32767),i*2);
  header.write('RIFF',0);header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  return Buffer.concat([header,pcm]);
}
function toneProjection(wav,frequency,startSeconds,endSeconds) {
  const rate=48000,start=Math.floor(startSeconds*rate),end=Math.floor(endSeconds*rate); let dot=0,ref=0;
  for(let i=start;i<end;i++){const s=wav.readInt16LE(44+i*2)/32768,r=Math.sin(2*Math.PI*frequency*i/rate);dot+=s*r;ref+=r*r;}
  return dot/ref;
}
