export type MusePenPhase = "hover" | "down" | "move" | "up" | "cancel";
export type SpatialPenPhase = MusePenPhase;

/**
 * Device-neutral spatial stylus sample. Logitech Muse (visionOS) and Logitech
 * MX Ink (Quest/OpenXR) normalize into this contract.
 */
export type SpatialStylusSample = {
  active?: boolean;
  tracked: boolean;
  phase: SpatialPenPhase;
  position: readonly [number, number, number] | null;
  headPosition: readonly [number, number, number] | null;
  /** MX Ink aim pose; null on providers that do not expose it. */
  aimPosition?: readonly [number, number, number] | null;
  aimOrientation?: readonly [number, number, number, number] | null;
  /** Tip pose orientation, when supplied by the device. */
  orientation?: readonly [number, number, number, number] | null;
  tipPressed: boolean;
  primaryPressed: boolean;
  secondaryPressed: boolean;
  /** Tip force. Undefined means the device did not expose a separate channel. */
  tipPressure?: number | null;
  /** Pressure-sensitive middle button force (MX Ink). */
  buttonPressure?: number | null;
  frontDoubleTap?: boolean;
  backDoubleTap?: boolean;
  systemPressed?: boolean;
  docked?: boolean;
  handedness?: "left" | "right" | "unknown";
  deviceId?: string;
  /** Compatibility pressure alias: tip force, otherwise button force. */
  pressure: number;
  /** @deprecated Wall-clock milliseconds; can jump. Use timestampMs. */
  timestamp: number;
  /** Monotonic device/runtime timestamp in milliseconds when available. */
  timestampMs?: number;
  poseTimestampMs?: number;
};

/** Backwards-compatible name for existing Muse consumers. */
export type MusePenSample = SpatialStylusSample;

export type SpatialPenInputProps = {
  enabled?: boolean;
  onSample: (sample: SpatialStylusSample) => void;
};

/** Backwards-compatible prop name. */
export type MusePenInputProps = SpatialPenInputProps;

export type MusePenInputHandle = {
  dispose(): void;
};
