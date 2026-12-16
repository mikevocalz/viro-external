import { createContext } from "react";
import type { Vec3 } from "@viro-external/core";
import { composeNodeWorld, type Mat4 } from "./quickdraw-input/board-geometry";

export const CONTENT_Z = 0.012;
export type BoardListener = { start(): void; end(position: Vec3, contentWorld: Mat4): void };
/** Nested paper shares the card's placement and never mounts a second bar. */
export const CardPlacementContext = createContext<{
  boards: Set<BoardListener>;
  measurements: Set<() => void>;
  contentWorld: Mat4;
} | null>(null);

export function cardContentWorld(position?: Vec3, rotation?: Vec3, scale?: Vec3, contentZ = CONTENT_Z): Mat4 {
  return composeNodeWorld({ position: [0, 0, contentZ] }, composeNodeWorld({ position, rotation, scale }));
}
