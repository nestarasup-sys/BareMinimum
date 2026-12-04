import {escapeXml} from "../render/text.mjs";
import {validateTypography} from "../creative/typography.mjs";

const MAX_CAPTIONS = 80;
const LEGACY = Object.freeze({version:1,preset:"legacy",output:"burn-in"});
const CLEAN_DEFAULTS = Object.freeze({version:1,preset:"clean",output:"burn-in",position:"bottom",align:"center",family:"sans",fontFamily:null,fontId:null,weight:500,tracking:0,lineHeight:1.18,maxWidth:.82,maxHeight:.2,maxLines:2,safeMargin:.055,size:.035,treatment:"outline",color:"auto",locale:"pt-BR"});
const STYLE_KEYS = Object.freeze([...Object.keys(CLEAN_DEFAULTS)]);
const CUE_STYLE_KEYS = Object.freeze(["color","treatment","position"]);
const graphemes = locale => new Intl.Segmenter(locale,{granularity:"grapheme"});
const words = locale => new Intl.Segmenter(locale,{granularity:"word"});
const colorValue = value => value === "auto" || (typeof value === "string" && /^#[0-9a-f]{6}$/iu.test(value));

export function prepareCaptionStyle(value,theme="dark"){
  if(value===undefined)return LEGACY;
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(key=>!STYLE_KEYS.includes(key)))throw new TypeError("captionStyle contains unsupported fields");
  if(value.version!==1||!['clean','legacy'].includes(value.preset))throw new TypeError("captionStyle requires version 1 and preset clean or legacy");
  const output=value.output??(value.preset==='legacy'?'burn-in':'burn-in');
  if(!['burn-in','sidecar'].includes(output))throw new TypeError("captionStyle.output must be burn-in or sidecar");
  if(value.preset==='legacy'){
    if(Object.keys(value).some(key=>!['version','preset','output'].includes(key)))throw new TypeError("Legacy captions keep their frozen layout; use preset clean to customize");
    return Object.freeze({version:1,preset:'legacy',output});
  }
  const style={...CLEAN_DEFAULTS,...value,output};
  if(!['top','middle','bottom'].includes(style.position)||!['left','center','right'].includes(style.align)||!['shadow','outline','scrim','backing','none'].includes(style.treatment))throw new TypeError("Invalid caption position, alignment or treatment");
  if(!colorValue(style.color))throw new TypeError("Caption color must be auto or a #RRGGBB value");
  if(!Number.isFinite(style.size)||style.size<.018||style.size>.075||!Number.isFinite(style.safeMargin)||style.safeMargin<.04||style.safeMargin>.1)throw new RangeError("Caption size or safeMargin is outside its supported range");
  validateTypography("Caption exemplo",{family:style.family,fontFamily:style.fontFamily,fontId:style.fontId,weight:style.weight,align:style.align,tracking:style.tracking,lineHeight:style.lineHeight,maxWidth:style.maxWidth,maxHeight:style.maxHeight,maxLines:style.maxLines,locale:style.locale});
  if(style.maxWidth>1-2*style.safeMargin||style.maxHeight>1-2*style.safeMargin)throw new RangeError('Caption maximum block must fit inside its safe margins');
  const color=style.color==='auto'?(theme==='light'?'#202321':'#f5f4ef'):style.color;
  return Object.freeze({...style,color});
}

function prepareCueStyle(value,captionStyle){
  if(value===undefined)return undefined;
  if(captionStyle.preset==='legacy')throw new TypeError("Legacy caption cues cannot override the frozen layout");
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(key=>!CUE_STYLE_KEYS.includes(key)))throw new TypeError("Caption cue style contains unsupported fields");
  if(value.color!==undefined&&!colorValue(value.color))throw new TypeError("Caption cue color must be auto or #RRGGBB");
  if(value.treatment!==undefined&&!['shadow','outline','scrim','backing','none'].includes(value.treatment))throw new TypeError("Unsupported caption cue treatment");
  if(value.position!==undefined&&!['top','middle','bottom'].includes(value.position))throw new TypeError("Unsupported caption cue position");
  return Object.freeze({...value});
}

