import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {composeTransitionFrame} from "../src/render/transition-compositor.mjs";

async function solid(color){return sharp({create:{width:8,height:8,channels:3,background:color}}).png().toBuffer()}
async function pixel(buffer,x=0,y=0){const {data,info}=await sharp(buffer).raw().toBuffer({resolveWithObject:true});return [...data.subarray((y*info.width+x)*info.channels,(y*info.width+x)*info.channels+3)]}

test("crossfade and wipe compose arbitrary backend frames with deterministic bounds",async()=>{
 const oldFrame=await solid("#ff0000"),newFrame=await solid("#0000ff");
 const half=await composeTransitionFrame(oldFrame,newFrame,{type:"crossfade",progress:.5,width:8,height:8});
 const halfPixel=await pixel(half);assert.ok(Math.abs(halfPixel[0]-128)<=3);assert.ok(Math.abs(halfPixel[2]-128)<=1);
 assert.deepEqual(await composeTransitionFrame(oldFrame,newFrame,{type:"crossfade",progress:.5,width:8,height:8}),half);
 assert.deepEqual(await pixel(await composeTransitionFrame(oldFrame,newFrame,{type:"crossfade",progress:0,width:8,height:8})),[255,0,0]);
 const wipe=await composeTransitionFrame(oldFrame,newFrame,{type:"wipe",progress:.5,width:8,height:8});
 assert.deepEqual(await pixel(wipe,1),[0,0,255]);assert.deepEqual(await pixel(wipe,6),[255,0,0]);
 assert.deepEqual(await pixel(await composeTransitionFrame(oldFrame,newFrame,{type:"wipe",progress:0,width:8,height:8})),[255,0,0]);
 assert.deepEqual(await pixel(await composeTransitionFrame(oldFrame,newFrame,{type:"wipe",progress:1,width:8,height:8})),[0,0,255]);
 assert.deepEqual(await pixel(await composeTransitionFrame(oldFrame,newFrame,{type:"dip",progress:.5,width:8,height:8})),[0,0,0]);
 assert.deepEqual(await pixel(await composeTransitionFrame(oldFrame,newFrame,{type:"dip",progress:0,width:8,height:8})),[255,0,0]);
 assert.deepEqual(await pixel(await composeTransitionFrame(oldFrame,newFrame,{type:"dip",progress:1,width:8,height:8})),[0,0,255]);
 await assert.rejects(composeTransitionFrame(oldFrame,newFrame,{type:"wipe",progress:2,width:8,height:8}),/options/);
});
