import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {compileBrief} from "../src/production/brief.mjs";
import {prepareProduction,validateProject} from "../src/production/project.mjs";
const brief=JSON.parse(await readFile(new URL("../examples/brief-launch.json",import.meta.url),"utf8"));
const beat=(durationMs,id)=>({id,kind:"typography",durationMs,intent:"Test",props:{text:"Test"}});
test("brief compiles to exact contiguous scenes and timed media",()=>{
  const result=prepareProduction(brief);
  assert.equal(result.storyboard.durationInFrames,252);
  assert.deepEqual(result.manifest.scenes.map(s=>s.durationInFrames),[75,105,72]);
  assert.deepEqual(result.manifest.audio.cues.map(s=>s.startFrame),[0,75,180]);
  assert.equal(result.manifest.captions[1].endFrame,180);
  assert.equal(result.manifest.scenes[1].transitionIn.durationInFrames,9);
  assert.equal(result.validation.rendered,false);
  assert.equal(result.validation.assetFilesChecked,false);
  assert.deepEqual(result,prepareProduction(brief));
 assert.equal(validateProject(result.manifest,{backend:"webgl"}).backend,"webgl");
});
test("new briefs default to clean burn-in captions and allow explicit sidecar-only output",()=>{
  const compiled=compileBrief({...brief,beats:[{...beat(1000,"single"),caption:"Ação: ideia clara."}]});
  assert.deepEqual(compiled.manifest.captionStyle,{version:1,preset:"clean",output:"burn-in",position:"bottom",align:"center",family:"sans",fontFamily:null,fontId:null,weight:500,tracking:0,lineHeight:1.18,maxWidth:.82,maxHeight:.2,maxLines:2,safeMargin:.055,size:.035,treatment:"outline",color:"#f5f4ef",locale:"pt-BR"});
  assert.equal(compiled.manifest.captions[0].text,"Ação: ideia clara.");
  const sidecar=compileBrief({...brief,captionStyle:{version:1,preset:"clean",output:"sidecar"},beats:[{...beat(1000,"single"),caption:"Uma legenda"}]});
  assert.equal(sidecar.manifest.captionStyle.output,"sidecar");
  assert.throws(()=>compileBrief({...brief,captionStyle:{version:1,preset:"clean",style:"<svg/>"}}),/unsupported fields/);
});
test("cumulative time rounding across all supported fps",()=>{
  for(const fps of [24,25,30,50,60]){
    const r=compileBrief({...brief,fps,beats:[beat(333,"a"),beat(334,"b"),beat(335,"c")]});
    assert.equal(r.manifest.scenes.reduce((sum,s)=>sum+s.durationInFrames,0),Math.round(1002*fps/1000));
    assert.equal(r.storyboard.shots[1].startFrame,r.storyboard.shots[0].endFrame);
  }
});
test("strict brief rejects invalid fields and budgets; renderer validates props",()=>{
  for(const invalid of [{...brief,format:"__proto__"},{...brief,format:["portrait"]},{...brief,fps:29},{...brief,extra:true},{...brief,title:"\ud800"},{...brief,beats:[{...brief.beats[0],transition:{type:"wipe",durationMs:300}}]},{...brief,beats:[brief.beats[0],brief.beats[0]]},{...brief,beats:[{...brief.beats[0],sfx:[{effect:"pulse",offsetMs:2499,durationMs:1,gain:1}]}]},{...brief,beats:[{...brief.beats[0],durationMs:30000},beat(1000,"b")]},{...brief,fps:60,beats:[beat(16000,"long")]},{...brief,beats:[{...brief.beats[0],props:[]}]},{...brief,beats:[{...brief.beats[0],durationMs:0}]}])assert.throws(()=>compileBrief(invalid));
  assert.throws(()=>prepareProduction({...brief,beats:[{...brief.beats[0],props:{background:"url(x)",layers:[]}}]}));
});
