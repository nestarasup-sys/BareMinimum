// Runtime-only resources; never serialize them into the manifest or read assets per frame.
import {open,realpath,stat} from 'node:fs/promises';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import sharp from 'sharp';
import {imageFormat} from '../creative/image-layer.mjs';
import {layoutTypographyMeasured} from '../creative/typography.mjs';
import {captionOverlay,captionStyleForCue} from '../audio/captions.mjs';
const contexts=new WeakMap();
const MAX_FILE=8*1024*1024,MAX_PIXELS=4_000_000,MAX_TOTAL_PIXELS=16_000_000,MAX_URI=2*1024*1024,MAX_EMBEDDED=8*1024*1024,MAX_CAPTION_OVERLAYS=8*1024*1024,MAX_IMAGES=16,MAX_STYLED=512,MAX_FONTS=8,MAX_FONT_BYTES=32*1024*1024;
const abort=signal=>{if(signal?.aborted)throw signal.reason??new Error('Visual preparation aborted');};
export function validateVisualResourceBudget(budget,stats){if(budget.estimatedWorkingBytes+stats.embeddedBytes*(budget.concurrency+2)+stats.decodedPixels*4+stats.fontBytes+stats.measurementCacheBytes+stats.captionOverlayBytes>512*1024*1024)throw new RangeError('Combined frame and visual resource budget exceeded');}
function contained(root,path){const rel=relative(root,path);return rel!==''&&rel!=='..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel);}
async function readBounded(path,signal){
  if(!(await stat(path)).isFile())throw new Error('Image must be a regular file');
  const file=await open(path,'r');
  try{
    const info=await file.stat();if(!info.isFile()||info.size<1||info.size>MAX_FILE)throw new Error('Image must be a regular file of 1 byte to 8 MiB');
    const bytes=Buffer.alloc(info.size+1);let used=0;
    while(used<bytes.length){abort(signal);const {bytesRead}=await file.read(bytes,used,bytes.length-used,used);if(!bytesRead)break;used+=bytesRead;}
    if(used!==info.size)throw new Error('Image changed while reading');
    return bytes.subarray(0,used);
  }finally{await file.close();}
}
export function getVisualResources(plan){return contexts.get(plan);}
export async function prepareVisualResources(plan,{assetRoot,signal,captionMode}={}){
  abort(signal);
  const prepared={...plan};const images=new Map(),layouts=new Map(),captions=new Map(),byPath=new Map(),fontPaths=new Map();
  let root,totalPixels=0,embeddedBytes=0,captionOverlayBytes=0,imageCount=0,styledCount=0,fontBytes=0;
  const measureCache=new Map();
  const key=(scene,id)=>scene+'/'+id;
  async function authorizedRoot(){if(!assetRoot)throw new Error('Visual layers with local assets require an explicit assetRoot');if(!root){root=await realpath(resolve(assetRoot));if(!(await stat(root)).isDirectory())throw new Error('assetRoot must be a directory');}return root;}
  async function fontFile(style){
    if(!style.fontId)return undefined;
    if(fontPaths.has(style.fontId))return fontPaths.get(style.fontId);
    if(fontPaths.size>=MAX_FONTS)throw new RangeError('Font file limit exceeded');
    const base=await authorizedRoot(),candidates=['ttf','otf'].map(ext=>resolve(base,'fonts',`${style.fontId}.${ext}`));
    const existing=[];for(const path of candidates){try{existing.push(await realpath(path));}catch(error){if(error.code!=='ENOENT')throw error;}}
    if(existing.length!==1)throw new Error(existing.length?'fontId is ambiguous; keep one TTF or OTF file':'Font id must resolve to fonts/<fontId>.ttf or .otf under assetRoot');
    const path=existing[0];if(!contained(base,path))throw new Error('Font path escapes authorized root');
    const bytes=await readBounded(path,signal),ext=path.slice(path.lastIndexOf('.')+1).toLowerCase(),signature=bytes.subarray(0,4).toString('ascii');
    if((ext==='otf'&&signature!=='OTTO')||(ext==='ttf'&&!['\u0000\u0001\u0000\u0000','true','typ1'].includes(signature)))throw new Error('Font signature does not match TTF/OTF extension');
    fontBytes+=bytes.length;if(fontBytes>MAX_FONT_BYTES)throw new RangeError('Font byte budget exceeded');
    fontPaths.set(style.fontId,path);return path;
  }
  async function visit(scene,layers){
    for(const layer of layers){
      abort(signal);
      if(layer.type==='group'){await visit(scene,layer.layers);continue;}
      if(layer.type==='text'&&Object.hasOwn(layer,'typography')){
        if(++styledCount>MAX_STYLED)throw new RangeError('Styled text preparation exceeds 512 layers');
        const fontfile=await fontFile(layer.typography);
        const layout=await layoutTypographyMeasured(layer.text,layer.typography,layer.size,plan.width,plan.height,measureCache,{fontfile,fill:layer.fill??'#ffffff',rasterize:!layer.stroke});
        if(layout.renderUri){embeddedBytes+=layout.renderUri.length;if(layout.renderUri.length>MAX_URI||embeddedBytes>MAX_EMBEDDED)throw new RangeError('Aggregate prepared visual data exceeds the 8 MiB budget');}
        layouts.set(key(scene,layer.id),layout);
      }
      if(layer.type!=='image')continue;
      if(++imageCount>MAX_IMAGES)throw new RangeError('Image preparation exceeds 16 layers');
      const format=imageFormat(layer.path);
      const base=await authorizedRoot();
      const path=await realpath(resolve(base,layer.path));
      if(!contained(base,path))throw new Error('Image path escapes authorized root');
      let image=byPath.get(path);
      if(image&&image.format!==format)throw new Error('Image extension does not match decoded format');
      if(!image){
        const bytes=await readBounded(path,signal);abort(signal);
        const matches=format==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):format==='jpeg'?bytes[0]===255&&bytes[1]===216:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
        if(!matches)throw new Error('Image signature does not match extension');
        const decoder=sharp(bytes,{limitInputPixels:MAX_PIXELS,failOn:'error',animated:false});
        const meta=await decoder.metadata();
        if(meta.format!==format||!meta.width||!meta.height||(meta.pages??1)!==1)throw new Error('Image extension does not match decoded format or image is animated');
        if(meta.width*meta.height>MAX_PIXELS)throw new RangeError('Image input pixel budget exceeded');
        totalPixels+=meta.width*meta.height;
        if(totalPixels>MAX_TOTAL_PIXELS)throw new RangeError('Image decoded pixel budget exceeded');
        abort(signal);
        const {data,info}=await decoder.rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
        abort(signal);
        const uri='data:image/png;base64,'+data.toString('base64');
        if(uri.length>MAX_URI)throw new RangeError('Normalized image exceeds 2 MiB embedded budget');
        image=Object.freeze({width:info.width,height:info.height,format,uri});byPath.set(path,image);
      }
      embeddedBytes+=image.uri.length;
      if(embeddedBytes>MAX_EMBEDDED)throw new RangeError('Aggregate embedded image budget exceeded');
      images.set(key(scene,layer.id),image);
    }
  }
  for(const scene of plan.timeline)if(scene.kind==='composition')await visit(scene.id,scene.props.layers);
  const cueList=(captionMode??plan.captionStyle?.output??'burn-in')==='sidecar'?[]:(plan.captions??[]),captionStyle=plan.captionStyle??{version:1,preset:'legacy',output:'burn-in'};
  if(cueList.length>600)throw new RangeError('Caption layout preparation exceeds 600 cues');
  for(const cue of cueList){
    abort(signal);
    if(captionStyle.preset==='legacy'){
      const overlay=captionOverlay(cue,plan.width,plan.height,captionStyle);
      captionOverlayBytes+=overlay.input.length;if(captionOverlayBytes>MAX_CAPTION_OVERLAYS)throw new RangeError('Caption overlay budget exceeds 8 MiB');
      captions.set(cue,Object.freeze(overlay));continue;
    }
    const style=captionStyleForCue(captionStyle,cue),typography={family:style.family,fontFamily:style.fontFamily,fontId:style.fontId,locale:style.locale,weight:style.weight,align:style.align,tracking:style.tracking,lineHeight:style.lineHeight,maxWidth:style.maxWidth,maxHeight:style.maxHeight,maxLines:style.maxLines};
    const fontfile=await fontFile(style),text=cue.text.replace(/[\t\r\n\u2028\u2029]+/gu,' ').replace(/\s+/gu,' ').trim();
    try{
      const layout=await layoutTypographyMeasured(text,typography,style.size,plan.width,plan.height,measureCache,{fontfile,fill:style.color,rasterize:true,wrapMode:'word-char'});
      const overlay=captionOverlay(cue,plan.width,plan.height,style,layout);
      captionOverlayBytes+=overlay.input.length;if(captionOverlayBytes>MAX_CAPTION_OVERLAYS)throw new RangeError('Caption overlay budget exceeds 8 MiB');
      captions.set(cue,Object.freeze(overlay));
    }catch(error){throw new Error(`Caption at frame ${cue.startFrame} cannot be laid out: ${error.message}`,{cause:error});}
  }
  abort(signal);
  contexts.set(prepared,Object.freeze({image:(scene,id)=>images.get(key(scene,id)),layout:(scene,id)=>layouts.get(key(scene,id)),caption:cue=>captions.get(cue),stats:Object.freeze({imageLayers:imageCount,uniqueImages:byPath.size,styledLayers:styledCount,captionOverlays:captions.size,captionOverlayBytes,fontFiles:fontPaths.size,fontBytes,measurementCacheEntries:measureCache.size,measurementCacheBytes:measureCache.bytes??0,decodedPixels:totalPixels,embeddedBytes})}));
  return prepared;
}
