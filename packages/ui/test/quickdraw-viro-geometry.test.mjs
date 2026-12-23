import test from "node:test";
import assert from "node:assert/strict";
import { inkShapeToViroVertices } from "../src/quickdraw-input/quickdraw-viro-geometry.ts";

const baseShape = {
  id: "ink-1",
  typeName: "shape",
  type: "draw",
  x: 120,
  y: 80,
  rot: 0,
  z: 1,
  props: {
    pts: [0, 0, 0.35, 18, 12, 0.7, 42, 4, 0.55, 64, 24, 0.8],
    size: "m",
    color: "black",
    isPen: true,
    done: true,
  },
};

test("native Viro ink geometry maps page coordinates to centred board metres", () => {
  const vertices = inkShapeToViroVertices(baseShape, 1008, 630, 1.2, 0.75);
  assert.ok(vertices.length >= 3);
  for (const [x, y] of vertices) {
    assert.ok(Number.isFinite(x));
    assert.ok(Number.isFinite(y));
    assert.ok(Math.abs(x) <= 0.6);
    assert.ok(Math.abs(y) <= 0.375);
  }
});

test("native Viro ink geometry preserves QuickDraw shape rotation", () => {
  const flat = inkShapeToViroVertices(baseShape, 1008, 630, 1.2, 0.75);
  const rotated = inkShapeToViroVertices({ ...baseShape, rot: Math.PI / 2 }, 1008, 630, 1.2, 0.75);
  assert.equal(rotated.length, flat.length);
  assert.notDeepEqual(rotated, flat);
});

test("native Viro geometry ignores non-ink records", () => {
  assert.deepEqual(
    inkShapeToViroVertices({ ...baseShape, type: "text" }, 1008, 630, 1.2, 0.75),
    [],
  );
});
