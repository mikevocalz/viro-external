import React from "react";
import { ViroNode, ViroUI, ViroUIPanel, ViroUIPressable, ViroUISlider, ViroUIToggle, ViroPolygon } from "@reactvision/react-viro";
import type { Vec3 } from "@viro-external/core";
import { PanelButton } from "./PanelButton";
import { PanelText } from "./PanelContent";
import { SpatialPanel } from "./SpatialPanel";
import { SpatialScrollView } from "./SpatialScrollView";

export type GlassesSurfaceProps = {
  width?: number;
  height?: number;
  position?: Vec3;
  children?: React.ReactNode;
};

export function GlassesBackplate({ width = 1.6, height = 1, position, children }: GlassesSurfaceProps) {
  return <SpatialPanel width={width} height={height} position={position} shape="rounded">{children}</SpatialPanel>;
}

export function GlassesFrame(props: GlassesSurfaceProps) { return <GlassesBackplate {...props} />; }
export function GlassesContainer(props: GlassesSurfaceProps) { return <GlassesBackplate {...props} />; }
export function GlassesCard(props: GlassesSurfaceProps) { return <GlassesBackplate {...props} />; }
export function GlassesCardStack(props: GlassesSurfaceProps) { return <GlassesBackplate {...props} />; }

export type GlassesButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  width?: number;
  height?: number;
  position?: Vec3;
  variant?: "rectangle" | "round" | "capsule";
};

export function GlassesButton({ variant: _variant, ...props }: GlassesButtonProps): React.ReactElement {
  return <PanelButton {...props} />;
}
export function GlassesRectangleButton(props: GlassesButtonProps) { return <GlassesButton {...props} variant="rectangle" />; }
export function GlassesRoundButton(props: GlassesButtonProps) { return <GlassesButton {...props} variant="round" />; }
export function GlassesCapsuleButton(props: GlassesButtonProps) { return <GlassesButton {...props} variant="capsule" />; }

export type GlassesCheckProps = GlassesButtonProps & {
  checked: boolean;
  onChange?: (checked: boolean) => void;
};

export function GlassesCheckbox({ checked, onChange, label, width = 0.42, height = 0.08, position, disabled }: GlassesCheckProps) {
  return (
    <PanelButton label={(checked ? "✓ " : "□ ") + label} width={width} height={height}
      position={position} disabled={disabled} onPress={() => onChange?.(!checked)} />
  );
}

export function GlassesRadioButton({ checked, onChange, label, width = 0.42, height = 0.08, position, disabled }: GlassesCheckProps) {
  return (
    <PanelButton label={(checked ? "● " : "○ ") + label} width={width} height={height}
      position={position} disabled={disabled} onPress={() => onChange?.(true)} />
  );
}

export type GlassesSwitchProps = GlassesCheckProps;
export function GlassesSwitch({ checked, onChange, label, width = 0.42, height = 0.08, position, disabled }: GlassesSwitchProps) {
  const toggle = <ViroUIToggle value={checked} disabled={disabled} onChange={(next) => onChange?.(next)} />;
  const [w, h] = ViroUI.measure(toggle);
  const scale = Math.min(height / h, width * 0.45 / w);
  const span = scale * w;
  return (
    <ViroNode position={position}>
      <ViroUIPressable disabled={disabled} onPress={() => onChange?.(!checked)}>
        <PanelText text={label} width={(width - span) * 0.92} height={height * 0.75}
          position={[-span / 2, 0, 0]} />
      </ViroUIPressable>
      <ViroNode position={[(width - span) / 2, 0, 0]} scale={[scale, scale, 1]}>{toggle}</ViroNode>
    </ViroNode>
  );
}

export type GlassesSliderProps = {
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number) => void;
  label?: string;
  width?: number;
  height?: number;
  position?: Vec3;
  disabled?: boolean;
};

export function GlassesSlider({
  value = 0, min = 0, max = 1, step = 0.1, onChange, label,
  width = 0.55, height = 0.08, position, disabled,
}: GlassesSliderProps) {
  const span = max - min;
  const scale = height / ViroUI.BUTTON_H;
  if (scale <= 0 || width <= 0) return <></>;
  // The kit counts intervals. Convert back to authored units even when
  // the final interval is shorter than the specified step.
  const steps = span > 0 && step > 0 ? Math.ceil(span / step) : 1;
  const stop = value >= max ? steps : step > 0 ? (value - min) / step : 0;
  const slider = <ViroUISlider min={0} max={steps} steps={steps} value={stop}
    disabled={disabled || span <= 0 || step <= 0} width={0}
    onChange={(index) => onChange?.(index >= steps ? max : Number((min + index * step).toFixed(10)))} />;
  const [knob] = ViroUI.measure(slider);
  const fit = Math.min(scale, width / (2 * knob));
  return (
    <ViroNode position={position}>
      <ViroNode scale={[fit, fit, 1]}>
        {React.cloneElement(slider, { width: width / fit - knob })}
      </ViroNode>
      {label ? <PanelText text={label} align="center" width={width} height={height * 0.65}
        position={[0, height * 0.85, 0.002]} /> : null}
    </ViroNode>
  );
}

