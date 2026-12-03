import assert from "node:assert/strict";
import {mkdtemp, readFile, readdir, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {renderVideo} from "../src/render/pipeline.mjs";

const short = JSON.parse(await readFile(new URL("../examples/short.json", import.meta.url), "utf8"));

test("render uses a spaced destination and atomically replaces an existing MP4", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum output with spaces-"));
  const output = join(directory, "final video.mp4");
  try {
    await writeFile(output, "old output");
    const result = await renderVideo(short, output, {concurrency: 2});
    const bytes = await readFile(output);
    assert.equal(result.metadata.frames, 10);
    assert.notEqual(bytes.toString("utf8"), "old output");
    assert.equal((await readdir(directory)).length, 1);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("invalid manifests and over-budget plans fail before touching the destination", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-budget-"));
  const output = join(directory, "missing", "video.mp4");
  try {
    await assert.rejects(renderVideo({...short, width: 17}, output), /even integer/);
    await assert.rejects(renderVideo(short, output, {maxFrames: 5}), /budget is 5/);
    await assert.rejects(readFile(output));
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("encoder and abort failures preserve an existing destination and clean partials", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum failure-"));
  const output = join(directory, "keep.mp4");
  const previous = Buffer.from("preserve this output");
  try {
    await writeFile(output, previous);
    await assert.rejects(renderVideo(short, output, {ffmpegPath: process.execPath}), /FFmpeg/);
    assert.deepEqual(await readFile(output), previous);
    const controller = new AbortController();
    controller.abort(new Error("test cancellation"));
    await assert.rejects(renderVideo(short, output, {signal: controller.signal}), /test cancellation/);
    assert.deepEqual(await readFile(output), previous);
    assert.deepEqual(await readdir(directory), ["keep.mp4"]);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test("an abort during an active render kills the encoder and leaves no partial output", async () => {
  const fullShowcase = JSON.parse(await readFile(new URL("../examples/showcase.json", import.meta.url), "utf8"));
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-abort-"));
  const output = join(directory, "previous.mp4");
  const previous = Buffer.from("old valid media placeholder");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("mid-render cancellation")), 500);
  try {
    await writeFile(output, previous);
    await assert.rejects(renderVideo(fullShowcase, output, {signal: controller.signal}), /mid-render cancellation/);
    assert.deepEqual(await readFile(output), previous);
    assert.deepEqual(await readdir(directory), ["previous.mp4"]);
  } finally {
    clearTimeout(timer);
    await rm(directory, {recursive: true, force: true});
  }
});

test("missing FFmpeg fails preflight before creating the output directory", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-no-ffmpeg-"));
  const output = join(directory, "not-created", "video.mp4");
  try {
    await assert.rejects(renderVideo(short, output, {ffmpegPath: join(directory, "missing-ffmpeg.exe")}), /Could not start/);
    await assert.rejects(readFile(output));
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});
