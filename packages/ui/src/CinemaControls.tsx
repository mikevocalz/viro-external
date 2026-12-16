import React, { useEffect, useMemo, useRef } from "react";
import { createStore, useStore } from "zustand";
import {
  ViroGeometry, ViroMaterials, ViroNode, ViroQuad, ViroUI,
  ViroUIButton, ViroUIIconButton, ViroUIPanel, ViroUISlider, ViroUIText,
} from "@reactvision/react-viro";
import {
  muxStoryboardTileAt, parseMuxStoryboardVtt,
  type MuxMaxResolution, type MuxStoryboard, type SpatialPlayerStatus,
  type Vec3, type VideoPresentation,
} from "@viro-external/media";
import { buildCurvedPanelGeometry, curvedPanelPoseAtX } from "./geometry";
import { cinemaClock, cinemaTileUV, clampedSeconds } from "./cinemaTimeline";

export type CinemaMode = VideoPresentation | "theater" | "mini";
export type CinemaControlsProps = {
  width: number;
  position?: Vec3;
  curvature?: number;
  status: SpatialPlayerStatus;
  paused?: boolean;
  mode: CinemaMode;
  modes?: readonly CinemaMode[];
  quality?: MuxMaxResolution;
  minQuality?: string;
  rate?: number;
  captions?: boolean;
  storyboardUrl?: string;
  onMode: (mode: CinemaMode) => void;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onMute: (muted: boolean) => void;
  onVolume: (volume: number) => void;
  onQuality?: (quality?: MuxMaxResolution) => void;
  onRate?: (rate: number) => void;
  onCaptions?: (enabled: boolean) => void;
  onRetry?: () => void;
  onInteraction?: () => void;
  /** Inhibit automatic hiding while a menu or a slider is in use. */
  onBusyChange?: (busy: boolean) => void;
};

const MODES = {
  flat: "Flat", curved: "Curved", "360": "360°", theater: "Theater", mini: "Mini",
} as const;
const screens = Object.keys(MODES) as CinemaMode[];
const qualityCaps = [undefined, "720p", "1080p", "1440p", "2160p"] as const;
const rates = [0.5, 0.75, 1, 1.25, 1.5, 2];
type DockState = {
  menu?: "screen" | "settings";
  scrub?: number;
  volume?: number;
  preview?: { url: string; board: MuxStoryboard; material: string };
};
const createDock = () => createStore<DockState>(() => ({}));
let nextMaterial = 0;

// One atlas per live dock. Seeking updates UVs only, never requests a video
// frame or allocates a material per pointer event. A missing atlas is optional.
function useStoryboard(store: ReturnType<typeof createDock>, url?: string) {
  useEffect(() => {
    if (!url || !url.startsWith("https://")) return;
    const abort = new AbortController();
    let material: string | undefined;
    const load = async () => {
      const response = await fetch(url, { signal: abort.signal });
      if (!response.ok || Number(response.headers.get("content-length")) > 2_000_000) return;
      const vtt = await response.text();
      if (vtt.length > 2_000_000 || abort.signal.aborted) return;
      const board = parseMuxStoryboardVtt(vtt, url);
      if (!board || !board.spriteUrl.startsWith("https://")) return;
      const name = "vxp_cinema_preview_" + ++nextMaterial;
      ViroMaterials.createMaterials({
        [name]: { lightingModel: "Constant", diffuseTexture: { uri: board.spriteUrl } },
      });
      material = name;
      store.setState({ preview: { url, board, material: name } });
    };
    void load().catch(() => { /* Offline or expired storyboard. Keep time scrubbing. */ });
    return () => {
      abort.abort();
      if (material) {
        store.setState({ preview: undefined });
        ViroMaterials.deleteMaterials([material]);
      }
    };
  }, [store, url]);
}

const W = 2.5;
const H = 0.345;
const TRACK = 1.61;

