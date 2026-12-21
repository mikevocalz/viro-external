import React, { useEffect } from "react";
import { create } from "zustand";
import { ViroNode } from "@reactvision/react-viro";
import {
  SpatialVideoPlayer,
  SpatialVideoPlayerView,
  useSpatialVideoPlayer,
  useSpatialVideoPlayerSnapshot,
  type MediaSource,
  type SpatialVideoPlayerSnapshot,
  type VideoPresentation,
} from "@viro-external/media";
import type { Vec3 } from "@viro-external/core";
import { CinemaControls } from "./CinemaControls";
import {
  SpatialPanel,
  type SpatialPanelShape,
} from "./SpatialPanel";

export type SpatialVideoPlayerPanelProps = {
  player: SpatialVideoPlayer;
  title?: string;
  width?: number;
  height?: number;
  shape?: SpatialPanelShape;
  presentation?: VideoPresentation;
  curvature?: number;
  position?: Vec3;
  rotation?: Vec3;
  onStatusChange?: (
    snapshot: SpatialVideoPlayerSnapshot
  ) => void;
  onClose?: () => void;
};

const PRESENTATIONS: readonly VideoPresentation[] = ["flat", "curved", "360"];

type VideoPresentationStore = {
  modes: Record<string, VideoPresentation>;
  setMode: (id: string, mode: VideoPresentation) => void;
  clearMode: (id: string) => void;
};

const useVideoPresentationStore = create<VideoPresentationStore>((set) => ({
  modes: {},
  setMode: (id, mode) => set((state) => ({ modes: { ...state.modes, [id]: mode } })),
  clearMode: (id) => set((state) => {
    const modes = { ...state.modes };
    delete modes[id];
    return { modes };
  }),
}));

export function SpatialVideoPlayerPanel({
  player,
  title = "Video",
  width = 1.8,
  height = 1.18,
  shape = "rounded",
  presentation = "flat",
  curvature = 0.32,
  position,
  rotation,
  onStatusChange,
  onClose,
}: SpatialVideoPlayerPanelProps): React.ReactElement {
  const snapshot = useSpatialVideoPlayerSnapshot(player);
  const instanceId = React.useId();
  const mode = useVideoPresentationStore((state) => state.modes[instanceId] ?? presentation);
  const setMode = useVideoPresentationStore((state) => state.setMode);
  const clearMode = useVideoPresentationStore((state) => state.clearMode);
  const videoWidth = width * 0.92;
  const videoHeight = height * 0.65;
  const controlsY = -height * 0.4;

  useEffect(() => {
    onStatusChange?.(snapshot);
  }, [onStatusChange, snapshot]);

  useEffect(() => {
    setMode(instanceId, presentation);
    return () => clearMode(instanceId);
  }, [instanceId, presentation, setMode, clearMode]);

  return (
    <SpatialPanel
      title={title}
      subtitle={snapshot.status.duration > 0
        ? `${snapshot.status.status} · ${formatTime(snapshot.status.currentTime)} / ${formatTime(snapshot.status.duration)}`
        : snapshot.status.status}
      width={width}
      height={height}
      shape={shape}
      curvature={curvature}
      position={position}
      rotation={rotation}
      onClose={onClose}
    >
      <SpatialVideoPlayerView
        player={player}
        presentation={mode}
        width={videoWidth}
        height={videoHeight}
        curvature={curvature}
        position={[0, height * 0.08, 0.02]}
      />

      <ViroNode position={[0, controlsY, 0.045]}>
        <CinemaControls
          width={videoWidth}
          status={snapshot.status}
          paused={snapshot.paused}
          mode={mode}
          modes={PRESENTATIONS}
          onMode={(next) => {
            if (PRESENTATIONS.includes(next as VideoPresentation)) {
              setMode(instanceId, next as VideoPresentation);
            }
          }}
          onTogglePlay={() => player.togglePlay()}
          onSeek={(seconds) => player.seekTo(seconds)}
          onMute={(next) => player.setMuted(next)}
          onVolume={(next) => player.setVolume(next)}
        />
      </ViroNode>
    </SpatialPanel>
  );
}

export type VideoPlayerPanelProps = Omit<
  SpatialVideoPlayerPanelProps,
  "player"
> & {
  source: MediaSource;
  defaultPaused?: boolean;
  defaultMuted?: boolean;
  defaultLoop?: boolean;
};

export function VideoPlayerPanel({
  source,
  defaultPaused = false,
  defaultMuted = false,
  defaultLoop = false,
  ...panelProps
}: VideoPlayerPanelProps): React.ReactElement {
  const player = useSpatialVideoPlayer(
    source,
    (instance) => {
      instance.setMuted(defaultMuted);
      instance.setLoop(defaultLoop);
      if (!defaultPaused) instance.play();
    }
  );

  return (
    <SpatialVideoPlayerPanel
      {...panelProps}
      player={player}
    />
  );
}

function formatTime(seconds: number): string {
  const safe = Math.max(
    0,
    Number.isFinite(seconds) ? seconds : 0
  );
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
