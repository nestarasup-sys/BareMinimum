import {readFile} from "node:fs/promises";
import {planVideo} from "./core/timeline.mjs";
try {
  if (process.argv.length !== 3) throw new Error("Usage: node src/cli.mjs <manifest.json>");
  const spec = JSON.parse(await readFile(process.argv[2], "utf8"));
  console.log(JSON.stringify(planVideo(spec), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
