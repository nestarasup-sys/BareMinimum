import {createMesh,visibleFaces,SHAPES} from './mesh.mjs';
import {fitTextSize,validateSafeText} from '../text.mjs';
const MATERIALS=Object.freeze({cyan:[86,212,235],gold:[255,185,76],violet:[170,126,255]});
const rnd=x=>Number(x.toFixed(3));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export function validateThreeDProps(props) {
  const required=['title','shape','material','turns'];
  const allowed=[...required,'camera'];
  if(!props||typeof props!=='object'||Array.isArray(props)||required.some(k=>!Object.hasOwn(props,k))||Object.keys(props).some(k=>!allowed.includes(k))) throw new TypeError('three-d requires title, shape, material, turns and optional camera');
  validateSafeText(props.title,'three-d title',48);
  if(!SHAPES.includes(props.shape)||!Object.hasOwn(MATERIALS,props.material)) throw new RangeError('Unsupported three-d shape or material');
  if(!Number.isFinite(props.turns)||props.turns<0.25||props.turns>3) throw new RangeError('turns must be in [0.25,3]');
  if(props.camera!==undefined&&!['hero','orbit'].includes(props.camera)) throw new RangeError('camera must be hero or orbit');
}
export function renderThreeD(scene,width,height,theme='dark') {
  const {shape,material,title,turns}=scene.props;
  const p=scene.durationInFrames<=1?0:scene.localFrame/(scene.durationInFrames-1);
  const cameraOrbit=scene.props.camera==='orbit';
  const yaw=0.42+p*turns*Math.PI*2*(cameraOrbit?-1:1),pitch=-0.28+(cameraOrbit?0.12:0.16)*Math.sin(p*Math.PI*2);
  const faces=visibleFaces(createMesh(shape),{yaw,pitch});
  const size=Math.min(width,height),scale=size*.245,cx=width*.5,cy=height*.50;
  const rgb=MATERIALS[material],accent=`rgb(${rgb.join(',')})`,light=theme==='light';
  const text=light?'#0f172a':'#f8fafc',muted=light?'#334155':'#a5b4fc';
  const font=fitTextSize(title,width*.86,size*.079);
  const polygons=faces.map(f=>{const fill=`rgb(${rgb.map(v=>Math.round(v*f.shade)).join(',')})`;return `<polygon points="${f.points.map(([x,y])=>`${rnd(x*scale)},${rnd(y*scale)}`).join(' ')}" fill="${fill}" stroke="${accent}" stroke-width="${rnd(size*.002)}" stroke-linejoin="round"/>`;}).join('');
  const orbit=Array.from({length:3},(_,i)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rnd(size*(.32+i*.055))}" ry="${rnd(size*(.12+i*.035))}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${accent}" stroke-width="${rnd(size*.0015)}" opacity="${light?.24:.17}"/>`).join('');
  return `<g><defs><radialGradient id="mesh-halo"><stop stop-color="${accent}" stop-opacity=".22"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${rnd(size*.45)}" fill="url(#mesh-halo)"/>${orbit}<ellipse cx="${cx}" cy="${rnd(cy+size*.37)}" rx="${rnd(size*.22)}" ry="${rnd(size*.028)}" fill="#020617" opacity=".24"/><g transform="translate(${cx} ${cy})">${polygons}</g><text x="${cx}" y="${rnd(height*.135)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${rnd(font)}" font-weight="700" fill="${text}">${esc(title)}</text><text x="${cx}" y="${rnd(height*.91)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${rnd(size*.027)}" letter-spacing="2" fill="${muted}">PROCEDURAL / ${shape.toUpperCase()}</text></g>`;
}
