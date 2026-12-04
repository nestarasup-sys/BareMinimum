const formats = Object.freeze({'.png':'png','.jpg':'jpeg','.jpeg':'jpeg','.webp':'webp'});
export function imageFormat(path) {
  if(typeof path!=='string'||path.length>240||/[\\:<>"|?*\u0000-\u001f\u007f]/u.test(path)||path.split('/').some(s=>!s||s==='.'||s==='..'||s.endsWith('.')||s.endsWith(' ')||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))) throw new TypeError('Image path must be a safe relative path using /');
  const ext=path.slice(path.lastIndexOf('.')).toLowerCase();
  if(!Object.hasOwn(formats,ext))throw new TypeError('Image must be PNG, JPEG or WebP');
  return formats[ext];
}
export function validateImageLayer(layer) {
  imageFormat(layer.path);
  for(const k of ['width','height'])if(!Number.isFinite(layer[k])||layer[k]<.001||layer[k]>2)throw new RangeError('Invalid image '+k);
  if(!['contain','cover'].includes(layer.fit))throw new TypeError('Image fit must be contain or cover');
  if(Object.hasOwn(layer,'focus')){
    const f=layer.focus;
    if(layer.fit!=='cover'||!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).length!==2||!['x','y'].every(k=>Object.hasOwn(f,k)&&Number.isFinite(f[k])&&f[k]>=0&&f[k]<=1))throw new TypeError('Invalid cover focus');
  }
}
const n=v=>Number(v.toFixed(4));
export function renderImageLayer(layer,width,height,image) {
  if(!image)throw new Error('Image layer requires prepared visual resources: '+layer.id);
  const w=layer.width*width,h=layer.height*height;
  let x=0,y=0,viewW=image.width,viewH=image.height;
  if(layer.fit==='cover'){
    const scale=Math.max(w/image.width,h/image.height);
    viewW=w/scale;viewH=h/scale;
    x=(image.width-viewW)*(layer.focus?.x??.5);y=(image.height-viewH)*(layer.focus?.y??.5);
  }
  return `<svg x="${n(-w/2)}" y="${n(-h/2)}" width="${n(w)}" height="${n(h)}" viewBox="${n(x)} ${n(y)} ${n(viewW)} ${n(viewH)}" preserveAspectRatio="xMidYMid meet" overflow="hidden"><image x="0" y="0" width="${image.width}" height="${image.height}" href="${image.uri}"/></svg>`;
}
