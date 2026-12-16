import React from "react";
import { ViroNode, ViroUIScrollView, ViroUISlot } from "@reactvision/react-viro";
import type { Vec3 } from "react-native-viro-mux";

/** Fixed-size application rows inside the kit's clipped, swipeable viewport. */
export interface ScrollPanel3DProps {
  width: number;
  height: number;
  /** Row height in meters within the swipeable viewport. */
  itemHeight: number;
  position?: Vec3;
  children: React.ReactNode;
}

export function ScrollPanel3D({ width, height, itemHeight, position, children }: ScrollPanel3DProps): React.ReactElement {
  return (
    <ViroNode position={position}>
      <ViroUIScrollView width={width} height={height} gap={0}>
        {React.Children.map(children, (child) => child == null ? null : (
          <ViroUISlot height={itemHeight}>{child}</ViroUISlot>
        ))}
      </ViroUIScrollView>
    </ViroNode>
  );
}
