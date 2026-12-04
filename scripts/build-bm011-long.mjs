import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {open, mkdir, readFile, readdir, lstat, writeFile, rename} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {layers, transitionIn} from '../src/creative/sdk.mjs';

const root=resolve('out/bm011-long'),assets=join(root,'assets'),voice='Microsoft Maria Desktop';
const chapters=[
  {title:'A forma do tempo',voice:'Uma imagem nasce antes de aparecer. Primeiro existe uma intenção, depois um espaço para ela respirar. O tempo transforma esse intervalo em movimento.',descriptor:'INTENÇÃO ANTES DA IMAGEM',graphic:'orbit'},
  {title:'Um ponto escolhe um lugar',voice:'Um ponto sozinho não explica nada. Quando encontra uma posição, ele cria direção. Quando encontra outro ponto, surge uma relação que podemos acompanhar.',descriptor:'POSIÇÃO / RELAÇÃO / DIREÇÃO',graphic:'point'},
  {title:'A linha cria expectativa',voice:'Uma linha é um caminho em suspenso. O olhar percorre o que já existe e imagina o que ainda falta. A espera também pode ser desenhada.',descriptor:'TRAÇO / ESPERA / DESTINO',graphic:'line'},
  {title:'Ritmo deixa de ser contagem',voice:'Ritmo não é apenas velocidade. É a distância entre gestos, o tempo de pousar e a mudança que impede uma sequência de virar rotina.',descriptor:'ACENTO / INTERVALO / PAUSA',graphic:'rhythm'},
  {title:'O espaço também fala',voice:'O espaço vazio não está vazio. Ele separa, aproxima e dá escala. Uma margem bem escolhida permite que a ideia principal chegue sem disputar atenção.',descriptor:'MARGEM / FOCO / RESPIRO',graphic:'space'},
  {title:'A tipografia tem peso',voice:'Uma palavra pode entrar como sussurro ou ocupar a cena. Tamanho, posição e pausa mudam a voz visual, mesmo quando nenhuma letra se move.',descriptor:'ESCALA / HIERARQUIA / TOM',graphic:'type'},
  {title:'Camadas aproximam ideias',voice:'Uma forma pode revelar outra, e uma imagem pode responder a uma palavra. Camadas funcionam melhor quando cada uma acrescenta uma informação diferente.',descriptor:'FORMA / PROFUNDIDADE / RESPOSTA',graphic:'layers'},
  {title:'Som abre espaço',voice:'O som começa antes de ser percebido por inteiro. Uma nota curta anuncia mudança; uma textura contínua sustenta o intervalo sem pedir o centro da cena.',descriptor:'TEXTURA / TEMPO / PRESENÇA',graphic:'sound'},
  {title:'O corte conecta instantes',voice:'Um corte não apaga o que veio antes. Ele escolhe onde a atenção recomeça. Uma passagem clara transforma duas cenas em uma única decisão.',descriptor:'ENTRADA / SAÍDA / CONTINUIDADE',graphic:'cut'},
  {title:'Forma com intenção',voice:'No fim, a forma fica simples o bastante para deixar a intenção visível. Um ponto, uma linha, um ritmo. O restante é espaço para imaginar.',descriptor:'POUCO RUÍDO / MAIS INTENÇÃO',graphic:'signature'},
];
const durations=[898,902,900,898,902,900,899,901,900,900];
if(durations.reduce((a,b)=>a+b,0)!==9000)throw new Error('BM-011 timing must total exactly 9000 frames');
await ownOutputDirectory(root);
await mkdir(assets,{recursive:true});
const chapterClips=[];
for(let i=0;i<chapters.length;i++){
  const path=join(assets,`chapter-${String(i+1).padStart(2,'0')}.wav`);
  await synthesizeChapter(voice,chapters[i].voice,path);
  chapterClips.push(path);
}
const clips=await Promise.all(chapterClips.map(async(path,index)=>({path,duration:await mediaDuration(path),frames:durations[index]})));
if(clips.some((clip,index)=>clip.duration>durations[index]/30-1))throw new Error('A narration chapter is too long for its shot; shorten it before assembling');
const voicePath=join(assets,'voice.wav');
const args=['-hide_banner','-loglevel','error','-nostdin','-y'];
for(const path of chapterClips)args.push('-i',path);
const filters=[];
for(let i=0;i<clips.length;i++){
  const duration=clips[i].frames/30;
  filters.push(`[${i}:a]aresample=22050,apad=pad_dur=${duration},atrim=duration=${duration},asetpts=PTS-STARTPTS[v${i}]`);
}
filters.push(`${clips.map((_,i)=>`[v${i}]`).join('')}concat=n=${clips.length}:v=0:a=1[out]`);
args.push('-filter_complex',filters.join(';'),'-map','[out]','-ac','1','-ar','22050','-c:a','pcm_s16le',voicePath);
await run('ffmpeg',args);
const musicPath=join(assets,'music.wav');
const musicMetrics=await writeAmbientMusic(musicPath,durations);
const clipDurations=await Promise.all(chapterClips.map(mediaDuration));
const sceneStarts=[];let cursor=0;
for(const duration of durations){sceneStarts.push(cursor);cursor+=duration;}
const scenes=chapters.map((chapter,index)=>({
  id:`chapter-${String(index+1).padStart(2,'0')}`,
  kind:'composition',durationInFrames:durations[index],
  ...(index?{transitionIn:transitionIn(index%2?'dip':'wipe',36)}:{}),
  props:{background:index%3===1?'#141b27':index%3===2?'#101923':'#111923',layers:createLayers(chapter,index,durations[index])}
}));
const captions=chapters.flatMap((chapter,index)=>{
  const sentences=chapter.voice.match(/[^.!?]+[.!?]?/gu).map(value=>value.trim()).filter(Boolean);
  const speechFrames=Math.max(sentences.length,Math.min(durations[index]-1,Math.ceil(clipDurations[index]*30)));
  const totalWords=sentences.reduce((sum,text)=>sum+text.split(/\s+/u).length,0);
  let at=sceneStarts[index];let assigned=0;
  return sentences.map((text,part)=>{
    const frames=part===sentences.length-1?speechFrames-assigned:Math.max(1,Math.round(speechFrames*text.split(/\s+/u).length/totalWords));
    const cue={startFrame:at,endFrame:at+frames,text};at+=frames;assigned+=frames;return cue;
  });
});
const audio={cues:sceneStarts.slice(1).map((startFrame,index)=>({effect:index%3?'chime':'sweep',startFrame,durationInFrames:24,gain:.07})),tracks:[
  {path:'voice.wav',role:'narration',startFrame:0,gain:.9,durationInFrames:9000},
  {path:'music.wav',role:'music',startFrame:0,gain:.55,durationInFrames:9000,fadeInFrames:90,fadeOutFrames:150}
]};
const manifest={version:1,width:1280,height:720,fps:30,theme:'dark',scenes,audio,captions};
const manifestPath=join(root,'manifest.json'),metadataPath=join(root,'narration.json');
await atomicWrite(manifestPath,JSON.stringify(manifest,null,2)+'\n');
await atomicWrite(metadataPath,JSON.stringify({voice,provider:'Windows System.Speech local installed voice',redistributable:false,chapters:chapters.map((chapter,index)=>({id:scenes[index].id,text:chapter.voice,durationSeconds:Number(clipDurations[index].toFixed(3)),startFrame:sceneStarts[index]})),ambient:{generator:'Deterministic local harmonic pad',metrics:musicMetrics},totalFrames:9000,totalSeconds:300},null,2)+'\n');
console.log(JSON.stringify({manifestPath,metadataPath,voice,totalFrames:9000,totalSeconds:300,clipDurations:clipDurations.map(n=>Number(n.toFixed(2))),musicMetrics,assets:await Promise.all([voicePath,musicPath].map(async path=>({file:path,bytes:(await lstat(path)).size,sha256:await hashFile(path)})))},null,2));

