export const RENDER_DEFAULTS = Object.freeze({maxPixels: 4_000_000, maxFrames: 900, maxDurationSeconds: 30, concurrency: 4, timeoutMs: 120_000});
const HARD_LIMITS = Object.freeze({maxPixels: 16_777_216, maxFrames: 3_600, maxDurationSeconds: 120, concurrency: 4, timeoutMs: 600_000});
const MAX_IN_FLIGHT_BYTES = 512 * 1024 * 1024;

export function validateRenderBudget(plan, options = {}) {
  const limits = {...RENDER_DEFAULTS, ...options};
  for (const key of Object.keys(HARD_LIMITS)) {
    if (!Number.isSafeInteger(limits[key]) || limits[key] < 1 || limits[key] > HARD_LIMITS[key]) {
      throw new RangeError(`${key} must be an integer in [1,${HARD_LIMITS[key]}]`);
    }
  }
  if (!Number.isFinite(limits.maxDurationSeconds) || limits.maxDurationSeconds <= 0 || limits.maxDurationSeconds > HARD_LIMITS.maxDurationSeconds) {
    throw new RangeError(`maxDurationSeconds must be in (0,${HARD_LIMITS.maxDurationSeconds}]`);
  }
  const pixels = plan.width * plan.height;
  const seconds = plan.durationInFrames / plan.fps;
  if (pixels > limits.maxPixels) throw new RangeError(`Render uses ${pixels} pixels/frame; budget is ${limits.maxPixels}`);
  if (plan.durationInFrames > limits.maxFrames) throw new RangeError(`Render uses ${plan.durationInFrames} frames; budget is ${limits.maxFrames}`);
  if (seconds > limits.maxDurationSeconds) throw new RangeError(`Render lasts ${seconds.toFixed(2)} s; budget is ${limits.maxDurationSeconds} s`);
  const transitionOverheadBytes=plan.timeline.some(scene=>scene.transitionIn)?pixels*12:0;
  const workingBytes = pixels * 4 * limits.concurrency + transitionOverheadBytes;
  if (workingBytes > MAX_IN_FLIGHT_BYTES) throw new RangeError(`Pixel/concurrency budget may require ${workingBytes} bytes; hard limit is ${MAX_IN_FLIGHT_BYTES}`);
  return {...limits, pixels, seconds, transitionOverheadBytes, estimatedWorkingBytes: workingBytes};
}

export function parseRenderArgs(args) {
  const positional = [];
  const options = {};
  const names = new Map([
    ["--concurrency", "concurrency"], ["--max-pixels", "maxPixels"], ["--max-frames", "maxFrames"],
    ["--max-duration-seconds", "maxDurationSeconds"], ["--timeout-ms", "timeoutMs"], ["--ffmpeg", "ffmpegPath"], ["--ffprobe", "ffprobePath"],
    ["--backend", "backend"], ["--asset-root", "assetRoot"], ["--webgl-device","webglDevice"],
    ["--captions","captionMode"],
  ]);
  for (const arg of args) {
    if (!arg.startsWith("--")) { positional.push(arg); continue; }
    const split = arg.indexOf("=");
    if (split < 0) throw new TypeError(`Expected --option=value: ${arg}`);
    const key = names.get(arg.slice(0, split));
    if (!key) throw new TypeError(`Unknown render option: ${arg.slice(0, split)}`);
    if (Object.hasOwn(options, key)) throw new TypeError(`Duplicate render option: ${arg.slice(0, split)}`);
    const value = arg.slice(split + 1);
    if (!value) throw new TypeError(`Empty value for ${arg.slice(0, split)}`);
    options[key] = ["ffmpegPath", "ffprobePath", "backend", "assetRoot", "webglDevice"].includes(key) ? value : Number(value);
  }
  if (options.backend !== undefined && !["cpu", "webgl"].includes(options.backend)) throw new TypeError("backend must be cpu or webgl");
  if (options.captionMode !== undefined && !["burn-in","sidecar"].includes(options.captionMode)) throw new TypeError("captions must be burn-in or sidecar");
  if (options.webglDevice !== undefined && !["software","hardware"].includes(options.webglDevice))throw new TypeError('webglDevice must be software or hardware');
  if (options.webglDevice !== undefined && options.backend !== 'webgl')throw new TypeError('--webgl-device requires --backend=webgl');
  if (positional.length > 2) throw new TypeError("Usage: node src/render/render.mjs [manifest.json] [output.mp4] [--backend=cpu|webgl] [--webgl-device=software|hardware] [--asset-root=DIR] [--captions=burn-in|sidecar] [--concurrency=1] [--max-pixels=4000000] [--max-frames=900] [--max-duration-seconds=30] [--timeout-ms=120000]");
  return {manifestPath: positional[0] ?? "examples/showcase.json", outputPath: positional[1] ?? "out/showcase.mp4", options};
}