export type GlassesConfirmationSliderProps = GlassesSliderProps & { onConfirm?: () => void };
export function GlassesConfirmationSlider({ onConfirm, ...props }: GlassesConfirmationSliderProps) {
  return <GlassesSlider {...props} onChange={(value) => {
    props.onChange?.(value);
    if (value >= (props.max ?? 1)) onConfirm?.();
  }} />;
}
export const GlassesScrubber = GlassesSlider;

export type GlassesToggleGroupProps = {
  labels: readonly string[];
  selected: number;
  onChange?: (index: number) => void;
  position?: Vec3;
};
export function GlassesToggleGroup({ labels, selected, onChange, position }: GlassesToggleGroupProps) {
  return (
    <ViroNode position={position}>
      {labels.map((label, index) => (
        <PanelButton key={label + index} label={label} tone={index === selected ? "primary" : "secondary"} width={0.3} height={0.07} position={[index * 0.32, 0, 0]} onPress={() => onChange?.(index)} />
      ))}
    </ViroNode>
  );
}

export type GlassesScrollWindowProps = {
  labels: readonly string[];
  initialIndex?: number;
  visibleCount?: number;
  itemHeight?: number;
  width?: number;
  position?: Vec3;
  onSelect?: (index: number) => void;
};
export function GlassesScrollWindow({
  labels,
  initialIndex = 0,
  visibleCount = 5,
  itemHeight = 0.07,
  width = 0.7,
  position,
  onSelect,
}: GlassesScrollWindowProps) {
  return (
    <SpatialScrollView
      width={width}
      height={Math.max(1, Math.floor(visibleCount)) * itemHeight}
      itemHeight={itemHeight}
      position={position}
      initialIndex={initialIndex}
    >
      {labels.map((label, index) => (
        <PanelButton
          key={label + index}
          label={label}
          width={width}
          height={itemHeight}
          onPress={() => onSelect?.(index)}
        />
      ))}
    </SpatialScrollView>
  );
}
export const GlassesVerticalList = GlassesScrollWindow;
export const GlassesScrollView = GlassesScrollWindow;

export type GlassesScrollBarProps = { progress?: number; height?: number; position?: Vec3 };
export function GlassesScrollBar({ progress = 0, height = 0.7, position }: GlassesScrollBarProps) {
  const ratio = Math.min(1, Math.max(0, progress));
  const { materials } = ViroUI.useTheme();
  return (
    <ViroNode position={position}>
      <ViroPolygon vertices={ViroUI.roundedRect(0.025, height, 0.012)} holes={[]} materials={[materials.track]} />
      <ViroPolygon vertices={ViroUI.roundedRect(0.032, Math.max(0.04, height * 0.18), 0.015)} holes={[]} position={[0, height * 0.82 * (0.5 - ratio), 0.001]} materials={[materials.ink]} />
    </ViroNode>
  );
}

export type GlassesGridLayoutProps = {
  columns?: number;
  children?: React.ReactNode;
  position?: Vec3;
  cellWidth?: number;
  cellHeight?: number;
  gap?: number;
};
export function GlassesGridLayout({ columns = 2, children, position, cellWidth = 0.3, cellHeight = 0.08, gap = 0.02 }: GlassesGridLayoutProps) {
  const items = React.Children.toArray(children);
  return (
    <ViroNode position={position}>
      {items.map((child, index) => (
        <ViroNode key={String(index)} position={[
          (index % columns) * (cellWidth + gap),
          -Math.floor(index / columns) * (cellHeight + gap),
          0,
        ]}>
          {child}
        </ViroNode>
      ))}
    </ViroNode>
  );
}

export type GlassesTooltipProps = { text: string; visible?: boolean; position?: Vec3 };
export function GlassesTooltip({ text, visible = true, position }: GlassesTooltipProps) {
  if (!visible) return null;
  return (
    <ViroNode position={position}>
      <ViroUIPanel width={0.55} height={0.12} />
      <PanelText text={text} width={0.5} height={0.08} align="center" />
    </ViroNode>
  );
}

export type GlassesTextInputProps = {
  value?: string;
  placeholder?: string;
  position?: Vec3;
  width?: number;
  height?: number;
  disabled?: boolean;
  onRequestInput?: () => void;
};
export function GlassesTextInput({
  value = "", placeholder = "Tap to enter text", position, width = 0.7, height = 0.1, disabled, onRequestInput,
}: GlassesTextInputProps) {
  return (
    <ViroNode position={position}>
      <ViroUIPressable disabled={disabled} onPress={() => onRequestInput?.()}>
        <ViroUIPanel width={width} height={height} />
        <PanelText text={value || placeholder} width={width * 0.92} height={height * 0.7} />
      </ViroUIPressable>
    </ViroNode>
  );
}

export function GlassesText({ children, position, width = 0.8, height = 0.08 }: GlassesSurfaceProps) {
  return <ViroNode position={position}>{typeof children === "string" ? <PanelText text={children} width={width} height={height} /> : children}</ViroNode>;
}

export function GlassesDivider({ position }: { position?: Vec3 }) {
  const { materials } = ViroUI.useTheme();
  return <ViroPolygon vertices={ViroUI.roundedRect(0.65, 0.005, 0.002)} holes={[]}
    materials={[materials.track]} position={position} ignoreEventHandling />;
}
