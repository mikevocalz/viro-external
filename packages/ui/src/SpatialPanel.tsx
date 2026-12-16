import React, { useCallback, useEffect, useId, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { CardPlacementContext, CONTENT_Z, cardContentWorld, type BoardListener } from "./CardPlacementContext";
import { createPanelStore } from "./panel-store";
import {
  ViroGeometry,
  ViroNode,
  ViroUI,
  ViroUICard,
  ViroUISlot,
  ViroPolygon,
  ViroQuad,
} from "@reactvision/react-viro";
import {
  type MovableProps,
  type Vec3,
} from "@viro-external/core";
import {
  buildCurvedPanelGeometry,
  buildRoundedPanelGeometry,
} from "./geometry";
import {
  PanelHeader,
  type PanelHeaderAction,
} from "./PanelHeader";
import {
  PremiumMaterials,
  registerPremiumMaterials,
} from "./materials";
import { resolveVisualDepth } from "./visual-depth";
import {
  nearestWorldSlot, worldSlot,
  type SpatialWorkspaceSlot, type WorldSlotOptions,
} from "./world-slot";
import { useSpatialWorkspaceOrigin, type SpatialWorkspaceOrigin } from "./SpatialWorkspace";

export type SpatialPanelShape = "square" | "rounded" | "curved";
export type SpatialPanelVariant = "solid" | "glass" | "transparent";

export function useInsideSpatialPanel(): boolean {
  return React.useContext(CardPlacementContext) !== null;
}

export type SpatialPanelProps = MovableProps & {
  title?: string;
  subtitle?: string;
  shape?: SpatialPanelShape;
  /** Shortcut for shape="curved" when shape is omitted. */
  curved?: boolean;
  /** Initial left/center/right world slot. */
  snapTo?: SpatialWorkspaceSlot;
  /** Auto-snap on drag release (defaults to true when snapTo is provided). */
  snapOnRelease?: boolean;
  /** Maximum snap radius in meters (default 0.8). */
  snapDistanceM?: number;
  snapOptions?: WorldSlotOptions;
  /** Explicit alternative to the SpatialWorkspaceFrame origin. */
  worldOrigin?: SpatialWorkspaceOrigin;
  onSnap?: (slot: SpatialWorkspaceSlot) => void;
  variant?: SpatialPanelVariant;
  /** Optional pre-registered Viro material for the visible panel surface. */
  surfaceMaterial?: string;
  /** Opacity of the entire panel (including content/chrome). */
  opacity?: number;
  /** Offset the card from its authored origin (legacy migration only). */
  surfaceOffset?: Vec3;
  width?: number;
  height?: number;
  cornerRadius?: number;
  curvature?: number;
  segments?: number;
  draggable?: boolean;
  resizable?: boolean;
  minWidth?: number;
  onResize?: (width: number, height: number) => void;
  defaultPinned?: boolean;
  headerActions?: PanelHeaderAction[];
  showPinAction?: boolean;
  showCloseAction?: boolean;
  onPinnedChange?: (pinned: boolean) => void;
  onClose?: () => void;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  children?: React.ReactNode | ((size: { width: number; height: number }) => React.ReactNode);
  visualDepth?: import("./visual-depth").XRVisualDepth;
};

export function SpatialPanel({
  title,
  subtitle,
  shape,
  curved: curvedProp = false,
  snapTo,
  snapOnRelease,
  snapDistanceM = 0.8,
  snapOptions,
  worldOrigin,
  onSnap,
  variant = "solid",
  surfaceMaterial,
  opacity = 1,
  surfaceOffset,
  width: authoredWidth = 1.6,
  height: authoredHeight = 1,
  cornerRadius,
  curvature = 0.32,
  segments = 36,
  draggable = true,
  resizable,
  minWidth,
  onResize,
  defaultPinned = true,
  headerActions = [],
  showPinAction = true,
  showCloseAction = true,
  onPinnedChange,
  onClose,
  position,
  rotation,
  scale,
  children,
  visualDepth,
  movable,
  tag,
  onMoveStart,
  onMove,
  onMoveEnd,
  pinchToScale,
}: SpatialPanelProps): React.ReactElement {
  registerPremiumMaterials();
  // Every instance needs an independent Viro native tag even when several
  // panels share one workspace. An authored tag still takes precedence.
  const instanceId = useId();
  const panelTag = tag ?? `vxp-spatial-panel-${instanceId.replace(/:/g, "")}`;
  const depth = resolveVisualDepth(visualDepth);
  const resolvedShape: SpatialPanelShape = shape ?? (curvedProp ? "curved" : "rounded");
  const frameOrigin = useSpatialWorkspaceOrigin();
  const origin = worldOrigin ?? frameOrigin;
  if ((snapTo !== undefined || snapOnRelease === true) && origin === null) {
    throw new Error("SpatialPanel: snapTo/snapOnRelease requires SpatialWorkspaceFrame or worldOrigin");
  }

  // Drag-released placement overrides initial slot without fighting live head
  // tracking. Changing the authored slot / captured pose resets the override.
  const initialPlacement = origin && snapTo
    ? worldSlot(snapTo, origin.headPosition, origin.headYawDeg, snapOptions)
    : null;
  const storeRef = useRef<ReturnType<typeof createPanelStore> | null>(null);
  if (storeRef.current === null) storeRef.current = createPanelStore({ defaultPinned, position, rotation });
  const store = storeRef.current;
  const releasedPlacement = useStore(store, (state) => state.releasedPlacement);
  const pinned = useStore(store, (state) => state.pinned);
  const closed = useStore(store, (state) => state.closed);
  const setReleasedPlacement = store.getState().setReleasedPlacement;
  useEffect(() => {
    setReleasedPlacement(null);
  }, [
    setReleasedPlacement, snapTo, origin?.headPosition[0], origin?.headPosition[1], origin?.headPosition[2],
    origin?.headYawDeg, snapOptions?.distanceM, snapOptions?.sideAngleDeg,
    snapOptions?.verticalOffsetM,
  ]);
  useEffect(() => {
    store.getState().syncAuthoredPose({ position, rotation, initialPlacement });
  }, [
    store, position?.[0], position?.[1], position?.[2],
    rotation?.[0], rotation?.[1], rotation?.[2],
  ]);
  const resolvedPlacement = releasedPlacement ?? initialPlacement;

  // Drawing surfaces nested inside the card share its one move lifecycle.
  const boards = useRef(new Set<BoardListener>()).current;
  const measurements = useRef(new Set<() => void>()).current;
  const refreshSurfaces = useCallback(() => {
    for (const refresh of measurements) refresh();
  }, [measurements]);
  // Texture-only cards have no backing face to clear. Keep their authored plane.
  const contentZ = variant === "transparent" ? 0 : CONTENT_Z;
  const placedPosition = resolvedPlacement?.position ?? position;
  const placedRotation = resolvedPlacement?.rotation ?? rotation;
  const placement = useMemo(() => ({
    boards, measurements, contentWorld: cardContentWorld(placedPosition, placedRotation, scale, contentZ),
  }), [
    boards, measurements, contentZ, placedPosition?.[0], placedPosition?.[1], placedPosition?.[2],
    placedRotation?.[0], placedRotation?.[1], placedRotation?.[2], scale?.[0], scale?.[1], scale?.[2],
  ]);
  const handleMoveStart = useCallback(() => {
    for (const board of boards) board.start();
    onMoveStart?.();
  }, [boards, onMoveStart]);
  const handleMoveEnd = useCallback((worldPos: Vec3) => {
    const nearest = origin && (snapOnRelease ?? snapTo !== undefined)
      ? nearestWorldSlot(worldPos, origin.headPosition, origin.headYawDeg, snapOptions, snapDistanceM)
      : null;
    const target = nearest?.placement.position ?? worldPos;
    const turn = nearest?.placement.rotation ?? placedRotation;
    if (origin) {
      setReleasedPlacement({ position: [...target], rotation: turn ?? [0, 0, 0] }, worldPos);
    }
    if (boards.size) {
      const world = cardContentWorld(target, turn, scale, contentZ);
      for (const board of boards) board.end(target, world);
    }
    refreshSurfaces();
    onMoveEnd?.(worldPos);
    if (nearest) onSnap?.(nearest.slot);
  }, [boards, contentZ, onMoveEnd, refreshSurfaces, origin, snapOnRelease, snapTo, snapOptions, snapDistanceM,
    onSnap, placedRotation, scale, setReleasedPlacement]);

  // Let ViroUICard keep the opposite corner fixed. Only mirror its measured
  // size for geometry, the header and legacy children with fixed dimensions.
  const size = useStore(store, (s) => s.size);
  const width = size?.width ?? authoredWidth;
  const height = size?.height ?? authoredHeight;
  useEffect(() => {
    const current = store.getState().size;
    if (current && (authoredWidth !== current.width || authoredHeight !== current.height)) {
      store.setState({ size: undefined });
    }
  }, [store, authoredWidth, authoredHeight]);
  const handleResize = useCallback((w: number, h: number) => {
    store.setState({ size: { width: w, height: h } });
    onResize?.(w, h);
  }, [store, onResize]);
  const fit = Math.min(width / authoredWidth, height / authoredHeight);
  // The card moves its own carrier and offsets the face on corner drags.
  // Descendants need a world read even if their local position stays at zero.
  useEffect(refreshSurfaces, [
    refreshSurfaces, placement, width, height, fit, pinned,
    surfaceOffset?.[0], surfaceOffset?.[1], surfaceOffset?.[2],
  ]);
  const headerHeight = Math.max(0.1, height * 0.11);
  const headerY = height / 2 + headerHeight / 2 + 0.015;

  const { materials } = ViroUI.useTheme();
  // The card draws its own rounded face. Keep custom UVs for textured or glass
  // surfaces and the cylindrical mesh for curved content.
  const transparent = variant === "transparent";
  const kitFace = resolvedShape === "rounded" && !surfaceMaterial &&
    variant === "solid" && cornerRadius === undefined;
  const radius = cornerRadius ?? 0.06;
  const rounded = useMemo(
    () =>
      resolvedShape === "rounded" && !kitFace && !transparent
        ? buildRoundedPanelGeometry(
            width,
            height,
            radius,
            14
          )
        : null,
    [radius, height, kitFace, transparent, resolvedShape, width]
  );

  const curved = useMemo(
    () =>
      resolvedShape === "curved"
        ? buildCurvedPanelGeometry(
            width,
            height,
            curvature,
            segments
          )
        : null,
    [curvature, height, segments, resolvedShape, width]
  );

  if (closed) return <ViroNode />;

  const actions: PanelHeaderAction[] = [
    ...headerActions,
    ...(showPinAction
      ? [
          {
            id: "pin",
            label: pinned ? "Follow" : "Pin",
            onPress: () => {
              const next = !store.getState().pinned;
              store.setState({ pinned: next });
              onPinnedChange?.(next);
            },
          },
        ]
      : []),
    ...(showCloseAction
      ? [
          {
            id: "close",
            label: "×",
            onPress: () => {
              store.setState({ closed: true });
              onClose?.();
            },
          },
        ]
      : []),
  ];

  const mesh = curved ?? rounded;
  const panelMaterial =
    surfaceMaterial ??
    (variant === "glass" ? PremiumMaterials.panelGlass : materials.panel);

  return (
    <ViroNode viroTag={panelTag} position={placedPosition}
      rotation={placedRotation} scale={scale} opacity={opacity}>
      <ViroUICard
        position={surfaceOffset}
        width={authoredWidth}
        height={authoredHeight}
        movable={movable ?? draggable}
        resizable={resizable ?? pinchToScale ?? true}
        minWidth={minWidth}
        onResize={handleResize}
        billboard={pinned ? false : "y"}
        background={kitFace}
        onMoveStart={handleMoveStart}
        onMove={onMove}
        onMoveEnd={handleMoveEnd}
        controlledPosition={!!origin}
      >
        <ViroUISlot height={height}>
          {!transparent && depth.edge && (
            <ViroNode position={[0, 0, depth.edgeOffset]} scale={[depth.edgeScale, depth.edgeScale, 1]} ignoreEventHandling>
              {curved ? (
                <ViroGeometry vertices={curved.vertices} normals={curved.normals}
                  texcoords={curved.texcoords} triangleIndices={curved.triangleIndices}
                  materials={[PremiumMaterials.panelEdge]} ignoreEventHandling />
              ) : (
                <PanelOutline width={width} height={height} radius={resolvedShape === "square" ? 0 : radius}
                  material={PremiumMaterials.panelEdge} decorative />
              )}
            </ViroNode>
          )}
          {kitFace || transparent ? null : mesh ? (
            <ViroGeometry vertices={mesh.vertices} normals={mesh.normals}
              texcoords={mesh.texcoords} triangleIndices={mesh.triangleIndices}
              materials={[panelMaterial]} />
          ) : surfaceMaterial ? (
            <ViroQuad width={width} height={height} materials={[surfaceMaterial]} />
          ) : (
            <PanelOutline width={width} height={height} radius={0} material={panelMaterial} />
          )}

          {children ? (
            <ViroNode position={[0, 0, contentZ]} scale={typeof children === "function" ? undefined : [fit, fit, fit]}>
              <CardPlacementContext.Provider value={placement}>
                {typeof children === "function" ? children({ width, height }) : children}
              </CardPlacementContext.Provider>
            </ViroNode>
          ) : null}

          {(title || subtitle || actions.length > 0) ? (
            <PanelHeader
              width={width}
              height={headerHeight}
              title={title}
              subtitle={subtitle}
              actions={actions}
              curvature={resolvedShape === "curved" ? curvature : 0}
              segments={segments}
              position={[0, headerY, 0.008]}
            />
          ) : null}
        </ViroUISlot>
      </ViroUICard>
    </ViroNode>
  );
}

// Avoid repeated vertices on square corners.
function PanelOutline({ width, height, radius, material, decorative = false }: {
  width: number; height: number; radius: number; material: string; decorative?: boolean;
}) {
  const x = width / 2;
  const y = height / 2;
  const points: [number, number][] = radius > 0
    ? ViroUI.roundedRect(width, height, radius)
    : [[x, y], [-x, y], [-x, -y], [x, -y]];
  return <ViroPolygon vertices={points} holes={[]} highAccuracyEvents
    materials={[material]} ignoreEventHandling={decorative} shadowCastingBitMask={0} />;
}
