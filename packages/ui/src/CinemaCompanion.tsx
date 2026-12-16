import React, { useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import {
  ViroNode,
  ViroUI,
  ViroUIButton,
  ViroUIDropdown,
  ViroUIPanel,
  ViroUIPressable,
  ViroUIText,
} from "@reactvision/react-viro";
import type { Vec3 } from "@viro-external/core";
import { cinemaClock as stamp } from "./cinemaTimeline";
import { SpatialPanel } from "./SpatialPanel";
import {
  activeCue,
  availableTabs,
  labels,
  type Tab,
  captionAt,
  loadSection,
  matchingCues,
  prepareCues,
  textPages,
  type CinemaCompanionContent,
  type CinemaCue,
  type CinemaSection,
} from "./cinema-cues";

export { canShowGuide } from "./cinema-cues";
export type { CinemaCompanionContent, CinemaCue, CinemaSection } from "./cinema-cues";

export type CinemaCaptionsProps = {
  cues: readonly CinemaCue[];
  currentTime: number;
  width: number;
  position?: Vec3;
};

/** A separate face follows the video plane without capturing playback taps. */
export function CinemaCaptions({ cues, currentTime, width, position }: CinemaCaptionsProps) {
  const { colors } = ViroUI.useTheme();
  const sorted = useMemo(() => prepareCues(cues), [cues]);
  const text = captionAt(sorted, currentTime, width);
  if (!text || width < 0.2) return null;
  return (
    <ViroNode position={position} ignoreEventHandling>
      <ViroUIPanel width={width} height={text.includes("\n") ? 0.22 : 0.14}>
        <ViroUIText text={text} width={width - 0.1} color={colors.text} align="center" />
      </ViroUIPanel>
    </ViroNode>
  );
}

export type CinemaCompanionProps = {
  playbackId: string;
  content: CinemaCompanionContent;
  currentTime: number;
  onSeek: (seconds: number) => void;
  onClose: () => void;
  position?: Vec3;
};

type State = {
  tab: Tab;
  page: number;
  query: string;
  busy?: "load" | "search";
  failed?: "load" | "search";
  cache: Pick<CinemaCompanionContent, CinemaSection>;
};

export function CinemaCompanion(props: CinemaCompanionProps) {
  // New assets own fresh results, while the panel keeps its placement and size.
  return (
    <SpatialPanel
      title="Video guide"
      width={1.32}
      height={1.24}
      position={props.position}
      onClose={props.onClose}
    >
      <GuideBody key={props.playbackId} {...props} />
    </SpatialPanel>
  );
}

function GuideBody({ playbackId, content, currentTime, onSeek }: CinemaCompanionProps) {
  const { colors } = ViroUI.useTheme();
  const available = availableTabs(content);
  const storeRef = useRef<StoreApi<State> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createStore<State>(() => ({
      tab: available.find((k) => content[k] != null) ?? available[0] ?? "chapters",
      cache: {},
      page: 0,
      query: "",
    }));
  }
  const store = storeRef.current;
  const state = useStore(store);
  const tab = available.includes(state.tab) ? state.tab : available[0];
  const task = useRef<AbortController | null>(null);
  useEffect(() => {
    // A new set of capabilities can remove the active tab during a request.
    if (!tab || tab !== state.tab) {
      store.setState({ tab: tab ?? state.tab, busy: undefined, failed: undefined, page: 0 });
    }
    return () => {
      task.current?.abort();
    };
  }, [store, tab, state.tab]);
  const run = async (action: "load" | "search") => {
    if (!tab || tab === "playlist" || store.getState().busy) return;
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    store.setState({ busy: action, failed: undefined });
    try {
      if (action === "load" && content.load) {
        const data = await loadSection(content.load, tab, playbackId, signal);
        if (!signal.aborted && data) store.setState({ cache: { ...state.cache, ...data }, page: 0 });
      } else if (action === "search" && content.onSearch) {
        const query = await content.onSearch(state.query, signal);
        if (!signal.aborted && query != null) store.setState({ query: query.trim(), page: 0 });
      }
    } catch {
      if (!signal.aborted) store.setState({ failed: action });
    } finally {
      if (!signal.aborted) store.setState({ busy: undefined });
    }
  };

  const data = tab && tab !== "playlist" ? (content[tab] ?? state.cache[tab]) : undefined;
  const cues = useMemo(() => prepareCues(Array.isArray(data) ? data : []), [data]);
  const active = activeCue(cues, currentTime, tab === "transcript" ? 6 : Infinity);
  const query = tab === "transcript" ? state.query : "";
  // Split oversized cues without losing the original timestamp or search hit.
  const rows = useMemo(() => {
    if (tab === "playlist") {
      return (content.playlist ?? []).map((item, i) => ({
        text: textPages(item.title, 14, 2)[0] || "Untitled",
        label: String(i + 1).padStart(2, "0"),
        itemId: item.playbackId,
        cue: undefined,
      }));
    }
    return matchingCues(cues, query).flatMap((cue) =>
      textPages(cue.text, 14, 2).map((text) => ({
        text,
        label: stamp(cue.start),
        itemId: undefined,
        cue,
      })),
    );
  }, [tab, content.playlist, cues, query]);
  const pages = useMemo(() => textPages(typeof data === "string" ? data : "", 19, 9), [data]);
  const count = tab === "summary" ? pages.length : Math.ceil(rows.length / 4);
  const page = Math.min(state.page, Math.max(count - 1, 0));
  const needsLoad = tab !== "playlist" && data == null;
  const search = tab === "transcript" && content.onSearch && !needsLoad;
  if (!tab) return <ViroUIText text="No guide available" align="center" />;

  return (
    <ViroNode>
      <ViroUIDropdown
        x={-0.31}
        y={0.49}
        width={0.56}
        options={available.map((k) => labels[k])}
        value={labels[tab]}
        disabled={available.length < 2}
        onChange={(label) => {
          task.current?.abort();
          store.setState({
            tab: available.find((k) => labels[k] === label) ?? tab,
            busy: undefined,
            failed: undefined,
            page: 0,
          });
        }}
      />
      {search ? (
        <ViroUIButton
          label={query ? "Clear" : "Search"}
          width={0.4}
          x={0.39}
          y={0.49}
          tone="secondary"
          disabled={!!state.busy}
          onPress={() => {
            if (query) store.setState({ query: "", page: 0, failed: undefined });
            else void run("search");
          }}
        />
      ) : (
        <ViroUIText x={0.33} y={0.49} text={stamp(currentTime)} width={0.46} align="right" />
      )}
      {state.busy || state.failed || needsLoad || !count ? (
        <ViroNode>
          <ViroUIText
            y={0.1}
            width={1.08}
            align="center"
            color={colors.text}
            text={
              state.busy
                ? state.busy === "search"
                  ? "Waiting for input…"
                  : "Loading…"
                : state.failed
                  ? state.failed === "search"
                    ? "Search unavailable"
                    : "Couldn’t load this section"
                  : needsLoad
                    ? labels[tab]
                    : query
                      ? "No matching lines"
                      : "Nothing available yet"
            }
          />
          {state.busy ? (
            <ViroUIButton
              label="Cancel"
              y={-0.12}
              tone="secondary"
              onPress={() => {
                task.current?.abort();
                store.setState({ busy: undefined });
              }}
            />
          ) : state.failed || needsLoad ? (
            <ViroUIButton
              y={-0.12}
              label={state.failed ? "Retry" : "Load"}
              onPress={() => void run(state.failed ?? "load")}
            />
          ) : null}
        </ViroNode>
      ) : (
        <ViroNode>
          {tab === "summary" ? (
            <ViroUIText text={pages[page]!} width={1.12} color={colors.text} lines={9} />
          ) : (
            rows.slice(page * 4, page * 4 + 4).map((row, i) => {
              const selected = row.cue ? row.cue === active : row.itemId === playbackId;
              return (
                <ViroUIPressable
                  key={page * 4 + i}
                  y={0.288 - i * 0.192}
                  onPress={() => (row.cue ? onSeek(row.cue.start) : content.onSelect?.(row.itemId))}
                >
                  <ViroUIPanel width={1.17} height={0.187}>
                    <ViroUIText
                      x={-0.41}
                      text={row.label}
                      width={0.28}
                      fontSize={42}
                      bold={selected}
                      color={selected ? colors.text : colors.secondaryText}
                    />
                    <ViroUIText
                      x={0.155}
                      text={row.text}
                      width={0.78}
                      fontSize={42}
                      color={colors.text}
                      bold={selected}
                      lines={2}
                    />
                  </ViroUIPanel>
                </ViroUIPressable>
              );
            })
          )}
          <ViroUIButton
            label="Back"
            x={-0.4}
            y={-0.49}
            tone="secondary"
            disabled={!page}
            onPress={() => store.setState({ page: Math.max(0, page - 1) })}
          />
          <ViroUIText y={-0.49} width={0.44} align="center" text={`${page + 1} / ${count}`} />
          <ViroUIButton
            label="Next"
            x={0.4}
            y={-0.49}
            disabled={page + 1 >= count}
            onPress={() => store.setState({ page: page + 1 })}
          />
        </ViroNode>
      )}
    </ViroNode>
  );
}
