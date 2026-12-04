import {mkdir,writeFile} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {buildProgrammaticDemo} from "../examples/programmatic-orbit.mjs";
import {validateProject} from "../src/production/project.mjs";
try {
  if(process.argv.length!==3) throw new Error("Usage: node scripts/generate-programmatic-demo.mjs <new-manifest.json>");
  const path=resolve(process.argv[2]);
  if(!path.toLowerCase().endsWith(".json"))throw new Error("Output must be a .json file");
  const {manifest,sampling}=buildProgrammaticDemo();
  const validation=validateProject(manifest);
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  console.log(JSON.stringify({path,validation,sampling},null,2));
} catch(error) { console.error(error.message); process.exitCode=1; }
