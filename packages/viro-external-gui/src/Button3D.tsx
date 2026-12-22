import React from "react";
import { ViroNode, ViroQuad, ViroUIPanel, ViroUIImage } from "@reactvision/react-viro";
import { PanelButton } from "@viro-external/ui";
import { createPlaceholderMaterial } from "react-native-viro-mux";
import defaults from "../config/defaults.json";
import { Text3D } from "./Text3D";
import { Control3D, type Control3DProps } from "./Control3D";
import { useInsideMovablePanel } from "./MovablePanelContext";

export interface Button3DProps extends Omit<Control3DProps, "children"> {
  text?: string;
  imageUrl?: string;
  fontColor?: string;
  contentResolution?: number;
  contentScaleRatio?: number;
  widthMeters?: number;
  heightMeters?: number;
  /** Movability — only honored when no movable panel ancestor exists. */
  movable?: boolean;
  /** Optional texture material. Without one, the face follows the ViroUI theme. */
  materialName?: string;
}

export function Button3D(props: Button3DProps): React.ReactElement {
  const {
    text,
    imageUrl,
    fontColor = defaults.button.fontColor,
    contentResolution = defaults.button.contentResolution,
    contentScaleRatio = defaults.button.contentScaleRatio,
    widthMeters = defaults.button.widthMeters,
    heightMeters = defaults.button.heightMeters,
    movable,
    materialName,
    position,
    rotation,
    scale,
    visible,
    onPointerEnter,
    onPointerOut,
    onPointerDown,
    onPointerUp,
    onPointerClick,
  } = props;

  const insideMovablePanel = useInsideMovablePanel();
  if (movable && insideMovablePanel && __DEV__) {
    // eslint-disable-next-line no-console
    console.warn("[viro-external/gui] Button3D: ignoring `movable` — a movable panel ancestor owns movement.");
  }

  void contentResolution;
  void contentScaleRatio;

  React.useEffect(() => {
    if (materialName) createPlaceholderMaterial(materialName);
  }, [materialName]);

  // ViroUIButton owns hit testing on the kit path. Keep explicit legacy text
  // colors on the Text3D path because the kit button exposes theme tones only.
  // Keep the legacy Control3D hit target whenever consumers request pointer callbacks:
  // ViroUIButton exposes press/hover, but not the full down/up/click-state contract.
  const hasLegacyPointerCallbacks = Boolean(onPointerEnter || onPointerOut || onPointerDown || onPointerUp || onPointerClick);
  const usesKitButton = text !== undefined && !imageUrl && !materialName && fontColor === defaults.button.fontColor && !hasLegacyPointerCallbacks;
  const textNode = text !== undefined ? (
    <Text3D text={text} color={fontColor} width={widthMeters} height={heightMeters}
      position={[0, 0, 0.011]} textAlign="center" fontWeight="600" />
  ) : null;

  return (
    <Control3D
      position={position}
      rotation={rotation}
      scale={scale}
      visible={visible}
      onPointerEnter={usesKitButton ? undefined : onPointerEnter}
      onPointerOut={usesKitButton ? undefined : onPointerOut}
      onPointerDown={usesKitButton ? undefined : onPointerDown}
      onPointerUp={usesKitButton ? undefined : onPointerUp}
      onPointerClick={usesKitButton ? undefined : onPointerClick}
    >
      {usesKitButton ? (
        <PanelButton
          label={text!}
          width={widthMeters}
          height={heightMeters}
          onPress={() => undefined}
        />
      ) : (
        <>
          {materialName ? (
            <ViroQuad width={widthMeters} height={heightMeters} materials={[materialName]} />
          ) : (
            <ViroUIPanel width={widthMeters} height={heightMeters} />
          )}
          {imageUrl && (
            <ViroNode ignoreEventHandling>
              <ViroUIImage source={{ uri: imageUrl }} width={widthMeters} height={heightMeters} />
            </ViroNode>
          )}
          {textNode}
        </>
      )}
    </Control3D>
  );
}
