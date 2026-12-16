import React, { useCallback } from "react";
import type { Vec3 } from "react-native-viro-mux";
import { PanelLayout, type PanelLayoutProps } from "./PanelLayout";
import defaults from "../config/defaults.json";
import { Container3D, type ArrangedChild } from "./Container3D";

export interface StackPanel3DProps extends PanelLayoutProps {
  isVertical?: boolean;
  margin?: number;
  /** Per-child advance along the stacking axis (meters). Defaults to button width/height. */
  childAdvance?: number;
  blockLayout?: boolean;
}

export function StackPanel3D(props: StackPanel3DProps): React.ReactElement {
  const {
    isVertical = defaults.stackPanel.isVertical,
    margin = defaults.stackPanel.margin,
    childAdvance,
    blockLayout,
    children,
    ...layout
  } = props;

  const advance =
    childAdvance ?? (isVertical ? defaults.button.heightMeters : defaults.button.widthMeters);
  const step = advance + margin;

  const arrange = useCallback(
    (kids: React.ReactNode[]): ArrangedChild[] => {
      const n = kids.length;
      return kids.map((child, i) => {
        const offset = -((n - 1) / 2) * step + i * step;
        const pos: Vec3 = isVertical ? [0, -offset, 0] : [offset, 0, 0];
        return { child, position: pos };
      });
    },
    [isVertical, step]
  );

  const length = Math.max(0, React.Children.count(children) - 1) * step + advance;
  const width = isVertical ? defaults.button.widthMeters : length;
  const height = isVertical ? length : defaults.button.heightMeters;

  return (
    <PanelLayout {...layout} width={width} height={height}>
      <Container3D blockLayout={blockLayout} arrange={arrange}>
        {children}
      </Container3D>
    </PanelLayout>
  );
}
