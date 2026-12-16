import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { ViroExternalVideo, ViroNode, ViroQuad, ViroUI, isVisionOS, isXRHeadset, isWeb } from "@reactvision/react-viro";
import type { Vec3 } from "@viro-external/core";
import {
  MuxSpatialPlayer, buildMuxStoryboardVttUrl, buildMuxThumbnailUrl, normalizeMuxSource,
  type MuxMediaSource, type MuxPosterSource, type SpatialPlaybackAdapter,
  type SpatialPlayerStatus, type VideoPresentation, type VideoStereoMode,
} from "@viro-external/media";
import { SpatialPanel, type SpatialPanelShape } from "./SpatialPanel";
import { PanelImage, PanelText } from "./PanelContent";
import { SpatialMediaSurface } from "./SpatialMediaSurface";
import { CinemaControls, type CinemaMode } from "./CinemaControls";
import { CinemaCaptions, CinemaCompanion, canShowGuide, type CinemaCompanionContent } from "./CinemaCompanion";
import { cinemaLayout, cinemaModes, cinemaPlaybackPath } from "./cinemaLayout";
import { useCinemaPlayback } from "./useCinemaPlayback";

export type MuxSpatialPlayerPanelProps = {
  source: MuxMediaSource | string;
  title?: string;
  width?: number;
  height?: number;
  shape?: SpatialPanelShape;
  presentation?: VideoPresentation;
  /** Set this for a 2:1 equirectangular video that starts in a window. */
  projection?: "rectilinear" | "equirectangular";
  stereoMode?: VideoStereoMode;
  adapter?: SpatialPlaybackAdapter;
  aspectRatio?: number;
  pixelSize?: { width: number; height: number };
  curvature?: number;
  position?: Vec3;
  rotation?: Vec3;
  panoramaRotation?: Vec3;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  poster?: MuxPosterSource;
  posterTime?: number;
  guide?: CinemaCompanionContent;
  guidePosition?: Vec3;
  autoHideMs?: number;
  onStatusChange?: (status: SpatialPlayerStatus) => void;
  onModeChange?: (mode: CinemaMode) => void;
  /** The scene owns ambient lights and passthrough. Restore them on false. */
  onTheaterChange?: (dim: boolean) => void;
  onClose?: () => void;
};

type UI = { mode: CinemaMode; closed: boolean; guide: boolean; captions: boolean;
  hidden: boolean; busy: boolean; interaction: number; curve: number };

export function MuxSpatialPlayerPanel(props: MuxSpatialPlayerPanelProps) {
  const holder = useRef<StoreApi<UI> | null>(null);
  const store = holder.current ??= createStore<UI>(() => ({
    mode: props.presentation ?? "flat", closed: false, guide: false, captions: false,
    hidden: false, busy: false, interaction: 0, curve: props.curvature ?? 0.32,
  }));
  const closed = useStore(store, s => s.closed);
  if (closed) return null;
  const path = cinemaPlaybackPath({ isVisionOS: isVisionOS(), isWeb }, !!props.adapter, props.stereoMode);
  const protectedVideo = typeof props.source !== "string" && (props.source.drmToken || props.source.tokens?.drm);
  if (protectedVideo || path === "needsMono" || path === "needsAdapter") {
    const message = protectedVideo ? "This video requires a secure player."
      : path === "needsMono" ? "Choose a monoscopic video to watch on Vision Pro."
      : "Playback on Vision Pro requires a native video adapter.";
    return (
      <SpatialPanel title={props.title ?? "Video"} position={props.position ?? [0, 0, -2]}
        height={0.32} onClose={() => { store.setState({ closed: true }); props.onClose?.(); }}>
        <PanelText text={message} align="center" width={1.4} height={0.14} />
      </SpatialPanel>
    );
  }
  return <Cinema {...props} adapter={path === "external" ? props.adapter : undefined} store={store} />;
}

