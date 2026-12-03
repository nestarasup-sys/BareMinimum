import {readFile, mkdir, writeFile, rm, rmdir, stat} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {prepareProduction,validateProject} from "./project.mjs";

async function readJson(path) {
  const info=await stat(path);
  if(!info.isFile()||info.size>2*1024*1024) throw new Error("Input must be a JSON file <=2 MiB");
  return JSON.parse(await readFile(path,"utf8"));
}
async function writeBundle(dir, result) {
  await mkdir(dirname(dir),{recursive:true});
  await mkdir(dir);
  const written=[];
  try {
    for(const [name,value] of Object.entries(result)) {
      const path=join(dir,name+".json");
      await writeFile(path,JSON.stringify(value,null,2)+"\n",{flag:"wx"});
      written.push(path);
    }
  } catch(error) {
    for(const path of written) await rm(path,{force:true});
    await rmdir(dir).catch(()=>{});
    throw error;
  }
}
try {
  const [command,input,output,...rest]=process.argv.slice(2);
  if(command==="compile"&&input&&output&&!rest.length) {
    const result=prepareProduction(await readJson(resolve(input)));
    await writeBundle(resolve(output),result);
    console.log(JSON.stringify({output:resolve(output),...result.validation},null,2));
  } else if(command==="validate"&&input&&!rest.length&&(!output||["--backend=cpu","--backend=webgl"].includes(output))) {
    console.log(JSON.stringify(validateProject(await readJson(resolve(input)),{backend:output?.split("=")[1]}),null,2));
  } else throw new Error("Usage: node src/production/cli.mjs compile <brief.json> <new-output-dir> | validate <manifest.json> [--backend=cpu|webgl]");
} catch(error) {
  console.error("Production failed: "+error.message);
  process.exitCode=1;
}
