import test from "node:test";
import assert from "node:assert/strict";
import {layers,motion,sequence,stagger,transitionIn} from "../src/creative/sdk.mjs";
import {validateComposition} from "../src/creative/composition.mjs";

test("trusted SDK builds closed manifest data and deterministic schedule helpers",()=>{
 const k0=motion.key(0,0,"ease-out"),k1=motion.key(12,1);
 const props={background:"#10121b",layers:[layers.rect("panel","#ffffff",.5,.2),layers.text("label","#10121b","Seguro & claro",.08,{tracks:{opacity:motion.track(k0,k1)}})]};
 validateComposition(props,24);
 assert.deepEqual(stagger(3,5),[0,5,10]);
 assert.deepEqual(sequence([3,4]).map(x=>x.startFrame),[0,3]);
 assert.deepEqual(transitionIn("wipe",8),{type:"wipe",durationInFrames:8});
 assert.throws(()=>motion.key(-1,0));
});
