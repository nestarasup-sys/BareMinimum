import {mkdir, writeFile} from "node:fs/promises";
import {dirname, resolve} from "node:path";

const output = resolve(process.argv[2] ?? "out/bm004-assets/ambience.wav");
const rate = 48000, seconds = 12, count = rate * seconds;
const pcm = Buffer.alloc(count * 2);
let peak = 0;
for (let i = 0; i < count; i++) {
  const t = i / rate;
  const fade = Math.min(1, t / 0.5, (seconds - t) / 0.8);
  const swell = 0.72 + 0.18 * Math.sin(2 * Math.PI * 0.11 * t) + 0.10 * Math.sin(2 * Math.PI * 0.07 * t + 0.8);
  const sample = fade * swell * (0.10 * Math.sin(2 * Math.PI * 110 * t) + 0.055 * Math.sin(2 * Math.PI * 164.81 * t + 0.4) + 0.025 * Math.sin(2 * Math.PI * 220 * t + 1.1));
  peak = Math.max(peak, Math.abs(sample));
  pcm.writeInt16LE(Math.round(sample * 32767), i * 2);
}
const header = Buffer.alloc(44);
header.write("RIFF",0); header.writeUInt32LE(36+pcm.length,4); header.write("WAVEfmt ",8); header.writeUInt32LE(16,16);
header.writeUInt16LE(1,20); header.writeUInt16LE(1,22); header.writeUInt32LE(rate,24); header.writeUInt32LE(rate*2,28);
header.writeUInt16LE(2,32); header.writeUInt16LE(16,34); header.write("data",36); header.writeUInt32LE(pcm.length,40);
await mkdir(dirname(output),{recursive:true});
await writeFile(output,Buffer.concat([header,pcm]));
console.log(`Generated original local ambience: ${seconds}s, PCM mono ${rate} Hz, peak ${(peak).toFixed(3)}, ${output}`);
