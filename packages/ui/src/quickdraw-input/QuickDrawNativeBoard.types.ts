import type React from "react";
import type { Store } from "@quickdrawjs/core";
import type { Vec3 } from "@viro-external/core";
import type { HeadlessBoard } from "../quickdraw-headless/HeadlessBoard";
import type { Mat4 } from "./board-geometry";
import type { QuickDrawBoardSession } from "./QuickDrawBoardSession";

/**
 * The Viro `canvasSource` material the native renderer draws into. The host
 * creates it and keeps it alive while the board shows. Its `diffuseTexture` is
 * `{ canvasSource: surfaceId, width: widthPx, height: heightPx }` with no
 * `producer` key: the renderer draws into the Surface Viro publishes through
 * `CanvasSurfaces` (Android), and Viro 3.3.0-moyo.1 gives that Surface only to
 * untagged values. Do not build it with viro's `useCanvasPanel` or
 * `canvasTextureValue`, which tag the value `producer: "nitro"` for Nitro
 * CanvasSurfaces. Take the id from a source that cannot collide with
 * nitro-canvas-in-Vision's ids, as `allocateRiveSurfaceId` does.
 *
 * @see {@linkcode QuickDrawNativeBoardProps.surface}
 */
export interface QuickDrawBoardSurface {
  /** Id the `canvasSource` material was created with. */
  surfaceId: number;
  /** Viro material bound to that surface. */
  materialName: string;
  widthPx: number;
  heightPx: number;
}

/**
 * Options a board renderer hook receives. Matches
 * `UseWhiteboardRendererOptions` in `@viro-external/native-panels`.
 */
export interface BoardRendererHookOptions {
  store: Store;
  board?: HeadlessBoard;
  surfaceId: number;
  widthPx: number;
  heightPx: number;
  pixelRatio: number;
  cornerRadiusPx: number;
  backgroundColor: string;
  onError?: (error: Error) => void;
}

/**
 * What a board renderer hook reports. `unavailable` and `failed` show the
 * fallback board.
 */
export type BoardRendererHookStatus =
  | { kind: "unavailable" }
  | { kind: "creating" }
  | { kind: "ready"; state: string }
  | { kind: "failed"; error: Error };

/**
 * A hook that creates a native board renderer and keeps it in step with the
 * store: pass `useWhiteboardRenderer` from `@viro-external/native-panels`.
 * Injected because native-panels depends on this package. Pass the same
 * function on every render.
 */
export type UseBoardRenderer = (options: BoardRendererHookOptions) => BoardRendererHookStatus;

/**
 * Props for `QuickDrawNativeBoard`.
 */
export interface QuickDrawNativeBoardProps {
  /** Document, editor and input. Created outside React; survives remounts. */
  session: QuickDrawBoardSession;
  /**
   * Draw the paper with the native renderer. Off by default until device
   * parity with the WebView board is shown; `fallback` renders while off.
   * @default false
   */
  nativeBoard?: boolean;
  /**
   * The WebView board, shown while `nativeBoard` is off or the native renderer
   * is missing, unavailable or failed. Without it, Viro geometry draws the
   * pressure-ink strokes, and nothing else of the document.
   */
  fallback?: React.ReactNode;
  /** The native canvas renderer (Android), paired with `surface`. */
  useRenderer?: UseBoardRenderer;
  /** The canvas surface, paired with `useRenderer`. */
  surface?: QuickDrawBoardSurface;
  /**
   * Route the native Muse / MX Ink samples into the session. Turn it off in an
   * app that already passes them to `session.input.handlePenSample`.
   * @default true
   */
  spatialInput?: boolean;
  /** Paper width in metres. @default 1.2 */
  widthM?: number;
  /** Paper height in metres. @default 0.75 */
  heightM?: number;
  /** Corner radius in metres from `docs/design/system/panel-tokens.md`, used for hit testing. @default 0 */
  cornerRadiusM?: number;
  /** Paper colour, sRGB hex. @default '#FFFFFF' */
  backgroundColor?: string;
  position?: Vec3;
  /** Degrees, Viro order (X, then Y, then Z). */
  rotation?: Vec3;
  scale?: Vec3;
  /** World matrix of the node this board is mounted under. @default identity */
  parentWorld?: Mat4;
  /** Shows a grip below the paper that moves the board. Drawing never moves it. @default true */
  movable?: boolean;
  /** @deprecated The ViroUICard theme supplies the grab bar. */
  gripMaterial?: string;
  /** `false` cancels strokes and drops input. @default true */
  interactive?: boolean;
  /** Change on tracking loss, focus loss or owner change to cancel in-flight strokes. */
  inputResetKey?: unknown;
  onMoveStart?: () => void;
  onMoveEnd?: (position: Vec3) => void;
  onRendererError?: (error: Error) => void;
}
