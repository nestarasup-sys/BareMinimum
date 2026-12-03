import {rename,rm,writeFile} from "node:fs/promises";

// Replaces media and its optional sidecars with rollback on an ordinary I/O error.
// This is not a cross-file crash-atomic transaction; recovery is best-effort at process failure.
export async function publishRenderFiles({finalPath,outputPath,captionFiles,captionSrtPath,captionVttPath,captionSrtTemp,captionVttTemp,captionSrtBackup,captionVttBackup},{renameFile=rename,removeFile=rm}={}){
 if(captionFiles){await writeFile(captionSrtTemp,captionFiles.srt,{flag:"wx"});await writeFile(captionVttTemp,captionFiles.vtt,{flag:"wx"})}
 let backedUpSrt=false,backedUpVtt=false,publishedSrt=false,publishedVtt=false;
 try{
  try{await renameFile(captionSrtPath,captionSrtBackup);backedUpSrt=true}catch(error){if(error.code!=="ENOENT")throw error}
  try{await renameFile(captionVttPath,captionVttBackup);backedUpVtt=true}catch(error){if(error.code!=="ENOENT")throw error}
  if(captionFiles){await renameFile(captionSrtTemp,captionSrtPath);publishedSrt=true;await renameFile(captionVttTemp,captionVttPath);publishedVtt=true}
  await renameFile(finalPath,outputPath);
  await Promise.all([removeFile(captionSrtBackup,{force:true}).catch(()=>{}),removeFile(captionVttBackup,{force:true}).catch(()=>{})]);
 }catch(error){
  if(publishedSrt)await removeFile(captionSrtPath,{force:true});
  if(publishedVtt)await removeFile(captionVttPath,{force:true});
  if(backedUpSrt)await renameFile(captionSrtBackup,captionSrtPath).catch(()=>{});
  if(backedUpVtt)await renameFile(captionVttBackup,captionVttPath).catch(()=>{});
  throw error;
 }
}
