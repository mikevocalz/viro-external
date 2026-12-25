import { pageBounds, type ShapeRecord } from "@quickdrawjs/core";
import { getInkOutline } from "../quickdraw-headless/ink-outline";

/** A stroke as `ViroGeometry` props: metres around the board's centre, facing +z. */
export interface InkMesh {
  vertices: Array<[number, number, number]>;
  normals: Array<[number, number, number]>;
  texcoords: Array<[number, number]>;
  /** One submesh, three indices a triangle, counterclockwise. */
  triangleIndices: number[][];
}

/** Points `strokeOutline` adds for one round cap, whatever the stroke's size. */
const CAP_POINTS = 7;
/** Points in the ring `strokeOutline` returns for a tap. */
const DOT_POINTS = 12;

/**
 * Triangulate a QuickDraw freehand stroke for `ViroGeometry`.
 *
 * A stroke that turns back or crosses itself has a self-crossing outline, which
 * `ViroPolygon` cannot fill. This builds the ribbon the outline was made from
 * instead: a quad between each pair of left and right points, plus a fan for
 * each cap. Overlapping triangles share one opaque colour, so they do not show.
 *
 * Shape coordinates are page units. Rotation is applied around the centre of
 * the shape's page bounds, matching QuickDraw's editor transform.
 *
 * @returns null for shapes that are not pressure ink, and for coordinates that
 * are not finite.
 */
export function inkShapeToViroMesh(
  shape: ShapeRecord,
  boardWidth: number,
  boardHeight: number,
  widthM: number,
  heightM: number,
): InkMesh | null {
  if (shape.type !== "draw" || boardWidth <= 0 || boardHeight <= 0) return null;
  const outline = getInkOutline(shape);
  if (!outline || outline.length < 6) return null;

  const bounds = pageBounds(shape);
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const cosine = Math.cos(shape.rot || 0);
  const sine = Math.sin(shape.rot || 0);
  const vertices: InkMesh["vertices"] = [];
  for (let i = 0; i + 1 < outline.length; i += 2) {
    const dx = shape.x + outline[i]! - cx;
    const dy = shape.y + outline[i + 1]! - cy;
    const px = cx + dx * cosine - dy * sine;
    const py = cy + dx * sine + dy * cosine;
    const x = (px / boardWidth - 0.5) * widthM;
    const y = (0.5 - py / boardHeight) * heightM;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    vertices.push([x, y, 0]);
  }

  const indices: number[] = [];
  const triangle = (a: number, b: number, c: number) => {
    const [ax, ay] = vertices[a]!;
    const [bx, by] = vertices[b]!;
    const [qx, qy] = vertices[c]!;
    const area = (bx - ax) * (qy - ay) - (qx - ax) * (by - ay);
    if (area > 0) indices.push(a, b, c);
    else if (area < 0) indices.push(a, c, b);
  };
  // Caps and dots are convex, so a fan from their first point fills them.
  const fan = (first: number, count: number) => {
    for (let i = 1; i + 1 < count; i++) triangle(first, first + i, first + i + 1);
  };

  const count = vertices.length;
  const spine = count / 2 - CAP_POINTS;
  if (count === DOT_POINTS) {
    fan(0, count);
  } else if (Number.isInteger(spine) && spine >= 1) {
    // The outline runs: left side, end cap, right side reversed, start cap.
    const right = (i: number) => count - CAP_POINTS - 1 - i;
    for (let i = 0; i + 1 < spine; i++) {
      triangle(i, i + 1, right(i + 1));
      triangle(i, right(i + 1), right(i));
    }
    fan(spine - 1, CAP_POINTS + 1);
    fan(right(0), CAP_POINTS + 1);
  } else {
    return null;
  }
  if (indices.length === 0) return null;

  return {
    vertices,
    normals: vertices.map(() => [0, 0, 1]),
    texcoords: vertices.map(() => [0, 0]),
    triangleIndices: [indices],
  };
}
