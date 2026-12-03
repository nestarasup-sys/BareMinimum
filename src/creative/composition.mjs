// Closed, deterministic 2D layer composition; no user-supplied markup.
const LIMITS = Object.freeze({x:[-1,2],y:[-1,2],scale:[0,4],rotation:[-1440,1440],opacity:[0,1]});
const EASINGS = Object.freeze(['linear','ease-in','ease-out','ease-in-out','hold']);
const DEFAULTS = Object.freeze({x:0.5,y:0.5,scale:1,rotation:0,opacity:1});
const TYPES = Object.freeze({rect:['width','height','radius'],circle:['radius'],text:['text','size'],line:['length','strokeWidth']});
const n = v => Number(v.toFixed(4));
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
function object(value, allowed, required, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k=>!allowed.includes(k)) || required.some(k=>!Object.hasOwn(value,k))) throw new TypeError(`Invalid ${label}`);
}
function range(v,lo,hi,label) {
  if (!Number.isFinite(v) || v<lo || v>hi) throw new RangeError(`${label} must be in [${lo},${hi}]`);
}
function color(v) { if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v)) throw new TypeError('Expected #RRGGBB color'); }
function text(v) { if(typeof v!=='string'||!v.trim()||Array.from(v).length>100||/[<>\u0000-\u001f\ufffe\uffff\ud800-\udfff]/u.test(v)) throw new TypeError('Invalid composition text'); }
export function validateComposition(props,duration) {
  object(props,['background','layers'],['background','layers'],'composition props'); color(props.background);
  if(!Number.isSafeInteger(duration)||duration<1) throw new RangeError('Invalid composition duration');
  if(!Array.isArray(props.layers)||props.layers.length<1||props.layers.length>48) throw new RangeError('Expected 1-48 layers');
  const ids=new Set();
  for(const layer of props.layers) {
    if(!layer||!Object.hasOwn(TYPES,layer.type)) throw new TypeError('Unknown layer type');
    const shape=TYPES[layer.type], common=['id','type','fill','transform','tracks'];
    object(layer,[...common,...shape],['id','type','fill',...shape],'layer');
    if(typeof layer.id!=='string'||! /^[a-z][a-z0-9-]{0,31}$/.test(layer.id)||ids.has(layer.id)) throw new TypeError('Invalid or duplicate layer id');
    ids.add(layer.id); color(layer.fill);
    if(layer.type==='rect'){range(layer.width,.001,2,'width');range(layer.height,.001,2,'height');range(layer.radius,0,.5,'radius');}
    if(layer.type==='circle')range(layer.radius,.001,1,'radius');
    if(layer.type==='line'){range(layer.length,.001,2,'length');range(layer.strokeWidth,.001,.1,'strokeWidth');}
    if(layer.type==='text'){text(layer.text);range(layer.size,.01,.25,'size');}
    if(Object.hasOwn(layer,'transform')){object(layer.transform,Object.keys(LIMITS),[],'transform');for(const [k,v] of Object.entries(layer.transform))range(v,...LIMITS[k],k);}
    if(Object.hasOwn(layer,'tracks')) {
      object(layer.tracks,Object.keys(LIMITS),[],'tracks');
      for(const [k,keys] of Object.entries(layer.tracks)){
        if(!Array.isArray(keys)||keys.length<1||keys.length>32)throw new RangeError('Expected 1-32 keyframes per track');
        let previous=-1;
        for(const key of keys){object(key,['frame','value','ease'],['frame','value'],'keyframe');if(!Number.isSafeInteger(key.frame)||key.frame<=previous||key.frame>=duration)throw new RangeError('Keyframe frames must be strictly increasing inside scene');previous=key.frame;range(key.value,...LIMITS[k],k);if(Object.hasOwn(key,'ease')&&!EASINGS.includes(key.ease))throw new TypeError('Unknown easing');}
      }
    }
  }
}
export function interpolateTrack(keys,frame) {
  if(frame<=keys[0].frame)return keys[0].value;
  for(let i=1;i<keys.length;i++)if(frame<keys[i].frame){const a=keys[i-1],b=keys[i];let t=(frame-a.frame)/(b.frame-a.frame);switch(a.ease){case 'hold':t=0;break;case 'ease-in':t=t**3;break;case 'ease-out':t=1-(1-t)**3;break;case 'ease-in-out':t=t*t*(3-2*t);break;}return a.value+(b.value-a.value)*t;}
  return keys.at(-1).value;
}
export function layerTransform(layer,frame) {
  const result={...DEFAULTS,...layer.transform};
  for(const [k,keys] of Object.entries(layer.tracks??{}))result[k]=interpolateTrack(keys,frame);
  return result;
}
export function renderComposition(scene,width,height) {
  const size=Math.min(width,height);
  const layers=scene.props.layers.map(layer=>{
    const t=layerTransform(layer,scene.localFrame), fill=layer.fill;
    let shape;
    if(layer.type==='rect'){const w=layer.width*width,h=layer.height*height;shape=`<rect x="${n(-w/2)}" y="${n(-h/2)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(layer.radius*size,w/2,h/2))}" fill="${fill}"/>`;}
    else if(layer.type==='circle')shape=`<circle r="${n(layer.radius*size)}" fill="${fill}"/>`;
    else if(layer.type==='line')shape=`<line x1="${n(-layer.length*size/2)}" x2="${n(layer.length*size/2)}" stroke="${fill}" stroke-width="${n(layer.strokeWidth*size)}" stroke-linecap="round"/>`;
    else {const font=Math.min(layer.size*size,width*.86/Math.max(1,Array.from(layer.text).length));shape=`<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-weight="700" font-size="${n(font)}" fill="${fill}">${esc(layer.text)}</text>`;}
    return `<g opacity="${n(t.opacity)}" transform="translate(${n(t.x*width)} ${n(t.y*height)}) rotate(${n(t.rotation)}) scale(${n(t.scale)})">${shape}</g>`;
  }).join('');
  return `<rect width="${width}" height="${height}" fill="${scene.props.background}"/>${layers}`;
}
