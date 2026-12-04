import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {validateProject} from '../src/production/project.mjs';
import {buildDiagramDemo} from '../examples/diagram-flow.mjs';
import {buildScientificField} from '../examples/scientific-field.mjs';

const output=resolve(process.argv[2]??'out/bm010-challenges');
const challenges=[['bm010-water-network.json',buildDiagramDemo()],['bm010-scientific-field.json',buildScientificField()]];
await mkdir(output,{recursive:true});
for(const [name,{manifest}] of challenges){validateProject(manifest);await writeFile(resolve(output,name),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});}
console.log(JSON.stringify({output,challenges:challenges.map(([name,result])=>({name,stats:result.stats,durationFrames:result.manifest.scenes.reduce((sum,scene)=>sum+scene.durationInFrames,0),dimensions:[result.manifest.width,result.manifest.height],fps:result.manifest.fps}))}));
