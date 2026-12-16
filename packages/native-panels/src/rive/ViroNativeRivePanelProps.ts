import type { Mat4, SpatialPanelProps } from "@viro-external/ui";
import type { ViroRivePanelProps } from "@reactvision/react-viro";
import type { ViroNativeRivePanel } from "./ViroNativeRivePanel";
import type { RivePanel } from "../specs/RivePanel.nitro";
import type { RivePanelState } from "../specs/RivePanelState";

/**
 * Props of {@linkcode ViroNativeRivePanel}: every `ViroRivePanel` prop, plus
 * the switch to ViroCore's native Rive producer.
 */
export type ViroNativeRivePanelProps = ViroRivePanelProps & {
  /**
   * Standalone panels use ViroUI's bottom bar and four corner handles.
   * Set false for a raw surface in an externally managed scene. Inside
   * SpatialPanel the parent already owns the handles and these options.
   */
  card?: false | Pick<SpatialPanelProps,
    "title" | "subtitle" | "showPinAction" | "showCloseAction" | "headerActions" |
    "onClose" | "onPinnedChange" | "defaultPinned" | "movable" | "resizable" |
    "onMoveStart" | "onMove" | "onMoveEnd" | "onResize" | "minWidth" | "tag" |
    "snapTo" | "snapOnRelease" | "snapDistanceM" | "snapOptions" | "worldOrigin" | "onSnap"
  >;
  /** The rendered artboard transform for an external pen or ray input router. */
  onPanelWorldChange?: (world: Mat4) => void;
  /**
   * Draw with ViroCore's `VRORivePanel` (ADR 0001 route B1) instead of
   * `ViroRivePanel`'s nitro-canvas-in-Vision runtime. Default false.
   *
   * Takes effect only with `source` and where
   * {@linkcode RivePanel.isAvailable} is true (Android arm64-v8a); otherwise
   * `ViroRivePanel` renders, unchanged. Rollback is setting it back to false.
   *
   * Supply `input` to route scene hits automatically or use the handle's
   * `dispatchPointer` for an external router. `onRuntimeReady` is not
   * called (use `onNativePanelReady`), and `enum` and `color` bindings are
   * reported through `onError` and skipped.
   */
  nativeRive?: boolean;
  /**
   * Upper bound on frames per second while the state machine animates, on
   * the native route. A settled state machine draws nothing. Default 72.
   */
  maxFrameRateHz?: number;
  /** Native route: the {@linkcode RivePanel} exists and its file is queued. */
  onNativePanelReady?: (panel: RivePanel) => void;
  /** Native route: state changes, and failures reported with a detail message. */
  onNativeStateChange?: (state: RivePanelState, detail: string) => void;
};
