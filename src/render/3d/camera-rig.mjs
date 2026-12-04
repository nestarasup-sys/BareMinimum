// Shared, deterministic camera authoring; no browser, I/O or executable manifest data.
const bounds=Object.freeze({azimuth:[-1440,1440],elevation:[-70,70],distance:[4,20],fov:[20,65],targetY:[-1,1]});
const fields=Object.keys(bounds);
const valid=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
function strict(value,allowed,required,label){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(value,k)))throw new TypeError('Invalid '+label);
}
export function validateCameraRig(rig){
  strict(rig,['keys','spinTurns'],['keys'],'cameraRig');
  if(Object.hasOwn(rig,'spinTurns')&&!valid(rig.spinTurns,-3,3))throw new RangeError('cameraRig spinTurns must be in [-3,3]');
  if(!Array.isArray(rig.keys)||rig.keys.length<2||rig.keys.length>16)throw new RangeError('cameraRig needs 2-16 keys');
  let previous=-1;
  for(const key of rig.keys){
    strict(key,['at',...fields,'ease'],['at',...fields],'cameraRig key');
    if(!valid(key.at,0,1)||key.at<=previous)throw new RangeError('cameraRig times must strictly increase in [0,1]');
    previous=key.at;
    for(const field of fields)if(!valid(key[field],...bounds[field]))throw new RangeError('cameraRig '+field+' out of range');
    if(Object.hasOwn(key,'ease')&&!['linear','smooth','hold'].includes(key.ease))throw new TypeError('Unknown cameraRig easing');
  }
  if(rig.keys[0].at!==0||rig.keys.at(-1).at!==1)throw new RangeError('cameraRig keys must span 0 to 1');
}
export function sampleCameraRig(rig,progress){
  if(!valid(progress,0,1))throw new RangeError('cameraRig progress must be in [0,1]');
  // The caller validates the rig once before rendering. Azimuth is unwrapped, not shortest-arc.
  const keys=rig.keys;
  let a=keys.at(-1),b=a,t=0;
  for(let i=1;i<keys.length;i++)if(progress<keys[i].at){a=keys[i-1];b=keys[i];t=(progress-a.at)/(b.at-a.at);break;}
  if(a.ease==='smooth')t=t*t*(3-2*t);else if(a.ease==='hold')t=0;
  const pose=Object.fromEntries(fields.map(k=>[k,a[k]+(b[k]-a[k])*t]));
  const az=pose.azimuth*Math.PI/180,el=pose.elevation*Math.PI/180;
  return {...pose,azimuthRadians:az,elevationRadians:el,objectYaw:progress*(rig.spinTurns??0)*Math.PI*2,position:[pose.distance*Math.sin(az)*Math.cos(el),pose.targetY+pose.distance*Math.sin(el),pose.distance*Math.cos(az)*Math.cos(el)],target:[0,pose.targetY,0]};
}
