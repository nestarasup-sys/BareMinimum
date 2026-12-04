// Runtime-only resources; never serialize them into the manifest or read assets per frame.
import {open,realpath,stat} from 'node:fs/promises';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import sharp from 'sharp';
import {imageFormat} from '../creative/image-layer.mjs';
import {layoutTypography} from '../creative/typography.mjs';
const contexts=new WeakMap();
const MAX_FILE=8*1024*1024,MAX_PIXELS=4_000_000,MAX_TOTAL_PIXELS=16_000_000,MAX_URI=2*1024*1024,MAX_EMBEDDED=8*1024*1024,MAX_IMAGES=16,MAX_STYLED=512;
const abort=signal=>{if(signal?.aborted)throw signal.reason??new Error('Visual preparation aborted');};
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
export async function prepareVisualResources(plan,{assetRoot,signal}={}){
  abort(signal);
  const prepared={...plan};const images=new Map(),layouts=new Map(),byPath=new Map();
  let root,totalPixels=0,embeddedBytes=0,imageCount=0,styledCount=0;
  const key=(scene,id)=>scene+'/'+id;
  async function visit(scene,layers){
    for(const layer of layers){
      abort(signal);
      if(layer.type==='group'){await visit(scene,layer.layers);continue;}
      if(layer.type==='text'&&Object.hasOwn(layer,'typography')){
        if(++styledCount>MAX_STYLED)throw new RangeError('Styled text preparation exceeds 512 layers');
        layouts.set(key(scene,layer.id),layoutTypography(layer.text,layer.typography,layer.size,plan.width,plan.height));
      }
      if(layer.type!=='image')continue;
      if(++imageCount>MAX_IMAGES)throw new RangeError('Image preparation exceeds 16 layers');
      const format=imageFormat(layer.path);
      if(!assetRoot)throw new Error('Image layers require an explicit assetRoot');
      if(!root){root=await realpath(resolve(assetRoot));if(!(await stat(root)).isDirectory())throw new Error('assetRoot must be a directory');}
      const path=await realpath(resolve(root,layer.path));
      if(!contained(root,path))throw new Error('Image path escapes authorized root');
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
  abort(signal);
  contexts.set(prepared,Object.freeze({image:(scene,id)=>images.get(key(scene,id)),layout:(scene,id)=>layouts.get(key(scene,id)),stats:Object.freeze({imageLayers:imageCount,uniqueImages:byPath.size,styledLayers:styledCount,decodedPixels:totalPixels,embeddedBytes})}));
  return prepared;
}
