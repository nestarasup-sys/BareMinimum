import {mkdir, readFile} from "node:fs/promises";
import {join, resolve} from "node:path";
import sharp from "sharp";

const root=resolve("orchestration/reports/assets"); await mkdir(root,{recursive:true});
await sheet("vertical",[0,103,105,119,120,232,240,338],280,498,4,"BM-004-vertical-contact.jpg");
await sheet("landscape",[0,82,83,95,96,190,192,275],320,180,4,"BM-004-landscape-contact.jpg");
await sheet("webgl-caption",[0,11,12,23],160,160,4,"BM-004-webgl-caption-contact.jpg");
console.log("Created three small synthetic frame contact sheets in orchestration/reports/assets.");

async function sheet(prefix,frames,width,height,columns,name){
  const labelHeight=26, rows=Math.ceil(frames.length/columns), tileWidth=width, tileHeight=height+labelHeight;
  const tiles=[];
  for(let i=0;i<frames.length;i++){
    const frame=frames[i], input=await sharp(join("out",`${prefix}-${String(i+1).padStart(2,"0")}.png`)).resize(width,height,{fit:"fill"}).png().toBuffer();
    const label=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${labelHeight}"><rect width="100%" height="100%" fill="#07111e"/><text x="10" y="19" fill="#8be9ff" font-family="Arial" font-size="14" font-weight="700">frame ${frame}</text></svg>`);
    const tile=await sharp({create:{width,height:tileHeight,channels:3,background:"#07111e"}}).composite([{input,left:0,top:labelHeight},{input:label,left:0,top:0}]).jpeg({quality:78}).toBuffer();
    tiles.push({input:tile,left:(i%columns)*tileWidth,top:Math.floor(i/columns)*tileHeight});
  }
  const result=await sharp({create:{width:columns*tileWidth,height:rows*tileHeight,channels:3,background:"#07111e"}}).composite(tiles).jpeg({quality:78}).toBuffer();
  await sharp(result).toFile(join(root,name));
}
