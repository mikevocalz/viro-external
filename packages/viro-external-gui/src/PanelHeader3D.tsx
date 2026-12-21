import React, { useMemo } from "react";
import { create } from "zustand";
import { ViroGeometry, ViroNode, ViroPolygon, ViroUI, ViroUIIconButton, ViroUIPanel, ViroUIPressable } from "@reactvision/react-viro";
import type { Vec3 } from "react-native-viro-mux";
import { FluentMaterials, registerFluentMaterials } from "./materials";
import { arcPlateBuffers, polarPose, type ArcFrame } from "./arc";
import { LucideIcon, type LucideIconName } from "./LucideIcon";
import { Text3D } from "./Text3D";

/**
 * Shared panel title bar — extracted from HolographicSlate so every panel
 * (slate, cylinder, …) gets identical chrome: rounded bar, title, follow
 * (pin) toggle, close. Controlled: pin state lives in the OWNING panel
 * (billboardY is applied to the panel body, not the header).
 */
export interface PanelHeader3DProps {
  /** Bar width in meters. */
  width: number;
  /** Bar height in meters. */
  barHeight: number;
  title?: string;
  titleFontFamily?: string;
  pinned: boolean;
  onTogglePin: () => void;
  onClose: () => void;
  /** Hover feedback bubble-up (slate flares its border on chrome hover). */
  onHover?: (hovered: boolean) => void;
  position?: Vec3;
  /** Optional control slotted INSIDE the bar at its left edge. */
  leftAccessory?: React.ReactNode;
  /** Meters of bar (from the left edge) the accessory occupies. */
  leftAccessoryWidth?: number;
  /** Cylindrical arc frame for curved media chrome. */
  arc?: ArcFrame;
}

type TitleBarHoverStore = {
  hovered: Record<string, boolean>;
  setHovered: (id: string, value: boolean) => void;
  clear: (id: string) => void;
};

const useTitleBarHoverStore = create<TitleBarHoverStore>((set) => ({
  hovered: {},
  setHovered: (id, value) => set((state) => ({ hovered: { ...state.hovered, [id]: value } })),
  clear: (id) => set((state) => {
    const hovered = { ...state.hovered };
    delete hovered[id];
    return { hovered };
  }),
}));

/** Small icon button used in the title bar (close / pin). */
export function TitleBarButton(props: {
  icon: LucideIconName;
  size: number;
  position: Vec3;
  onClick: () => void;
  onHover?: (active: boolean) => void;
}): React.ReactElement {
  const instanceId = React.useId();
  const hovered = useTitleBarHoverStore((state) => state.hovered[instanceId] ?? false);
  const setHovered = useTitleBarHoverStore((state) => state.setHovered);
  const clearHovered = useTitleBarHoverStore((state) => state.clear);
  React.useEffect(() => () => clearHovered(instanceId), [instanceId, clearHovered]);
  const { materials } = ViroUI.useTheme();
  const layer = ViroUI.useLayer();

  // Close is a standard UI action and uses the native kit control when no
  // compatibility hover callback is requested. The kit icon button currently
  // owns hover internally, so preserve the legacy pressable hit target when a
  // consumer needs hover events bubbled back out.
  if (props.icon === "x" && !props.onHover) {
    return (
      <ViroNode position={props.position}>
        <ViroUIIconButton icon="close" size={props.size} tone="secondary" onPress={props.onClick} />
      </ViroNode>
    );
  }

  return (
    <ViroNode position={props.position}>
      <ViroUIPressable width={props.size} height={props.size} onPress={props.onClick}
        onHover={(active) => { setHovered(instanceId, active); props.onHover?.(active); }}>
        <ViroPolygon vertices={ViroUI.roundedRect(props.size, props.size, props.size / 4)}
          holes={[]} materials={[hovered ? materials.controlLit : materials.control]}
          renderingOrder={layer.highlight} highAccuracyEvents />
        <LucideIcon name={props.icon === "x" ? "x" : props.icon} size={props.size * 0.7} position={[0, 0, 0.002]} />
      </ViroUIPressable>
    </ViroNode>
  );
}

