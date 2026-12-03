import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtemp, readFile, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {fitFontSize, prepareVideo, renderFrameSvg, sceneForFrame} from "../src/render/scenes.mjs";
import {easeOutCubic, enterExitOpacity} from "../src/render/motion.mjs";

const showcase = JSON.parse(await readFile(new URL("../examples/showcase.json", import.meta.url), "utf8"));

test("renderer shares planned dimensions and exclusive scene boundaries", () => {
  const plan = prepareVideo(showcase);
  assert.equal(plan.width, 1080);
  assert.equal(plan.height, 1920);
  assert.deepEqual([0, 59, 60, 149, 150, 209].map((frame) => sceneForFrame(plan, frame)?.id), ["opening", "opening", "data", "data", "brand", "brand"]);
  assert.equal(sceneForFrame(plan, 210), null);
  assert.equal(renderFrameSvg(plan, 60), renderFrameSvg(plan, 60));
});

test("motion primitives are deterministic and keep boundary frames visible", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(enterExitOpacity(0, 60), 0.55);
  assert.equal(enterExitOpacity(59, 60), 0.55);
  assert.equal(enterExitOpacity(30, 60), 1);
});

test("long and wide-glyph text fits inside safe horizontal margins", () => {
  const size = fitFontSize("W".repeat(80), 1080, 130, 144);
  assert.ok(size * 80 * 0.92 <= 1080 * 0.90);
});

test("props reject invalid text, values, paths, unknown fields, and unimplemented kinds", () => {
  const withProps = (kind, props) => ({...showcase, scenes: [{id: "sample", kind, durationInFrames: 30, props}]});
  assert.throws(() => prepareVideo(withProps("typography", {text: "  "})), /non-empty/);
  assert.throws(() => prepareVideo(withProps("typography", {text: "<script>"})), /markup/);
  assert.throws(() => prepareVideo(withProps("logo", {text: "..\\secret"})), /path traversal/);
  assert.throws(() => prepareVideo(withProps("typography", {text: "Hello", src: "https://example.test"})), /expected only/);
  assert.throws(() => prepareVideo(withProps("infographic", {title: "Data", values: [0, 0]})), /positive value/);
  assert.throws(() => prepareVideo(withProps("infographic", {title: "Data", values: [1, Infinity]})), /finite numbers/);
  assert.throws(() => prepareVideo(withProps("three-d", {})), /three-d requires/);
});

test("optional light/dark themes are restricted and legacy manifests remain dark", () => {
  const darkPlan = prepareVideo(showcase);
  const lightPlan = prepareVideo({...showcase, theme: "light"});
  assert.equal(darkPlan.theme, "dark");
  assert.equal(lightPlan.theme, "light");
  assert.match(renderFrameSvg(lightPlan, 30), /#f8fafc/);
  assert.match(renderFrameSvg(lightPlan, 30), /#0f172a/);
  assert.throws(() => prepareVideo({...showcase, theme: {background: "url(https://example.test)"}}), /Unsupported theme/);
  assert.throws(() => prepareVideo({...showcase, theme: null}), /Unsupported theme/);
});

test("one-frame scenes and short legacy timings work at supported frame rates", () => {
  for (const fps of [24, 30, 60]) for (const durationInFrames of [1, 2, 8]) {
    for (const scene of [
      {id: "type", kind: "typography", props: {text: "Água 💧"}},
      {id: "chart", kind: "infographic", props: {title: "Ação", values: [0, 4, 8]}},
      {id: "brand", kind: "logo", props: {text: "BM"}},
    ]) {
      const plan = prepareVideo({...showcase, fps, scenes: [{...scene, durationInFrames}]});
      assert.doesNotMatch(renderFrameSvg(plan, 0), /NaN|Infinity/);
      assert.ok(renderFrameSvg(plan, 0).length > 200);
    }
  }
});

test("unicode is valid XML while malformed surrogate code units are rejected", () => {
  assert.doesNotMatch(renderFrameSvg(prepareVideo({...showcase, scenes: [{id: "unicode", kind: "typography", durationInFrames: 12, props: {text: "Ação 💧 東京"}}]}), 0), /\ufffd/);
  assert.throws(() => prepareVideo({...showcase, scenes: [{id: "broken", kind: "typography", durationInFrames: 12, props: {text: "\ud800"}}]}), /invalid Unicode surrogate/);
});

test("CLI reports invalid manifests with a failing exit code", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bareminimum-invalid-"));
  const manifest = join(directory, "invalid.json");
  try {
    await writeFile(manifest, JSON.stringify({...showcase, width: 17}));
    const result = spawnSync(process.execPath, ["src/cli.mjs", manifest], {encoding: "utf8"});
    assert.equal(result.status, 1);
    assert.match(result.stderr, /width must be an even integer/);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});
