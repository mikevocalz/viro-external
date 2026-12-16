import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { ViroUIImage, ViroNode } from "@reactvision/react-viro";
import { SpatialVideo } from "./SpatialVideo";
import {
  buildMuxThumbnailUrl,
  muxPlaybackFingerprint,
  normalizeMuxSource,
} from "./providers/mux";
import type {
  MuxMaxResolution,
  MuxMediaSource,
  SpatialPlayerStatus,
  SpatialVideoHandle,
  Vec3,
  VideoPresentation,
  VideoStereoMode,
} from "./types";

export type MuxPosterSource =
  | boolean
  | string
  | { uri: string };

export type MuxSpatialPlayerProps = {
  source: MuxMediaSource | string;
  presentation?: VideoPresentation;
  width?: number;
  height?: number;
  curvature?: number;
  segments?: number;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  stereoMode?: VideoStereoMode;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  volume?: number;
  poster?: MuxPosterSource;
  posterTime?: number;
  onStatusChange?: (status: SpatialPlayerStatus) => void;
  onPlaybackReady?: () => void;
  onError?: (error: Error) => void;
};

export type MuxSpatialPlayerHandle = {
  play: () => Promise<void>;
  pause: () => Promise<void>;
  replay: () => Promise<void>;
  retry: () => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  seekBy: (seconds: number) => Promise<void>;
  setMuted: (muted: boolean) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  setLoop: (loop: boolean) => Promise<void>;
  setMaxResolution: (maxResolution?: MuxMaxResolution) => Promise<void>;
  replace: (source: MuxMediaSource | string) => Promise<void>;
  release: () => Promise<void>;
  getStatus: () => SpatialPlayerStatus;
};

function asMuxSource(source: MuxMediaSource | string): MuxMediaSource {
  return normalizeMuxSource(
    typeof source === "string"
      ? { provider: "mux", playbackId: source }
      : source
  );
}

function errorMessage(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (
    typeof value === "object" &&
    value !== null &&
    "nativeEvent" in value
  ) {
    const nativeEvent = (value as {
      nativeEvent?: { error?: string };
    }).nativeEvent;
    if (nativeEvent?.error) return nativeEvent.error;
  }
  return String(value);
}

export const MuxSpatialPlayer = forwardRef<
  MuxSpatialPlayerHandle,
  MuxSpatialPlayerProps
