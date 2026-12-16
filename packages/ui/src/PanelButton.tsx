import React from "react";
import { ViroNode, ViroPolygon, ViroUI, ViroUIButton } from "@reactvision/react-viro";
import type { Vec3 } from "@viro-external/core";
import { PremiumMaterials, registerPremiumMaterials } from "./materials";
import { resolveVisualDepth, type XRVisualDepth } from "./visual-depth";

export type PanelButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  tone?: React.ComponentProps<typeof ViroUIButton>["tone"];
  width?: number;
  height?: number;
  position?: Vec3;
  visualDepth?: XRVisualDepth;
};

export function PanelButton({
  label,
  onPress,
  disabled = false,
  tone,
  width = 0.18,
  height = 0.07,
  position,
  visualDepth,
}: PanelButtonProps): React.ReactElement {
  registerPremiumMaterials();
  const depth = resolveVisualDepth(visualDepth);
  const layer = ViroUI.useLayer();
  // Consume drags on standalone controls without moving the parent panel.
  // A scroll row must leave drag delivery to ViroUIScrollView instead.
  const scrollRow = layer.text === ViroUI.ORDER.scrollText || layer.text === ViroUI.ORDER.popupScrollText;
  if (width <= 0 || height <= 0) return <></>;
  // ViroUIButton has a fixed physical height and measures its own label.
  // The wrapper keeps the existing world size and leaves hover, press and
  // disabled behavior with the kit.
  const [naturalWidth] = ViroUI.measure(<ViroUIButton label={label} onPress={noop} />);
  const scaleY = height / ViroUI.BUTTON_H;
  const logicalWidth = Math.max(width / scaleY, naturalWidth);

  return (
    <ViroNode position={position} dragType="ReportOnly" onDrag={scrollRow ? undefined : noop}>
      {depth.edge && (
        <ViroPolygon vertices={ViroUI.roundedRect(width * depth.edgeScale, height * depth.edgeScale, height / 2)}
          holes={[]} position={[0, 0, depth.edgeOffset]} materials={[PremiumMaterials.buttonEdge]} renderingOrder={layer.card}
          ignoreEventHandling />
      )}
      <ViroNode scale={[width / logicalWidth, scaleY, 1]}>
        <ViroUIButton label={label} width={logicalWidth} tone={tone} disabled={disabled} onPress={onPress ?? noop} />
      </ViroNode>
      {depth.highlight && !disabled && (
        <ViroPolygon vertices={ViroUI.roundedRect(width * 0.68, height * 0.045, height * 0.02)}
          holes={[]} position={[0, height * 0.4, 0.003]} materials={[PremiumMaterials.buttonHighlight]}
          renderingOrder={layer.highlight} ignoreEventHandling />
      )}
    </ViroNode>
  );
}

function noop() {}
