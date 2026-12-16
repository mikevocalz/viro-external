import type { MuxMediaSource, SpatialPlayerStatus } from "./types";

export type SpatialPlaybackCommand = "play" | "pause" | "seekTo" | "setMuted" |
  "setVolume" | "setLoop" | "setPlaybackRate" | "setCaptionTrack";

export type SpatialFrameStatus = SpatialPlayerStatus & {
  playbackRate: number;
  firstFrame: boolean;
  caption: string;
  captionTracks: readonly string[];
  captionTrack: number;
  isLive?: boolean;
  bufferedPosition?: number;
  surfaceAttached?: boolean;
};

export type SpatialPlaybackSession = {
  id: string;
  command(command: SpatialPlaybackCommand, value?: number): Promise<void>;
  release(): Promise<void>;
};

/** A producer sends status across the bridge. Frames stay on the native surface. */
export type SpatialPlaybackAdapter = {
  sourceClass: { android: string; apple: string };
  open(source: MuxMediaSource, update: (state: SpatialFrameStatus) => void): SpatialPlaybackSession;
};
