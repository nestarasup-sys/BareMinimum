import {routeFlow} from '../src/creative/diagram.mjs';

// BM-010 regression baseline; this remains a generic illustration, not an engineering drawing.
export function buildDiagramBaseline(){
  const width=1280,height=720,fps=30,durationInFrames=180;
  const timing={width,height,durationInFrames,travelFrames:105,count:5,spacingFrames:12,startFrame:6};
  const supply=routeFlow([[.14,.40],[.36,.40],[.36,.29],[.65,.29],[.65,.40],[.85,.40]],{...timing,idPrefix:'supply',routeColor:'#19556b',markerColor:'#62e6f0'});
  const sewer=routeFlow([[.85,.52],[.85,.68],[.62,.68],[.62,.77],[.36,.77],[.36,.68],[.14,.68]],{...timing,startFrame:12,idPrefix:'sewer',routeColor:'#67513a',markerColor:'#ffc879'});
  const label=(id,text,x,y,size,fill='#d6e8ef')=>({id,type:'text',text,size,fill,transform:{x,y}});
  const nodes=[['capture',.14,.40,'CAPTAÇÃO'],['plant',.65,.40,'ETA'],['home',.85,.40,'CASA'],['outfall',.14,.68,'RIO / RETORNO TRATADO'],['treatment',.36,.68,'ETE']].flatMap(([id,x,y,name])=>[
    {id:id+'-node',type:'circle',radius:.034,fill:'#132c3b',stroke:{color:'#76a3b7',width:.002},transform:{x,y}},label(id+'-label',name,x,y-.075,id==='outfall'?.023:.035),
  ]);
  return {manifest:{version:1,width,height,fps,theme:'dark',scenes:[{id:'urban-flow',kind:'composition',durationInFrames,props:{background:'#091923',layers:[
    label('title','Dois caminhos da água',.5,.115,.065,'#f0f8fa'),
    label('sub','DIAGRAMA CONCEITUAL  /  FLUXOS ILUSTRATIVOS',.5,.19,.026,'#94b4c1'),
    ...supply.layers.filter(l=>l.type==='line'),...sewer.layers.filter(l=>l.type==='line'),...nodes,
    {id:'drain-node',type:'circle',radius:.023,fill:'#3c3025',stroke:{color:'#ffc879',width:.002},transform:{x:.85,y:.52}},label('drain-label','RALO',.93,.52,.03),
    ...supply.layers.filter(l=>l.type==='circle'),...sewer.layers.filter(l=>l.type==='circle'),
    label('legend-supply','AZUL: abastecimento',.27,.90,.033,'#62e6f0'),
    label('legend-sewer','ÂMBAR: coleta e retorno',.73,.90,.033,'#ffc879'),
  ]}}]},stats:{supply:supply.stats,sewer:sewer.stats}};
}
