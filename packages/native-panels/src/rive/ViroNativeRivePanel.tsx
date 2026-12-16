import * as React from "react";
import {
  SpatialPanel, useInsideSpatialPanel, createBoardInputRouter, isUsablePanelWorld, useBoardPaperInput,
  type BoardSurfaceGeometry, type Mat4,
} from "@viro-external/ui";
import { useRivePanelWorld } from "./useRivePanelWorld";
import { AppState } from "react-native";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { ViroMaterials, ViroNode, ViroQuad, ViroRivePanel, type ViroRivePanelHandle } from "@reactvision/react-viro";
import type { RivePanel } from "../specs/RivePanel.nitro";
import { allocateRiveSurfaceId } from "./allocateRiveSurfaceId";
import { createRiveBindingWriter } from "./createRiveBindingWriter";
import { createRivePanelPointerSink } from "./createRivePanelPointerSink";
import { mountNativeRivePanel } from "./mountNativeRivePanel";
import type { NativeRivePanelHandle } from "./NativeRivePanelHandle";
import type { NativeRiveRuntime } from "./NativeRiveRuntime";
import { resolveNativeRive } from "./resolveNativeRive";
import type { ViroNativeRivePanelProps } from "./ViroNativeRivePanelProps";

type Vec3 = [number, number, number];
const LOCAL: Vec3 = [0, 0, 0];
const DEFAULT_POSITION: Vec3 = [0, 1.45, -2];

/**
 * `ViroRivePanel` with an opt-in native route. With `nativeRive` false (the
 * default), without `source`, or where the native producer is unavailable,
 * it renders `ViroRivePanel` with the same props. With `nativeRive` true on
 * Android arm64-v8a it draws through ViroCore's `VRORivePanel` into a
 * `canvasSource` material with premultiplied alpha and rounded corners.
 *
 * @example
 * ```tsx
 * <ViroNativeRivePanel nativeRive source={{ rivBytes, artboard: "BoardChrome", stateMachine: "BoardChrome" }}
 *   width={0.6} height={0.375} resolution={{ width: 2496, height: 1560 }} cornerRadius={0.021}
 *   bindings={{ tool: 2, canUndo: true }} onError={report} />
 * ```
 */
export const ViroNativeRivePanel = React.forwardRef<
  ViroRivePanelHandle | NativeRivePanelHandle,
  ViroNativeRivePanelProps
>(function ViroNativeRivePanel(props, ref) {
  // Inline JSX source objects often change identity when a parent mirrors
  // onResize. Only a change to the actual file or playback options reloads it.
  const source = React.useMemo(() => props.source, [
    props.source?.rivBytes, props.source?.artboard, props.source?.stateMachine, props.source?.fit,
  ]);
  const stableProps = props.source && source ? { ...props, source } : props;
  const {
    card = {}, onPanelWorldChange, nativeRive = false, maxFrameRateHz,
    onNativePanelReady, onNativeStateChange, position, rotation, input, ...surface
  } = stableProps;
  const nested = useInsideSpatialPanel();
  const standalone = !nested && card !== false;
  const rive = React.useMemo(
    () => (nativeRive && source !== undefined ? resolveNativeRive() : undefined),
    [nativeRive, source],
  );
  // Preserve the physical canvas size when the app echoes the latest card
  // dimensions. SpatialPanel scales the existing texture and keeps its aspect.
  const resize = React.useRef<{
    width: number; height: number; canvasWidth: number; canvasHeight: number;
  } | null>(null);
  const last = resize.current;
  const mirrored = standalone && last && last.width === props.width && last.height === props.height;
  const width = mirrored ? last.canvasWidth : props.width;
  const height = mirrored ? last.canvasHeight : props.height;
  React.useEffect(() => {
    if (!mirrored) resize.current = null;
  }, [props.width, props.height, standalone]);
  const trackInput = !!input && (card !== false || !input.panelWorld);
  const { node, refresh, world } = useRivePanelWorld(
    trackInput || !!onPanelWorldChange, onPanelWorldChange, props.onError,
  );
  // Apply the authored transform once. Neither the pixel dimensions nor the
  // producer's resource identity changes during a corner drag.
  const panelWorld = trackInput && world !== undefined ? world : input?.panelWorld;
  const resolvedInput = input && isUsablePanelWorld(panelWorld) ? { ...input, panelWorld } : undefined;
  const localPosition = standalone ? LOCAL : position ?? (nested ? LOCAL : DEFAULT_POSITION);
  const content = (
    <ViroNode ref={node} position={localPosition} rotation={standalone ? undefined : rotation}
      onTransformUpdate={refresh}>
      {rive ? (
        <NativeRivePanelBody ref={ref as React.Ref<NativeRivePanelHandle>} rive={rive} props={{ ...stableProps, width, height }}
          world={resolvedInput?.panelWorld} />
      ) : (
        <ViroRivePanel ref={ref as React.Ref<ViroRivePanelHandle>} {...surface}
          position={LOCAL} width={width} height={height} input={resolvedInput} />
      )}
    </ViroNode>
  );
  if (!standalone) return content;
  return (
    <SpatialPanel showPinAction={false} showCloseAction={false} {...card}
      variant="transparent" width={width} height={height}
      position={position ?? DEFAULT_POSITION} rotation={rotation}
      minWidth={card.minWidth ?? Math.min(width, 0.5)}
      onResize={(w, h) => {
        resize.current = { width: w, height: h, canvasWidth: width, canvasHeight: height };
        refresh?.();
        card.onResize?.(w, h);
      }}
      onMoveEnd={(point) => {
        refresh?.();
        card.onMoveEnd?.(point);
      }}>
      {content}
    </SpatialPanel>
  );
});

