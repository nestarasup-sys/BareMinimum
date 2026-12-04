import {readFile, mkdir, writeFile, rm, rmdir, stat} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {prepareProduction,validateProject} from "./project.mjs";
import {diagnoseProject,qaRenderedProject} from "./diagnostics.mjs";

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
  } else if(command==="preflight"&&input&&[output,...rest].filter(Boolean).length<=2&&[output,...rest].filter(Boolean).every(arg=>arg.startsWith("--backend=")||arg.startsWith("--asset-root="))) {
    const options={};for(const arg of [output,...rest].filter(Boolean)){const [key,...parts]=arg.slice(2).split("=");if(!parts.length||!parts.join("="))throw new Error(`Invalid option ${arg}`);if(Object.hasOwn(options,key))throw new Error(`Duplicate option ${arg}`);if(key==="backend")options.backend=parts.join("=");else if(key==="asset-root")options.assetRoot=parts.join("=");else throw new Error(`Unknown option ${arg}`);}
    const result=await diagnoseProject(await readJson(resolve(input)),options);console.log(JSON.stringify(result,null,2));if(!result.environment.node.ok||!result.environment.ffmpeg.ok||!result.environment.ffmpeg.h264Encoder.ok||!result.environment.ffprobe.ok||!result.environment.backend.ok||!result.environment.assets.ok)process.exitCode=1;
  } else if(command==="qa"&&input&&output&&rest.length===1) {
    const result=await qaRenderedProject(await readJson(resolve(input)),resolve(output),resolve(rest[0]));console.log(JSON.stringify(result,null,2));
  } else throw new Error("Usage: node src/production/cli.mjs compile <brief.json> <new-output-dir> | validate <manifest.json> [--backend=cpu|webgl] | preflight <manifest.json> [--backend=cpu|webgl] [--asset-root=DIR] | qa <manifest.json> <video.mp4> <new-report-dir>");
} catch(error) {
  console.error("Production failed: "+error.message);
  process.exitCode=1;
}
