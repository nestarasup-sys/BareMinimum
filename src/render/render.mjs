import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {parseRenderArgs} from "./budget.mjs";
import {renderVideo} from "./pipeline.mjs";

const controller = new AbortController();
const stop = () => controller.abort(new Error("Render interrupted by user"));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

try {
  const {manifestPath, outputPath, options} = parseRenderArgs(process.argv.slice(2));
  const spec = JSON.parse(await readFile(resolve(manifestPath), "utf8"));
  const renderOptions = {...options, signal: controller.signal};
  if (options.backend === "webgl") {
    const {createWebGLFrameRenderer} = await import("./3d/webgl.mjs");
    renderOptions.createFrameRenderer = args=>createWebGLFrameRenderer({...args,device:options.webglDevice??"software"});
  }
  const result = await renderVideo(spec, outputPath, renderOptions);
  console.log(`Rendered ${result.metadata.width}x${result.metadata.height} ${result.metadata.fps}fps, ${result.metadata.frames} frames to ${result.outputPath}`);
  console.log(`Elapsed ${result.elapsedMs}ms; peak Node RSS ${result.peakRssBytes} bytes; temporary artifacts ${result.temporaryBytes} bytes; concurrency ${result.limits.concurrency}`);
  console.log(`Phase timings ${JSON.stringify(result.timings)}`);
  console.log(`Frame backend ${result.backend}`);
  if (result.audio) console.log(`Audio ${result.audio.codec}, ${result.audio.sampleRate} Hz, ${result.audio.channels} channel, ${result.audio.duration.toFixed(3)}s`);
  if (result.captions) console.log(`Captions: ${result.captions.srt} and ${result.captions.vtt}`);
} catch (error) {
  console.error(`Render failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
}
