import { useEffect, useRef } from "react";
import * as Viro from "@reactvision/react-viro";
import type {
  SpatialPenInputProps,
  SpatialStylusSample,
} from "@viro-external/xr-contract";

// The spatial stylus subscription is a fork-only API. It is present in the
// Viro builds that provide native Muse / MX Ink samples; upstream remains safe.
type NativeSpatialStylusSample = Omit<SpatialStylusSample, "phase" | "timestamp" | "timestampMs"> & {
  poseTimestampMs?: number;
};
const subscribeSpatialStylus = (
  Viro as {
    subscribeSpatialStylus?: (
      listener: (sample: NativeSpatialStylusSample) => void
    ) => () => void;
  }
).subscribeSpatialStylus;

function toSpatialPenSample(
  sample: NativeSpatialStylusSample,
  previousPressed: boolean
): SpatialStylusSample {
  // Only the MX Ink reports a middle-button force, and it has no pressed flag.
  const pressed =
    sample.tipPressed ||
    sample.primaryPressed ||
    sample.secondaryPressed ||
    (sample.buttonPressure ?? 0) > 0.01;

  let phase: SpatialStylusSample["phase"];
  if (!sample.tracked || sample.active === false) {
    phase = "cancel";
  } else if (pressed && !previousPressed) {
    phase = "down";
  } else if (!pressed && previousPressed) {
    phase = "up";
  } else if (pressed) {
    phase = "move";
  } else {
    phase = "hover";
  }

  return {
    ...sample,
    phase,
    timestamp: Date.now(),
    timestampMs: sample.poseTimestampMs ?? performance.now(),
  };
}

/**
 * Bridges Viro's native spatial stylus stream to a renderer-independent input
 * callback. Muse and MX Ink share this path; the device-specific native work is
 * owned by Viro.
 */
export function SpatialPenInput({ enabled = true, onSample }: SpatialPenInputProps): null {
  const callback = useRef(onSample);
  const pressed = useRef(false);
  callback.current = onSample;

  useEffect(() => {
    if (!enabled || !subscribeSpatialStylus) return;
    pressed.current = false;
    const unsubscribe = subscribeSpatialStylus((sample) => {
      const normalized = toSpatialPenSample(sample, pressed.current);
      callback.current(normalized);
      pressed.current = sample.tracked && normalized.phase !== "cancel" &&
        (normalized.phase === "down" || normalized.phase === "move");
    });
    return () => {
      unsubscribe();
      pressed.current = false;
    };
  }, [enabled]);

  return null;
}

/** @deprecated Use SpatialPenInput. */
export const MusePenInput = SpatialPenInput;