export function PanelHeader3D(props: PanelHeader3DProps): React.ReactElement {
  const { width, barHeight, title, titleFontFamily, pinned, onTogglePin, onClose, onHover, position, leftAccessory, leftAccessoryWidth, arc } = props;

  registerFluentMaterials();

  const bar = useMemo(
    () => arc ? arcPlateBuffers(arc, -width / 2, width / 2, barHeight, 0) : null,
    [arc, width, barHeight]
  );
  const btnSize = barHeight * 0.8;

  const accW = leftAccessory !== undefined ? (leftAccessoryWidth ?? btnSize * 1.4) : 0;
  const rightW = btnSize * 2.4;
  let titleW: number;
  let titleX: number;
  if (leftAccessoryWidth !== undefined || arc) {
    const titleLeft = -width / 2 + accW + 0.015;
    titleW = Math.max(0.1, width / 2 - rightW - titleLeft - 0.015);
    if (arc) titleW = Math.min(titleW, 0.45);
    titleX = titleLeft + titleW / 2;
  } else {
    titleW = width - btnSize * (leftAccessory !== undefined ? 4.6 : 3.2);
    titleX = -(btnSize * (leftAccessory !== undefined ? 0.9 : 1.6));
  }

  const accX = -width / 2 + btnSize * 0.7;
  const pinX = width / 2 - btnSize * 1.7;
  const closeX = width / 2 - btnSize * 0.7;

  const titleEl = title !== undefined ? (
    <Text3D text={title} fontFamily={titleFontFamily} color="#EDEDF2"
      width={titleW} height={barHeight * 0.85} textAlign="left"
      fontWeight="600" fillRatio={0.9} position={arc ? undefined : [titleX, 0, 0.003]} />
  ) : null;

  if (arc && bar) {
    const accPose = polarPose(arc, accX, 0.004);
    const titlePose = polarPose(arc, titleX, 0.018);
    const pinPose = polarPose(arc, pinX, 0.004);
    const closePose = polarPose(arc, closeX, 0.004);
    return (
      <ViroNode position={position}>
        <ViroNode position={[0, 0, arc.axisZ]}>
          <ViroGeometry vertices={bar.vertices} normals={bar.normals} texcoords={bar.texcoords}
            triangleIndices={bar.triangleIndices} materials={[FluentMaterials.slateTitleBar]}
            onHover={onHover ? (h: boolean) => onHover(h) : undefined} />
          {leftAccessory !== undefined && <ViroNode position={accPose.position} rotation={accPose.rotation}>{leftAccessory}</ViroNode>}
          {titleEl && <ViroNode position={titlePose.position} rotation={titlePose.rotation}>{titleEl}</ViroNode>}
          <ViroNode position={pinPose.position} rotation={pinPose.rotation}>
            <TitleBarButton icon={pinned ? "pin" : "pin-off"} size={btnSize} position={[0, 0, 0]} onClick={onTogglePin} />
          </ViroNode>
          <ViroNode position={closePose.position} rotation={closePose.rotation}>
            <TitleBarButton icon="x" size={btnSize} position={[0, 0, 0]} onClick={onClose} />
          </ViroNode>
        </ViroNode>
      </ViroNode>
    );
  }

  return (
    <ViroNode position={position}>
      <ViroNode onHover={onHover ? (active: boolean) => onHover(active) : undefined}>
        <ViroUIPanel width={width} height={barHeight} />
      </ViroNode>
      {leftAccessory !== undefined && <ViroNode position={[accX, 0, 0.003]}>{leftAccessory}</ViroNode>}
      {titleEl}
      <TitleBarButton icon={pinned ? "pin" : "pin-off"} size={btnSize}
        position={[pinX, 0, 0.003]} onClick={onTogglePin} />
      <TitleBarButton icon="x" size={btnSize} position={[closeX, 0, 0.003]} onClick={onClose} />
    </ViroNode>
  );
}
