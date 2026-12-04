import {sampleMotion} from './programmatic.mjs';

const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const range=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const nextRandom=state=>{state.value^=state.value<<13;state.value^=state.value>>>17;state.value^=state.value<<5;return(state.value>>>0)/0x1_0000_0000;};

// Seeded orbital drift is a qualitative visual model, not a physical prediction.
// It is sampled by absolute frame so seeking and out-of-order rendering are stable.
export function simulateParticleField(options={}){
  const allowed=['width','height','durationInFrames','count','seed','centerX','centerY','spread','turns','idPrefix','color','radius','tolerance'];
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(key=>!allowed.includes(key)))throw new TypeError('Invalid particle field options');
  const {width,height,durationInFrames,count=12,seed,centerX=.5,centerY=.5,spread=.3,turns=.6,idPrefix='field',color:fill='#63d9ed',radius=.008,tolerance=.004}=options;
  if(!integer(width,16,4096)||!integer(height,16,4096)||!integer(durationInFrames,2,900)||!integer(count,1,24)||!integer(seed,1,0xffffffff))throw new RangeError('Particle field requires bounded dimensions, duration, count and explicit nonzero uint32 seed');
  if(!range(centerX,.1,.9)||!range(centerY,.1,.9)||!range(spread,.04,.8)||!range(turns,-4,4)||!range(radius,.002,.03)||!range(tolerance,.001,.02)||typeof idPrefix!=='string'||!/^[a-z][a-z0-9-]{0,19}$/.test(idPrefix)||!color(fill))throw new TypeError('Invalid particle field options');
  const radiusExtent=radius*1.45,extentX=spread*.5+radiusExtent,extentY=spread*.5*1.45+radiusExtent;
  if(centerX-extentX<0||centerX+extentX>1||centerY-extentY<0||centerY+extentY>1)throw new RangeError('Particle field exceeds normalized canvas bounds');
  const random={value:seed>>>0},layers=[];let keyframes=0,maxError=0;
  for(let i=0;i<count;i++){
    const phase=nextRandom(random)*Math.PI*2,radial=.22+nextRandom(random)*.78,aspect=.55+nextRandom(random)*.9;
    const sampled=sampleMotion(durationInFrames,({progress})=>{
      const angle=phase+progress*turns*Math.PI*2,breath=.84+.16*Math.sin(progress*Math.PI*2+phase*.7);
      return {x:centerX+Math.cos(angle)*spread*.5*radial*breath,y:centerY+Math.sin(angle)*spread*.5*radial*aspect*breath};
    },{tolerances:{x:tolerance,y:tolerance},maxKeys:Math.min(48,Math.floor(1536/(count*2)))});
    keyframes+=Object.values(sampled.tracks).reduce((sum,keys)=>sum+keys.length,0);maxError=Math.max(maxError,sampled.stats.x.maxError,sampled.stats.y.maxError);
    layers.push({id:`${idPrefix}-${i}`,type:'circle',radius:radius*(.55+nextRandom(random)*.9),fill,transform:{opacity:.35+nextRandom(random)*.65},tracks:sampled.tracks});
  }
  if(keyframes>1536)throw new RangeError('Particle field exceeds 1536 generated keyframes');
  return {layers,stats:{seed,count,keyframes,maxError,tolerance,model:'seeded orbital drift (qualitative)'}};
}
