import type {
  MuxMediaSource, SpatialPlaybackAdapter, SpatialFrameStatus,
} from "@viro-external/media";

export type MuxSpatialModule = {
  open(id: string, source: MuxMediaSource): Promise<void>;
  command(id: string, command: string, value: number): Promise<void>;
  subscribe(listener: (event: SpatialFrameStatus & { id: string }) => void): () => void;
};

let sequence = 0;
const runtime = Date.now().toString(36) + Math.random().toString(36).slice(2);
const sourceClass = {
  android: "com.mux.reactnativeplayer.ViroMuxSurfaces",
  apple: "MuxSpatialVideoFrames",
};

/** Create once per app. A missing native module keeps Viro's built-in playback path. */
export function createMuxAdapter(native: MuxSpatialModule | null): SpatialPlaybackAdapter | undefined {
  if (!native) return undefined;
  return {
    sourceClass,
    open(source, update) {
      if (source.drmToken || source.tokens?.drm) throw new Error("Protected playback requires a secure player view.");
      const id = "mux_" + runtime + "_" + ++sequence;
      let closed = false;
      let closing: Promise<void> | undefined;
      const unsubscribe = native.subscribe(({ id: sender, ...status }) => {
        if (sender === id && !closed) update(status);
      });
      // Commands wait for initialization. The user can close a window while the
      // native module is still opening it, including a Strict Mode remount.
      const ready = Promise.resolve().then(() => native.open(id, {
        ...source, playbackToken: source.playbackToken ?? source.tokens?.playback,
      }));
      let tail: Promise<void> = ready.catch(() => {});
      return {
        id,
        command(op, value = 0) {
          if (closed || !Number.isFinite(value)) return Promise.reject(new Error("Invalid player command."));
          const action = tail.then(async () => {
            await ready;
            if (!closed) await native.command(id, op, value);
          });
          tail = action.catch(() => {});
          return action;
        },
        release() {
          if (!closing) {
            closed = true;
            unsubscribe();
            closing = tail.then(() => native.command(id, "release", 0));
          }
          return closing;
        },
      };
    },
  };
}

const routes = {
  summary: "summarize",
  chapters: "chapters",
  moments: "key-moments",
  transcript: "transcript",
} as const;

type Cue = { start: number; text: string; end?: number };
type Section = keyof typeof routes;
type GuideOptions = {
  /** Trusted application backend, without the /mux/robots suffix. */
  baseUrl: string;
  assetId: (playbackId: string) => string;
  /** Supply an authenticated app client here. Never send Mux API keys from a device. */
  request?: typeof fetch;
};

/** Request only the section the viewer explicitly selects. Matches the Mux example server. */
export function createMuxGuideLoader({ baseUrl, assetId, request = fetch }: GuideOptions) {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash)
    throw new Error("Use an HTTPS application endpoint without embedded credentials.");
  return async (kind: Section, playbackId: string, signal: AbortSignal): Promise<string | Cue[]> => {
    const id = assetId(playbackId).trim();
    if (!id) throw new Error("Missing asset ID.");
    const response = await request(base.href.replace(/\/$/, "") + "/mux/robots/" + routes[kind], {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetId: id }), signal, redirect: "error",
    });
    if (!response.ok) throw new Error("Video guide unavailable.");
    const data = await response.json();
    if (kind === "summary") {
      const summary = [data?.title, data?.description].filter(value => typeof value === "string" && value.trim());
      if (!summary.length) throw new Error("Empty video summary.");
      return summary.join("\n\n");
    }
    const rows = kind === "transcript" ? data?.cues : data;
    if (!Array.isArray(rows)) throw new Error("Invalid video timeline.");
    const result: Cue[] = [];
    for (const row of rows) {
      const start = row?.startTime, end = row?.endTime;
      const text = kind === "transcript" ? row?.text : row?.title;
      if (!Number.isFinite(start) || start < 0 || typeof text !== "string" || !text.trim()) continue;
      const cue: Cue = { start, text: text.trim() };
      if (Number.isFinite(end) && end > start) cue.end = end;
      result.push(cue);
    }
    return result;
  };
}
