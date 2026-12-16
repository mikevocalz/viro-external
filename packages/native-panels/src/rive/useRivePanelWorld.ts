import { useCallback, useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { ViroNode } from "@reactvision/react-viro";
import { composeNodeWorld, isUsablePanelWorld, type Mat4 } from "@viro-external/ui";

/**
 * Read the actual content node after ViroUI has placed it. The grabbed corner
 * changes both the centre and the scale, so the authored position alone cannot
 * map a ray to the artboard. Ignore stale reads and stop reading on unmount.
 */
export function useRivePanelWorld(
  enabled: boolean,
  onWorld: ((matrix: Mat4) => void) | undefined,
  onError: ((error: Error) => void) | undefined,
) {
  const node = useRef<ViroNode>(null);
  // undefined awaits the first sample. null suspends hits until tracking returns.
  const store = useMemo(() => createStore<{ world?: Mat4 | null }>(() => ({})), []);
  const world = useStore(store, (state) => state.world);
  const latest = useRef({ onWorld, onError });
  latest.current = { onWorld, onError };
  const frame = useRef<number | undefined>(undefined);
  const revision = useRef(0);
  const refresh = useCallback(() => {
    if (!enabled || frame.current !== undefined) return;
    const ticket = ++revision.current;
    frame.current = requestAnimationFrame(async () => {
      frame.current = undefined;
      const target = node.current;
      if (!target) return;
      try {
        const pose = await target.getTransformAsync();
        if (ticket !== revision.current || node.current !== target) return;
        const next = pose && composeNodeWorld(pose);
        if (!isUsablePanelWorld(next)) {
          store.setState({ world: null });
          return;
        }
        const previous = store.getState().world;
        if (previous && next.every((n, i) => Math.abs(n - previous[i]!) < 1e-6)) return;
        store.setState({ world: next });
        latest.current.onWorld?.(next);
      } catch (error) {
        if (ticket !== revision.current || node.current !== target) return;
        store.setState({ world: null });
        latest.current.onError?.(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }, [enabled, store]);

  useEffect(() => {
    if (!enabled) store.setState({ world: undefined });
    refresh();
    return () => {
      revision.current++;
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      frame.current = undefined;
    };
  }, [enabled, refresh, store]);

  return { node, refresh: enabled ? refresh : undefined, world };
}
