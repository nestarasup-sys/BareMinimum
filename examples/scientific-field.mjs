import {dataChart,simulateParticleField} from '../src/creative/sdk.mjs';

// Original generative artwork; every value is synthetic and unitless.
export function buildScientificField(){
  const width=720,height=1280,fps=30;
  const field=simulateParticleField({width,height,durationInFrames:300,count:18,seed:73109,centerX:.5,centerY:.32,spread:.34,turns:1.25,idPrefix:'vortex',color:'#63e5d3',radius:.009,tolerance:.006});
  const chart=dataChart([18,31,24,42,38,57,50,70,61,80,69,86],{width,height,x:.19,y:.57,chartWidth:.62,chartHeight:.17,minValue:0,maxValue:100,idPrefix:'synthetic',seriesLabel:'Índice ilustrativo',minLabel:'t0',maxLabel:'t11',units:'u.a.',seriesColor:'#ffbf6e',gridColor:'#274354',strokeWidth:.006});
  const label=(id,text,x,y,size,fill='#e8f1f4')=>({id,type:'text',text,size,fill,transform:{x,y}});
  const headingLayers=[
    label('field-title','CAMPO OSCILANTE',.5,.105,.056),
    label('field-subtitle','ARTE GENERATIVA  /  SEMENTE 73109',.5,.16,.025,'#9cc4cc'),
    {id:'field-ring-outer',type:'ellipse',radiusX:.26,radiusY:.22,fill:'#102d3a',stroke:{color:'#245365',width:.003},transform:{x:.5,y:.32,rotation:22}},
    {id:'field-ring-inner',type:'ellipse',radiusX:.17,radiusY:.075,fill:'#163746',stroke:{color:'#2d6571',width:.002},transform:{x:.5,y:.32,rotation:-28}},
    {id:'field-core',type:'circle',radius:.047,fill:'#1d6a70',glow:5,transform:{x:.5,y:.32}},
    ...field.layers,
    ...chart.layers,
  ];
  const manifest={version:1,width,height,fps,theme:'dark',scenes:[
    {id:'field-intro',kind:'composition',durationInFrames:45,props:{background:'#07131f',layers:[
      label('intro-title','PULSO EM MOVIMENTO',.5,.43,.073),
      label('intro-sub','UM MODELO VISUAL QUALITATIVO',.5,.54,.03,'#8dbbc7'),
      {id:'intro-seed',type:'circle',radius:.045,fill:'#1c666c',glow:7,transform:{x:.5,y:.68}},
    ]}},
    {id:'field-simulation',kind:'composition',durationInFrames:300,props:{background:'#071b28',layers:headingLayers}},
    {id:'field-outro',kind:'composition',durationInFrames:105,props:{background:'#0a1c29',layers:[
      label('outro-title','FORMA, NÃO MEDIÇÃO',.5,.39,.062),
      label('outro-note','A órbita é uma regra visual determinística.',.5,.51,.033,'#bbd0d5'),
      label('outro-seed','DADOS E MOVIMENTO SINTÉTICOS',.5,.65,.026,'#8dbbc7'),
    ]}},
  ],audio:{cues:[
    {effect:'sweep',startFrame:0,durationInFrames:32,gain:.14},
    {effect:'pulse',startFrame:50,durationInFrames:20,gain:.17},
    {effect:'chime',startFrame:210,durationInFrames:28,gain:.12},
    {effect:'sweep',startFrame:370,durationInFrames:36,gain:.12},
  ]},captions:[
    {startFrame:0,endFrame:45,text:'Um campo visual nasce de uma semente fixa.'},
    {startFrame:45,endFrame:345,text:'Partículas seguem órbitas inventadas. Curva sintética, sem unidade física.'},
    {startFrame:345,endFrame:450,text:'É uma composição generativa, não uma medição científica.'},
  ]};
  return {manifest,stats:{field:field.stats,chart:chart.stats,layers:headingLayers.length}};
}
