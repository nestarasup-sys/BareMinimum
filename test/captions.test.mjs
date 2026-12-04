import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCaptions,prepareCaptionStyle,captionAtFrame,captionSvg,exportCaptions} from '../src/audio/captions.mjs';
const plan={durationInFrames:60,fps:30,width:720,height:1280};
const captions=[{startFrame:0,endFrame:15,text:'Olá, criação local!'}, {startFrame:15,endFrame:60,text:'Áudio e imagem em sincronia.'}];

test('captions use half-open global frame intervals and deterministic SRT/VTT timestamps',()=>{
  const ready=prepareCaptions(captions,plan);
  assert.equal(captionAtFrame(ready,14).text,captions[0].text);
  assert.equal(captionAtFrame(ready,15).text,captions[1].text);
  assert.equal(captionAtFrame(ready,60),undefined);
  assert.deepEqual(exportCaptions(ready,30),exportCaptions(ready,30));
  const files=exportCaptions(ready,30);
  assert.match(files.srt,/00:00:00,000 --> 00:00:00,500/);
  assert.match(files.vtt,/00:00:00\.500 --> 00:00:02\.000/);
  assert.match(captionSvg(ready[0],plan.width,plan.height).toString(),/Olá, criação local!/);
});

test('captions reject invalid intervals, overlaps, markup controls and malformed Unicode',()=>{
  for(const bad of [null,[],[{...captions[0],startFrame:-1}],[{...captions[0],endFrame:61}],[{...captions[0],endFrame:0}],[{...captions[0],text:'  '}],[{...captions[0],text:'a\u0000b'}],[{...captions[0],text:'\ud800'}],[{...captions[0],text:'x'.repeat(240)}],[captions[0],{...captions[1],startFrame:14}]]) assert.throws(()=>prepareCaptions(bad,plan));
  assert.deepEqual(prepareCaptions(undefined,plan),[]);
});

test('caption exports keep markup literal and prevent line-based cue injection',()=>{
 const source=[{startFrame:0,endFrame:10,text:'<b>Olá & "mundo"</b>\n00:00:00,000 --> 99:99:99,999\n\npróxima linha'}];
 const files=exportCaptions(prepareCaptions(source,plan),plan.fps);
 assert.match(files.srt,/&lt;b&gt;Olá &amp; "mundo"&lt;\/b&gt; 00:00:00,000 --&gt; 99:99:99,999 próxima linha/);
 assert.match(files.vtt,/&lt;b&gt;/);assert.doesNotMatch(files.srt,/<b>|^00:00:00,000 --> 99:99:99,999$/m);
 assert.match(captionSvg(prepareCaptions(source,plan)[0],plan.width,plan.height).toString(),/&lt;b&gt;Olá/);
});
test('clean caption bounds fit their safe margins and reject impossible overlay sizes',()=>{
  const style=prepareCaptionStyle({version:1,preset:'clean',maxWidth:.9,maxHeight:.8,safeMargin:.04},'light');
  assert.equal(style.color,'#202321');
  assert.throws(()=>prepareCaptionStyle({version:1,preset:'clean',maxWidth:.95,safeMargin:.04},'dark'),/safe margins/);
  assert.throws(()=>prepareCaptionStyle({version:1,preset:'clean',maxHeight:.81,safeMargin:.1},'dark'),/safe margins/);
});
