// Bounded typography styles. Widths are conservative estimates, not font shaping.
const FAMILIES = Object.freeze({sans:'sans-serif',serif:'serif',mono:'monospace'});
const DEFAULTS = Object.freeze({family:'sans',weight:700,align:'center',tracking:0,lineHeight:1.2,maxWidth:.86,maxHeight:.35,maxLines:4});
const r = n => Number(n.toFixed(4));
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export function validateTypography(text,style) {
  if(typeof text!=='string'||!text.trim()||Array.from(text).length>240||/[<>\u0000-\u0009\u000b-\u001f\u007f\ufffe\uffff\ud800-\udfff]/u.test(text)||text.split('\n').some(line=>!line.trim())) throw new TypeError('Invalid styled text');
  if(!style||typeof style!=='object'||Array.isArray(style)||Object.keys(style).some(k=>!Object.hasOwn(DEFAULTS,k))) throw new TypeError('Invalid typography style');
  const s={...DEFAULTS,...style};
  if(typeof s.family!=='string'||!Object.hasOwn(FAMILIES,s.family)||![300,400,500,600,700,800,900].includes(s.weight)||!['left','center','right'].includes(s.align)) throw new TypeError('Invalid typography family, weight or alignment');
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
export function renderTypography(layer,width,height,fill,preparedLayout) {
  const {lines,fontSize,maxWidth,style:s}=preparedLayout??layoutTypography(layer.text,layer.typography,layer.size,width,height);
  const x=s.align==='left'?-maxWidth/2:s.align==='right'?maxWidth/2:0;
  const anchor=s.align==='left'?'start':s.align==='right'?'end':'middle';
  const spans=lines.map((line,i)=>`<tspan x="${r(x)}" y="${r((i-(lines.length-1)/2)*fontSize*s.lineHeight)}">${esc(line)}</tspan>`).join('');
  return `<text text-anchor="${anchor}" dominant-baseline="central" font-family="${FAMILIES[s.family]}" font-weight="${s.weight}" font-size="${fontSize}" letter-spacing="${r(s.tracking*fontSize)}" fill="${fill}">${spans}</text>`;
}