/** A dock inside the existing SpatialPanel. Its height is 13.8% of its width. */
export function CinemaControls(p: CinemaControlsProps) {
  const ref = useRef<ReturnType<typeof createDock> | null>(null);
  const store = ref.current ??= createDock();
  const { menu, scrub, volume, preview } = useStore(store);
  const { colors, materials } = ViroUI.useTheme();
  const layer = ViroUI.useLayer();
  const { status: s, onInteraction, storyboardUrl } = p;
  const busy = menu !== undefined || scrub !== undefined || volume !== undefined;
  const busyListener = useRef(p.onBusyChange);
  busyListener.current = p.onBusyChange;
  useEffect(() => { busyListener.current?.(busy); }, [busy]);
  useEffect(() => () => busyListener.current?.(false), []);
  useStoryboard(store, storyboardUrl);

  const failed = s.status === "error";
  const waiting = s.status === "loading" || s.status === "buffering";
  const paused = p.paused ?? (s.status !== "playing" && s.status !== "buffering");
  const seekable = !failed && Number.isFinite(s.duration) && s.duration > 0;
  // A failed load can unmount the slider without a final pointer event.
  // Discard uncommitted gestures so retry never resumes a stale seek.
  useEffect(() => {
    if (!seekable) store.setState({ scrub: undefined });
    if (failed) store.setState({ volume: undefined, menu: undefined });
  }, [store, failed, seekable]);
  useEffect(() => {
    store.setState({ scrub: undefined, volume: undefined, menu: undefined });
  }, [store, storyboardUrl]);
  const time = clampedSeconds(scrub ?? s.currentTime, s.duration);
  const vol = clampedSeconds(volume ?? s.volume, 1);
  const c = Math.min(1, Math.max(0, p.curvature || 0));
  const arc = useMemo(() => c ? buildCurvedPanelGeometry(W, H, c) : null, [c]);
  const scale = p.width / W;
  const shape = (x: number) => c ? curvedPanelPoseAtX(W, c, x) : undefined;
  const control = (x: number, y: number, child: React.ReactNode) => {
    const pose = shape(x);
    return (
      <ViroNode position={[x, y, (pose?.position[2] ?? 0) + 0.02]} rotation={pose?.rotation}>
        {child}
      </ViroNode>
    );
  };
  // Keep the slider's continuous hit surface on a chord in front of the arc.
  const trackZ = (shape(TRACK / 2 + 0.05)?.position[2] ?? 0) + 0.015;
  const choose = (fn: () => void) => () => {
    onInteraction?.();
    store.setState({ menu: undefined });
    fn();
  };
  const open = (which: DockState["menu"]) => () => {
    onInteraction?.();
    store.setState({ menu: menu === which ? undefined : which });
  };
  const skip = (seconds: number) => choose(() => {
    if (seekable) p.onSeek(clampedSeconds(time + seconds, s.duration));
  });
  const atlas = preview?.url === storyboardUrl ? preview : undefined;
  const tile = atlas && scrub !== undefined && muxStoryboardTileAt(atlas.board, time);
  const uv = tile && atlas && cinemaTileUV(atlas.board, tile);
  const ratio = tile ? tile.width / tile.height : 1;
  const imageWidth = Math.min(0.52, 0.30 * ratio);
  const imageHeight = imageWidth / ratio;
  const label = failed ? "Unable to play this video" :
    waiting ? (s.status === "loading" ? "Loading…" : "Buffering…") : undefined;
  const available = p.modes ?? screens;

  if (!Number.isFinite(scale) || scale <= 0) return null;
  return (
    <ViroNode position={p.position} scale={[scale, scale, scale]}>
      {arc ? (
        <ViroGeometry vertices={arc.vertices} normals={arc.normals} texcoords={arc.texcoords}
          triangleIndices={arc.triangleIndices} materials={[materials.panel]} shadowCastingBitMask={0}
          renderingOrder={layer.card} ignoreEventHandling />
      ) : <ViroUIPanel width={W} height={H} />}

      {label && (failed || !seekable) ? (
        <ViroNode position={[0, 0.08, 0.02]}>
          <ViroUIText text={label} width={1.4} bold align="center" lines={1} />
        </ViroNode>
      ) : (
        <>
          {control(-1.025, 0.08, <ViroUIText text={cinemaClock(seekable ? time : s.currentTime)}
            width={0.31} lines={1} align="center" bold={scrub !== undefined} />)}
          <ViroNode position={[0, 0.08, trackZ]}>
            <ViroUISlider width={TRACK} min={0} max={seekable ? s.duration : 1}
              steps={seekable ? Math.ceil(s.duration * 10) : 1}
              value={time} disabled={!seekable}
              onChange={(seconds) => {
                if (!seekable || !Number.isFinite(seconds)) return;
                onInteraction?.();
                store.setState({ scrub: seconds, menu: undefined });
              }}
              onChangeEnd={(seconds) => {
                store.setState({ scrub: undefined });
                onInteraction?.();
                if (seekable && Number.isFinite(seconds)) p.onSeek(clampedSeconds(seconds, s.duration));
              }} />
          </ViroNode>
          {control(1.025, 0.08, <ViroUIText text={seekable ? cinemaClock(s.duration) : "–:––"}
            width={0.31} align="center" lines={1} color={colors.secondaryText} />)}
        </>
      )}

      {control(-1.11, -0.077, <ViroUIIconButton icon={s.muted || vol === 0 ? "mute" : "volume"}
        onPress={choose(() => {
          if (vol === 0) p.onVolume(0.5);
          p.onMute(vol === 0 ? false : !s.muted);
        })} />)}
      {control(-0.79, -0.077, <ViroUISlider width={0.305} value={s.muted ? 0 : vol} steps={100}
        onChange={(v) => {
          if (!Number.isFinite(v)) return;
          onInteraction?.();
          store.setState({ volume: v, menu: undefined });
          if (s.muted && v > 0) p.onMute(false);
          p.onVolume(v);
        }}
        onChangeEnd={() => { store.setState({ volume: undefined }); onInteraction?.(); }} />)}
      {control(-0.343, -0.077, <ViroUIButton label="−10s" width={0.26} tone="secondary"
        disabled={!seekable || time === 0} onPress={skip(-10)} />)}
      {control(0, -0.077, <ViroUIIconButton
        icon={failed || s.status === "ended" ? "refresh" : paused ? "play" : "pause"}
        tone={failed ? "danger" : "primary"} size={0.16}
        disabled={failed && !p.onRetry} onPress={choose(failed ? () => p.onRetry?.() : p.onTogglePlay)} />)}
      {control(0.343, -0.077, <ViroUIButton label="+10s" width={0.26} tone="secondary"
        disabled={!seekable || time >= s.duration} onPress={skip(10)} />)}
      {control(0.642, -0.077, <ViroUIButton label="CC" width={0.18} disabled={!p.onCaptions}
        tone={p.captions ? "primary" : "secondary"} onPress={choose(() => p.onCaptions?.(!p.captions))} />)}
      {control(0.859, -0.077, <ViroUIIconButton icon="settings" disabled={!p.onRate && !p.onQuality}
        tone={menu === "settings" ? "primary" : "secondary"} onPress={open("settings")} />)}
      {control(1.089, -0.077, <ViroUIButton label="View" width={0.224}
        tone={menu === "screen" ? "primary" : "secondary"} onPress={open("screen")} />)}

      {menu === "screen" && (
        <ViroNode position={[0, 0.315, 0.045]}>
          <ViroUIPanel width={2.05} height={0.24}>
            {screens.map((mode, i) => (
              <ViroUIButton key={mode} label={MODES[mode]} width={0.362} x={(i - 2) * 0.393}
                disabled={!available.includes(mode)} tone={p.mode === mode ? "primary" : "secondary"}
                onPress={choose(() => p.onMode(mode))} />
            ))}
          </ViroUIPanel>
        </ViroNode>
      )}
      {menu === "settings" && (
        <ViroNode position={[0, 0.395, 0.045]}>
          <ViroUIPanel width={2.18} height={0.39}>
            <ViroUIText text="Max quality" x={-0.83} y={0.083} width={0.41} lines={1} />
            {qualityCaps.map((q, i) => (
              <ViroUIButton key={q ?? "auto"} label={q ?? "Auto"} x={-0.43 + i * 0.328}
                width={0.302} y={0.083} disabled={!p.onQuality || (!!q && parseInt(q, 10) < parseInt(p.minQuality ?? "0", 10))}
                tone={q === p.quality ? "primary" : "secondary"} onPress={choose(() => p.onQuality?.(q))} />
            ))}
            <ViroUIText text="Speed" x={-0.83} y={-0.083} width={0.41} lines={1} />
            {rates.map((r, i) => (
              <ViroUIButton key={r} label={r + "×"} x={-0.453 + i * 0.273}
                width={0.248} y={-0.083} disabled={!p.onRate}
                tone={r === (p.rate ?? 1) ? "primary" : "secondary"} onPress={choose(() => p.onRate?.(r))} />
            ))}
          </ViroUIPanel>
        </ViroNode>
      )}
      {seekable && !menu && (scrub !== undefined || waiting) && (
        <ViroNode position={[scrub === undefined ? 0 : (time / s.duration - 0.5) * TRACK, 0.285, 0.04]}
          ignoreEventHandling>
          <ViroUIPanel width={0.59} height={uv ? 0.48 : 0.16} y={uv ? 0.16 : 0} />
          {uv && atlas && <ViroQuad position={[0, 0.21, 0.008]} width={imageWidth} height={imageHeight}
            materials={[atlas.material]} uvCoordinates={uv} renderingOrder={layer.highlight}
            shadowCastingBitMask={0} ignoreEventHandling />}
          <ViroUIText text={scrub !== undefined ? cinemaClock(time) : label ?? ""}
            align="center" bold width={0.47} lines={1} />
        </ViroNode>
      )}
    </ViroNode>
  );
}
