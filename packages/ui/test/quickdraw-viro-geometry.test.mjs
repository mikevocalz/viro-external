import test from "node:test";
import assert from "node:assert/strict";
import { getInkOutline } from "../src/quickdraw-headless/ink-outline.ts";
import { inkShapeToViroMesh } from "../src/quickdraw-input/quickdraw-viro-geometry.ts";

const ink = (pts, props = {}, shape = {}) => ({
  id: "ink-1", typeName: "shape", type: "draw", x: 120, y: 80, rot: 0, z: 1,
  props: { pts, size: "m", color: "black", isPen: true, done: true, ...props }, ...shape,
});
const baseShape = ink([0, 0, 0.35, 18, 12, 0.7, 42, 4, 0.55, 64, 24, 0.8]);
// One metre per page unit, so mesh and outline coordinates compare directly.
const mesh = (shape, size = 1000) => inkShapeToViroMesh(shape, size, size, size, size);

const path = (n, at) => Array.from({ length: n }, (_, i) => [...at(i / (n - 1)), 0.3 + 0.5 * Math.abs(Math.sin(i))]).flat();
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const STROKES = {
  tap: [10, 10, 0.5],
  two: [0, 0, 0.6, 30, 10, 0.6],
  line: path(20, (t) => [t * 200, t * 60]),
  wave: path(60, (t) => [t * 300, 60 * Math.sin(t * 12)]),
  loop: path(60, (t) => [100 * Math.cos(t * 9), 80 * Math.sin(t * 9)]),
  eight: path(60, (t) => [100 * Math.sin(t * 6.283), 60 * Math.sin(t * 12.566)]),
  zigzag: path(40, (t) => [t * 200, (Math.floor(t * 39) % 2) * 40]),
  back: path(30, (t) => [t < 0.5 ? t * 200 : (1 - t) * 200, t * 6]),
  ...Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`random ${k}`, (() => {
    let x = 0, y = 0, angle = 0;
    return Array.from({ length: 50 }, () => {
      angle += (random() - 0.5) * 2.4; x += Math.cos(angle) * 9; y += Math.sin(angle) * 9;
      return [x, y, 0.2 + random() * 0.7];
    }).flat();
  })()])),
};

/** Nonzero winding, the rule the web board fills ink with. */
function insideOutline(outline, x, y) {
  let winding = 0;
  for (let i = 0; i < outline.length; i += 2) {
    const j = (i + 2) % outline.length;
    const [ax, ay, bx, by] = [outline[i], outline[i + 1], outline[j], outline[j + 1]];
    const side = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
    if (ay <= y && by > y && side > 0) winding++;
    else if (ay > y && by <= y && side < 0) winding--;
  }
  return winding !== 0;
}
function insideMesh({ vertices, triangleIndices: [ids] }, x, y) {
  for (let i = 0; i < ids.length; i += 3) {
    const [a, b, c] = [vertices[ids[i]], vertices[ids[i + 1]], vertices[ids[i + 2]]];
    const side = (p, q) => (q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1]);
    if (side(a, b) >= 0 && side(b, c) >= 0 && side(c, a) >= 0) return true;
  }
  return false;
}

test("ink meshes cover what the web board fills, also when a stroke crosses itself", () => {
  for (const [name, pts] of Object.entries(STROKES)) {
    const shape = ink(pts);
    const outline = getInkOutline(shape);
    const result = mesh(shape);
    assert.ok(result, name);
    // Mesh coordinates are centred with y up; undo that for the comparison.
    const xs = outline.filter((_, i) => i % 2 === 0), ys = outline.filter((_, i) => i % 2 === 1);
    let filled = 0, missing = 0, extra = 0;
    for (let y = Math.min(...ys) - 1.03; y < Math.max(...ys) + 1; y += 0.71) {
      for (let x = Math.min(...xs) - 1.03; x < Math.max(...xs) + 1; x += 0.71) {
        const want = insideOutline(outline, x, y);
        const got = insideMesh(result, x + shape.x - 500, 500 - y - shape.y);
        if (want) filled++;
        if (want && !got) missing++;
        if (got && !want) extra++;
      }
    }
    assert.ok(missing / filled < 0.02, `${name}: ${missing} of ${filled} samples missing`);
    assert.ok(extra / filled < 0.06, `${name}: ${extra} extra samples for ${filled}`);
  }
});

test("ink meshes are centred board metres with usable indices", () => {
  const { vertices, normals, texcoords, triangleIndices } = inkShapeToViroMesh(baseShape, 1008, 630, 1.2, 0.75);
  assert.equal(normals.length, vertices.length);
  assert.equal(texcoords.length, vertices.length);
  assert.equal(triangleIndices.length, 1);
  assert.equal(triangleIndices[0].length % 3, 0);
  for (const index of triangleIndices[0]) assert.ok(index >= 0 && index < vertices.length);
  for (const [x, y, z] of vertices) {
    assert.ok(Math.abs(x) <= 0.6 && Math.abs(y) <= 0.375);
    assert.equal(z, 0);
  }
});

test("a quarter turn rotates the ink around the shape's own centre", () => {
  const size = ({ vertices }) => [0, 1].map((k) => Math.max(...vertices.map((v) => v[k])) - Math.min(...vertices.map((v) => v[k])));
  const [w, h] = size(mesh(baseShape));
  const [rw, rh] = size(mesh({ ...baseShape, rot: Math.PI / 2 }));
  assert.ok(Math.abs(w - rh) < 1e-6 && Math.abs(h - rw) < 1e-6);
});

test("records that are not pressure ink have no mesh", () => {
  assert.equal(mesh({ ...baseShape, type: "text" }), null);
  assert.equal(mesh(ink(baseShape.props.pts, { dash: "dashed" })), null);
});
