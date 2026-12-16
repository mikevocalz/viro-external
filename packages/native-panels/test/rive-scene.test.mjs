import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement as h, createRef } from "react";
import TestRenderer from "react-test-renderer";
import { loadScene } from "./support/rive-scene-host.mjs";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.materials = {};
const frames = new Set();
globalThis.requestAnimationFrame = (callback) => { frames.add(callback); return callback; };
globalThis.cancelAnimationFrame = (callback) => frames.delete(callback);
const frame = () => act(async () => {
  for (const callback of [...frames]) {
    frames.delete(callback);
    await callback();
  }
});

const { SpatialPanel, QuickDrawNativeBoard, createBoardInputRouter, ViroNativeRivePanel, ViroRivePanel, ViroUICard } = await loadScene();
let pose, calls;
const source = { rivBytes: new ArrayBuffer(16), artboard: "Tools" };
const props = { source, width: 0.8, height: 0.5, resolution: { width: 800, height: 500 } };
const file = { fromBytes: async () => ({ dispose() {} }) };
const producer = {
  isAvailable: true,
  async create() {
    calls.created++;
    return {
      setActive() {}, dispose() { calls.disposed++; },
      viewModelInstance: { applyUpdate() { calls.bindings++; } },
      addOnStateChangedListener: () => ({ remove() {} }),
      dispatchPointer: (...args) => calls.pointers.push(args),
    };
  },
};
globalThis.canvas = {
  createCanvasSurface: ({ width, height }) => ({ id: 3, width, height, dispose() {} }),
  canvasSource: (s) => ({ canvasSource: s.id }),
  RiveProducer: class {
    managesOwnFrames = true;
    runtime = { setNumber() { calls.bindings++; } };
    attach() { calls.created++; }
    setActive() {}
    dispose() { calls.disposed++; }
  },
  useCanvasInViroInput(input) {
    calls.world = input.panelWorld;
    return { dragPlane: { planePoint: [0, 0, 0], planeNormal: [0, 0, 1], maxDistance: 10 } };
  },
};

async function mount(t, element) {
  calls = { created: 0, bindings: 0, disposed: 0, pointers: [], errors: [] };
  let tree;
  await act(async () => {
    tree = TestRenderer.create(element, {
      createNodeMock: ({ props }) => ({
        getTransformAsync: async () => {
          if (!props.onTransformUpdate) return { position: props.position ?? [0, 0, 0] };
          if (pose instanceof Error) throw pose;
          return pose;
        },
      }),
    });
  });
  t.after(async () => {
    await act(async () => tree.unmount());
    assert.equal(calls.disposed, 1);
    assert.deepEqual(calls.errors, []);
    assert.equal(frames.size, 0);
  });
  await frame();
  return tree;
}

