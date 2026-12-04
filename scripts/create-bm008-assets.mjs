import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import sharp from 'sharp';

const out=resolve(process.argv[2]??'out/bm008-assets');
await mkdir(out,{recursive:true});
const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 960 720">
<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#183b4d"/><stop offset=".5" stop-color="#df8a67"/><stop offset="1" stop-color="#f3ce8a"/></linearGradient><radialGradient id="r"><stop stop-color="#f7e8c2" stop-opacity=".95"/><stop offset="1" stop-color="#f7e8c2" stop-opacity="0"/></radialGradient></defs>
<rect width="960" height="720" fill="#10212d"/><path d="M0 510 320 80 620 720H0Z" fill="url(#g)"/><path d="M250 720 620 0h340v720Z" fill="#b95f51"/><path d="M0 0h520L280 720H0Z" fill="#244d57" opacity=".84"/><circle cx="650" cy="235" r="230" fill="url(#r)"/><path d="M430 0h190L420 720H230Z" fill="#f1c991" opacity=".65"/><path d="M0 585c190-70 350-30 510 35v100H0Z" fill="#101b28" opacity=".65"/>
</svg>`);
await sharp(svg).webp({quality:88,effort:5}).toFile(resolve(out,'study.webp'));
console.log(`Generated synthetic WebP fixture: ${resolve(out,'study.webp')}`);
