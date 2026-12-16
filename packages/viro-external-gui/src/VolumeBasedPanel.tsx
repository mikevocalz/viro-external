import defaults from "../config/defaults.json";
import React, { useCallback } from "react";
import type { Vec3 } from "react-native-viro-mux";
import { PanelLayout, type PanelLayoutProps } from "./PanelLayout";
import { Container3D, type ArrangedChild } from "./Container3D";

export interface VolumeMappingContext {
  index: number;
  col: number;
  row: number;
  count: number;
  columns: number;
  rows: number;
}

export type VolumeMapper = (ctx: VolumeMappingContext) => {
  position: Vec3;
  rotation?: Vec3;
};

export interface VolumeBasedPanelProps extends PanelLayoutProps {
  columns: number;
  rows: number;
  margin: number;
  /** Concrete panels supply this — maps slot → world transform on the volume. */
  map: VolumeMapper;
  layoutWidth?: number;
  layoutHeight?: number;
  depth?: number;
  blockLayout?: boolean;
}

/**
 * Base for PlanePanel, SpherePanel, ScatterPanel. Subclasses only supply `map`.
 * Movability and the MovablePanelContext rule live here once.
 */
export function VolumeBasedPanel(props: VolumeBasedPanelProps): React.ReactElement {
  const {
    columns,
    rows,
    map,
    margin,
    layoutWidth,
    layoutHeight,
    blockLayout,
    children,
    ...layout
  } = props;

  const arrange = useCallback(
    (kids: React.ReactNode[]): ArrangedChild[] => {
      const count = Math.min(kids.length, columns * rows);
      const out: ArrangedChild[] = new Array(count);
      for (let i = 0; i < count; i++) {
        const col = i % columns;
        const row = Math.floor(i / columns);
        const slot = map({ index: i, col, row, count, columns, rows });
        out[i] = { child: kids[i], position: slot.position, rotation: slot.rotation };
      }
      return out;
    },
    [map, columns, rows]
  );

  const width = layoutWidth ?? columns * defaults.button.widthMeters + (columns - 1) * margin;
  const height = layoutHeight ?? rows * defaults.button.heightMeters + (rows - 1) * margin;

  return (
    <PanelLayout {...layout} width={width} height={height}>
      <Container3D blockLayout={blockLayout} arrange={arrange}>
        {children}
      </Container3D>
    </PanelLayout>
  );
}
