// Trusted authoring code only: sample analytic motion into ordinary v1 keyframes.
// Never import a module or execute a callback named by a JSON manifest.
const LIMITS = Object.freeze({x:[-1,2],y:[-1,2],scale:[0,4],rotation:[-1440,1440],opacity:[0,1]});
const DEFAULT_TOLERANCES = Object.freeze({x:0.001,y:0.001,scale:0.002,rotation:0.25,opacity:0.005});

function simplify(values,tolerance,maxKeys,property) {
  const last=values.length-1;
  let constantError=0;
  for(const value of values) constantError=Math.max(constantError,Math.abs(value-values[0]));
  if(last===0||constantError===0) return {keys:[{frame:0,value:values[0]}],maxError:constantError};
  const indices=[0,last];
  if(maxKeys<2) throw new RangeError(`${property}: motion needs at least two keyframes`);
  for(;;) {
    let worst=0,split=-1,slot=-1;
    for(let j=1;j<indices.length;j++) {
      const a=indices[j-1],b=indices[j];
      for(let frame=a+1;frame<b;frame++) {
        const linear=values[a]+(values[b]-values[a])*(frame-a)/(b-a);
        const error=Math.abs(values[frame]-linear);
        if(error>worst){worst=error;split=frame;slot=j;}
      }
    }
    if(worst<=tolerance) return {keys:indices.map(frame=>({frame,value:values[frame]})),maxError:worst};
    if(indices.length>=maxKeys) throw new RangeError(`${property}: tolerance ${tolerance} requires more than ${maxKeys} keys; increase tolerance or split the scene`);
    indices.splice(slot,0,split);
  }
}

export function sampleMotion(durationInFrames,sample,options={}) {
  if(!Number.isSafeInteger(durationInFrames)||durationInFrames<1||durationInFrames>3600) throw new RangeError('Expected 1-3600 frames');
  if(typeof sample!=='function') throw new TypeError('Expected a trusted motion function');
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['tolerances','maxKeys'].includes(k))) throw new TypeError('Invalid sampling options');
  const {tolerances={},maxKeys=64}=options;
  if(!Number.isSafeInteger(maxKeys)||maxKeys<1||maxKeys>64) throw new RangeError('maxKeys must be 1-64');
  if(!tolerances||typeof tolerances!=='object'||Array.isArray(tolerances)||Object.entries(tolerances).some(([k,v])=>!Object.hasOwn(LIMITS,k)||!Number.isFinite(v)||v<0)) throw new TypeError('Invalid tolerance');
  let properties,values;
  for(let frame=0;frame<durationInFrames;frame++) {
    const result=sample({frame,progress:durationInFrames===1?0:frame/(durationInFrames-1),durationInFrames});
    if(!result||typeof result!=='object'||Array.isArray(result)) throw new TypeError('Motion function must return an object');
    const keys=Object.keys(result).sort();
    if(!keys.length||keys.some(k=>!Object.hasOwn(LIMITS,k))) throw new TypeError('Unknown or empty motion properties');
    if(frame===0){properties=keys;values=Object.fromEntries(keys.map(k=>[k,[]]));}
    else if(keys.length!==properties.length||keys.some((k,i)=>k!==properties[i])) throw new TypeError('Motion properties must remain constant');
    for(const k of keys){const v=result[k];if(!Number.isFinite(v)||v<LIMITS[k][0]||v>LIMITS[k][1]) throw new RangeError(`${k} out of range at frame ${frame}`);values[k].push(v);}
  }
  if(Object.keys(tolerances).some(k=>!properties.includes(k))) throw new TypeError('Tolerance specified for an unsampled property');
  const tracks={},stats={};
  for(const k of properties){const tolerance=tolerances[k]??DEFAULT_TOLERANCES[k];const {keys,maxError}=simplify(values[k],tolerance,maxKeys,k);tracks[k]=keys;stats[k]={keyframes:keys.length,maxError,tolerance};}
  return {tracks,stats};
}
