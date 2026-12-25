import React, { useEffect, useMemo, useRef } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { ViroMaterials, ViroNode, ViroPolygon, ViroQuad, ViroUI, ViroUICard } from "@reactvision/react-viro";
import { themeOf } from "@quickdrawjs/core";
import type { StoreApi } from "zustand/vanilla";
import type { BoardSurfaceGeometry } from "./board-geometry";
import type { QuickDrawBoardSession } from "./QuickDrawBoardSession";
import type { QuickDrawBoardSurface, QuickDrawNativeBoardProps, UseBoardRenderer } from "./QuickDrawNativeBoard.types";
import { inkShapeToViroVertices } from "./quickdraw-viro-geometry";
import { SpatialPenInput } from "../MusePenInput";
import { useBoardPaperInput } from "./useBoardPaperInput";
import { useMovableBoardPose } from "./useMovableBoardPose";

const registeredMaterials = new Set<string>();

function flatMaterial(prefix: string, color: string): string {
  const name = prefix + "_" + color.replace(/[^a-zA-Z0-9]/g, "_");
  if (!registeredMaterials.has(name)) {
    ViroMaterials.createMaterials({ [name]: ViroUI.flat(color) });
    registeredMaterials.add(name);
  }
  return name;
}

type RevisionState = { revision: number; bump: () => void };

/**
 * The QuickDraw board as native Viro scene content. On Android the injected
 * native renderer draws the full document into a canvasSource material. On
 * platforms without that texture renderer, Viro polygon geometry renders
 * pressure-ink strokes directly; native mode never falls back to a WebView.
 * Muse and MX Ink reach the same session input router through SpatialPenInput.
 *
 * With nativeBoard off (the default), the optional fallback is rendered.
 * The Store and its history live in the session, so remounting, resizing or
 * replacing the surface never loses the document.
 *
 * The paper quad uses `dragTransform="none"`, so drawing never moves the
 * board; a separate grip below the paper does, and a grip drag cancels every
 * stroke first. Paper stays white by default because QuickDraw's default ink
 * is black; callers may supply an explicit backgroundColor with a coordinated
 * ink palette when they want a themed paper surface.
 */
export function QuickDrawNativeBoard(props: QuickDrawNativeBoardProps): React.ReactElement {
  const { nativeBoard = false, fallback, useRenderer, surface, interactive = true, spatialInput = true, session } = props;
  if (!nativeBoard) return <>{fallback ?? null}</>;
  const board = useRenderer && surface
    ? <NativeBoardBody {...props} useRenderer={useRenderer} surface={surface} />
    : <GeometryBoardScene {...props} />;
  return (
    <>
      {spatialInput && interactive ? (
        <SpatialPenInput
          enabled
          onSample={(sample) => {
            if (!session.isDisposed) session.input.handlePenSample(sample);
          }}
        />
      ) : null}
      {board}
    </>
  );
}

type BodyProps = QuickDrawNativeBoardProps & { useRenderer: UseBoardRenderer; surface: QuickDrawBoardSurface };

function NativeBoardBody(props: BodyProps): React.ReactElement {
  const {
    session,
    useRenderer,
    surface,
    widthM = 1.2,
    heightM = 0.75,
    cornerRadiusM = 0,
    backgroundColor = "#FFFFFF",
    interactive = true,
  } = props;
  assertLiveSession(session);
  const onErrorRef = useRef(props.onRendererError);
  onErrorRef.current = props.onRendererError;

  const status = useRenderer({
    store: session.store,
    board: session.board,
    surfaceId: surface.surfaceId,
    widthPx: surface.widthPx,
    heightPx: surface.heightPx,
    pixelRatio: surface.widthPx / session.boardWidth,
    // Corners come from the shared coverage function at the consumer (ADR 0001, corner ownership).
    cornerRadiusPx: 0,
    backgroundColor,
    onError: (error) => onErrorRef.current?.(error),
  });

  if (status.kind !== "ready") return <GeometryBoardScene {...props} />;
  return (
    <BoardScene
      {...props}
      surface={surface}
      widthM={widthM}
      heightM={heightM}
      cornerRadiusM={cornerRadiusM}
      interactive={interactive && status.kind === "ready"}
    />
  );
}

type SceneProps = BodyProps & { widthM: number; heightM: number; cornerRadiusM: number; interactive: boolean };