type PanelState = { panel: RivePanel | null; materialReady: boolean };

const NativeRivePanelBody = React.forwardRef<
  NativeRivePanelHandle,
  { rive: NativeRiveRuntime; props: ViroNativeRivePanelProps; world?: Mat4 }
>(function NativeRivePanelBody({ rive, props, world }, ref) {
  const {
    source,
    width,
    height,
    resolution = { width: 1024, height: 1024 },
    cornerRadius = 0,
    lightingModel = "Constant",
    fallbackColor = "#ffffff",
    materialName: materialOverride,
    blendMode,
    maxFrameRateHz = 72,
    autoTick,
    bindings,
  } = props;
  const store = React.useMemo(() => createStore<PanelState>(() => ({ panel: null, materialReady: false })), []);
  const panel = useStore(store, (s) => s.panel);
  const materialReady = useStore(store, (s) => s.materialReady);
  const latest = React.useRef(props);
  latest.current = props;
  const writer = React.useMemo(() => createRiveBindingWriter(), []);
  const surfaceId = React.useMemo(() => allocateRiveSurfaceId(), [source, resolution.width, resolution.height]);
  const materialName = materialOverride ?? `viroNativeRivePanel_${surfaceId}`;

  const report = React.useCallback((error: Error) => latest.current.onError?.(error), []);

  const pushBindings = React.useCallback(
    (target: RivePanel) => {
      const { update, unsupportedPaths } = writer.diff(latest.current.bindings);
      for (const path of unsupportedPaths) {
        report(new Error(`Rive binding '${path}': enum and color values are not supported on the native route yet`));
      }
      if (update === undefined) return;
      try {
        target.viewModelInstance.applyUpdate(update);
      } catch (error) {
        report(error instanceof Error ? error : new Error(String(error)));
      }
    },
    [writer, report],
  );

  React.useEffect(() => {
    if (source === undefined) return undefined;
    if (blendMode !== undefined && blendMode !== "PremultiplyAlpha" && blendMode !== "None") {
      report(new Error(`blendMode '${blendMode}' does not fit the native route's premultiplied output; using PremultiplyAlpha`));
    }
    let foreground = AppState.currentState !== "background" && AppState.currentState !== "inactive";
    let current: RivePanel | null = null;
    const syncActive = () => {
      if (current === null) return;
      try {
        current.setActive(foreground && latest.current.autoTick !== false);
      } catch (error) {
        report(error instanceof Error ? error : new Error(String(error)));
      }
    };
    const appState = AppState.addEventListener("change", (value) => {
      foreground = value === "active";
      syncActive();
    });
    writer.reset();
    const mount = mountNativeRivePanel({
      rive,
      materials: ViroMaterials,
      rivBytes: source.rivBytes,
      artboardName: source.artboard,
      stateMachineName: source.stateMachine,
      fit: source.fit ?? "contain",
      surfaceId,
      materialName,
      widthPx: resolution.width,
      heightPx: resolution.height,
      widthM: width,
      heightM: height,
      cornerRadiusM: cornerRadius,
      lightingModel,
      fallbackColor,
      blendMode: blendMode === "None" ? "None" : "PremultiplyAlpha",
      maxFrameRateHz,
      onPanel: (created) => {
        current = created;
        store.setState({ panel: created });
        pushBindings(created);
        syncActive();
        latest.current.onNativePanelReady?.(created);
        latest.current.onReady?.();
      },
      onState: (state, detail) => latest.current.onNativeStateChange?.(state, detail),
      onError: report,
    });
    store.setState({ materialReady: true });
    return () => {
      appState.remove();
      current = null;
      store.setState({ panel: null, materialReady: false });
      mount.dispose();
    };
  }, [rive, source, surfaceId, materialName, resolution.width, resolution.height, width, height, cornerRadius,
    lightingModel, fallbackColor, blendMode, maxFrameRateHz, store, writer, pushBindings, report]);

  React.useEffect(() => {
    if (panel !== null) pushBindings(panel);
  }, [panel, bindings, pushBindings]);

  React.useEffect(() => {
    if (panel === null) return;
    try {
      panel.setActive(AppState.currentState === "active" && autoTick !== false);
    } catch (error) {
      report(error instanceof Error ? error : new Error(String(error)));
    }
  }, [panel, autoTick, report]);

  const sink = React.useMemo(() => panel === null ? undefined : createRivePanelPointerSink(panel, {
    widthPx: resolution.width, heightPx: resolution.height,
  }), [panel, resolution.width, resolution.height]);
  const dispatchPointer = React.useCallback<NativeRivePanelHandle["dispatchPointer"]>((event) => {
    try {
      sink?.(event);
    } catch (error) {
      report(error instanceof Error ? error : new Error(String(error)));
    }
  }, [sink, report]);

  React.useImperativeHandle(ref, () => ({
    native: true as const, panel, surfaceId, materialName, dispatchPointer,
  }), [panel, surfaceId, materialName, dispatchPointer]);

  if (!materialReady) return null;
  if (props.input && world && panel) {
    return <InteractiveRiveSurface width={width} height={height} materialName={materialName}
      widthPx={resolution.width} heightPx={resolution.height} cornerRadius={cornerRadius}
      world={world} dispatchPointer={dispatchPointer} enabled={props.input.enabled !== false}
      resetKey={props.input.resetKey} />;
  }
  return <ViroQuad width={width} height={height} materials={[materialName]} highAccuracyEvents />;
});

