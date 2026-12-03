import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,rm,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderVideo} from '../src/render/pipeline.mjs';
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