export function prepareCaptions(captions, plan, {maxCaptions = MAX_CAPTIONS, captionStyle=plan.captionStyle??LEGACY} = {}) {
  if (captions === undefined) return [];
  if (!Number.isSafeInteger(maxCaptions) || maxCaptions < MAX_CAPTIONS || maxCaptions > 600 || !Array.isArray(captions) || captions.length < 1 || captions.length > maxCaptions) throw new TypeError(`captions must contain 1-${maxCaptions} entries`);
  const result = captions.map((caption, index) => {
    if (!caption || typeof caption !== "object" || Array.isArray(caption) || Object.keys(caption).some(key=>!['startFrame','endFrame','text','style'].includes(key)) || !["startFrame", "endFrame", "text"].every(key => Object.hasOwn(caption, key))) throw new TypeError(`Invalid caption ${index}`);
    const {startFrame, endFrame, text} = caption;
    if (!Number.isSafeInteger(startFrame) || !Number.isSafeInteger(endFrame) || startFrame < 0 || endFrame <= startFrame || endFrame > plan.durationInFrames) throw new RangeError(`Caption ${index} must use a valid half-open frame interval`);
    if (typeof text !== "string" || !text.trim() || Array.from(text).length > 240 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(text) || /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(text)) throw new TypeError(`Caption ${index} text must be valid Unicode of at most 240 code points`);
    const maxChars = Math.max(12, Math.floor(plan.width / (Math.min(plan.width * 0.045, plan.height * 0.04) * 0.58)));
    const layoutText=text.replace(/[\t\r\n\u2028\u2029]+/gu,' ').replace(/\s+/gu,' ').trim();
    if (wrap(layoutText,maxChars,captionStyle.locale??'pt-BR').length > (captionStyle.preset==='legacy'?2:captionStyle.maxLines)) throw new RangeError(`Caption ${index} must fit within its supported line count`);
    const style=prepareCueStyle(caption.style,captionStyle);
    return {startFrame, endFrame, text, ...(style?{style}:{})};
  }).sort((a,b) => a.startFrame - b.startFrame);
  for (let i = 1; i < result.length; i++) if (result[i].startFrame < result[i-1].endFrame) throw new RangeError("Caption intervals may not overlap");
  return result;
}

export function captionAtFrame(captions, frame) { return captions.find(({startFrame,endFrame}) => frame >= startFrame && frame < endFrame); }

export function captionStyleForCue(style,cue){
  if(!style||style.preset==='legacy'||!cue?.style)return style;
  const override=cue.style;
  return {...style,...override,color:override.color==='auto'?style.color:(override.color??style.color)};
}

