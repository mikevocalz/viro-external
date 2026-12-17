import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import React, { act, createElement as h } from "react";
import TestRenderer from "react-test-renderer";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Bundle both the component and the real registrar. Only substitute the
// platform views and native calls, including asynchronous attach/detach.
function loadScene(native) {
  const require = createRequire(import.meta.url);
  const bundle = buildSync({
    stdin: {
      contents: `export * from "./viro-external-core/src/splat/ViroGaussianSplat.tsx";
                 export * from "./splat-pass/src/index.ts";`,
      resolveDir: fileURLToPath(new URL("../../", import.meta.url)),
    },
    bundle: true, platform: "node", format: "cjs", write: false,
    external: ["react", "@reactvision/react-viro", "react-native"],
  });
  const mod = { exports: {} };
  new Function("require", "module", "exports", bundle.outputFiles[0].text)(id => {
    if (id === "@reactvision/react-viro") return { ViroNode: "node", ViroQuad: "quad" };
    if (id === "react-native") return {
      NativeModules: { ViroSplatPass: { isAvailable: () => true, splatCount: () => 1, ...native } },
      Platform: { OS: "android" },
    };
    return require(id);
  }, mod, mod.exports);
  return mod.exports;
}

const source = { uri: "file:///scene.spz", format: "spz" };

test("hidden passes detach, including late registrations after navigator changes", async () => {
  const first = Promise.withResolvers();
  const tags = [], removed = [], errors = [];
  const { ViroGaussianSplat } = loadScene({
    registerPass: async tag => { tags.push(tag); return tag === 1 ? first.promise : String(tag); },
    unregisterPass: async id => { removed.push(id); },
  });
  const scene = (sceneNavTag, visible = true) => h(ViroGaussianSplat, {
    source, sceneNavTag, visible, materialName: "test", onError: e => errors.push(e.message),
  });
  let tree;
  await act(async () => { tree = TestRenderer.create(scene(undefined)); });
  assert.match(errors.shift(), /sceneNavTag/);
  await act(async () => tree.update(scene(1)));
  await act(async () => tree.update(scene(2)));
  await act(async () => first.resolve("1"));
  await act(async () => tree.update(scene(2, false)));
  assert.deepEqual(removed, ["1", "2"]);
  await act(async () => tree.update(scene(3, false)));
  await act(async () => tree.update(scene(3)));
  await act(async () => tree.unmount());
  assert.deepEqual(tags, [1, 2, 3]);
  assert.deepEqual(removed, ["1", "2", "3"]);
  assert.deepEqual(errors, []);
});

test("release by id and handle share one native request and allow retry on failure", async () => {
  let attempts = 0;
  const api = loadScene({
    registerPass: async () => "scene",
    unregisterPass: async () => { if (++attempts === 1) throw Error("busy"); },
  });
  const handle = await api.registerSplatPass({ source, sceneNavTag: 1 });
  const results = await Promise.allSettled([api.unregisterSplatPass(handle.id), handle.release()]);
  assert.deepEqual(results.map(x => x.status), ["rejected", "rejected"]);
  assert.ok(api.useSplatPassStore.getState().passes.scene);
  await handle.release();
  assert.equal(api.useSplatPassStore.getState().passes.scene, undefined);
  assert.equal(attempts, 2);
});