function Cinema({
  source, title = "Video", width = 1.85, height = 1.29, shape = "rounded",
  position = [0, 0, -2], rotation, panoramaRotation, autoPlay = false, muted = false,
  loop = false, poster = true, posterTime, presentation = "flat", projection, stereoMode = "None",
  adapter: engine, pixelSize, aspectRatio, guide, guidePosition, autoHideMs = 4000, onStatusChange,
  onModeChange, onTheaterChange, onClose, store, curvature = 0.32,
}: MuxSpatialPlayerPanelProps & { store: StoreApi<UI> }) {
  const ui = useStore(store);
  const media = normalizeMuxSource(typeof source === "string" ? { provider: "mux", playbackId: source } : source);
  const panorama = projection ? projection === "equirectangular" : presentation === "360";
  const modes = cinemaModes(panorama, !!engine || (!isXRHeadset && !isWeb && stereoMode === "None"));
  const mode = modes.includes(ui.mode) ? ui.mode : "flat";
  const immersive = mode === "360";
  const curved = mode === "curved";
  const arc = curved ? Math.max(0.05, Math.min(1, ui.curve)) : 0;
  const ratio = aspectRatio ?? (panorama ? 2 : 16/9);
  const box = cinemaLayout(width, height, mode, ratio);
  const pixels = useMemo(() => ({
    width: pixelSize?.width ?? (panorama ? 2048 : 1920),
    height: pixelSize?.height ?? (panorama ? 1024 : 1080),
  }), [pixelSize?.width, pixelSize?.height, panorama]);
  const p = useCinemaPlayback({ source: media, adapter: engine, autoPlay, muted, loop, onStatusChange });
  const { status, frame, binding, intent, send } = p;
  const { materials } = ViroUI.useTheme();
  const wake = useCallback(() => store.setState(s => ({ hidden: false, interaction: s.interaction + 1 })), [store]);
  useEffect(() => { store.setState({ mode: presentation }); }, [presentation, store]);
  useEffect(() => { store.setState({ curve: curvature }); }, [curvature, store]);
  useEffect(() => { wake(); }, [mode, media.playbackId, wake]);
  const dim = useRef(onTheaterChange);
  dim.current = onTheaterChange;
  useEffect(() => {
    if (mode !== "theater") return;
    const restore = dim.current;
    restore?.(true);
    return () => restore?.(false);
  }, [mode]);
  const canHide = !immersive && !ui.busy && autoHideMs > 0 && status.status === "playing";
  useEffect(() => {
    if (!canHide) { store.setState({ hidden: false }); return; }
    const timer = setTimeout(() => store.setState({ hidden: true }), autoHideMs);
    return () => clearTimeout(timer);
  }, [canHide, ui.interaction, autoHideMs, store]);
  const hasGuide = canShowGuide(guide);
  const seek = (t: number) => send("seekTo", t);
  const posterSource = !poster || immersive || frame?.firstFrame || status.status === "error" ? undefined
    : typeof poster === "string" ? { uri: poster } : typeof poster === "object" ? poster
    : media.playbackToken && !media.thumbnailToken ? undefined
    : { uri: buildMuxThumbnailUrl(media, { time: posterTime, width: 1280 }) };
  const controlsWidth = box.width * 0.975;
  const captionsY = immersive ? box.height / 2 + 0.31 : box.y - box.videoH / 2 + 0.11;
  const captionWidth = Math.min(1.5, box.width * 0.87);
  const transcript = guide?.transcript;
  const screen: Vec3 = [0, box.y, 0.018];
  return (
    <ViroNode>
      {engine && binding && (
        <ViroExternalVideo key={binding.id} material={binding.material} sourceKey={binding.id}
          sourceClass={engine.sourceClass} pixelSize={pixels} resizeMode="contain" onError={() => p.surfaceError(binding.id)} />
      )}
      {engine && binding && immersive && (
        <SpatialMediaSurface textureOrigin="top-left" materialName={binding.material} presentation="immersive360"
          rotation={panoramaRotation ?? [0, 90, 0]} segments={96} />
      )}
      <SpatialPanel title={title} subtitle={frame?.isLive ? "Live" : immersive ? "360°" : undefined}
        position={position} rotation={rotation} width={box.width} height={box.height}
        shape={curved ? "curved" : shape === "curved" ? "rounded" : shape}
        curvature={arc} variant={mode === "theater" ? "solid" : "glass"}
        onClose={() => { store.setState({ closed: true }); onClose?.(); }}
        headerActions={[
          ...(hasGuide ? [{ id: "guide", label: ui.guide ? "Hide" : "Guide",
            onPress: () => store.setState({ guide: !ui.guide }) }] : []),
          ...(curved ? [{ id: "bend", label: "Curve",
            onPress: () => store.setState({ curve: arc >= 0.75 ? 0.15 : arc + 0.15 }) }] : []),
          ...(ui.hidden ? [{ id: "controls", label: "Show", onPress: wake }] : []),
        ]}>
        {engine ? (
          binding && !immersive && (
            <ViroNode onClick={wake}>
              <SpatialMediaSurface textureOrigin="top-left" materialName={binding.material} presentation={curved ? "curved" : "flat"}
                width={box.videoW} height={box.videoH} curvature={arc} position={screen} />
              {posterSource && <PanelImage source={posterSource} width={box.videoW} height={box.videoH}
                position={[0, box.y, 0.025]} />}
            </ViroNode>
          )
        ) : (
          <MuxSpatialPlayer ref={p.fallback} source={source}
            presentation={immersive ? "360" : curved ? "curved" : "flat"} stereoMode={stereoMode}
            width={box.videoW} height={box.videoH} position={immersive ? undefined : screen}
            autoPlay={autoPlay} muted={muted} loop={loop} curvature={arc} poster={poster}
            posterTime={posterTime} onStatusChange={p.onStatus} />
        )}
        {ui.hidden && !immersive && (
          <ViroQuad width={box.videoW} height={box.videoH} position={[0, box.y, 0.035]}
            materials={[materials.panel]} opacity={0.001} onClick={wake} />
        )}
        {ui.captions && (transcript?.length ? (
          <CinemaCaptions width={captionWidth} currentTime={status.currentTime}
            position={[0, captionsY, 0.055]} cues={transcript} />
        ) : frame?.caption ? (
          <PanelText width={captionWidth} height={0.13} text={frame.caption} align="center"
            weight="bold" position={[0, captionsY, 0.055]} />
        ) : null)}
        {!ui.hidden && (
          <CinemaControls width={controlsWidth} position={[0, box.dockY, 0.045]} curvature={arc}
            status={status} mode={mode} modes={modes}
            onMode={next => { store.setState({ mode: next }); onModeChange?.(next); }}
            onInteraction={wake} onBusyChange={busy => store.setState({ busy })}
            onTogglePlay={() => {
              intent.current.play = status.status !== "playing" && status.status !== "buffering";
              send(intent.current.play ? "play" : "pause");
            }}
            onSeek={seek} onMute={m => { intent.current.muted = m; send("setMuted", +m); }}
            onVolume={v => { intent.current.volume = v; send("setVolume", v); }}
            rate={frame?.playbackRate} onRate={engine ? rate => {
              intent.current.rate = rate; send("setPlaybackRate", rate);
            } : undefined}
            quality={p.quality} onQuality={media.playbackToken ? undefined : p.qualityChange}
            minQuality={media.minResolution}
            storyboardUrl={frame?.isLive || (media.playbackToken && !media.storyboardToken)
              ? undefined : buildMuxStoryboardVttUrl(media)}
            onRetry={() => p.restart()} captions={ui.captions}
            onCaptions={transcript?.length || frame?.captionTracks.length ? enabled => {
              store.setState({ captions: enabled });
              intent.current.captions = enabled;
              if (!transcript?.length) send("setCaptionTrack", enabled ? 0 : -1);
            } : undefined} />
        )}
      </SpatialPanel>
      {ui.guide && hasGuide && (
        <CinemaCompanion content={guide} playbackId={media.playbackId} currentTime={status.currentTime}
          position={guidePosition ?? [position[0] + box.width / 2 + 0.76, position[1], position[2]]}
          onSeek={seek} onClose={() => store.setState({ guide: false })} />
      )}
    </ViroNode>
  );
}
