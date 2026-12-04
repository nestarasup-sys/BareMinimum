import sharp from "sharp";

// Cross-backend raster composition. Inputs are uncaptained PNG base frames.
export async function composeTransitionFrame(previous,current,{type,progress,width,height}){
  if(!Buffer.isBuffer(previous)||!Buffer.isBuffer(current))throw new TypeError("Transitions require PNG frame buffers");
  if(!["crossfade","wipe","dip"].includes(type)||!Number.isFinite(progress)||progress<0||progress>1||!Number.isSafeInteger(width)||!Number.isSafeInteger(height))throw new TypeError("Invalid transition composition options");
  if(type==="dip"){
    const {data:oldData,info}=await sharp(previous).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const newData=await sharp(current).removeAlpha().raw().toBuffer();
    if(info.width!==width||info.height!==height||info.channels!==3)throw new TypeError("Transition frame dimensions do not match the plan");
    const amount=progress<.5?1-progress*2:(progress-.5)*2,source=progress<.5?oldData:newData;
    const rgba=Buffer.alloc(width*height*4);for(let i=0,j=0;i<source.length;i+=3,j+=4){rgba[j]=source[i];rgba[j+1]=source[i+1];rgba[j+2]=source[i+2];rgba[j+3]=Math.round(amount*255);}
    const overlay=await sharp(rgba,{raw:{width,height,channels:4}}).png().toBuffer();
    return sharp({create:{width,height,channels:3,background:'#000000'}}).composite([{input:overlay}]).png().toBuffer();
  }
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
