import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import React, { act, createElement as h } from "react";
import TestRenderer from "react-test-renderer";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Exercise the real Mux URL builder, player and SpatialVideo ref forwarding.
// Only the native views are substituted.
function loadPlayer(seeks) {
  const require = createRequire(import.meta.url);
  const video = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ seekToTime: time => seeks.push(time) }));
    return h("video", props);
  });
  const host = { ViroNode: "node", ViroVideo: video, Viro360Video: video };
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL("../../media/src/MuxSpatialPlayer.tsx", import.meta.url))],
    bundle: true, platform: "node", format: "cjs", write: false,
    external: ["react", "@reactvision/react-viro", "react-native"],
  });
  const mod = { exports: {} };
  new Function("require", "module", "exports", bundle.outputFiles[0].text)(id => {
    if (id === "@reactvision/react-viro") return host;
    if (id === "react-native") return { Platform: { OS: "ios" } };
    return require(id);
  }, mod, mod.exports);
  return mod.exports.MuxSpatialPlayer;
}

for (const presentation of ["flat", "360"]) {
  test(presentation + " retry restores position once and keeps user settings", async t => {
    const seeks = [];
    const Player = loadPlayer(seeks);
    const ref = React.createRef();
    let tree;
    await act(async () => {
      tree = TestRenderer.create(h(Player, { ref, source: "playbackId", poster: false, presentation }));
    });
    t.after(() => act(async () => tree.unmount()));
    const video = () => tree.root.findByType("video").props;
    await act(async () => {
      await ref.current.play();
      await ref.current.setVolume(0.4);
      await ref.current.setMuted(true);
      await ref.current.setLoop(true);
      await ref.current.setMaxResolution("720p");
    });
    await act(async () => video().onBufferEnd());
    await act(async () => video().onUpdateTime(37, 120));
    const old = video();
    await act(async () => old.onError(new Error("offline")));
    assert.equal(ref.current.getStatus().status, "error");
    await act(async () => ref.current.retry());
    await act(async () => {
      old.onBufferEnd();
      old.onUpdateTime(1, 120);
      old.onError(new Error("late"));
    });
    assert.equal(ref.current.getStatus().status, "loading");
    assert.equal(ref.current.getStatus().currentTime, 37);
    assert.deepEqual(seeks, []);
    assert.equal(video().paused, false);
    assert.equal(video().volume, 0.4);
    assert.equal(video().muted, true);
    assert.equal(video().loop, true);
    assert.equal(new URL(video().source.uri).searchParams.get("max_resolution"), "720p");
    await act(async () => video().onBufferEnd());
    await act(async () => video().onBufferEnd());
    assert.deepEqual(seeks, [37]);
    await act(async () => ref.current.pause());
    await act(async () => video().onError(new Error("timeout")));
    await act(async () => ref.current.retry());
    assert.equal(video().paused, true);
    await act(async () => video().onUpdateTime(0, 120));
    await act(async () => video().onBufferEnd());
    assert.deepEqual(seeks, [37, 37]);
    assert.equal(ref.current.getStatus().currentTime, 37);
  });
}
