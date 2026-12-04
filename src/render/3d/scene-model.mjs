const GEOMETRIES=Object.freeze({
  box:{allowed:['type','width','height','depth'],triangles:g=>12},
  sphere:{allowed:['type','radius','widthSegments','heightSegments'],triangles:g=>2*g.widthSegments*(g.heightSegments-1)},
  cylinder:{allowed:['type','radiusTop','radiusBottom','height','radialSegments','heightSegments'],triangles:g=>2*g.radialSegments*g.heightSegments+4*g.radialSegments},
  cone:{allowed:['type','radius','height','radialSegments','heightSegments'],triangles:g=>2*g.radialSegments*g.heightSegments+4*g.radialSegments},
  torus:{allowed:['type','radius','tube','radialSegments','tubularSegments'],triangles:g=>2*g.radialSegments*g.tubularSegments},
  icosahedron:{allowed:['type','radius','detail'],triangles:g=>20*4**g.detail},
  dodecahedron:{allowed:['type','radius','detail'],triangles:g=>36*4**g.detail},
});
const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const strict=(value,allowed,required,label)=>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(value,k)))throw new TypeError('Invalid '+label);
};
const vec=(value,min,max,label)=>{
  if(!Array.isArray(value)||value.length!==3||value.some(n=>!range(n,min,max)))throw new RangeError(label+' must be three finite values in ['+min+','+max+']');
};
const color=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);

export function validateGeometry(geometry){
  if(!geometry||typeof geometry!=='object'||Array.isArray(geometry)||!Object.hasOwn(GEOMETRIES,geometry.type))throw new TypeError('Unsupported 3D geometry');
  const schema=GEOMETRIES[geometry.type];strict(geometry,schema.allowed,['type'],'3D geometry');
  const g={...geometry};
  if(g.type==='box'){
    for(const key of ['width','height','depth']){g[key]??=1;if(!range(g[key],.05,10))throw new RangeError('box '+key+' must be in [.05,10]');}
  }else if(g.type==='sphere'){
    g.radius??=1;g.widthSegments??=16;g.heightSegments??=12;
    if(!range(g.radius,.05,5)||!Number.isSafeInteger(g.widthSegments)||g.widthSegments<8||g.widthSegments>48||!Number.isSafeInteger(g.heightSegments)||g.heightSegments<4||g.heightSegments>32)throw new RangeError('Invalid sphere dimensions or segments');
  }else if(g.type==='cylinder'||g.type==='cone'){
    g.height??=1.5;g.radialSegments??=24;g.heightSegments??=1;
    if(g.type==='cone')g.radius??=1;else{g.radiusTop??=1;g.radiusBottom??=1;}
    if(!range(g.height,.05,10)||!Number.isSafeInteger(g.radialSegments)||g.radialSegments<6||g.radialSegments>64||!Number.isSafeInteger(g.heightSegments)||g.heightSegments<1||g.heightSegments>16)throw new RangeError('Invalid cylinder/cone dimensions or segments');
    for(const key of g.type==='cone'?['radius']:['radiusTop','radiusBottom'])if(!range(g[key],.05,5))throw new RangeError('Invalid cylinder/cone radius');
  }else if(g.type==='torus'){
    g.radius??=1;g.tube??=.15;g.radialSegments??=12;g.tubularSegments??=48;
    if(!range(g.radius,.1,5)||!range(g.tube,.02,Math.min(1,g.radius*.8))||!Number.isSafeInteger(g.radialSegments)||g.radialSegments<6||g.radialSegments>32||!Number.isSafeInteger(g.tubularSegments)||g.tubularSegments<12||g.tubularSegments>96)throw new RangeError('Invalid torus dimensions or segments');
  }else{
    g.radius??=1;g.detail??=0;
    if(!range(g.radius,.05,5)||!Number.isSafeInteger(g.detail)||g.detail<0||g.detail>3)throw new RangeError('Invalid polyhedron radius/detail');
  }
  return g;
}

