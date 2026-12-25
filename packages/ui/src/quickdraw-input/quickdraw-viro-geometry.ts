import { pageBounds, type ShapeRecord } from "@quickdrawjs/core";
import { getInkOutline } from "../quickdraw-headless/ink-outline";

/**
 * Convert a QuickDraw freehand outline into Viro's local 2D polygon space.
 * Shape coordinates are page units; Viro vertices are metres around the
 * centre of the board. Rotation is applied around the shape's page-bounds
 * centre, matching QuickDraw's editor transform.
 */
export function inkShapeToViroVertices(
  shape: ShapeRecord,
  boardWidth: number,
  boardHeight: number,
  widthM: number,
  heightM: number,
): Array<[number, number]> {
  if (shape.type !== "draw" || boardWidth <= 0 || boardHeight <= 0) return [];
  const outline = getInkOutline(shape);
  if (!outline || outline.length < 6) return [];

  const bounds = pageBounds(shape);
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const angle = shape.rot || 0;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const vertices: Array<[number, number]> = [];

  for (let i = 0; i + 1 < outline.length; i += 2) {
    let px = shape.x + outline[i]!;
    let py = shape.y + outline[i + 1]!;
    if (angle) {
      const dx = px - cx;
      const dy = py - cy;
      px = cx + dx * cosine - dy * sine;
      py = cy + dx * sine + dy * cosine;
    }
    const x = (px / boardWidth - 0.5) * widthM;
    const y = (0.5 - py / boardHeight) * heightM;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
    vertices.push([x, y]);
  }
  return vertices.length >= 3 ? vertices : [];
}