function InteractiveRiveSurface({
  width, height, widthPx, heightPx, materialName, cornerRadius, world, enabled, resetKey, dispatchPointer,
}: {
  width: number; height: number; widthPx: number; heightPx: number; materialName: string;
  cornerRadius: number; world: Mat4; enabled: boolean; resetKey?: unknown;
  dispatchPointer: NativeRivePanelHandle["dispatchPointer"];
}) {
  const router = React.useMemo(() => createBoardInputRouter(), []);
  const geometry = React.useMemo<BoardSurfaceGeometry>(() => ({
    widthM: width, heightM: height, widthPx, heightPx, cornerRadiusM: cornerRadius,
    // ViroCore maps panel pixels into the artboard for contain, cover or fill.
    // Applying fit here again would offset clicks on non-square textures.
    boardWidth: widthPx, boardHeight: heightPx, fit: "fill",
  }), [width, height, widthPx, heightPx, cornerRadius]);
  const handlers = useBoardPaperInput(router, { boardWorld: world, geometry, isEnabled: enabled, resetKey });
  React.useEffect(() => {
    const sub = router.addOnPointerEventListener(dispatchPointer);
    return () => sub.remove();
  }, [router, dispatchPointer]);
  return <ViroQuad width={width} height={height} materials={[materialName]}
    highAccuracyEvents onClickState={handlers.onClickState} onDrag={handlers.onDrag}
    onHover={handlers.onHover} dragPlane={handlers.dragPlane}
    dragType={handlers.dragType} dragTransform={handlers.dragTransform} />;
}