function createLayers(chapter,index,duration){
  const graphite='#7d899a',ivory='#f4f1e8',teal='#76d6c3',gold='#e4aa79',mist='#b4bfcc';
  const base=[
    layers.text('wordmark',ivory,'BareMinimum',.030,{transform:{x:.5,y:.075}}),
    layers.rect('masthead-rule',teal,.085,.003,0,{transform:{x:.5,y:.125}}),
    layers.text('chapter-index',graphite,`${String(index+1).padStart(2,'0')} / 10`,.020,{transform:{x:.5,y:.185}}),
    layers.text('chapter-title',ivory,chapter.title,.061,{transform:{x:.5,y:.29}}),
  ];
  const lower=layers.text('descriptor',mist,chapter.descriptor,.022,{transform:{x:.5,y:.90}});
  const drift=(from,to)=>[{frame:0,value:from,ease:'ease-in-out'},{frame:Math.floor(duration/2),value:to,ease:'ease-in-out'},{frame:duration-1,value:from}];
  const x=.5,y=.62;
  if(chapter.graphic==='orbit'){
    base.push(layers.ellipse('orbit', '#111923',.25,.095,{stroke:{color:'#68788a',width:.003},transform:{x,y,rotation:-10},tracks:{rotation:drift(-13,13)}}));
    base.push(layers.ellipse('seed',teal,.018,.018,{transform:{x:.27,y,opacity:.2},tracks:{x:[{frame:0,value:.27,ease:'ease-in-out'},{frame:duration-1,value:.73}],opacity:[{frame:0,value:.2},{frame:120,value:1},{frame:duration-1,value:1}]}}));
    base.push(layers.ellipse('counterpoint',gold,.010,.010,{transform:{x:.73,y},tracks:{x:[{frame:0,value:.73,ease:'ease-in-out'},{frame:duration-1,value:.27}]}}));
  } else if(chapter.graphic==='point'){
    base.push(layers.rect('trajectory',graphite,.44,.003,0,{transform:{x,y}}));
    for(let n=0;n<5;n++)base.push(layers.ellipse(`point-${n}`,n===2?teal:mist,.008+n*.001,.008+n*.001,{transform:{x:.28+n*.11,y:.62+(n%2)*.035},tracks:{y:drift(.62+(n%2)*.035,.59+(n%2)*.035)}}));
    base.push(layers.ellipse('chosen-point',gold,.018,.018,{transform:{x:.5,y:.62,scale:.7},tracks:{scale:[{frame:0,value:.7,ease:'back-out'},{frame:24,value:1},{frame:duration-1,value:1}]}}));
  } else if(chapter.graphic==='line'){
    base.push(layers.rect('drawn-line',teal,.62,.004,0,{transform:{x:.19,y:.62,scale:.08},tracks:{x:[{frame:0,value:.19,ease:'ease-out'},{frame:260,value:.5},{frame:600,value:.4,ease:'ease-in-out'},{frame:duration-1,value:.5}],scale:[{frame:0,value:.08,ease:'ease-out'},{frame:260,value:1},{frame:600,value:.62},{frame:duration-1,value:1}]}}));
    base.push(layers.ellipse('leading-point',gold,.013,.013,{transform:{x:.19,y:.62},tracks:{x:[{frame:0,value:.19,ease:'ease-in-out'},{frame:260,value:.81},{frame:600,value:.46,ease:'ease-in-out'},{frame:duration-1,value:.81}]}}));
    base.push(layers.text('line-label',graphite,'o que falta também orienta',.025,{transform:{x:.5,y:.72}}));
  } else if(chapter.graphic==='rhythm'){
    const heights=[.07,.12,.20,.12,.08,.16,.09,.22,.12];
    heights.forEach((height,n)=>base.push(layers.rect(`beat-${n}`,n===3||n===7?teal:'#536273',.018,height,.008,{transform:{x:.24+n*.065,y:.63},tracks:{scale:drift(.78+(n%3)*.08,1.04+(n%2)*.08)}})));
    base.push(layers.text('tempo-label',gold,'RESPIRA  /  ACENTO  /  PAUSA',.024,{transform:{x:.5,y:.79}}));
  } else if(chapter.graphic==='space'){
    base.push(layers.rect('outer-frame','#111923',.66,.34,.015,{stroke:{color:'#596777',width:.002},transform:{x,y:.62}}));
    base.push(layers.rect('safe-frame','#111923',.52,.22,.012,{stroke:{color:teal,width:.003},transform:{x,y:.62,scale:.92},tracks:{scale:drift(.92,1)}}));
    base.push(layers.ellipse('focus',gold,.014,.014,{transform:{x:.5,y:.62},tracks:{y:drift(.60,.64)}}));
    base.push(layers.text('space-note',graphite,'MARGEM É UMA ESCOLHA',.022,{transform:{x:.5,y:.84}}));
  } else if(chapter.graphic==='type'){
    base.push(layers.text('large-type',teal,'peso',.145,{transform:{x:.36,y:.62},tracks:{y:drift(.60,.63)}}));
    base.push(layers.rect('type-divider',graphite,.003,.32,0,{transform:{x:.57,y:.62,rotation:0}}));
    base.push(layers.text('small-type',ivory,'silêncio',.045,{transform:{x:.70,y:.60}}));
    base.push(layers.text('type-caption',mist,'MESMA PALAVRA  /  OUTRA VOZ',.022,{transform:{x:.70,y:.69}}));
  } else if(chapter.graphic==='layers'){
    const rows=[-.08,0,.08];
    rows.forEach((offset,n)=>base.push(layers.rect(`layer-${n}`,n===1?'#172530':'#111923',.43,.072,.018,{stroke:{color:n===1?teal:'#596777',width:.002},transform:{x:.5,y:.55+offset},tracks:{x:drift(.46+n*.04,.54-n*.04),opacity:[{frame:0,value:.65},{frame:240,value:1},{frame:duration-1,value:1}]}})));
    base.push(layers.ellipse('layer-accent',gold,.013,.013,{transform:{x:.29,y:.63},tracks:{x:[{frame:0,value:.29,ease:'ease-in-out'},{frame:duration-1,value:.71}]}}));
  } else if(chapter.graphic==='sound'){
    [.12,.20,.28,.36].forEach((radius,n)=>base.push(layers.ellipse(`ripple-${n}`,'#111923',radius,radius*.34,{stroke:{color:n===1?teal:graphite,width:.002},transform:{x,y:.62,scale:.84+n*.05},tracks:{scale:drift(.84+n*.05,1.02+n*.04),opacity:[{frame:0,value:.65},{frame:180,value:1},{frame:duration-1,value:.65}]}})));
    base.push(layers.ellipse('sound-source',gold,.018,.018,{transform:{x,y:.62}}));
  } else if(chapter.graphic==='cut'){
    base.push(layers.rect('left-plane','#253342',.24,.26,.01,{transform:{x:.36,y:.62},tracks:{x:[{frame:0,value:.32,ease:'ease-in-out'},{frame:300,value:.43},{frame:duration-1,value:.32}]}}));
    base.push(layers.rect('right-plane','#b97758',.24,.26,.01,{transform:{x:.64,y:.62},tracks:{x:[{frame:0,value:.68,ease:'ease-in-out'},{frame:300,value:.57},{frame:duration-1,value:.68}]}}));
    base.push(layers.rect('cut-line',ivory,.004,.30,0,{transform:{x:.5,y:.62}}));
    base.push(layers.text('cut-note',mist,'UM CORTE, DOIS INSTANTES',.023,{transform:{x:.5,y:.82}}));
  } else {
    base.push(layers.ellipse('signature-orbit','#111923',.29,.10,{stroke:{color:'#526071',width:.002},transform:{x,y:.62,rotation:-8},tracks:{rotation:drift(-8,8)}}));
    base.push(layers.text('signature',ivory,'intenção',.096,{transform:{x:.5,y:.61},tracks:{scale:[{frame:0,value:.94,ease:'ease-out'},{frame:150,value:1},{frame:duration-1,value:1}]}}));
    base.push(layers.ellipse('signature-point',teal,.013,.013,{transform:{x:.28,y:.72},tracks:{x:[{frame:0,value:.28,ease:'ease-in-out'},{frame:duration-1,value:.72}]}}));
  }
  base.push(lower);
  return base;
}

