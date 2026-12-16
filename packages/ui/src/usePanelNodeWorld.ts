import { useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { ViroNode } from "@reactvision/react-viro";
import { composeNodeWorld, isUsablePanelWorld, type Mat4, type NodePose } from "./quickdraw-input/board-geometry";
import { CardPlacementContext } from "./CardPlacementContext";

/**
 * Read the actual content node after ViroUI has placed it. The grabbed corner
 * changes both the centre and the scale, so the authored position alone cannot
 * map a ray to an artboard or paper. Ignore stale reads and stop reading on unmount.
 */
export function usePanelNodeWorld(
  enabled: boolean,
  { position, rotation, scale }: NodePose,
  onWorld?: (matrix: Mat4) => void,
  onError?: (error: Error) => void,
) {
  const measurements = useContext(CardPlacementContext)?.measurements;
  const node = useRef<ViroNode>(null);
  // undefined awaits the first sample. null suspends hits until tracking returns.
  const store = useMemo(() => createStore<{ world?: Mat4 | null }>(() => ({})), []);
  const world = useStore(store, (state) => state.world);
  const latest = useRef({ onWorld, onError });
  latest.current = { onWorld, onError };
  const frame = useRef<number | undefined>(undefined);
  const revision = useRef(0);
  const refresh = useCallback(() => {
    if (!enabled || !node.current || frame.current !== undefined) return;
    const ticket = ++revision.current;
    // Fabric can register a view after the first frame, and its world scale
    // may still be zero. A stationary child may never emit another event.
    let retries = 5;
    frame.current = requestAnimationFrame(async function measure() {
      frame.current = undefined;
      const target = node.current;
      if (!target) return;
      const retry = () => {
        if (retries === 0 || ticket !== revision.current || node.current !== target) return false;
        retries--;
        frame.current = requestAnimationFrame(measure);
        return true;
      };
      try {
        const pose = await target.getTransformAsync();
        if (ticket !== revision.current || node.current !== target) return;
        const next = pose && composeNodeWorld(pose);
        if (!isUsablePanelWorld(next)) {
          store.setState({ world: null });
          retry();
          return;
        }
        const previous = store.getState().world;
        if (previous && next.every((n, i) => Math.abs(n - previous[i]!) < 1e-6)) return;
        store.setState({ world: next });
        latest.current.onWorld?.(next);
      } catch (error) {
        if (ticket !== revision.current || node.current !== target) return;
        store.setState({ world: null });
        if (typeof error === "object" && error !== null && "code" in error &&
          error.code === "view_not_ready" && retry()) return;
        latest.current.onError?.(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }, [enabled, store]);

  useEffect(() => {
    if (!enabled) store.setState({ world: undefined });
    if (enabled) measurements?.add(refresh);
    return () => {
      measurements?.delete(refresh);
      revision.current++;
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      frame.current = undefined;
    };
  }, [enabled, measurements, refresh, store]);

  // ViroCore sends local position events. Parent motion, a corner resize
  // and authored rotation/scale changes can all leave local position intact.
  useEffect(refresh, [
    refresh, measurements, position?.[0], position?.[1], position?.[2],
    rotation?.[0], rotation?.[1], rotation?.[2], scale?.[0], scale?.[1], scale?.[2],
  ]);

  return { node, refresh: enabled ? refresh : undefined, world };
}
