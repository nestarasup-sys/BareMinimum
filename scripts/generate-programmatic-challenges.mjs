import {mkdir,writeFile} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {buildProgrammaticWordmark} from "../examples/programmatic-wordmark.mjs";
import {buildProgrammaticProduct} from "../examples/programmatic-product.mjs";

try{
 const [, ,kind,output]=process.argv;
 if(!["wordmark","product"].includes(kind)||!output)throw new Error("Usage: node scripts/generate-programmatic-challenges.mjs <wordmark|product> <new-manifest.json>");
 const path=resolve(output);if(!path.toLowerCase().endsWith(".json"))throw new Error("Output must use .json");
 await mkdir(dirname(path),{recursive:true});
 await writeFile(path,JSON.stringify((kind==="wordmark"?buildProgrammaticWordmark:buildProgrammaticProduct)(),null,2)+"\n",{flag:"wx"});
 console.log(`Wrote ${kind} challenge manifest to ${path}`);
}catch(error){console.error(error.message);process.exitCode=1;}