export function captionOverlay(caption,width,height,style,layout){
  if(!caption)return undefined;
  if(!style||style.preset==='legacy')return {input:legacyCaptionSvg(caption,width,height),left:0,top:0};
  if(!layout?.renderUri)throw new TypeError('Clean captions require a prepared measured text layout');
  const inkWidth=Math.max(1,Math.ceil(Math.max(...layout.lineWidths))),inkHeight=Math.max(1,Math.ceil(layout.blockHeight));
  const short=Math.min(width,height),marginX=width*style.safeMargin,marginY=height*style.safeMargin;
  const pad=style.treatment==='backing'||style.treatment==='scrim'?Math.round(short*.018):style.treatment==='outline'?3:style.treatment==='shadow'?5:0;
  const padY=style.treatment==='backing'||style.treatment==='scrim'?Math.round(short*.01):pad;
  const overlayWidth=inkWidth+2*pad,overlayHeight=inkHeight+2*padY;
  const left=Math.round(style.align==='left'?marginX:style.align==='right'?width-marginX-overlayWidth:(width-overlayWidth)/2);
  const top=Math.round(style.position==='top'?marginY:style.position==='middle'?(height-overlayHeight)/2:height-marginY-overlayHeight);
  const backdrop=style.treatment==='backing'||style.treatment==='scrim'?`<rect x="0" y="0" width="${overlayWidth}" height="${overlayHeight}" rx="${Math.round(short*.012)}" fill="#111416" fill-opacity="${style.treatment==='backing'?.9:.56}"/>`:'';
  const filter=style.treatment==='outline'?'<filter id="caption-outline" x="-10%" y="-20%" width="120%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.25" result="edge"/><feFlood flood-color="#111416" flood-opacity=".92"/><feComposite in2="edge" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>':style.treatment==='shadow'?'<filter id="caption-shadow" x="-20%" y="-30%" width="140%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.7" flood-color="#050607" flood-opacity=".92"/></filter>':'';
  const imageFilter=filter?` filter="url(#${style.treatment==='outline'?'caption-outline':'caption-shadow'})"`:'';
  const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${overlayWidth}" height="${overlayHeight}"><defs>${filter}</defs>${backdrop}<image x="${pad}" y="${padY}" width="${inkWidth}" height="${inkHeight}" href="${escapeXml(layout.renderUri)}"${imageFilter}/></svg>`);
  return {input:svg,left,top};
}

export function captionSvg(caption, width, height, style=LEGACY, layout) {
  if (!caption) return undefined;
  if (!style||style.preset==='legacy')return legacyCaptionSvg(caption,width,height);
  const rendered=layout?.renderUri;
  if(!rendered)return cleanCaptionSvg(caption,width,height,style);
  const inkWidth=Math.max(1,Math.ceil(Math.max(...layout.lineWidths))),inkHeight=Math.max(1,Math.ceil(layout.blockHeight));
  const short=Math.min(width,height),marginX=width*style.safeMargin,marginY=height*style.safeMargin;
  const padX=style.treatment==='backing'||style.treatment==='scrim'?Math.round(short*.018):0,padY=style.treatment==='backing'||style.treatment==='scrim'?Math.round(short*.01):0;
  const boxWidth=inkWidth+padX*2,boxHeight=inkHeight+padY*2;
  const x=style.align==='left'?marginX:style.align==='right'?width-marginX-boxWidth:(width-boxWidth)/2;
  const y=style.position==='top'?marginY:style.position==='middle'?(height-boxHeight)/2:height-marginY-boxHeight;
  const backdrop=style.treatment==='backing'||style.treatment==='scrim'?`<rect x="${x}" y="${y}" width="${boxWidth}" height="${boxHeight}" rx="${Math.round(short*.012)}" fill="#111416" fill-opacity="${style.treatment==='backing'?.9:.56}"/>`:'';
  const filter=style.treatment==='outline'?'<filter id="caption-outline" x="-10%" y="-20%" width="120%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.25" result="edge"/><feFlood flood-color="#111416" flood-opacity=".92"/><feComposite in2="edge" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>':style.treatment==='shadow'?'<filter id="caption-shadow" x="-15%" y="-25%" width="130%" height="150%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.7" flood-color="#050607" flood-opacity=".92"/></filter>':'';
  const fx=style.align==='left'?x:x+padX,fy=y+padY;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs>${filter}</defs>${backdrop}<image x="${fx}" y="${fy}" width="${inkWidth}" height="${inkHeight}" href="${escapeXml(rendered)}"${filter?` filter="url(#${style.treatment==='outline'?'caption-outline':'caption-shadow'})"`:''}/></svg>`);
}

function cleanCaptionSvg(caption,width,height,style){
  const lines=wrap(caption.text,Math.max(12,Math.floor(width*style.maxWidth/(style.size*Math.min(width,height)*.58))),style.locale??'pt-BR');
  const size=style.size*Math.min(width,height),lineHeight=size*style.lineHeight,blockHeight=lines.length*lineHeight;
  const x=style.align==='left'?width*style.safeMargin:style.align==='right'?width*(1-style.safeMargin):width/2;
  const anchor=style.align==='left'?'start':style.align==='right'?'end':'middle';
  const y=style.position==='top'?height*style.safeMargin+size:style.position==='middle'?height/2-(blockHeight-size)/2:height*(1-style.safeMargin)-blockHeight+size;
  const text=lines.map((line,index)=>`<text x="${x}" y="${y+index*lineHeight}" text-anchor="${anchor}" font-family="${escapeXml(style.fontFamily??style.family)}" font-size="${size}" font-weight="${style.weight}" fill="${style.color}" stroke="#111416" stroke-opacity=".75" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke fill">${escapeXml(line)}</text>`).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${text}</svg>`);
}

