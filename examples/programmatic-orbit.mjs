import {sampleMotion} from '../src/creative/programmatic.mjs';

export function buildProgrammaticDemo() {
  const width=720,height=1280,fps=30,durationInFrames=180;
  const background='#101521',centerY=.48,ratio=width/height;
  const sampling=[];
  const label=(id,text,size,fill,y)=>({id,type:'text',text,size,fill,transform:{y}});
  const rings=[{rx:.39,ry:.28,fill:'#151c2a'},{rx:.31,ry:.20,fill:'#101521'},{rx:.21,ry:.12,fill:'#151c2a'}];
  const layers=[
    label('eyebrow','BAREMINIMUM / MOTION SYSTEM 01',.032,'#9eabc4',.12),
    label('headline','Orbits in sync.',.105,'#f0f2f8',.19),
    {id:'panel',type:'rect',fill:'#151c2a',width:.90,height:.43,radius:.035,transform:{y:centerY},stroke:{color:'#29364a',width:.002}},
    ...rings.map(({rx,ry,fill},i)=>({id:`ring-${i}`,type:'ellipse',radiusX:rx,radiusY:ry,fill,stroke:{color:'#3b4c66',width:.002},transform:{y:centerY}})),
    {id:'core',type:'circle',radius:.075,fill:'#b4f36f',transform:{y:centerY}},
    {id:'core-inner',type:'circle',radius:.035,fill:'#101521',transform:{y:centerY}},
  ];
  for(const [index,orbit] of [{rx:.39,ry:.28,turns:1,phase:-.4,color:'#b4f36f'},{rx:.31,ry:.20,turns:-.85,phase:2.1,color:'#86a8ff'},{rx:.21,ry:.12,turns:1.15,phase:1,color:'#f5a785'}].entries()) {
    for(let trail=3;trail>=0;trail--) {
      const id=`satellite-${index}-${trail}`;
      const result=sampleMotion(durationInFrames,({progress})=>{
        const angle=orbit.phase+2*Math.PI*orbit.turns*progress-Math.sign(orbit.turns)*trail*.14;
        return {x:.5+orbit.rx*Math.cos(angle),y:centerY+orbit.ry*ratio*Math.sin(angle)};
      },{tolerances:{x:.0015,y:.0015}});
      sampling.push({id,...result.stats});
      layers.push({id,type:'circle',radius:trail===0?.025:.009,fill:orbit.color,transform:{opacity:trail===0?1:1-trail*.24},tracks:result.tracks});
    }
  }
  layers.push(
    {id:'rule',type:'line',length:.75,strokeWidth:.002,fill:'#3b4c66',transform:{y:.75}},
    label('sub','PROCEDURAL / NOT HAND-KEYED',.034,'#b4f36f',.79),
    label('foot','180 FRAMES  /  30 FPS',.03,'#9eabc4',.84)
  );
  return {manifest:{version:1,width,height,fps,scenes:[{id:'orbits',kind:'composition',durationInFrames,props:{background,layers}}]},sampling};
}
