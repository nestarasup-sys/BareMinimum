import {createMotionPath,routeFlow} from '../src/creative/sdk.mjs';

// Original conceptual neighborhood schematic; it is not an engineering map.
export function buildDiagramDemo(){
  const width=1280,height=720,fps=30,durationInFrames=450;
  const supplyPath=[[.16,.36],[.5,.36],[.84,.36]],returnPath=[[.84,.61],[.5,.61],[.16,.61]];
  const flowOptions={width,height,durationInFrames:330,travelFrames:150,count:4,spacingFrames:28,radius:.015,lineWidth:.009,tolerance:.001};
  const supply=routeFlow(supplyPath,{...flowOptions,startFrame:4,idPrefix:'supply',routeColor:'#28667a',markerColor:'#67e8f9'});
  const sewer=routeFlow(returnPath,{...flowOptions,startFrame:96,idPrefix:'return',routeColor:'#715634',markerColor:'#ffd080'});
  const connector=createMotionPath(supplyPath,{width,height});
  const label=(id,text,x,y,size,fill='#d8e8ed')=>({id,type:'text',text,size,fill,transform:{x,y}});
  const node=(id,x,y,fill)=>({id,type:'circle',radius:.043,fill,stroke:{color:'#a7cad2',width:.003},transform:{x,y}});
  const diagramLayers=[
    label('section','DOIS CAMINHOS DA ÁGUA',.5,.12,.052,'#f1f8fa'),
    label('disclaimer','ESQUEMA CONCEITUAL  /  PROCESSOS VARIAM POR SISTEMA',.5,.19,.031,'#96b6c1'),
    ...supply.layers.filter(layer=>layer.type==='line'),...sewer.layers.filter(layer=>layer.type==='line'),
    node('river-in',.16,.36,'#12364a'),node('eta',.5,.36,'#183743'),node('home',.84,.36,'#193344'),
    node('drain',.84,.61,'#403222'),node('ete',.5,.61,'#3e3224'),node('river-out',.16,.61,'#12364a'),
    label('source','RIO / CAPTAÇÃO',.16,.46,.04),
    label('supply-stage-a','COAGULA · DECANTA',.38,.46,.036,'#a8d5df'),
    label('supply-stage-b','FILTRA · DESINFETA',.64,.46,.036,'#a8d5df'),
    label('destination','DISTRIBUIÇÃO',.84,.46,.04),
    label('drain-label','CASA / RALO',.84,.70,.04),
    label('sewer-stages','COLETA · TRATAMENTO',.5,.70,.036,'#e6c58f'),
    label('river-label','DESTINO FINAL',.16,.70,.04),
    ...supply.layers.filter(layer=>layer.type==='circle'),...sewer.layers.filter(layer=>layer.type==='circle'),
    label('direction-supply','ABASTECIMENTO  →',.31,.25,.034,'#76dcec'),
    label('direction-sewer','←  ESGOTAMENTO',.69,.25,.034,'#f2c676'),
  ];
  const scenes=[
    {id:'water-intro',kind:'composition',durationInFrames:60,props:{background:'#07151e',layers:[
      label('intro-title','ÁGUA EM REDE',.5,.40,.095,'#f3fbfc'),
      label('intro-sub','DA CAPTAÇÃO À CIDADE — E DE VOLTA AO TRATAMENTO',.5,.53,.032,'#9fc2ce'),
      {id:'intro-orbit',type:'ellipse',radiusX:.18,radiusY:.026,fill:'#164050',transform:{x:.5,y:.67,rotation:-12}},
    ]}},
    {id:'water-network',kind:'composition',durationInFrames:330,props:{background:'#091923',layers:diagramLayers}},
    {id:'water-close',kind:'composition',durationInFrames:60,props:{background:'#0d202a',layers:[
      label('close-title','A REDE CONECTA ETAPAS',.5,.38,.061,'#f1f8fa'),
      label('close-note','O ESQUEMA NÃO REPRESENTA UMA ESTAÇÃO ESPECÍFICA',.5,.51,.03,'#a9c0c8'),
      label('close-sign','ABASTECIMENTO  /  ESGOTAMENTO',.5,.70,.032,'#70ddeb'),
    ]}},
  ];
  const captions=[
    {startFrame:0,endFrame:60,text:'Na cidade, a água percorre redes diferentes.'},
    {startFrame:60,endFrame:246,text:'ETAs podem coagular, decantar, filtrar e desinfetar a água.'},
    {startFrame:246,endFrame:390,text:'Depois do uso, a rede coletora encaminha o esgoto a uma ETE.'},
    {startFrame:390,endFrame:450,text:'Efluente tratado segue a um destino autorizado.'},
  ];
  const manifest={version:1,width,height,fps,theme:'dark',scenes,audio:{cues:[
    {effect:'sweep',startFrame:0,durationInFrames:34,gain:.14},
    {effect:'pulse',startFrame:63,durationInFrames:18,gain:.18},
    {effect:'chime',startFrame:250,durationInFrames:26,gain:.15},
    {effect:'sweep',startFrame:407,durationInFrames:30,gain:.12},
  ]},captions};
  return {manifest,stats:{supply:supply.stats,sewer:sewer.stats,connectorPixels:connector.length,layers:diagramLayers.length}};
}