function legacyCaptionSvg(caption,width,height){
  const maxChars = Math.max(12, Math.floor(width / (Math.min(width * 0.045, height * 0.04) * 0.58)));
  const lines = wrap(caption.text, maxChars);
  const size = Math.min(width * 0.045, height * 0.04);
  const lineHeight = size * 1.25;
  const boxWidth = width * 0.88;
  const boxHeight = lines.length * lineHeight + size * 1.15;
  const x = (width - boxWidth) / 2;
  const y = height * 0.88 - boxHeight;
  const texts = lines.map((line, i) => `<text x="${width / 2}" y="${y + size * 0.8 + i * lineHeight}" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="${size}" font-weight="700">${escapeXml(line)}</text>`).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="${x}" y="${y}" width="${boxWidth}" height="${boxHeight}" rx="${size * 0.45}" fill="#07111e" fill-opacity="0.88" stroke="#8be9ff" stroke-opacity="0.6"/><g>${texts}</g></svg>`);
}

export function exportCaptions(captions, fps) {
  const timestamp = frame => {
    const ms = Math.round(frame * 1000 / fps);
    const hours = Math.floor(ms / 3_600_000), minutes = Math.floor(ms / 60_000) % 60, seconds = Math.floor(ms / 1000) % 60, millis = ms % 1000;
    return `${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")},${String(millis).padStart(3,"0")}`;
  };
  const safeText = value => value.replace(/[\t\r\n\u2028\u2029]+/gu," ").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const srt = captions.map((c,i) => `${i+1}\n${timestamp(c.startFrame)} --> ${timestamp(c.endFrame)}\n${safeText(c.text)}\n`).join("\n");
  const vtt = `WEBVTT\n\n${captions.map(c => `${timestamp(c.startFrame).replace(",", ".")} --> ${timestamp(c.endFrame).replace(",", ".")}\n${safeText(c.text)}\n`).join("\n")}`;
  return {srt, vtt};
}

function wrap(text,limit,locale){
  const wordSegmenter=words(locale),graphemeSegmenter=graphemes(locale),lines=[];
  for(const paragraph of text.split(/\r?\n/u)){
    let line='';
    const tokens=[];let token='';
    for(const part of wordSegmenter.segment(paragraph)){
      if(/^\s+$/u.test(part.segment)){if(token){tokens.push(token);token='';}}else token+=part.segment;
    }
    if(token)tokens.push(token);
    for(const word of tokens){
      if(Array.from(word).length>limit){
        if(line){lines.push(line);line='';}
        let chunk='';for(const {segment} of graphemeSegmenter.segment(word)){if(Array.from(`${chunk}${segment}`).length>limit){if(chunk)lines.push(chunk);chunk=segment;}else chunk+=segment;}if(chunk)line=chunk;
        continue;
      }
      if(line&&Array.from(`${line} ${word}`).length>limit){lines.push(line);line=word;}else line=line?`${line} ${word}`:word;
    }
    if(line)lines.push(line);
  }
  return lines;
}