for (const route of ["native", "fallback", "unavailable"]) {
  test(`Rive ${route} keeps one live runtime through placement, resize, movement and tracking loss`, async (t) => {
    const native = route === "native";
    const { classes } = globalThis.__fakeNitro;
    classes.set("nativepanels.RiveFile", file);
    if (route === "unavailable") classes.delete("nativepanels.RivePanel");
    else classes.set("nativepanels.RivePanel", producer);
    const ref = createRef();
    const sizes = [], moves = [];
    const render = ([width, height]) => h(ViroNativeRivePanel, {
      ...props, ref, width, height, source: { ...source }, nativeRive: route !== "fallback",
      input: { enabled: true }, bindings: { tool: 7 }, onError: e => calls.errors.push(e),
      card: { onResize: (w, h) => sizes.push([w, h]), onMoveEnd: p => moves.push(p) },
    });
    pose = { position: [0, 1, -2], scale: [0, 0, 0] };
    const tree = await mount(t, render([0.8, 0.5]));
    const nodes = () => tree.root.findAllByType("ViroNode");
    const sample = () => nodes().find(n => n.props.onTransformUpdate).props.onTransformUpdate();
    const surface = ref.current.materialName;
    const instance = native ? ref.current.panel : ref.current.producer;
    const quad = () => tree.root.findAllByType("ViroQuad").find(n => n.props.materials.includes(surface));
    const interactive = () => native ? !!quad().props.onClickState : !!tree.root.findByType(ViroRivePanel).props.input;
    assert.ok(instance);
    assert.equal(interactive(), false);
    assert.equal(tree.root.findAllByType(ViroUICard).length, 1);
    const corners = nodes().filter(n => n.props.dragType === "ReportOnly");
    assert.equal(corners.length, 4);
    pose = { position: [0.4, 1.25, -2], scale: [2, 2, 2] };
    await act(async () => {
      corners[0].props.onClickState(1);
      corners[0].props.onDrag([1.2, 0.75, 0]);
    });
    await frame();
    assert.equal(sizes.length, 1);
    assert.ok(Math.abs(sizes[0][0] - 1.6) < 1e-6 && Math.abs(sizes[0][1] - 1) < 1e-6);
    await act(async () => tree.update(render(sizes[0])));
    assert.ok(nodes().some(n => Math.abs(n.props.scale?.[0] - 2) < 1e-6));
    const bar = nodes().find(n => n.props.onClickState && n.props.onHover && n.props.position?.[1] < -0.25 && !n.props.dragType);
    const carriers = nodes().filter(n => n.props.dragType === "FixedDistance");
    assert.equal(carriers.length, 1);
    pose.position = [1, 1, -1];
    await act(async () => {
      bar.props.onClickState(1);
      carriers[0].props.onDrag(pose.position);
      bar.props.onClickState(2);
    });
    await frame();
    assert.deepEqual(moves, [pose.position]);
    assert.equal(interactive(), true);
    if (native) {
      quad().props.onClickState(1, [0.6, 0.75, -1], 7);
      const [phase, x, y] = calls.pointers.at(-1);
      assert.equal(phase, "down");
      assert.ok(Math.abs(x - 200) < 1e-6 && Math.abs(y - 375) < 1e-6);
    } else {
      assert.equal(calls.world[0], 2);
      assert.deepEqual(calls.world.slice(12, 15), pose.position);
    }
    for (const scale of [0, 2]) {
      pose.scale = [scale, scale, scale];
      sample();
      await frame();
      assert.equal(interactive(), scale !== 0);
    }
    if (native) assert.equal(calls.pointers.at(-1)[0], "cancel");
    assert.equal(ref.current.materialName, surface);
    assert.equal(native ? ref.current.panel : ref.current.producer, instance);
    assert.equal(calls.created, 1);
    assert.equal(calls.bindings, 1);
    assert.equal(calls.disposed, 0);
  });
}

test("a stationary Rive panel recovers when Fabric registers the view late", async (t) => {
  pose = Object.assign(new Error("Node view not registered yet"), { code: "view_not_ready" });
  const tree = await mount(t, h(ViroNativeRivePanel, {
    ...props, input: { enabled: true }, onError: error => calls.errors.push(error),
  }));
  const input = () => tree.root.findByType(ViroRivePanel).props.input;
  assert.equal(input(), undefined);
  pose = { position: [0, 1, -2], scale: [0, 0, 0] };
  await frame();
  assert.equal(input(), undefined);
  pose = { position: [0, 1, -2], scale: [1, 1, 1] };
  await frame();
  assert.deepEqual(input().panelWorld.slice(12, 15), pose.position);
  assert.equal(frames.size, 0);
  assert.equal(calls.created, 1);
});

test("a missing view stops retrying and reports the registration error once", async (t) => {
  pose = Object.assign(new Error("Node view not registered yet"), { code: "view_not_ready" });
  const errors = [];
  const tree = await mount(t, h(ViroNativeRivePanel, {
    ...props, input: { enabled: true }, onError: error => errors.push(error),
  }));
  assert.deepEqual(errors, []);
  for (let i = 0; i < 10; i++) await frame();
  assert.equal(frames.size, 0);
  assert.deepEqual(errors, [pose]);
  assert.equal(tree.root.findByType(ViroRivePanel).props.input, undefined);
});