function BoardScene(props: SceneProps): React.ReactElement {
  const { session, surface, widthM, heightM, cornerRadiusM, interactive, movable = true } = props;
  const pose = useMovableBoardPose({
    router: session.input,
    position: props.position,
    rotation: props.rotation,
    scale: props.scale,
    parentWorld: props.parentWorld,
    onMoveStart: props.onMoveStart,
    onMoveEnd: props.onMoveEnd,
  });
  const geometry = useMemo<BoardSurfaceGeometry>(
    () => ({
      widthM,
      heightM,
      widthPx: surface.widthPx,
      heightPx: surface.heightPx,
      boardWidth: session.boardWidth,
      boardHeight: session.boardHeight,
      cornerRadiusM,
    }),
    [widthM, heightM, surface.widthPx, surface.heightPx, session.boardWidth, session.boardHeight, cornerRadiusM],
  );
  const paperInput = useBoardPaperInput(session.input, {
    geometry,
    boardWorld: pose.boardWorld,
    isEnabled: interactive && pose.tracking,
    resetKey: props.inputResetKey,
  });

  const paper = <ViroQuad width={widthM} height={heightM} materials={[surface.materialName]} {...paperInput} />;
  return (
    <ViroNode ref={pose.node} onTransformUpdate={pose.refresh} position={pose.position} rotation={props.rotation} scale={props.scale}>
      {pose.nested ? paper : (
        <ViroUICard width={widthM} height={heightM} background={false} billboard={false}
          movable={movable} resizable={false} controlledPosition
          onMoveStart={pose.onMoveStart} onMoveEnd={pose.onMoveEnd}>
          {paper}
        </ViroUICard>
      )}
    </ViroNode>
  );
}


function GeometryBoardScene(props: QuickDrawNativeBoardProps): React.ReactElement {
  const {
    session,
    widthM = 1.2,
    heightM = 0.75,
    cornerRadiusM = 0,
    backgroundColor = "#FFFFFF",
    interactive = true,
    movable = true,
  } = props;
  assertLiveSession(session);

  const revisionStoreRef = useRef<StoreApi<RevisionState> | null>(null);
  if (revisionStoreRef.current === null) {
    revisionStoreRef.current = createStore<RevisionState>((set) => ({
      revision: 0,
      bump: () => set((state) => ({ revision: state.revision + 1 })),
    }));
  }
  const revisionStore = revisionStoreRef.current;
  const revision = useStore(revisionStore, (state) => state.revision);

  useEffect(() => session.store.listen(() => revisionStore.getState().bump()), [session.store, revisionStore]);

  const paperMaterial = flatMaterial("quickDrawPaper", backgroundColor);
  const theme = themeOf("light");
  const polygons = useMemo(() => session.store.shapes()
    .filter((shape) => shape.type === "draw")
    .sort((a, b) => a.z - b.z)
    .map((shape) => {
      const colorId = String(shape.props.color ?? "black") as keyof typeof theme.colors;
      const color = theme.colors[colorId]?.stroke ?? theme.colors.black.stroke;
      return {
        id: shape.id,
        vertices: inkShapeToViroVertices(shape, session.boardWidth, session.boardHeight, widthM, heightM),
        material: flatMaterial("quickDrawInk", color),
        z: shape.z,
      };
    })
    .filter((shape) => shape.vertices.length >= 3),
  [session.store, session.boardWidth, session.boardHeight, widthM, heightM, revision]);

  const pose = useMovableBoardPose({
    router: session.input,
    position: props.position,
    rotation: props.rotation,
    scale: props.scale,
    parentWorld: props.parentWorld,
    onMoveStart: props.onMoveStart,
    onMoveEnd: props.onMoveEnd,
  });
  const geometry = useMemo<BoardSurfaceGeometry>(() => ({
    widthM,
    heightM,
    widthPx: session.boardWidth,
    heightPx: session.boardHeight,
    boardWidth: session.boardWidth,
    boardHeight: session.boardHeight,
    cornerRadiusM,
  }), [widthM, heightM, session.boardWidth, session.boardHeight, cornerRadiusM]);
  const paperInput = useBoardPaperInput(session.input, {
    geometry,
    boardWorld: pose.boardWorld,
    isEnabled: interactive && pose.tracking,
    resetKey: props.inputResetKey,
  });

  const paper = (
    <>
      <ViroQuad width={widthM} height={heightM} materials={[paperMaterial]} {...paperInput} />
      {polygons.map((shape) => (
        <ViroPolygon
          key={shape.id}
          vertices={shape.vertices}
          holes={[]}
          materials={[shape.material]}
          position={[0, 0, 0.001 + Math.max(0, shape.z) * 0.000001]}
        />
      ))}
    </>
  );

  return (
    <ViroNode ref={pose.node} onTransformUpdate={pose.refresh} position={pose.position} rotation={props.rotation} scale={props.scale}>
      {pose.nested ? paper : (
        <ViroUICard width={widthM} height={heightM} background={false} billboard={false}
          movable={movable} resizable={false} controlledPosition
          onMoveStart={pose.onMoveStart} onMoveEnd={pose.onMoveEnd}>
          {paper}
        </ViroUICard>
      )}
    </ViroNode>
  );
}

function assertLiveSession(session: QuickDrawBoardSession): void {
  if (session.isDisposed) throw new Error(`QuickDrawNativeBoard: session ${session.id} is disposed`);
}
