/** Time offsets are in the player's timeline, in seconds. */
export type CinemaCue = { start: number; end?: number; text: string };
export type CinemaSection = "chapters" | "transcript" | "moments" | "summary";
export type CinemaCompanionContent = {
  chapters?: readonly CinemaCue[];
  transcript?: readonly CinemaCue[];
  moments?: readonly CinemaCue[];
  summary?: string;
  playlist?: readonly { playbackId: string; title: string }[];
  onSelect?: (playbackId: string) => void;
  /** Return null to cancel. The host owns keyboard, dictation and focus. */
  onSearch?: (query: string, signal: AbortSignal) => Promise<string | null>;
  /** Resolve playback IDs to Mux asset IDs on the server. Never ship API keys. */
  load?: (
    kind: CinemaSection,
    playbackId: string,
    signal: AbortSignal,
  ) => Promise<string | readonly CinemaCue[]>;
};

export const labels = {
  chapters: "Chapters",
  moments: "Key moments",
  transcript: "Transcript",
  summary: "Summary",
  playlist: "Playlist",
};
export type Tab = keyof typeof labels;
const tabs = Object.keys(labels) as Tab[];

export function availableTabs(content: CinemaCompanionContent) {
  return tabs.filter((k) =>
    k === "playlist"
      ? content.playlist?.length && content.onSelect
      : content[k] == null
        ? content.load
        : content[k].length,
  );
}

export function canShowGuide(content?: CinemaCompanionContent): content is CinemaCompanionContent {
  return !!content && availableTabs(content).length > 0;
}

export function prepareCues(cues: readonly CinemaCue[]): CinemaCue[] {
  return cues
    .filter(
      (c) =>
        c &&
        Number.isFinite(c.start) &&
        c.start >= 0 &&
        (c.end == null || (Number.isFinite(c.end) && c.end > c.start)) &&
        typeof c.text === "string" &&
        c.text.trim(),
    )
    .sort((a, b) => a.start - b.start);
}

/** Most recent cue wins at a boundary. Missing ends stop at the next cue.
 * Captions additionally expire during silence, even on the final line. */
function cueIndex(cues: readonly CinemaCue[], time: number) {
  let lo = 0,
    hi = cues.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (cues[mid]!.start <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

export function activeCue(cues: readonly CinemaCue[], time: number, maxHold = Infinity) {
  const index = cueIndex(cues, time);
  const cue = cues[index];
  if (!cue || !Number.isFinite(time)) return;
  const end = cue.end ?? Math.min(cue.start + maxHold, cues[index + 1]?.start ?? Infinity);
  return time < end ? cue : undefined;
}

export function matchingCues(cues: readonly CinemaCue[], query: string) {
  const fold = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
  const needle = fold(query);
  return needle ? cues.filter((cue) => fold(cue.text).includes(needle)) : cues;
}

/** Split by approximate glyph widths, including scripts with no word breaks.
 * Keep overflow on subsequent pages rather than truncating the transcript. */
export function textPages(text: string, emWidth: number, rows: number) {
  const lines: string[] = [];
  let line = "",
    used = 0;
  for (const word of text.trim().split(/\s+/u)) {
    const chars = Array.from(word);
    const em = (ch: string) => (/[a-z0-9]/.test(ch) && ch !== "w" && ch !== "m" ? 0.6 : 1);
    const length = chars.reduce((sum, c) => sum + em(c), 0);
    if (line && used + 0.3 + length > emWidth) {
      lines.push(line);
      line = "";
      used = 0;
    }
    if (line) {
      line += " ";
      used += 0.3;
    }
    for (const ch of chars) {
      if (line && used + em(ch) > emWidth) {
        lines.push(line);
        line = "";
        used = 0;
      }
      line += ch;
      used += em(ch);
    }
  }
  if (line) lines.push(line);
  const pages: string[] = [];
  for (let i = 0; i < lines.length; i += Math.max(1, rows)) {
    pages.push(lines.slice(i, i + rows).join("\n"));
  }
  return pages;
}

export function captionAt(cues: readonly CinemaCue[], time: number, width: number) {
  const index = cueIndex(cues, time);
  const cue = cues[index];
  if (!cue || !Number.isFinite(time)) return;
  const end = Math.min(cue.end ?? cue.start + 6, cues[index + 1]?.start ?? Infinity);
  if (time >= end) return;
  const pages = textPages(cue.text, Math.max(1, (width - 0.1) / 0.057), 2);
  const fraction = (time - cue.start) / (end - cue.start);
  return pages[Math.floor(fraction * pages.length)];
}

export async function loadSection(
  load: NonNullable<CinemaCompanionContent["load"]>,
  section: CinemaSection,
  playbackId: string,
  signal: AbortSignal,
) {
  const data = await load(section, playbackId, signal);
  if (signal.aborted) return;
  if (section === "summary" && typeof data === "string") return { summary: data };
  if (section !== "summary" && Array.isArray(data)) {
    return { [section]: prepareCues(data) };
  }
  throw new Error("Unexpected video companion response");
}
