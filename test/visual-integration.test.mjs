import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {prepareVideo,renderFrameSvg} from '../src/render/scenes.mjs';
import {prepareVisualResources} from '../src/render/visual-resources.mjs';
import {renderVideo} from '../src/render/pipeline.mjs';
import {validateProject} from '../src/production/project.mjs';
const spec={version:1,width:160,height:160,fps:24,scenes:[{id:'visual',kind:'composition',durationInFrames:12,props:{background:'#101010',layers:[{id:'photo',type:'image',path:'photo.png',width:.8,height:.5,fit:'contain',tracks:{x:[{frame:0,value:.4},{frame:11,value:.6}]}},{id:'title',type:'text',text:'Imagem',fill:'#ffffff',size:.12,typography:{family:'serif'},transform:{y:.85}}]}}]};
test('image layers integrate with sync frames, validation and MP4 pipeline',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bm-visual-render-'));
  try{
    await sharp({create:{width:100,height:60,channels:3,background:'red'}}).png().toFile(join(root,'photo.png'));
    assert.equal(validateProject(spec).needsAssetRoot,true);
    const plan=prepareVideo(spec);assert.throws(()=>renderFrameSvg(plan,0),/prepared visual resources/);
    const prepared=await prepareVisualResources(plan,{assetRoot:root});
    assert.match(renderFrameSvg(prepared,0),/data:image\/png;base64,/);assert.notEqual(renderFrameSvg(prepared,0),renderFrameSvg(prepared,11));
    await assert.rejects(renderVideo(spec,join(root,'missing.mp4')),/explicit assetRoot/);
    const result=await renderVideo(spec,join(root,'video.mp4'),{assetRoot:root,concurrency:1});
    assert.equal(result.metadata.frames,12);assert.equal(result.metadata.width,160);
  }finally{await rm(root,{recursive:true,force:true});}
});
