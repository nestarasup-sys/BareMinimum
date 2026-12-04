import test from "node:test";
import assert from "node:assert/strict";
import {buildProgrammaticProduct} from "../examples/programmatic-product.mjs";
import {buildProgrammaticWordmark} from "../examples/programmatic-wordmark.mjs";
import {validateProject} from "../src/production/project.mjs";

test("original authoring challenges create valid portrait and landscape video manifests",()=>{
 const wordmark=buildProgrammaticWordmark(),product=buildProgrammaticProduct();
 assert.equal(validateProject(wordmark).status,"manifest-valid");assert.equal(validateProject(product).status,"manifest-valid");
 for(const manifest of [wordmark,product]){const duration=manifest.scenes.reduce((sum,scene)=>sum+scene.durationInFrames,0)/manifest.fps;assert.ok(duration>=8&&duration<=15);}
 assert.equal(wordmark.width,720);assert.equal(wordmark.height,1280);assert.ok(wordmark.scenes.some(scene=>scene.kind==="composition"));
 assert.equal(product.width,1280);assert.equal(product.height,720);assert.ok(product.scenes.some(scene=>scene.kind==="three-d"));
 for(const manifest of [wordmark,product]){assert.ok(manifest.audio?.cues.length);assert.ok(manifest.captions.length);assert.ok(manifest.scenes.some(scene=>scene.transitionIn));}
});
