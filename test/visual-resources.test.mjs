import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,symlink,copyFile,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {imageFormat,validateImageLayer,renderImageLayer} from '../src/creative/image-layer.mjs';
import {layoutTypographyMeasured,validateTypography} from '../src/creative/typography.mjs';
import {prepareVisualResources,getVisualResources} from '../src/render/visual-resources.mjs';
import {prepareCaptionStyle} from '../src/audio/captions.mjs';
const image={id:'photo',type:'image',path:'photo.png',width:.5,height:.5,fit:'cover',focus:{x:1,y:.5}};
const text={id:'label',type:'text',text:'Forma & ritmo',size:.12,typography:{family:'serif'}};
const plan=layers=>({width:160,height:160,timeline:[{id:'one',kind:'composition',props:{layers}}]});
async function fixture(fn){const dir=await mkdtemp(join(tmpdir(),'bm-visual-'));try{const root=join(dir,'root');await mkdir(root);await sharp({create:{width:120,height:60,channels:4,background:{r:230,g:40,b:50,alpha:1}}}).png().toFile(join(root,'photo.png'));await fn(root,dir);}finally{await rm(dir,{recursive:true,force:true});}}
test('strict image contract and crop',()=>{validateImageLayer(image);for(const path of ['../x.png','/x.png','C:/x.png','https://x.png','x\\y.png','x.svg','a//x.png','NUL.png','x?.png'])assert.throws(()=>imageFormat(path));assert.throws(()=>validateImageLayer({...image,focus:{x:2,y:0}}));assert.throws(()=>validateImageLayer({...image,fit:'contain'}));assert.throws(()=>renderImageLayer(image,160,160));});
test('clean captions use measured Unicode ink in a compact positioned overlay',async()=>{
  const cue={startFrame:0,endFrame:30,text:'Ação 👩🏽‍🚀: texto legível'};
  const source={...plan([]),durationInFrames:30,fps:30,captions:[cue],captionStyle:prepareCaptionStyle({version:1,preset:'clean'},'dark')};
  const prepared=await prepareVisualResources(source),ctx=getVisualResources(prepared),overlay=ctx.caption(cue),meta=await sharp(overlay.input).metadata();
  assert.equal(ctx.stats.captionOverlays,1);assert.ok(meta.width<source.width*.82);assert.ok(meta.height<source.height*.2);assert.ok(overlay.left>=source.width*.05);assert.ok(overlay.top>=source.height*.7);assert.ok(meta.width*meta.height>0);
});
test('sidecar-only captions skip font measurement and produce no raster overlay unless explicitly overridden',async()=>{
  const cue={startFrame:0,endFrame:30,text:'Legenda sem alterar a imagem'};
  const source={...plan([]),durationInFrames:30,fps:30,captions:[cue],captionStyle:prepareCaptionStyle({version:1,preset:'clean',output:'sidecar'},'dark')};
  const sidecar=await prepareVisualResources(source),sidecarCtx=getVisualResources(sidecar);
  assert.equal(sidecarCtx.stats.captionOverlays,0);assert.equal(sidecarCtx.caption(cue),undefined);
  const burnIn=await prepareVisualResources(source,{captionMode:'burn-in'}),overlay=getVisualResources(burnIn).caption(cue);
  assert.ok(overlay?.input);assert.ok(getVisualResources(burnIn).stats.captionOverlays===1);
});
test('prepare once, deduplicate, cache layout, render after source removed',()=>fixture(async root=>{
  const source=plan([text,{id:'g',type:'group',layers:[image,{...image,id:'photo2'}]}]);const prepared=await prepareVisualResources(source,{assetRoot:root});const ctx=getVisualResources(prepared);
  assert.equal(getVisualResources(source),undefined);assert.equal(ctx.stats.imageLayers,2);assert.equal(ctx.stats.uniqueImages,1);assert.equal(ctx.stats.styledLayers,1);assert.equal(ctx.image('one','photo'),ctx.image('one','photo2'));assert.ok(ctx.layout('one','label').fontSize>0);assert.ok(ctx.layout('one','label').lineWidths.every(width=>width<=ctx.layout('one','label').maxWidth));assert.equal(ctx.layout('one','label').estimated,false);assert.equal(ctx.layout('one','label').measurement,'sharp-pango-pixel-layout');assert.match(ctx.layout('one','label').renderUri,/^data:image\/png;base64,/);assert.equal(JSON.stringify(prepared),JSON.stringify(source));
  await rm(join(root,'photo.png'));const markup=renderImageLayer(image,160,160,ctx.image('one','photo'));assert.match(markup,/viewBox="60 0 60 60"/);const raw=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><g transform="translate(80 80)">${markup}</g></svg>`)).ensureAlpha().raw().toBuffer();assert.ok(raw[(80*160+80)*4]>200);assert.equal(raw[3],0);
}));
test('authorized local TTF is measured and rasterized through Pango',async t=>{
  const candidates=process.platform==='win32'?[['C:/Windows/Fonts/arial.ttf','Arial']]:[['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','DejaVu Sans'],['/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf','Liberation Sans']];
  let selected;for(const item of candidates){try{await access(item[0]);selected=item;break;}catch{}}
  if(!selected){t.skip('No installed TTF is available to make a temporary, non-redistributed fixture');return;}
  await fixture(async root=>{
    await mkdir(join(root,'fonts'));
    await copyFile(selected[0],join(root,'fonts','local.ttf'));
    const styled={...text,typography:{family:'sans',fontId:'local',fontFamily:selected[1],weight:700}};
    const prepared=await prepareVisualResources(plan([styled]),{assetRoot:root}),ctx=getVisualResources(prepared),layout=ctx.layout('one','label');
    assert.equal(ctx.stats.fontFiles,1);assert.ok(ctx.stats.fontBytes>1000);assert.equal(layout.measurement,'sharp-pango-pixel-layout');assert.match(layout.renderUri,/^data:image\/png;base64,/);
  });
});
test('measured layout keeps Unicode graphemes, records ink widths and bounds its cache',async()=>{
  const cache=new Map(),layout=await layoutTypographyMeasured('Ação 👩🏽‍🚀\n東京',{family:'sans',fontFamily:'Arial',tracking:.02,maxLines:2},.12,320,240,cache);
  assert.deepEqual(layout.lines,['Ação 👩🏽‍🚀','東京']);assert.equal(layout.estimated,false);assert.equal(layout.measurement,'sharp-pango-pixel-layout');assert.ok(layout.lineWidths.every(width=>width<=layout.maxWidth));assert.match(layout.renderUri,/^data:image\/png;base64,/);assert.ok(cache.bytes<=16*1024*1024);
  const full=new Map(Array.from({length:4096},(_,i)=>[String(i),{}]));await assert.rejects(layoutTypographyMeasured('A',{family:'sans'},.1,100,100,full),/cache limit/);
  assert.throws(()=>validateTypography('A',{family:'sans',fontId:'../outside',fontFamily:'Arial'}),/fontId/);
});
test('JPEG/WebP decoding, orientation and alpha survive normalization',()=>fixture(async(root,dir)=>{
  const jpeg=join(root,'rotated.jpg'),webp=join(root,'tile.webp'),png=join(root,'transparent.png');
  await sharp({create:{width:60,height:30,channels:3,background:'#d06040'}}).jpeg().withMetadata({orientation:6}).toFile(jpeg);
  await sharp({create:{width:30,height:20,channels:3,background:'#4060d0'}}).webp().toFile(webp);
  await sharp({create:{width:10,height:10,channels:4,background:{r:20,g:40,b:60,alpha:0}}}).png().toFile(png);
  const layers=[{...image,id:'jpeg',path:'rotated.jpg'},{...image,id:'webp',path:'tile.webp'},{...image,id:'alpha',path:'transparent.png'}],prepared=await prepareVisualResources(plan(layers),{assetRoot:root}),ctx=getVisualResources(prepared);
  const rotated=ctx.image('one','jpeg'),tile=ctx.image('one','webp'),transparent=ctx.image('one','alpha');
  assert.equal(rotated.width,30);assert.equal(rotated.height,60);assert.equal(tile.format,'webp');
  const alpha=await sharp(Buffer.from(transparent.uri.split(',')[1],'base64')).ensureAlpha().raw().toBuffer();assert.ok(alpha[3]<10);
}));
test('aggregate decoded pixel budget stops oversized image sets',()=>fixture(async root=>{
  const layers=[];
  for(let index=0;index<5;index++){const name=`large-${index}.png`;await sharp({create:{width:index<4?2000:2,height:index<4?2000:2,channels:3,background:'#123456'}}).png().toFile(join(root,name));layers.push({...image,id:`large-${index}`,path:name});}
  await assert.rejects(prepareVisualResources(plan(layers),{assetRoot:root}),/decoded pixel budget/);
  await sharp({create:{width:2048,height:2048,channels:3,background:'#445566'}}).png().toFile(join(root,'pixel-limit.png'));
  await assert.rejects(prepareVisualResources(plan([{...image,path:'pixel-limit.png'}]),{assetRoot:root}),/pixel limit|pixel budget/i);
  await writeFile(join(root,'file-limit.png'),Buffer.alloc(8*1024*1024+1));
  await assert.rejects(prepareVisualResources(plan([{...image,path:'file-limit.png'}]),{assetRoot:root}),/8 MiB/);
}));
test('missing root, malformed image, symlink escape and abort',()=>fixture(async(root,dir)=>{
  await assert.rejects(prepareVisualResources(plan([image])),/explicit assetRoot/);await writeFile(join(root,'bad.png'),'<svg/>');await assert.rejects(prepareVisualResources(plan([{...image,path:'bad.png'}]),{assetRoot:root}));await sharp({create:{width:4,height:4,channels:3,background:'red'}}).png().toFile(join(dir,'outside.png'));await symlink(dir,join(root,'escape'),'junction');await assert.rejects(prepareVisualResources(plan([{...image,path:'escape/outside.png'}]),{assetRoot:root}),/escapes/);await mkdir(join(dir,'external-fonts'));await writeFile(join(dir,'external-fonts','outside.ttf'),'not a font');await symlink(join(dir,'external-fonts'),join(root,'fonts'),'junction');const custom={...text,typography:{family:'serif',fontFamily:'External',fontId:'outside'}};await assert.rejects(prepareVisualResources(plan([custom]),{assetRoot:root}),/Font path escapes/);const c=new AbortController();c.abort(new Error('stopped'));await assert.rejects(prepareVisualResources(plan([image]),{assetRoot:root,signal:c.signal}),/stopped/);
}));
