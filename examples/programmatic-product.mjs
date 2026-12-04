import {layers} from "../src/creative/sdk.mjs";

export function buildProgrammaticProduct(){
 return {version:1,width:1280,height:720,fps:30,theme:"light",scenes:[
  {id:"product-intro",kind:"composition",durationInFrames:90,props:{background:"#e8edf2",layers:[
   layers.rect("canvas","#f7f8f5",.94,.9,.04,{gradient:{stops:[{offset:0,color:"#ffffff"},{offset:1,color:"#dfe9ed"}],angle:100}}),
   layers.text("label","#52667c","A NEW KIND OF ROUTINE",.025,{transform:{x:.34,y:.23}}),
   layers.text("name","#14263c","AURA / ONE",.093,{transform:{x:.34,y:.35}}),
   layers.text("tagline","#466076","Calm, made tangible.",.04,{transform:{x:.34,y:.44}}),
   layers.rect("metric-card","#ffffff",.31,.19,.025,{transform:{x:.36,y:.68},glow:3}),
   layers.text("metric-value","#167c82","03",.08,{transform:{x:.25,y:.65}}),
   layers.text("metric-caption","#344e65","DAILY RITUALS",.022,{transform:{x:.40,y:.70}}),
   layers.text("synthetic","#718196","DEMO DATA",.018,{transform:{x:.40,y:.75}}),
   layers.ellipse("orbit-accent","#61c7bd",.12,.12,{transform:{x:.78,y:.49},glow:10}),
   layers.text("cue","#41576d","AURA / 01     MATERIAL STUDY",.023,{transform:{x:.76,y:.88}}),
  ]}},
  {id:"product-hero",kind:"three-d",durationInFrames:150,transitionIn:{type:"crossfade",durationInFrames:18},props:{shape:"prism",material:"cyan",title:"AURA / ONE",turns:.8,camera:"hero"}},
  {id:"product-close",kind:"composition",durationInFrames:60,transitionIn:{type:"wipe",durationInFrames:15},props:{background:"#10263a",layers:[
   layers.ellipse("seal","#9de8d7",.19,.19,{transform:{x:.5,y:.40},glow:12}),
   layers.text("title","#10263a","AURA / ONE",.065,{transform:{x:.5,y:.39}}),
   layers.text("call-to-action","#ffffff","FIND YOUR EVERYDAY",.039,{transform:{x:.5,y:.72}}),
   layers.text("footnote","#bdd1dd","A CONCEPT BY FIELD NOTES",.021,{transform:{x:.5,y:.79}}),
  ]}}
 ],captions:[{startFrame:0,endFrame:90,text:"A rotina pode ser um lugar de calma."},{startFrame:90,endFrame:240,text:"Aura One. Um estudo de forma, luz e material."},{startFrame:240,endFrame:300,text:"Design para o seu tempo."}],audio:{cues:[{effect:"pulse",startFrame:0,durationInFrames:30,gain:.12},{effect:"sweep",startFrame:88,durationInFrames:60,gain:.16},{effect:"chime",startFrame:238,durationInFrames:32,gain:.2}]}};
}
