import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtemp,readFile,readdir,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const run=(...args)=>spawnSync(process.execPath,["src/production/cli.mjs",...args],{encoding:"utf8"});
test("production CLI validates, writes a new bundle, and never overwrites an existing project",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"bm-production-"));
  try {
    const target=join(dir,"new project");
    const result=run("compile","examples/brief-launch.json",target);
    assert.equal(result.status,0,result.stderr);
    assert.deepEqual((await readdir(target)).sort(),["manifest.json","storyboard.json","validation.json"]);
    const original=await readFile(join(target,"manifest.json"));
    assert.equal(run("validate",join(target,"manifest.json")).status,0);
    assert.equal(run("validate",join(target,"manifest.json"),"--backend=webgl").status,1);
    assert.equal(run("compile","examples/brief-launch.json",target).status,1);
    assert.deepEqual(await readFile(join(target,"manifest.json")),original);
    const invalid=join(dir,"invalid.json");await writeFile(invalid,'{"version":1}');
    assert.equal(run("compile",invalid,join(dir,"bad")).status,1);
    assert.ok(!(await readdir(dir)).includes("bad"));
  } finally {await rm(dir,{recursive:true,force:true});}
});
