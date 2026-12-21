import React from "react";
import {
  ViroUI,
  ViroUIImage,
  ViroNode,
  ViroUIText,
} from "@reactvision/react-viro";
import type { Vec3 } from "@viro-external/core";

export type PanelTextProps = {
  text: string;
  width: number;
  height: number;
  position?: Vec3;
  color?: string;
  align?: "left" | "center" | "right";
  weight?: "normal" | "400" | "500" | "600" | "700" | "bold";
};

export function PanelText({
  text,
  width,
  height,
  position,
  color,
  align = "left",
  weight = "normal",
}: PanelTextProps): React.ReactElement {
  const { colors } = ViroUI.useTheme();
  const resolvedColor = color ?? colors.text;
  const bold = weight === "bold" || weight === "700" || weight === "600";
  // Measure at the kit's native text resolution. Scale the entire line box
  // uniformly, allowing multiline text to wrap inside the authored height.
  const scale = React.useMemo(() => {
    if (width <= 0 || height <= 0) return 0;
    let low = 0;
    let high = height / ViroUI.measure(<ViroUIText text={text} lines={1} />)[1];
    for (let pass = 0; pass < 9; pass++) {
      const mid = (low + high) / 2;
      const [, h] = ViroUI.measure(<ViroUIText text={text} width={width / mid} bold={bold} />);
      if (h * mid <= height) low = mid;
      else high = mid;
    }
    return low;
  }, [text, width, height, bold]);
  if (!scale) return <></>;
  return (
    <ViroNode position={position} scale={[scale, scale, 1]}>
      <ViroUIText text={text} color={resolvedColor} width={width / scale} align={align} bold={bold} />
    </ViroNode>
  );
}

export type PanelImageProps = {
  source: { uri: string } | number;
  width: number;
  height: number;
  position?: Vec3;
};

export function PanelImage({
  source,
  width,
  height,
  position,
}: PanelImageProps): React.ReactElement {
  return (
    <ViroNode position={position}>
      <ViroUIImage
        source={source}
        width={width}
        height={height}
      />
    </ViroNode>
  );
}
