import React from "react";
import { ViroNode } from "@reactvision/react-viro";
import { SpatialPanel } from "@viro-external/ui";
import type { MovableProps, Vec3 } from "react-native-viro-mux";
import { useInsideMovablePanel } from "./MovablePanelContext";

export interface PanelLayoutProps extends MovableProps {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  resizable?: boolean;
  minWidth?: number;
  onResize?: (width: number, height: number) => void;
  children: React.ReactNode;
}

/** A nested or static layout only arranges children. A free layout uses the shared kit card. */
export function PanelLayout({
  width, height, depth = 0, position, rotation, scale, tag, movable = false,
  resizable, minWidth, onResize, pinchToScale, onMoveStart, onMove, onMoveEnd, children,
}: PanelLayoutProps & { width: number; height: number; depth?: number }) {
  const resize = resizable ?? pinchToScale ?? movable;
  const nested = useInsideMovablePanel();
  if (nested || (!movable && !resize)) {
    return <ViroNode viroTag={tag} position={position} rotation={rotation} scale={scale}>{children}</ViroNode>;
  }
  return (
    <SpatialPanel variant="transparent" width={width} height={height}
      tag={tag} position={position} rotation={rotation} scale={scale}
      showPinAction={false} showCloseAction={false}
      movable={movable} resizable={resize} minWidth={minWidth ?? Math.min(width, 0.5)}
      onResize={onResize} onMoveStart={onMoveStart} onMove={onMove} onMoveEnd={onMoveEnd}
      surfaceOffset={depth ? [0, 0, -depth] : undefined}>
      {depth ? <ViroNode position={[0, 0, depth]}>{children}</ViroNode> : children}
    </SpatialPanel>
  );
}
