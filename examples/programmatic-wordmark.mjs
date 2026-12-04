import {layers,motion,sampleMotion,text} from "../src/creative/sdk.mjs";

export function buildProgrammaticWordmark(){
 const duration=150;
 const orbiters=Array.from({length:4},(_,index)=>{
  const path=motion.orbit({centerX:.5,centerY:.5,radiusX:.31-index*.035,radiusY:.12+index*.018,turns:1,direction:index%2? -1:1,phase:index*.19});
  const sampled=sampleMotion(duration,({progress})=>path({progress}),{tolerances:{x:.0015,y:.0015}});
  return layers.ellipse(`orbit-${index}`,index%2?"#9f92ff":"#72e6c8",.009,.009,{tracks:sampled.tracks,glow:2});
 });
 const firstText=text.staggerReveal("MOVE WITH INTENT",{durationInFrames:duration,mode:"word",locale:"en",idPrefix:"word",fill:"#f7f5ef",size:.105,y:.48,lineStep:.12,stepFrames:8,entranceFrames:10});
 const secondText=text.staggerReveal("MAKE IT MATTER",{durationInFrames:duration,mode:"grapheme",locale:"en",idPrefix:"letter",fill:"#72e6c8",size:.11,y:.68,stepFrames:2,entranceFrames:5});
 return {version:1,width:720,height:1280,fps:30,theme:"dark",scenes:[
  {id:"brand-orbit",kind:"composition",durationInFrames:duration,props:{background:"#0b1120",layers:[
   layers.rect("field","#111d32",.92,.55,.12,{transform:{y:.5},gradient:{stops:[{offset:0,color:"#162845"},{offset:1,color:"#0b1120"}],angle:120}}),
   layers.ellipse("halo","#162b3c",.38,.16,{transform:{y:.5},glow:12}),...orbiters,
   ...firstText,...secondText,
   layers.text("eyebrow","#c2cde0","A SMALL CREATIVE STUDIO",.025,{transform:{y:.23}}),
   layers.rect("rule","#72e6c8",.24,.003,0,{transform:{y:.79}}),
   layers.text("signoff","#d0d8e5","DESIGN / MOTION / PURPOSE",.024,{transform:{y:.84}}),
  ]}},
  {id:"brand-close",kind:"composition",durationInFrames:duration,transitionIn:{type:"crossfade",durationInFrames:18},props:{background:"#10172a",layers:[
   layers.rect("sun","#d7ff80",.56,.23,.10,{transform:{x:.5,y:.42},glow:12}),
   ...text.staggerReveal("STAY CURIOUS",{durationInFrames:duration,mode:"word",idPrefix:"close",fill:"#10172a",size:.07,y:.42,lineStep:.09,stepFrames:9,entranceFrames:12}),
   layers.text("brand","#f7f5ef","FIELD NOTES",.052,{transform:{y:.70}}),
   layers.text("descriptor","#a8b7ce","IDENTITY IN MOTION",.025,{transform:{y:.76}}),
  ]}}
 ],captions:[{startFrame:0,endFrame:150,text:"Uma ideia ganha forma quando cada palavra encontra seu ritmo."},{startFrame:150,endFrame:300,text:"Field Notes. Identidade em movimento."}],audio:{cues:[{effect:"sweep",startFrame:0,durationInFrames:45,gain:.18},{effect:"chime",startFrame:148,durationInFrames:24,gain:.22}]}};
}
