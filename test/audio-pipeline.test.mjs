import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,rm,readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderVideo} from '../src/render/pipeline.mjs';
import {synthesizeWav} from '../src/audio/cues.mjs';
const plan={version:1,width:160,height:160,fps:24,scenes:[{id:'sound',kind:'typography',durationInFrames:24,props:{text:'Sound'}}],audio:{cues:[{effect:'pulse',startFrame:6,durationInFrames:8,gain:0.5}]}};
const hasTools=['ffmpeg','ffprobe'].every(t=>spawnSync(t,['-version'],{stdio:'ignore'}).status===0);
test('audio pipeline muxes AAC and preserves silent compatibility',{skip:!hasTools,timeout:30000},async()=>{
  const dir=await mkdtemp(join(tmpdir(),'bm-audio-'));
  try {
    const path=join(dir,'sound test.mp4');
    const result=await renderVideo(plan,path);
    assert.equal(result.metadata.frames,24);
    assert.equal(result.audio.codec,'aac'); assert.equal(result.audio.sampleRate,48000); assert.equal(result.audio.channels,1); assert.ok(Math.abs(result.audio.duration-1)<=1/24);
    assert.deepEqual(await readdir(dir),['sound test.mp4']);
    const before=await readFile(path);
    await assert.rejects(renderVideo({...plan,audio:{cues:[{...plan.audio.cues[0],startFrame:24}]}},path),/outside timeline/);
    assert.deepEqual(await readFile(path),before);
    const silent=await renderVideo({...plan,audio:undefined},path);
    assert.equal(silent.audio,undefined); assert.deepEqual(await readdir(dir),['sound test.mp4']);
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('audio pipeline decodes authorized local tracks, mixes narration ducking and exports burned captions', {skip:!hasTools,timeout:30000}, async()=>{
  const dir=await mkdtemp(join(tmpdir(),'bm-audio-media-'));
  try {
    const root=join(dir,'assets'); await mkdir(root);
    const sourcePlan={fps:24,durationInFrames:48};
    await writeFile(join(root,'voice.wav'),synthesizeWav({cues:[{effect:'chime',startFrame:3,durationInFrames:20,gain:0.8}]},sourcePlan));
    await writeFile(join(root,'bed.wav'),synthesizeWav({cues:[{effect:'sweep',startFrame:0,durationInFrames:48,gain:0.2}]},sourcePlan));
    const spec={version:1,width:320,height:240,fps:24,scenes:[{id:'a',kind:'typography',durationInFrames:24,props:{text:'Local' }},{id:'b',kind:'product',durationInFrames:24,props:{name:'Audio',headline:'Sincronia',features:['voz','mix']}}],audio:{cues:[{effect:'pulse',startFrame:0,durationInFrames:12,gain:0.3}],tracks:[{path:'bed.wav',role:'music',startFrame:0,gain:0.35,fadeInFrames:4,fadeOutFrames:4},{path:'voice.wav',role:'narration',startFrame:12,gain:0.8,trimStartSeconds:0.125,durationInFrames:20}]},captions:[{startFrame:0,endFrame:24,text:'Imagem e som juntos.'},{startFrame:24,endFrame:48,text:'A fala começa aqui.'}]};
    const path=join(dir,'local sound.mp4');
    const result=await renderVideo(spec,path,{assetRoot:root});
    assert.equal(result.audio.channels,1); assert.equal(result.metadata.frames,48);
    assert.equal((await readFile(join(dir,'local sound.srt'),'utf8')).match(/ --> /g).length,2);
    assert.match(await readFile(join(dir,'local sound.vtt'),'utf8'),/^WEBVTT/);
    const files=(await readdir(dir)).sort();
    assert.deepEqual(files,['assets','local sound.mp4','local sound.srt','local sound.vtt']);
    await assert.rejects(renderVideo({...spec,audio:{tracks:[{path:'../voice.wav',role:'narration',startFrame:0,gain:1}]}},path,{assetRoot:root}),/relative supported audio file/);
    await assert.rejects(renderVideo({...spec,audio:{tracks:[{path:'voice.wav',role:'narration',startFrame:0,gain:1}]}},path),/explicit --asset-root/);
    assert.deepEqual((await readdir(dir)).sort(),files);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('audio mux failure preserves destination and removes all partial audio files', {skip:!hasTools,timeout:30000}, async()=>{
  const dir=await mkdtemp(join(tmpdir(),'bm-audio-mux-fail-'));
  try {
    const path=join(dir,'existing.mp4'); const before=Buffer.from('keep existing output'); await writeFile(path,before);
    await assert.rejects(renderVideo(plan,path,{audioMuxPath:'bareminimum-no-such-ffmpeg-mux'}),/Could not start/);
    assert.deepEqual(await readFile(path),before); assert.deepEqual(await readdir(dir),['existing.mp4']);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('audio mux timeout, abort, and post-mux probe failure preserve destination and clean partials', {skip:!hasTools,timeout:30000}, async()=>{
  const dir=await mkdtemp(join(tmpdir(),'bm-audio-failure-'));
  try {
    const path=join(dir,'existing.mp4'), before=Buffer.from('preserve audio output'); await writeFile(path,before);
    const slowPrefix=['-e','setTimeout(()=>{},5000)','--'];
    await assert.rejects(renderVideo(plan,path,{audioMuxPath:process.execPath,audioMuxArgsPrefix:slowPrefix,audioMuxTimeoutMs:60,timeoutMs:30000}),/timed out after 60 ms/);
    assert.deepEqual(await readFile(path),before); assert.deepEqual(await readdir(dir),['existing.mp4']);

    const marker=join(dir,'mux-started'); const source=`require('fs').writeFileSync(process.argv[1],'started');setTimeout(()=>{},5000)`;
    const controller=new AbortController();
    const pending=renderVideo(plan,path,{signal:controller.signal,audioMuxPath:process.execPath,audioMuxArgsPrefix:['-e',source,'--',marker],timeoutMs:30000});
    for(let i=0;i<200;i++){try{await readFile(marker);break}catch{await new Promise(resolve=>setTimeout(resolve,10));}}
    assert.deepEqual(await readFile(marker,'utf8'),'started'); controller.abort(new Error('cancel during mux'));
    await assert.rejects(pending,/cancel during mux/);
    assert.deepEqual(await readFile(path),before); assert.deepEqual((await readdir(dir)).sort(),['existing.mp4','mux-started']);

    await assert.rejects(renderVideo(plan,path,{audioFfprobePath:'bareminimum-no-such-audio-ffprobe'}),/Could not start/);
    assert.deepEqual(await readFile(path),before); assert.deepEqual((await readdir(dir)).sort(),['existing.mp4','mux-started']);
  } finally {await rm(dir,{recursive:true,force:true});}
});
