import sharp from "sharp";

// Cross-backend raster composition. Inputs are uncaptained PNG base frames.
export async function composeTransitionFrame(previous,current,{type,progress,width,height}){
  if(!Buffer.isBuffer(previous)||!Buffer.isBuffer(current))throw new TypeError("Transitions require PNG frame buffers");
  if(!["crossfade","wipe"].includes(type)||!Number.isFinite(progress)||progress<0||progress>1||!Number.isSafeInteger(width)||!Number.isSafeInteger(height))throw new TypeError("Invalid transition composition options");
  if(type==="crossfade"){
    const {data,info}=await sharp(current).removeAlpha().raw().toBuffer({resolveWithObject:true});
    if(info.width!==width||info.height!==height||info.channels!==3)throw new TypeError("Transition frame dimensions do not match the plan");
    const rgba=Buffer.alloc(width*height*4),alpha=Math.round(progress*255);
    for(let source=0,target=0;source<data.length;source+=3,target+=4){rgba[target]=data[source];rgba[target+1]=data[source+1];rgba[target+2]=data[source+2];rgba[target+3]=alpha;}
    const overlay=await sharp(rgba,{raw:{width,height,channels:4}}).png().toBuffer();
    return sharp(previous).composite([{input:overlay}]).png().toBuffer();
  }
  const reveal=Math.round(width*progress);
  if(reveal<=0)return previous;
  const overlay=await sharp(current).extract({left:0,top:0,width:reveal,height}).png().toBuffer();
  return sharp(previous).composite([{input:overlay,left:0,top:0}]).png().toBuffer();
}
