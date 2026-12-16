import React from "react";
import { SpatialPanel } from "@viro-external/ui";
import type { MovableProps, Vec3 } from "react-native-viro-mux";
import { MovablePanelContext } from "./MovablePanelContext";
import { PlanePanel, type PlanePanelProps } from "./PlanePanel";

export interface TouchHolographicMenuProps extends MovableProps {
  resizable?: boolean;
  minWidth?: number;
  onResize?: (width: number, height: number) => void;
  /** Grid layout for the buttons. */
  columns?: PlanePanelProps["columns"];
  rows?: PlanePanelProps["rows"];
  margin?: PlanePanelProps["margin"];
  cellWidth?: PlanePanelProps["cellWidth"];
  cellHeight?: PlanePanelProps["cellHeight"];
  /** Backplate size in meters. Defaults from cell × grid + padding. */
  backplateWidth?: number;
  backplateHeight?: number;
  backplatePadding?: number;
  /** Title shown in the header. */
  title?: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  children: React.ReactNode;
}

/**
 * MRTK-style near menu: glass backplate hosting a PlanePanel grid of buttons,
 * with a shared ViroUI card and its grab bar. Per the container
 * rule, child buttons inside this menu never drag loose — MovablePanelContext
 * disables their own `movable`.
 */
export function TouchHolographicMenu(props: TouchHolographicMenuProps): React.ReactElement {
  const {
    columns = 3,
    rows = 2,
    margin = 0.04,
    cellWidth = 0.18,
    cellHeight = 0.18,
    backplatePadding = 0.04,
    title,
    position,
    rotation,
    scale,
    movable,
    onMoveStart,
    onMove,
    onMoveEnd,
    resizable,
    minWidth,
    onResize,
    pinchToScale,
    children,
  } = props;

  const gridWidth = columns * cellWidth + (columns - 1) * margin;
  const gridHeight = rows * cellHeight + (rows - 1) * margin;
  const backplateWidth = props.backplateWidth ?? gridWidth + backplatePadding * 2;
  const backplateHeight = props.backplateHeight ?? gridHeight + backplatePadding * 2;

  return (
    <SpatialPanel
      width={backplateWidth}
      height={backplateHeight}
      variant="glass"
      title={title}
      showPinAction={false}
      showCloseAction={false}
      rotation={rotation}
      tag={props.tag}
      movable={movable ?? true}
      onMoveStart={onMoveStart}
      onMove={onMove}
      onMoveEnd={onMoveEnd}
      resizable={resizable ?? pinchToScale}
      minWidth={minWidth}
      onResize={onResize}
      position={position}
      scale={scale}
    >
      <MovablePanelContext.Provider value={movable ?? true}>
        <PlanePanel
          columns={columns}
          rows={rows}
          margin={margin}
          cellWidth={cellWidth}
          cellHeight={cellHeight}
        >
          {children}
        </PlanePanel>
      </MovablePanelContext.Provider>
    </SpatialPanel>
  );
}