async function ownOutputDirectory(path){
  try{await mkdir(path,{recursive:false});}catch(error){if(error.code!=='EEXIST')throw error;}
  const info=await lstat(path);if(!info.isDirectory()||info.isSymbolicLink())throw new TypeError('BM-011 output path must be a real directory');
  const marker=join(path,'.bareminimum-bm011.json');
  try{const value=JSON.parse(await readFile(marker,'utf8'));if(value.application!=='BareMinimum'||value.purpose!=='BM-011 local production artifacts')throw new Error('Output marker belongs to another application');}
  catch(error){if(error.code!=='ENOENT')throw error;if((await readdir(path)).length)throw new Error('BM-011 output directory contains files but no ownership marker; preserve it');await writeFile(marker,JSON.stringify({application:'BareMinimum',purpose:'BM-011 local production artifacts'})+'\n',{flag:'wx'});}
}
async function writeAmbientMusic(path,durations){
  const rate=22050,total=durations.reduce((a,b)=>a+b,0),totalSeconds=total/30,sampleCount=total*rate/30;
  const chords=[[73.42,110,146.83,220],[98,146.83,196,293.66],[65.41,98,130.81,196],[82.41,123.47,164.81,246.94],[55,82.41,110,164.81],[73.42,110,146.83,220],[98,146.83,196,293.66],[65.41,98,130.81,196],[82.41,123.47,164.81,246.94],[55,82.41,110,164.81]];
  const wav=await open(path,'w');const header=Buffer.alloc(44);header.write('RIFF',0);header.writeUInt32LE(36+sampleCount*2,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(sampleCount*2,40);await wav.write(header);
  const phases=[0,0,0,0],starts=[];let cursor=0;for(const duration of durations){starts.push(cursor);cursor+=duration;}
  let peak=0,sumSq=0,written=0;const chunkSize=16384;
  while(written<sampleCount){const count=Math.min(chunkSize,sampleCount-written),chunk=Buffer.allocUnsafe(count*2);
    for(let j=0;j<count;j++){
      const sample=written+j,time=sample/rate,frame=time*30;let section=starts.findLastIndex(start=>frame>=start);section=Math.max(0,section);const local=frame-starts[section];
      let sum=0;for(let k=0;k<4;k++){const frequency=chords[section][k];phases[k]=(phases[k]+Math.PI*2*frequency/rate)%(Math.PI*2);sum+=Math.sin(phases[k])*.11/(1+k*.28);}
      const breath=.78+.22*Math.sin(2*Math.PI*time/19),cross=local<45&&section>0?local/45:local>durations[section]-45&&section<9?(durations[section]-local)/45:1;
      const fade=Math.min(1,time/4,(totalSeconds-time)/6),value=sum*breath*Math.max(.12,cross)*Math.max(0,fade);
      peak=Math.max(peak,Math.abs(value));sumSq+=value*value;chunk.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(value*32767))),j*2);
    }
    await wav.write(chunk);written+=count;
  }
  await wav.close();return {sampleRate:rate,channels:1,samples:sampleCount,durationSeconds:totalSeconds,peak:Number(peak.toFixed(4)),rms:Number(Math.sqrt(sumSq/sampleCount).toFixed(4))};
}
async function mediaDuration(path){const output=await capture('ffprobe',['-v','error','-show_entries','format=duration','-of','json',path]);const duration=Number(JSON.parse(output).format?.duration);if(!Number.isFinite(duration)||duration<=0)throw new Error(`Could not read media duration for ${path}`);return duration;}
async function synthesizeChapter(voiceName,text,path){
  const q=value=>`'${String(value).replaceAll("'","''")}'`;
  const command=`$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; try { if(-not ($s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -eq ${q(voiceName)} })) { throw 'Requested local speech voice is not installed' }; $s.SelectVoice(${q(voiceName)}); $s.Rate=0; $s.Volume=80; $s.SetOutputToWaveFile(${q(path)}); $s.Speak(${q(text)}); if($s.State -ne [System.Speech.Synthesis.SynthesizerState]::Ready) { throw 'Speech synthesis did not finish' } } finally { $s.Dispose() }`;
  await run('powershell.exe',['-NoProfile','-Command',command]);
}
async function run(command,args){const output=await capture(command,args);if(output!=='')console.log(output);}
function capture(command,args){return new Promise((resolvePromise,reject)=>{const child=spawn(command,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});let stdout='',stderr='';child.stdout.on('data',chunk=>{if(stdout.length<1_000_000)stdout+=chunk.toString();});child.stderr.on('data',chunk=>{if(stderr.length<16000)stderr+=chunk.toString();});child.once('error',reject);child.once('close',code=>code===0?resolvePromise(stdout.trim()):reject(new Error(`${command} exited ${code}: ${stderr.trim()}`)));});}
async function atomicWrite(path,data){const temp=`${path}.tmp`;await writeFile(temp,data,{flag:'w'});await rename(temp,path);}
async function hashFile(path){const data=await readFile(path);return createHash('sha256').update(data).digest('hex');}
