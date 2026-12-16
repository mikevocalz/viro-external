import { useCallback, useEffect, useRef } from "react";
import { useStore, createStore, type StoreApi } from "zustand";
import { ViroMaterials } from "@reactvision/react-viro";
import {
  muxPlaybackFingerprint,
  type MuxMediaSource,
  type MuxMaxResolution,
  type MuxSpatialPlayerHandle,
  type SpatialFrameStatus,
  type SpatialPlaybackAdapter,
  type SpatialPlaybackCommand,
  type SpatialPlaybackSession,
  type SpatialPlayerStatus,
} from "@viro-external/media";

type Options = {
  source: MuxMediaSource;
  adapter?: SpatialPlaybackAdapter;
  autoPlay: boolean;
  muted: boolean;
  loop: boolean;
  onStatusChange?: (status: SpatialPlayerStatus) => void;
};
type State = {
  status: SpatialPlayerStatus;
  frame?: SpatialFrameStatus;
  binding?: { id: string; material: string };
  generation: number;
  quality?: MuxMaxResolution;
};
const initial = (o: Options): State => ({
  status: { status: "loading", currentTime: 0, duration: 0, muted: o.muted, volume: 1, loop: o.loop },
  generation: 0, quality: o.source.maxResolution,
});

export function useCinemaPlayback(o: Options) {
  const holder = useRef<StoreApi<State> | null>(null);
  const store = holder.current ??= createStore<State>(() => initial(o));
  const state = useStore(store);
  const native = useRef<SpatialPlaybackSession | null>(null);
  const fallback = useRef<MuxSpatialPlayerHandle | null>(null);
  const callback = useRef(o.onStatusChange);
  callback.current = o.onStatusChange;
  const key = muxPlaybackFingerprint(o.source);
  const previousKey = useRef(key);
  const resume = useRef(0);
  const intent = useRef({ play: o.autoPlay, volume: 1, muted: o.muted, loop: o.loop, rate: 1, captions: false });
  const fail = useCallback(() => {
    const s = store.getState();
    store.setState({ status: { ...s.status, status: "error", error: "Unable to play this video" } });
  }, [store]);
  const onStatus = useCallback((status: SpatialPlayerStatus) => store.setState({ status }), [store]);
  useEffect(() => { callback.current?.(state.status); }, [state.status]);

  const send = useCallback((op: SpatialPlaybackCommand, value = 0) => {
    const handle = native.current;
    if (handle) {
      void handle.command(op, value).catch(() => { if (native.current === handle) fail(); });
      return;
    }
    const ref = fallback.current;
    if (!ref) return;
    const cmd = op === "play" ? (ref.getStatus().status === "ended" ? ref.replay() : ref.play())
      : op === "pause" ? ref.pause() : op === "seekTo" ? ref.seekTo(value)
      : op === "setVolume" ? ref.setVolume(value) : op === "setMuted" ? ref.setMuted(Boolean(value))
      : op === "setLoop" ? ref.setLoop(Boolean(value)) : undefined;
    void cmd?.catch(() => { if (ref === fallback.current) fail(); });
  }, [fail]);

  useEffect(() => {
    if (key !== previousKey.current) {
      previousKey.current = key;
      resume.current = 0;
      intent.current.play = o.autoPlay;
      store.setState({ ...initial(o), generation: state.generation, binding: undefined, frame: undefined });
    }
    if (!o.adapter) {
      store.setState({ binding: undefined, frame: undefined });
      return;
    }
    const selected = store.getState().quality;
    let active = true;
    let session: SpatialPlaybackSession;
    let restored = false;
    store.setState({ binding: undefined, frame: undefined, status: initial(o).status });
    try {
      session = o.adapter.open({ ...o.source, maxResolution: selected }, frame => {
        if (!active) return;
        if (frame.status === "ended") intent.current.play = false;
        if (!restored && frame.duration > 0 && !frame.isLive && resume.current > 0) {
          restored = true;
          send("seekTo", Math.min(frame.duration, resume.current));
          resume.current = 0;
        }
        if (intent.current.captions && frame.captionTracks.length && frame.captionTrack < 0 &&
            !store.getState().frame?.captionTracks.length) send("setCaptionTrack", 0);
        store.setState({ frame, status: frame });
      });
    } catch {
      fail();
      return;
    }
    native.current = session;
    const material = "cinema_" + session.id;
    try {
      ViroMaterials.createMaterials({ [material]: { lightingModel: "Constant" } });
    } catch {
      active = false;
      native.current = null;
      void session.release().catch(() => {});
      fail();
      return;
    }
    store.setState({ binding: { id: session.id, material } });
    send("setVolume", intent.current.volume);
    send("setMuted", +intent.current.muted);
    send("setLoop", +intent.current.loop);
    send("setPlaybackRate", intent.current.rate);
    if (intent.current.play) send("play");
    return () => {
      active = false;
      native.current = null;
      void session.release().catch(() => {});
      ViroMaterials.deleteMaterials([material]);
    };
    // The fingerprint covers playback identity. Geometry and callback changes never create a player.
  }, [key, state.generation, o.adapter, send, fail, store]);

  useEffect(() => {
    if (intent.current.play !== o.autoPlay) {
      intent.current.play = o.autoPlay;
      if (native.current) send(o.autoPlay ? "play" : "pause");
    }
  }, [o.autoPlay, send]);
  useEffect(() => {
    if (intent.current.muted !== o.muted) {
      intent.current.muted = o.muted;
      if (native.current) send("setMuted", +o.muted);
    }
  }, [o.muted, send]);
  useEffect(() => {
    if (intent.current.loop !== o.loop) {
      intent.current.loop = o.loop;
      if (native.current) send("setLoop", +o.loop);
    }
  }, [o.loop, send]);

  const restart = (quality = store.getState().quality) => {
    if (!o.adapter) {
      const ref = fallback.current;
      void ref?.retry().catch(() => { if (ref === fallback.current) fail(); });
      return;
    }
    const s = store.getState();
    resume.current = s.frame?.isLive ? 0 : s.status.currentTime;
    store.setState({ generation: s.generation + 1, quality });
  };
  return {
    ...state, fallback, onStatus, send, intent, restart,
    qualityChange(quality?: MuxMaxResolution) {
      if (quality === state.quality) return;
      if (o.adapter) {
        resume.current = state.frame?.isLive ? 0 : state.status.currentTime;
        store.setState({ generation: state.generation + 1, quality });
      } else {
        void fallback.current?.setMaxResolution(quality).then(() => store.setState({ quality })).catch(fail);
      }
    },
    surfaceError(id: string) {
      const handle = native.current;
      if (!handle || handle.id !== id) return;
      native.current = null;
      void handle.release().catch(() => {});
      store.setState({ binding: undefined });
      fail();
    },
  };
}
