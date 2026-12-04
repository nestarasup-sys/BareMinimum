import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {imageFormat,validateImageLayer,renderImageLayer} from '../src/creative/image-layer.mjs';
import {prepareVisualResources,getVisualResources} from '../src/render/visual-resources.mjs';
const image={id:'photo',type:'image',path:'photo.png',width:.5,height:.5,fit:'cover',focus:{x:1,y:.5}};
const text={id:'label',type:'text',text:'Forma & ritmo',size:.12,typography:{family:'serif'}};
const plan=layers=>({width:160,height:160,timeline:[{id:'one',kind:'composition',props:{layers}}]});
async function fixture(fn){const dir=await mkdtemp(join(tmpdir(),'bm-visual-'));try{const root=join(dir,'root');await mkdir(root);await sharp({create:{width:120,height:60,channels:4,background:{r:230,g:40,b:50,alpha:1}}}).png().toFile(join(root,'photo.png'));await fn(root,dir);}finally{await rm(dir,{recursive:true,force:true});}}
test('strict image contract and crop',()=>{validateImageLayer(image);for(const path of ['../x.png','/x.png','C:/x.png','https://x.png','x\\y.png','x.svg','a//x.png','NUL.png','x?.png'])assert.throws(()=>imageFormat(path));assert.throws(()=>validateImageLayer({...image,focus:{x:2,y:0}}));assert.throws(()=>validateImageLayer({...image,fit:'contain'}));assert.throws(()=>renderImageLayer(image,160,160));});
test('prepare once, deduplicate, cache layout, render after source removed',()=>fixture(async root=>{
  const source=plan([text,{id:'g',type:'group',layers:[image,{...image,id:'photo2'}]}]);const prepared=await prepareVisualResources(source,{assetRoot:root});const ctx=getVisualResources(prepared);
  assert.equal(getVisualResources(source),undefined);assert.equal(ctx.stats.imageLayers,2);assert.equal(ctx.stats.uniqueImages,1);assert.equal(ctx.stats.styledLayers,1);assert.equal(ctx.image('one','photo'),ctx.image('one','photo2'));assert.ok(ctx.layout('one','label').fontSize>0);assert.equal(JSON.stringify(prepared),JSON.stringify(source));
  await rm(join(root,'photo.png'));const markup=renderImageLayer(image,160,160,ctx.image('one','photo'));assert.match(markup,/viewBox="60 0 60 60"/);const raw=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><g transform="translate(80 80)">${markup}</g></svg>`)).ensureAlpha().raw().toBuffer();assert.ok(raw[(80*160+80)*4]>200);assert.equal(raw[3],0);
}));
test('missing root, malformed image, symlink escape and abort',()=>fixture(async(root,dir)=>{
  await assert.rejects(prepareVisualResources(plan([image])),/explicit assetRoot/);await writeFile(join(root,'bad.png'),'<svg/>');await assert.rejects(prepareVisualResources(plan([{...image,path:'bad.png'}]),{assetRoot:root}));await sharp({create:{width:4,height:4,channels:3,background:'red'}}).png().toFile(join(dir,'outside.png'));await symlink(dir,join(root,'escape'),'junction');await assert.rejects(prepareVisualResources(plan([{...image,path:'escape/outside.png'}]),{assetRoot:root}),/escapes/);const c=new AbortController();c.abort(new Error('stopped'));await assert.rejects(prepareVisualResources(plan([image]),{assetRoot:root,signal:c.signal}),/stopped/);
}));
