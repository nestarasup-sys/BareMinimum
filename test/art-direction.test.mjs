import test from 'node:test';
import assert from 'node:assert/strict';
import {createStyleBible,layoutZones,zonesOverlap,zoneForRole} from '../src/creative/art-direction.mjs';
import {compileBrief} from '../src/production/brief.mjs';
import {readFile} from 'node:fs/promises';
import {lintVisualStructure} from '../src/production/diagnostics.mjs';
const brief=JSON.parse(await readFile(new URL('../examples/brief-launch.json',import.meta.url),'utf8'));

test('style bibles expose semantic editable tokens and fit all supported aspects',()=>{
  const styles=['editorial','geometric','lowPoly'].map(preset=>createStyleBible({preset,theme:'dark',colors:{accent:'#ff7048'},typeScale:{hero:1.1}}));
  assert.deepEqual(styles.map(style=>style.preset),['editorial','geometric','lowPoly']);
  assert.ok(styles.every(style=>style.colors.accent==='#ff7048'&&style.typeScale.hero===1.1));
  for(const [width,height] of [[1280,720],[720,1280],[720,720]]){
    const zones=layoutZones(width,height),bottom=zones.detail.y+zones.detail.height;
    assert.ok(zones.hero.x>=.04&&zones.hero.x+zones.hero.width<=.96);
    assert.ok(zones.caption.y+zones.caption.height<=.96);
    assert.ok(bottom<zones.caption.y);
    assert.equal(zonesOverlap(zones.hero,zones.detail),false);
  }
  assert.deepEqual(zoneForRole(styles[0],'hero'),{color:styles[0].colors.ink,size:1.1,zone:'hero'});
});

test('style bible rejects unsafe tokens, scales and collision-prone zone inputs',()=>{
  for(const input of [{preset:'unknown'},{colors:{accent:'url(https://x)'}},{typeScale:{hero:9}},{grid:{columns:1}}])assert.throws(()=>createStyleBible(input));
  assert.throws(()=>layoutZones(1280,720,{margin:.01}));
  assert.equal(zonesOverlap({x:0,y:0,width:.6,height:.6},{x:.5,y:.5,width:.4,height:.4}),true);
  assert.throws(()=>zonesOverlap({x:0,y:0,width:1,height:1},null));
});

test('briefs compile validated creative direction into storyboard metadata',()=>{
  const compiled=compileBrief({...brief,artDirection:{preset:'lowPoly',colors:{accent:'#dd9944'}}});
  assert.equal(compiled.storyboard.artDirection.preset,'lowPoly');
  assert.equal(compiled.storyboard.artDirection.colors.accent,'#dd9944');
});

test('assisted visual lint reports duplicate captions, unsafe bounds and competing transition titles',()=>{
  const manifest={version:1,width:320,height:180,fps:30,scenes:[
    {id:'first',kind:'typography',durationInFrames:30,props:{text:'Ação'}},
    {id:'second',kind:'typography',durationInFrames:30,props:{text:'Outra ideia'},transitionIn:{type:'crossfade',durationInFrames:6}},
    {id:'out',kind:'composition',durationInFrames:30,props:{background:'#111111',layers:[{id:'edge',type:'rect',fill:'#ffffff',width:.4,height:.2,radius:0,transform:{x:.99,y:.5}}]}}
  ],captions:[{startFrame:0,endFrame:30,text:'Ação'}]};
  const report=lintVisualStructure(manifest),codes=report.issues.map(issue=>issue.code);
  assert.equal(report.status,'needs-review');assert.equal(report.automatedAestheticApproval,false);
  assert.ok(codes.includes('duplicate-headline-caption'));assert.ok(codes.includes('competing-transition-headlines'));assert.ok(codes.includes('content-bounds'));
  assert.equal(lintVisualStructure(manifest,{allowIntentional:['first/0','first->second','out/edge']}).issues.length,0);
});

test('assisted visual lint flags hidden entry frames, long static holds and low caption contrast',()=>{
  const manifest={version:1,width:320,height:180,fps:30,captionStyle:{version:1,preset:'clean',output:'burn-in',treatment:'none',color:'#ffffff'},scenes:[
    {id:'empty-entry',kind:'composition',durationInFrames:30,props:{background:'#111111',layers:[{id:'fader',type:'rect',fill:'#ffffff',width:.2,height:.1,radius:0,tracks:{opacity:[{frame:0,value:0},{frame:20,value:1}]}}]}},
    {id:'static-hold',kind:'composition',durationInFrames:120,props:{background:'#111111',layers:[{id:'still',type:'circle',fill:'#ffffff',radius:.1}]}},
    {id:'light',kind:'composition',durationInFrames:60,props:{background:'#eeeeee',layers:[{id:'disc',type:'circle',fill:'#dddddd',radius:.1}]}}
  ],captions:[{startFrame:180,endFrame:210,text:'Texto branco em fundo claro'}]};
  const issues=lintVisualStructure(manifest).issues,codes=issues.map(issue=>issue.code);
  assert.ok(codes.includes('empty-content-frame'));assert.ok(codes.includes('static-hold'));assert.ok(codes.includes('caption-low-contrast'));
  assert.equal(issues.find(issue=>issue.code==='static-hold').severity,'info');
  assert.equal(lintVisualStructure(manifest,{allowIntentional:['empty-entry/entry','static-hold/static-hold','light/caption-180']}).issues.length,0);
});

test('assisted visual lint moves caption collision region with top and middle positions',()=>{
  const make=position=>({version:1,width:320,height:180,fps:30,captionStyle:{version:1,preset:'clean',position,output:'burn-in'},scenes:[{id:'title',kind:'composition',durationInFrames:30,props:{background:'#111111',layers:[{id:'headline',type:'text',text:'Ação',size:.08,fill:'#ffffff',typography:{family:'sans',maxWidth:.8,maxHeight:.12,maxLines:1},transform:{x:.5,y:position==='top'?0.14:0.5}}]}}],captions:[{startFrame:0,endFrame:30,text:'Fala de teste'}]});
  for(const position of ['top','middle'])assert.ok(lintVisualStructure(make(position)).issues.some(issue=>issue.code==='caption-title-overlap'));
});
