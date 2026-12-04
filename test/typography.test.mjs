import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutTypography,validateTypography,renderTypography} from '../src/creative/typography.mjs';
test('style wraps and fits estimated width and height in all formats',()=>{
  for(const [w,h] of [[720,1280],[1280,720],[720,720]]){
    const a=layoutTypography('Movimento com intenção e personalidade',{maxWidth:.5,maxHeight:.2,maxLines:3},.18,w,h);
    assert.ok(a.lines.length<=3&&a.blockHeight<=h*.2&&a.fontSize>0);assert.equal(a.lines.join(' '),'Movimento com intenção e personalidade');assert.deepEqual(a,layoutTypography('Movimento com intenção e personalidade',{maxWidth:.5,maxHeight:.2,maxLines:3},.18,w,h));
  }
});
test('explicit lines, safe XML, alignment, family and tracking',()=>{
  const layer={text:'Forma & ritmo\nAção',size:.12,typography:{family:'serif',weight:400,align:'left',tracking:.04,maxWidth:.7,maxLines:2}};
  const svg=renderTypography(layer,720,1280,'#ffffff');assert.match(svg,/font-family="serif"/);assert.match(svg,/text-anchor="start"/);assert.match(svg,/Forma &amp; ritmo/);assert.equal((svg.match(/<tspan /g)||[]).length,2);assert.doesNotMatch(svg,/NaN|Infinity/);
});
test('reject invalid style, markup, blank lines and malformed Unicode',()=>{
  for(const style of [{family:'url(x)'},{family:['sans']},{weight:Infinity},{tracking:.9},{align:'justify'},{maxLines:0},{maxWidth:0},{extra:true}])assert.throws(()=>validateTypography('Text',style));
  for(const text of ['<script>','\ud800','a\n\nb','a\u0000b'])assert.throws(()=>validateTypography(text,{}));assert.throws(()=>validateTypography('a\nb',{maxLines:1}));
});