export function validateObjectMaterial(material){
  const allowed=['color','metalness','roughness','clearcoat','clearcoatRoughness','emissive','emissiveIntensity'];
  strict(material,allowed,['color'],'3D object material');
  if(!color(material.color))throw new TypeError('3D material color must be #RRGGBB');
  for(const [key,min,max] of [['metalness',0,1],['roughness',.04,1],['clearcoat',0,1],['clearcoatRoughness',0,1],['emissiveIntensity',0,2]])if(Object.hasOwn(material,key)&&!range(material[key],min,max))throw new RangeError('3D material '+key+' must be in ['+min+','+max+']');
  if(Object.hasOwn(material,'emissive')&&!color(material.emissive))throw new TypeError('3D emissive color must be #RRGGBB');
  return {...material};
}

export function validateThreeDObjects(objects){
  if(!Array.isArray(objects)||objects.length<1||objects.length>32)throw new RangeError('3D objects must contain 1-32 meshes per scene');
  const ids=new Set(),available=new Set(),depths=new Map();let triangles=0;
  for(const item of objects){
    strict(item,['id','geometry','material','position','rotation','scale','parentId'],['id','geometry','material'],'3D object');
    if(typeof item.id!=='string'||!/^[a-z][a-z0-9_-]{0,31}$/.test(item.id)||ids.has(item.id))throw new TypeError('3D object ids must be unique safe identifiers');
    ids.add(item.id);
    if(item.parentId!==undefined&&(!available.has(item.parentId)||item.parentId===item.id))throw new TypeError('3D parentId must name an earlier object');
    const depth=item.parentId===undefined?1:depths.get(item.parentId)+1;if(depth>8)throw new RangeError('3D object parenting depth exceeds 8');depths.set(item.id,depth);
    available.add(item.id);
    if(item.position!==undefined)vec(item.position,-20,20,'position');
    if(item.rotation!==undefined)vec(item.rotation,-25.133,25.133,'rotation');
    if(item.scale!==undefined&&(!Array.isArray(item.scale)||item.scale.length!==3||item.scale.some(n=>!range(n,.01,10))))throw new RangeError('scale must contain three values in [.01,10]');
    const geometry=validateGeometry(item.geometry);validateObjectMaterial(item.material);triangles+=GEOMETRIES[geometry.type].triangles(geometry);
  }
  if(triangles>30_000)throw new RangeError('3D scene exceeds 30000 triangles');
  return {meshes:objects.length,triangles};
}

function validateLight(light,label,{position=true,shadow=false}={}){
  const allowed=['color','intensity',...(position?['position']:[]),...(shadow?['castShadow']:[])];
  strict(light,allowed,['color','intensity',...(position?['position']:[])],label);
  if(!color(light.color)||!range(light.intensity,0,position?8:3))throw new RangeError('Invalid '+label+' color/intensity');
  if(position)vec(light.position,-20,20,label+' position');
  if(shadow&&Object.hasOwn(light,'castShadow')&&typeof light.castShadow!=='boolean')throw new TypeError(label+' castShadow must be boolean');
}

export function validateThreeDLook(look){
  strict(look,['background','exposure','vignette','ambient','key','fill','rim','ground'],[],'3D look');
  if(Object.hasOwn(look,'background')&&!color(look.background))throw new TypeError('3D background must be #RRGGBB');
  if(Object.hasOwn(look,'exposure')&&!range(look.exposure,.25,2.5))throw new RangeError('3D exposure must be in [.25,2.5]');
  if(Object.hasOwn(look,'vignette')&&!range(look.vignette,0,.65))throw new RangeError('3D vignette must be in [0,.65]');
  if(Object.hasOwn(look,'ground')&&typeof look.ground!=='boolean')throw new TypeError('3D ground must be boolean');
  if(Object.hasOwn(look,'ambient'))validateLight(look.ambient,'ambient light',{position:false});
  for(const key of ['key','fill','rim'])if(Object.hasOwn(look,key))validateLight(look[key],key+' light',{shadow:key==='key'});
}

export function threeDComplexity(props){
  if(!Array.isArray(props.objects))return {meshes:0,triangles:0};
  return validateThreeDObjects(props.objects);
}