>(function MuxSpatialPlayer(
  {
    source,
    presentation = "flat",
    width = 1.6,
    height = 0.9,
    curvature = 0.35,
    segments = 32,
    position,
    rotation,
    scale,
    stereoMode = "None",
    autoPlay = false,
    muted: controlledMuted = false,
    loop: controlledLoop = false,
    volume: controlledVolume = 1,
    poster = true,
    posterTime,
    onStatusChange,
    onPlaybackReady,
    onError,
  },
  ref
) {
  const incomingSource = asMuxSource(source);
  const incomingFingerprint = muxPlaybackFingerprint(incomingSource);

  const videoRef = useRef<SpatialVideoHandle | null>(null);
  const pendingResumeAt = useRef<number | null>(null);
  const releasedRef = useRef(false);
  const attempt = useRef(0);

  const [muxSource, setMuxSource] = useState<MuxMediaSource>(
    () => incomingSource
  );
  const [paused, setPaused] = useState(!autoPlay);
  const [muted, setMuted] = useState(controlledMuted);
  const [volume, setVolume] = useState(
    Math.min(1, Math.max(0, controlledVolume))
  );
  const [looping, setLooping] = useState(controlledLoop);
  const [released, setReleased] = useState(false);
  const [showPoster, setShowPoster] = useState(
    poster !== false && presentation !== "360"
  );
  const [status, setStatus] = useState<SpatialPlayerStatus>({
    status: "loading",
    currentTime: 0,
    duration: 0,
    muted: controlledMuted,
    volume: Math.min(1, Math.max(0, controlledVolume)),
    loop: controlledLoop,
  });

  const previousPresentation = useRef(presentation);
  // The built-in video and sphere are different native views. Restore their
  // shared time after buffering when the scene changes projection.
  React.useLayoutEffect(() => {
    if (presentation === previousPresentation.current) return;
    previousPresentation.current = presentation;
    pendingResumeAt.current = statusRef.current.currentTime;
  }, [presentation]);

  const statusRef = useRef(status);
  statusRef.current = status;

  const patchStatus = (
    patch: Partial<SpatialPlayerStatus>
  ) => {
    setStatus((current) => {
      const next = { ...current, ...patch };
      statusRef.current = next;
      return next;
    });
  };

  // Reset playback only when the actual playback identity changes, not when a
  // parent recreates an equivalent inline source object.
  useEffect(() => {
    pendingResumeAt.current = null;
    releasedRef.current = false;
    setReleased(false);
    setMuxSource(incomingSource);
    setPaused(!autoPlay);
    setShowPoster(
      poster !== false && presentation !== "360"
    );
    patchStatus({
      status: "loading",
      currentTime: 0,
      duration: 0,
      error: undefined,
    });
    // incomingSource is intentionally keyed by the stable playback fingerprint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingFingerprint]);

  useEffect(() => {
    if (!releasedRef.current) {
      setPaused(!autoPlay);
    }
  }, [autoPlay]);

  useEffect(() => {
    setMuted(controlledMuted);
    patchStatus({ muted: controlledMuted });
  }, [controlledMuted]);

  useEffect(() => {
    const next = Math.min(1, Math.max(0, controlledVolume));
    setVolume(next);
    patchStatus({ volume: next });
  }, [controlledVolume]);

  useEffect(() => {
    setLooping(controlledLoop);
    patchStatus({ loop: controlledLoop });
  }, [controlledLoop]);

  useEffect(() => {
    if (poster === false || presentation === "360") {
      setShowPoster(false);
    }
  }, [poster, presentation]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [onStatusChange, status]);

  const posterSource = useMemo(() => {
    if (
      poster === false ||
      presentation === "360"
    ) {
      return null;
    }
    if (typeof poster === "string") {
      return { uri: poster };
    }
    if (
      typeof poster === "object" &&
      poster !== null
    ) {
      return poster;
    }
    return {
      uri: buildMuxThumbnailUrl(muxSource, {
        time: posterTime,
        width: 1280,
      }),
    };
  }, [muxSource, poster, posterTime, presentation]);

  useImperativeHandle(
    ref,
    () => {
      const ensureActive = () => {
        if (releasedRef.current) {
          throw new Error(
            "MuxSpatialPlayer has been released. Replace the source before issuing playback commands."
          );
        }
      };

      return {
        async play() {
          ensureActive();
          setPaused(false);
          patchStatus({ status: "playing" });
        },
        async pause() {
          ensureActive();
          setPaused(true);
          patchStatus({ status: "paused" });
        },
        async retry() {
          ensureActive();
          // Remount only the failed decoder. The parent keeps the chosen
          // rendition, pause intent, volume, mute and loop settings.
          const last = statusRef.current;
          if (pendingResumeAt.current == null && Number.isFinite(last.currentTime) && last.currentTime > 0) {
            pendingResumeAt.current = last.currentTime;
          }
          attempt.current += 1;
          patchStatus({ status: "loading", error: undefined });
        },
        async replay() {
          ensureActive();
          videoRef.current?.seekToTime(0);
          patchStatus({
            status: "playing",
            currentTime: 0,
          });
          setPaused(false);
        },
        async seekTo(seconds: number) {
          ensureActive();
          const next = Math.max(0, seconds);
          videoRef.current?.seekToTime(next);
          patchStatus({ currentTime: next });
        },
        async seekBy(seconds: number) {
          ensureActive();
          const next = Math.max(
            0,
            statusRef.current.currentTime + seconds
          );
          videoRef.current?.seekToTime(next);
          patchStatus({ currentTime: next });
        },
        async setMuted(nextMuted: boolean) {
          ensureActive();
          setMuted(nextMuted);
          patchStatus({ muted: nextMuted });
        },
        async setVolume(nextVolume: number) {
          ensureActive();
          const next = Math.min(
            1,
            Math.max(0, nextVolume)
          );
          setVolume(next);
          patchStatus({ volume: next });
        },
        async setLoop(nextLoop: boolean) {
          ensureActive();
          setLooping(nextLoop);
          patchStatus({ loop: nextLoop });
        },
        async setMaxResolution(maxResolution) {
          ensureActive();
          if (normalizeMuxSource(muxSource).playbackToken && maxResolution) {
            throw new Error(
              "Signed Mux playback requires max resolution to be encoded in the playback JWT."
            );
          }

          pendingResumeAt.current = statusRef.current.currentTime;
          setMuxSource((current) => {
            const candidate = {
              ...current,
              maxResolution,
            };

            try {
              return normalizeMuxSource(candidate);
            } catch {
              return normalizeMuxSource({
                ...candidate,
                minResolution: undefined,
              });
            }
          });
          patchStatus({ status: "loading" });
        },
        async replace(nextSource) {
          const normalized = asMuxSource(nextSource);
          pendingResumeAt.current = null;
          releasedRef.current = false;
          setReleased(false);
          setMuxSource(normalized);
          setShowPoster(
            poster !== false && presentation !== "360"
          );
          patchStatus({
            status: "loading",
            currentTime: 0,
            duration: 0,
            error: undefined,
          });
        },
        async release() {
          pendingResumeAt.current = null;
          releasedRef.current = true;
          setReleased(true);
          setPaused(true);
          setShowPoster(false);
          patchStatus({
            status: "idle",
            currentTime: 0,
            duration: 0,
            error: undefined,
          });
        },
        getStatus() {
          return statusRef.current;
        },
      };
    },
    [muxSource, poster, presentation]
  );

  const activeAttempt = attempt.current;
  const restoreTime = () => {
    const time = pendingResumeAt.current;
    if (time == null || !videoRef.current) return;
    pendingResumeAt.current = null;
    if (time > 0) {
      videoRef.current.seekToTime(time);
      return time;
    }
  };

  return (
    <ViroNode
      position={position}
      rotation={rotation}
      scale={scale}
    >
      {!released ? (
        <SpatialVideo
          key={activeAttempt}
          ref={videoRef}
          source={muxSource}
          presentation={presentation}
          width={width}
          height={height}
          curvature={curvature}
          segments={segments}
          stereoMode={stereoMode}
          paused={paused}
          muted={muted}
          loop={looping}
          volume={volume}
          onBufferStart={() => {
            if (releasedRef.current || activeAttempt !== attempt.current) return;
            patchStatus({ status: "buffering" });
          }}
          onBufferEnd={() => {
            if (releasedRef.current || activeAttempt !== attempt.current) return;
            restoreTime();
            patchStatus({
              status: paused ? "ready" : "playing",
            });
            onPlaybackReady?.();
          }}
          onUpdateTime={(currentTime, duration) => {
            if (releasedRef.current || activeAttempt !== attempt.current) return;
            // The first tick still describes the frame before our seek.
            const restored = duration > 0 ? restoreTime() : undefined;
            if (showPoster && currentTime > 0.01) {
              setShowPoster(false);
            }
            patchStatus({
              status: paused ? "paused" : "playing",
              currentTime: restored ?? currentTime,
              duration,
            });
          }}
          onFinish={() => {
            if (releasedRef.current || activeAttempt !== attempt.current) return;
            patchStatus({
              status: looping ? "playing" : "ended",
            });
          }}
          onError={(event) => {
            if (releasedRef.current || activeAttempt !== attempt.current) return;
            const message = errorMessage(event);
            const error = new Error(message);
            patchStatus({
              status: "error",
              error: message,
            });
            onError?.(error);
          }}
        />
      ) : null}

      {!released && showPoster && posterSource ? (
        <ViroNode position={[0, 0, 0.01]} ignoreEventHandling>
          <ViroUIImage source={posterSource} width={width} height={height} />
        </ViroNode>
      ) : null}
    </ViroNode>
  );
});