for (const mode of ["nested", "frameless", "locked"]) {
  test(`Rive ${mode} has no extra movement handles`, async (t) => {
    const card = mode === "frameless" ? false : mode === "locked" ? { movable: false, resizable: false } : {};
    const content = h(ViroNativeRivePanel, { ...props, card });
    const tree = await mount(t, mode === "nested" ? h(SpatialPanel, null, content) : content);
    assert.equal(tree.root.findAllByType(ViroUICard).length, mode === "frameless" ? 0 : 1);
    const nodes = tree.root.findAllByType("ViroNode");
    assert.equal(nodes.filter(n => n.props.dragType === "ReportOnly").length, mode === "nested" ? 4 : 0);
    assert.equal(nodes.filter(n => n.props.dragType === "FixedDistance").length, mode === "nested" ? 1 : 0);
  });
}

// ViroCore emits local position updates only. A parent-only edit must still
// refresh each child's actual world pose without a local transform callback.
for (const nativeRive of [true, false]) {
  test(`parent-only resize and bar release update paper and Rive hit tests (nativeRive=${nativeRive})`, async (t) => {
    globalThis.__fakeNitro.classes.set("nativepanels.RivePanel", producer);
    globalThis.__fakeNitro.classes.set("nativepanels.RiveFile", file);
    const ref = createRef();
    const input = createBoardInputRouter();
    const paperHits = [];
    input.addOnPointerEventListener(event => paperHits.push(event));
    pose = { position: [0, 1, -2], scale: [1, 1, 1] };
    const tree = await mount(t, h(SpatialPanel, { width: 0.8, height: 0.5 },
      h(ViroNativeRivePanel, { ...props, ref, nativeRive, input: { enabled: true } }),
      h(QuickDrawNativeBoard, {
        nativeBoard: true, useRenderer: () => ({ kind: "ready" }),
        widthM: 0.8, heightM: 0.5, session: { input, boardWidth: 800, boardHeight: 500 },
        surface: { widthPx: 800, heightPx: 500, materialName: "paper", surfaceId: 42 },
      }),
    ));
    const nodes = () => tree.root.findAllByType("ViroNode");
    const quad = name => tree.root.findAllByType("ViroQuad").find(q => q.props.materials.includes(name));
    const corner = nodes().find(n => n.props.dragType === "ReportOnly");
    pose = { position: [0.4, 1.25, -2], scale: [2, 2, 2] };
    await act(async () => {
      corner.props.onClickState(1);
      corner.props.onDrag([1.2, 0.75, 0]);
    });
    await frame();
    assert.deepEqual(quad("paper").props.dragPlane.planePoint, pose.position);
    if (nativeRive) assert.deepEqual(quad(ref.current.materialName).props.dragPlane.planePoint, pose.position);
    else assert.equal(calls.world[0], 2);
    const bar = nodes().find(n => n.props.onClickState && n.props.onHover && n.props.position?.[1] < -0.25 && !n.props.dragType);
    pose = { position: [1, 1, -1], scale: [2, 2, 2] };
    await act(async () => {
      bar.props.onClickState(1);
      nodes().find(n => n.props.dragType === "FixedDistance").props.onDrag(pose.position);
      bar.props.onClickState(2);
    });
    await frame();
    quad("paper").props.onClickState(1, [0.6, 0.75, -1], 7);
    assert.deepEqual(paperHits.at(-1).uv, [0.25, 0.75]);
    if (nativeRive) {
      quad(ref.current.materialName).props.onClickState(1, [0.6, 0.75, -1], 7);
      assert.deepEqual(calls.pointers.at(-1).slice(0, 3), ["down", 200, 375]);
    } else assert.deepEqual(calls.world.slice(12, 15), pose.position);
    assert.equal(calls.created, 1);
    assert.equal(tree.root.findAllByType(ViroUICard).length, 1);
  });
}
