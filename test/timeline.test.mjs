import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {planVideo, sceneAtFrame} from "../src/core/timeline.mjs";
const spec=JSON.parse(readFileSync(new URL("../examples/showcase.json",import.meta.url),"utf8"));
test("contiguous timeline and exclusive boundaries",()=>{
 const p=planVideo(spec);
 assert.equal(p.durationInFrames,210);
 assert.deepEqual(p.timeline.map(s=>[s.startFrame,s.endFrameExclusive]),[[0,60],[60,150],[150,210]]);
 assert.equal(sceneAtFrame(p,60).id,"data");
 assert.equal(sceneAtFrame(p,209).localFrame,59);
 for(const f of [-1,210,0.5,NaN]) assert.equal(sceneAtFrame(p,f),null);
 assert.deepEqual(planVideo(spec),p);
});
test("reject invalid manifests",()=>{
 for(const invalid of [{...spec,width:1081},{...spec,fps:0},{...spec,version:2},{...spec,scenes:[]},{...spec,scenes:[spec.scenes[0],spec.scenes[0]]},{...spec,scenes:[{...spec.scenes[0],durationInFrames:0}]},{...spec,scenes:[{...spec.scenes[0],kind:"fake"}]},{...spec,scenes:[{...spec.scenes[0],props:[]}]}]) assert.throws(()=>planVideo(invalid));
});
