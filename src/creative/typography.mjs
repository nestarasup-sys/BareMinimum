// Closed typography styles; legacy layout remains available for non-render authoring.
import sharp from 'sharp';
const FAMILIES = Object.freeze({sans:'sans-serif',serif:'serif',mono:'monospace'});
const DEFAULTS = Object.freeze({family:'sans',fontFamily:null,fontId:null,locale:'pt-BR',weight:700,align:'center',tracking:0,lineHeight:1.2,maxWidth:.86,maxHeight:.35,maxLines:4});
const r = n => Number(n.toFixed(4));
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export function validateTypography(text,style) {
  if(typeof text!=='string'||!text.trim()||Array.from(text).length>240||/[<>\u0000-\u0009\u000b-\u001f\u007f\ufffe\uffff\ud800-\udfff]/u.test(text)||text.split('\n').some(line=>!line.trim())) throw new TypeError('Invalid styled text');
  if(!style||typeof style!=='object'||Array.isArray(style)||Object.keys(style).some(k=>!Object.hasOwn(DEFAULTS,k))) throw new TypeError('Invalid typography style');
  const s={...DEFAULTS,...style};
  if(typeof s.family!=='string'||!Object.hasOwn(FAMILIES,s.family)||![300,400,500,600,700,800,900].includes(s.weight)||!['left','center','right'].includes(s.align)) throw new TypeError('Invalid typography family, weight or alignment');
  if(typeof s.locale!=='string'||s.locale.length>35)throw new TypeError('Invalid typography locale');
  try{if(Intl.getCanonicalLocales(s.locale).length!==1)throw new Error('locale');}catch{throw new TypeError('Invalid typography locale');}
  if(s.fontId!==null&&(!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(s.fontId)||typeof s.fontFamily!=='string'))throw new TypeError('Custom fonts require a safe fontId and fontFamily');
  if(s.fontFamily!==null&&(typeof s.fontFamily!=='string'||s.fontFamily.length>64||!/^[\p{L}\p{N}]+(?:[ _-][\p{L}\p{N}]+){0,5}$/u.test(s.fontFamily)))throw new TypeError('Invalid fontFamily');
  for(const [key,min,max] of [['tracking',-.025,.25],['lineHeight',1,1.8],['maxWidth',.05,.95],['maxHeight',.05,.9]]) if(!Number.isFinite(s[key])||s[key]<min||s[key]>max) throw new RangeError('Invalid typography '+key);
  if(!Number.isSafeInteger(s.maxLines)||s.maxLines<1||s.maxLines>6||text.split('\n').length>s.maxLines) throw new RangeError('Invalid typography maxLines or explicit lines');
  return s;
}
function estimatedUnits(text,s) {
  let width=0,count=0;
  for(const c of text){if(/\p{Mark}/u.test(c)||c==='\u200d'||c==='\ufe0f')continue;count++;width+=c.codePointAt(0)>0x2e80?1.2:s.family==='mono'?.72:/\s/u.test(c)?.36:/[MW@%&]/.test(c)?1.05:/[ilI1.,'!:;]/.test(c)?.4:/[A-Z]/.test(c)?.84:.74;}
  return (width*Math.max(1,s.weight/800)*1.08)+Math.max(0,count-1)*Math.max(0,s.tracking);
}
export function layoutTypography(text,style,size,width,height) {
  const s=validateTypography(text,style);
  if(![size,width,height].every(v=>Number.isFinite(v)&&v>0)) throw new RangeError('Invalid typography dimensions');
  const maxWidth=width*s.maxWidth,maxHeight=height*s.maxHeight;
  const fit=font=>{
    const lines=[];
    for(const paragraph of text.split('\n')){
      let line='';
      for(const word of paragraph.trim().split(/\s+/u)){
        if(estimatedUnits(word,s)*font>maxWidth)return null;
        const next=line?line+' '+word:word;
        if(estimatedUnits(next,s)*font>maxWidth){lines.push(line);line=word;}else line=next;
      }
      lines.push(line);
    }
    const blockHeight=font*(1+(lines.length-1)*s.lineHeight);
    return lines.length<=s.maxLines&&blockHeight<=maxHeight?{lines,blockHeight}:null;
  };
  let lo=0,hi=size*Math.min(width,height);
  for(let i=0;i<32;i++){const mid=(lo+hi)/2;if(fit(mid))lo=mid;else hi=mid;}
  const fontSize=Math.floor(lo*10000)/10000;
  if(fontSize<=0)throw new RangeError('Typography block cannot fit');
  const result=fit(fontSize);
  return {...result,fontSize,maxWidth,maxHeight,style:s,estimated:true};
}
export async function layoutTypographyMeasured(text,style,size,width,height,measureCache=new Map(),{fontfile,fill='#ffffff',rasterize=true,wrapMode='word'}={}) {
  const s=validateTypography(text,style);
  if(![size,width,height].every(v=>Number.isFinite(v)&&v>0))throw new RangeError('Invalid typography dimensions');
  if(fontfile!==undefined&&typeof fontfile!=='string')throw new TypeError('Invalid prepared font path');
  if(!/^#[0-9a-f]{6}$/i.test(fill))throw new TypeError('Invalid typography fill');
  if(!['word','word-char'].includes(wrapMode))throw new TypeError('Invalid typography wrap mode');
  const xml=value=>esc(value),weightName=s.weight<400?'light':s.weight<500?'regular':s.weight<600?'medium':s.weight<700?'semibold':s.weight<800?'bold':s.weight<900?'extrabold':'black';
  const pangoFamily=s.fontFamily??FAMILIES[s.family];
  const segmenter=new Intl.Segmenter(s.locale,{granularity:'grapheme'});
  async function ink(value,fontSize){
    const key=`${fontfile??''}/${pangoFamily}/${s.weight}/${fontSize}/${s.tracking}/${fill}/${value}`;
    if(measureCache.has(key))return measureCache.get(key);
    const glyphs=Array.from(segmenter.segment(value)).length;
    if(glyphs>240||measureCache.size>=4096)throw new RangeError('Typography measurement cache limit exceeded');
    const spacing=Math.round(s.tracking*fontSize*1024),markup=`<span foreground="${fill}" letter_spacing="${spacing}">${xml(value)}</span>`;
    const result=await sharp({text:{text:markup,font:`${pangoFamily} ${weightName} ${fontSize}`,...(fontfile?{fontfile}:{}),rgba:true,wrap:'none'}}).png().toBuffer({resolveWithObject:true});
    if(!result.info.width||!result.info.height)throw new Error('Could not measure rendered text ink bounds');
    const measured=Object.freeze({width:result.info.width,height:result.info.height,glyphs,data:result.data});
    if((measureCache.bytes??0)+result.data.length<=16*1024*1024){measureCache.set(key,measured);measureCache.bytes=(measureCache.bytes??0)+result.data.length;}
    return measured;
  }
  const maxWidth=width*s.maxWidth,maxHeight=height*s.maxHeight;
  const measuredWidth=async(value,font)=>{const m=await ink(value,font);return m.width;};
  const fit=async font=>{
    const lines=[];
    for(const paragraph of text.split('\n')){
      let line='';
      for(const word of paragraph.trim().split(/\s+/u)){
        if(await measuredWidth(word,font)>maxWidth){
          if(wrapMode!=='word-char')return null;
          if(line){lines.push(line);line='';}
          let chunk='';
          for(const {segment} of segmenter.segment(word)){
            const candidate=chunk+segment;
            if(await measuredWidth(candidate,font)>maxWidth){if(!chunk)return null;lines.push(chunk);chunk=segment;if(await measuredWidth(chunk,font)>maxWidth)return null;}
            else chunk=candidate;
          }
          line=chunk;continue;
        }
        const next=line?line+' '+word:word;
        if(line&&await measuredWidth(next,font)>maxWidth){lines.push(line);line=word;}else line=next;
      }
      lines.push(line);
    }
    let inkHeight=0;const lineWidths=[];
    for(const line of lines){const m=await ink(line,font);inkHeight=Math.max(inkHeight,m.height);lineWidths.push(m.width);}
    const blockHeight=inkHeight+(lines.length-1)*font*s.lineHeight;
    return lines.length<=s.maxLines&&blockHeight<=maxHeight?{lines,blockHeight,inkHeight,lineWidths}:null;
  };
  let lo=0,hi=size*Math.min(width,height);
  for(let i=0;i<22;i++){const mid=(lo+hi)/2;if(await fit(mid))lo=mid;else hi=mid;}
  const fontSize=Math.floor(lo*10000)/10000;
  if(fontSize<=0)throw new RangeError('Typography block cannot fit');
  const result=await fit(fontSize);
  let renderUri;
  if(rasterize){
    const rows=await Promise.all(result.lines.map(line=>ink(line,fontSize)));
    const blockWidth=Math.max(1,Math.ceil(Math.max(...rows.map(row=>row.width))));
    const blockHeight=Math.max(1,Math.ceil(result.blockHeight));
    if(blockWidth*blockHeight>4_000_000)throw new RangeError('Typography raster exceeds 4 megapixels');
    const composites=rows.map((row,index)=>({input:row.data,left:s.align==='left'?0:s.align==='right'?blockWidth-row.width:Math.round((blockWidth-row.width)/2),top:Math.round(index*fontSize*s.lineHeight+(result.inkHeight-row.height)/2)}));
    const png=await sharp({create:{width:blockWidth,height:blockHeight,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(composites).png().toBuffer();
    renderUri='data:image/png;base64,'+png.toString('base64');
  }
  return {...result,fontSize,maxWidth,maxHeight,style:s,estimated:false,measurement:'sharp-pango-pixel-layout',renderUri};
}
export function renderTypography(layer,width,height,fill,preparedLayout) {
  const {lines,fontSize,maxWidth,style:s}=preparedLayout??layoutTypography(layer.text,layer.typography,layer.size,width,height);
  if(preparedLayout?.renderUri&&!layer.stroke){const imageWidth=Math.max(1,...preparedLayout.lineWidths.map(Math.ceil)),blockHeight=Math.ceil(preparedLayout.blockHeight),x=s.align==='left'?-maxWidth/2:s.align==='right'?maxWidth/2-imageWidth:-imageWidth/2;return `<image x="${r(x)}" y="${r(-blockHeight/2)}" width="${imageWidth}" height="${blockHeight}" href="${preparedLayout.renderUri}"/>`;}
  const x=s.align==='left'?-maxWidth/2:s.align==='right'?maxWidth/2:0;
  const anchor=s.align==='left'?'start':s.align==='right'?'end':'middle';
  const spans=lines.map((line,i)=>`<tspan x="${r(x)}" y="${r((i-(lines.length-1)/2)*fontSize*s.lineHeight)}">${esc(line)}</tspan>`).join('');
  return `<text text-anchor="${anchor}" dominant-baseline="central" font-family="${s.fontFamily??FAMILIES[s.family]}" font-weight="${s.weight}" font-size="${fontSize}" letter-spacing="${r(s.tracking*fontSize)}" fill="${fill}">${spans}</text>`;
}
