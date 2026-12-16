import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
  ViroAnimations,
  ViroUI,
  ViroUIIconButton,
  ViroUIImage,
  ViroUICard,
  ViroUISlot,
  ViroUIPanel,
  ViroUIPressable,
  ViroUISlider,
  ViroUIText,
  ViroNode,
  ViroPolygon,
} from "@reactvision/react-viro";
import defaults from "../config/defaults.json";
import type { MovableProps, Vec3 } from "./contract";
import {
  getPlayer,
  ViroMuxBridgeSurface,
  type ViroMuxBridgeSurfaceProps,
} from "./ViroMuxBridgeSurface";
import { buildHlsUrl, type MuxTokens } from "./ViroMuxVideo";

/** ViroUICard owns movement and resizing. The transport slider owns seeking. */
export type ViroMuxPlaylistEntry = {
  playbackId: string;
  title: string;
  /**
   * How the video should be displayed. "flat" (default) renders on the
   * panel's quad/curved mesh; "360" is equirectangular content that enters
   * immersive mode (inward-facing sphere sharing the same external-texture
   * material) when selected.
   */
  projection?: "flat" | "360";
};

export type ViroMuxPlayerDockProps = {
  resizable?: boolean;
  onResize?: (width: number, height: number) => void;
  playlist?: ViroMuxPlaylistEntry[];
  tokens?: MuxTokens;
} & Omit<ViroMuxBridgeSurfaceProps, "tokens" | "paused"> &
  MovableProps;

// ── Shared transport state (external store, keyed per dock instance).
// zustand is not a dependency of this package (gui depends on US — importing
// it back would be a cycle, and the workspace install doesn't hoist it here),
// so this is the same pattern hand-rolled on useSyncExternalStore.
export interface ViroMuxDockState {
  textureId: number | null;
  positionSec: number;
  durationSec: number;
  isPlaying: boolean;
  drawerOpen: boolean;
  activeIndex: number;
  scrubbing: boolean;
  scrubFrac: number;
}
const initialDock: ViroMuxDockState = {
  textureId: null,
  positionSec: 0,
  durationSec: 0,
  isPlaying: false,
  drawerOpen: false,
  activeIndex: 0,
  scrubbing: false,
  scrubFrac: 0,
};
const dockStates: Record<number, ViroMuxDockState> = {};
const dockListeners = new Set<() => void>();
export function getMuxDockState(dockId: number): ViroMuxDockState {
  return dockStates[dockId] ?? initialDock;
}
function patchMuxDock(dockId: number, partial: Partial<ViroMuxDockState>): void {
  dockStates[dockId] = { ...getMuxDockState(dockId), ...partial };
  dockListeners.forEach((l) => l());
}
function useMuxDockState(dockId: number): ViroMuxDockState {
  return React.useSyncExternalStore(
    (cb) => {
      dockListeners.add(cb);
      return () => dockListeners.delete(cb);
    },
    () => getMuxDockState(dockId)
  );
}

// Preserve the dock's menu glyph, which has no stock kit equivalent.
const menu = require("../assets/icons/menu.png");

/** World-size-correct label (Text3D's canvas-scale trick, local minimal copy). */
function DockText(props: {
  text: string;
  width: number;
  height: number;
  color?: string;
  textAlign?: "left" | "center" | "right";
  position?: Vec3;
}): React.ReactElement {
  const { text, width, height, color = "#EDEDF2", textAlign = "left", position } = props;
  const longest = text.split("\n").reduce((m, l) => Math.max(m, l.length), 1);
  const size = Math.max(1, Math.round(Math.min((0.92 * 100) / (0.55 * longest), (80 * height) / width)));

  return (
    <ViroNode position={position} ignoreEventHandling>
      <ViroUIText text={text} color={color} align={textAlign} width={width}
        fontSize={size * width / ViroUI.TEXT_SCALE} />
    </ViroNode>
  );
}

function IconButton(props: {
  icon: "menu" | "play" | "pause";
  size: number;
  position: Vec3;
  onClick: () => void;
}): React.ReactElement {
  return (
    <ViroNode position={props.position}>
      {props.icon === "menu" ? (
        <ViroUIPressable onPress={props.onClick}>
          <ViroUIPanel width={props.size} height={props.size} />
          <ViroUIImage source={menu} width={props.size * 0.62} height={props.size * 0.62} />
        </ViroUIPressable>
      ) : (
        <ViroUIIconButton icon={props.icon} size={props.size} onPress={props.onClick} />
      )}
    </ViroNode>
  );
}

let dockInstanceId = 0;

export function ViroMuxPlayerDock(props: ViroMuxPlayerDockProps): React.ReactElement {
  const {
    playlist,
    playbackId,
    url,
    tokens,
    width = defaults.surface.widthMeters,
    height = defaults.surface.heightMeters,
    loop = true,
    muted = defaults.mux.playback.muted,
    position,
    scale,
    onReady,
    onError,
    movable = true,
    tag,
    dragType: _dragType,
    dragPlane: _dragPlane,
    axisLock: _axisLock,
    onMoveStart,
    onMove,
    onMoveEnd,
    pinchToScale,
    resizable,
    onResize,
    ...surfaceRest
  } = props;

  const { materials } = ViroUI.useTheme();

  const dockId = useMemo(() => ++dockInstanceId, []);
  const dock = useMuxDockState(dockId);

  // ── Layout ────────────────────────────────────────────────────────────
  const [cardFit, setCardFit] = React.useState(1);
  useEffect(() => { setCardFit(1); }, [width, height]);
  const barH = Math.max(0.09, height * 0.14);
  const barW = width * 0.96;
  const barY = -height / 2 - barH / 2 - 0.03;
  const btnSize = barH * 0.72;
  const trackW = barW - btnSize * 2.2;
  const trackX = btnSize * 0.55; // track center, right of the play button
  const sliderScale = btnSize / ViroUI.BUTTON_H;

  const drawer = defaults.mux.drawer;
  const drawerW = Math.max(drawer.minimumWidth, width * drawer.widthFraction);
  const entryH = drawer.rowHeight;
  const entries = playlist ?? [];
  const drawerH = entryH * Math.max(1, entries.length) + 2 * drawer.padding;
  const drawerClosedX = -width / 2 + drawerW / 2 - drawer.closedInset;
  const drawerOpenX = -width / 2 - drawerW / 2 - drawer.openGap;
  const drawerY = height / 2 - drawerH / 2;

  // Per-dock slide-out animation (targets are computed, so names are scoped).
  const drawerAnim = useMemo(() => {
    const name = `vxmDrawerOpen_${dockId}`;
    ViroAnimations.registerAnimations({
      [name]: { properties: { positionX: drawerOpenX }, duration: drawer.durationMs, easing: "EaseOut" },
    });
    return name;
  }, [dockId, drawerOpenX, drawer.durationMs]);

  // ── Transport ─────────────────────────────────────────────────────────
  const activeUrl = useMemo(() => {
    if (entries.length > 0) return buildHlsUrl(entries[Math.min(dock.activeIndex, entries.length - 1)]!.playbackId, tokens);
    if (url) return url;
    if (playbackId) return buildHlsUrl(playbackId, tokens);
    return null;
  }, [entries, dock.activeIndex, url, playbackId, tokens]);
  const initialUrl = useRef(activeUrl); // the surface owns the FIRST load only

  const wasPlayingRef = useRef<boolean | null>(null);

  // Poll native status ~500ms while the surface is live (skipped mid-scrub so
  // the thumb doesn't fight the hand).
  useEffect(() => {
    const textureId = dock.textureId;
    if (textureId == null) return;
    // JS updates over Metro can outrun the installed APK — degrade instead of
    // throwing every 500ms when the transport API isn't in the binary yet.
    if (typeof getPlayer().getStatus !== "function") {
      console.log(`[VXMUX] dock${dockId} native transport API missing — rebuild + install the APK for seek/status`);
      return;
    }
    const iv = setInterval(() => {
      const s = getMuxDockState(dockId);
      if (s?.scrubbing) return;
      getPlayer()
        .getStatus(textureId)
        .then((st) => {
          if (wasPlayingRef.current !== st.isPlaying) {
            wasPlayingRef.current = st.isPlaying;
            console.log(`[VXMUX] dock${dockId} isPlaying → ${st.isPlaying}`);
          }
          patchMuxDock(dockId,{
            positionSec: st.positionSec,
            durationSec: st.durationSec,
            isPlaying: st.isPlaying,
          });
        })
        .catch(() => {}); // player not created yet — next tick
    }, 500);
    return () => clearInterval(iv);
  }, [dock.textureId, dockId]);

  const togglePlay = useCallback(() => {
    const textureId = getMuxDockState(dockId)?.textureId;
    if (textureId == null) return;
    const playing = getMuxDockState(dockId)?.isPlaying ?? false;
    console.log(`[VXMUX] dock${dockId} ${playing ? "pause" : "resume"}`);
    if (playing) getPlayer().pause(textureId);
    else if (typeof getPlayer().resume === "function") getPlayer().resume(textureId);
    else if (activeUrl) getPlayer().play(textureId, activeUrl, loop, muted); // old-APK fallback: play() resumes
    patchMuxDock(dockId,{ isPlaying: !playing }); // optimistic; poll corrects
  }, [dockId, activeUrl, loop, muted]);

  const selectEntry = useCallback(
    (index: number) => {
      const textureId = getMuxDockState(dockId)?.textureId;
      const entry = entries[index];
      if (textureId == null || !entry) return;
      const nextUrl = buildHlsUrl(entry.playbackId, tokens);
      console.log(`[VXMUX] dock${dockId} playlist → "${entry.title}" (${entry.playbackId})`);
      // Same texture id — native play() re-prepares when the url differs.
      getPlayer().play(textureId, nextUrl, loop, muted);
      patchMuxDock(dockId,{ activeIndex: index, drawerOpen: false, isPlaying: true, positionSec: 0 });
    },
    [dockId, entries, tokens, loop, muted]
  );

  // The kit projects input onto the rotated track. Keep the existing
  // throttled player updates and always commit the final release.
  const lastSeekSent = useRef(0);
  const commitSeek = useCallback(
    (frac: number, final: boolean) => {
      const s = getMuxDockState(dockId);
      if (!s || s.textureId == null || !Number.isFinite(s.durationSec) || s.durationSec <= 0) return;
      if (typeof getPlayer().seekTo !== "function") return; // old-APK: no seek
      const now = Date.now();
      if (!final && now - lastSeekSent.current < 250) return;
      lastSeekSent.current = now;
      getPlayer().seekTo(s.textureId, frac * s.durationSec);
      if (final) console.log(`[VXMUX] dock${dockId} seek → ${(frac * s.durationSec).toFixed(1)}s`);
    },
    [dockId]
  );

  const canSeek = Number.isFinite(dock.durationSec) && dock.durationSec > 0;
  const playedFrac = dock.scrubbing
    ? dock.scrubFrac
    : canSeek && Number.isFinite(dock.positionSec)
      ? Math.max(0, Math.min(1, dock.positionSec / dock.durationSec))
      : 0;


  const frameHeight = height + barH + 0.03;
  const frameWidth = width;
  const fit = cardFit;
  return (
    <ViroNode viroTag={tag ?? "vxm-dock"} position={position} scale={scale}>
      <ViroNode>
        <ViroUICard width={frameWidth} height={frameHeight} position={[0, -(barH + 0.03) / 2, 0]}
          movable={movable} resizable={resizable ?? pinchToScale ?? true}
          background={false} billboard={false}
          onMoveStart={onMoveStart} onMove={onMove} onMoveEnd={onMoveEnd}
          onResize={(w, h) => {
            setCardFit(Math.min(w / frameWidth, h / frameHeight));
            onResize?.(w, h);
          }}>
          <ViroUISlot height={frameHeight}>
            <ViroNode scale={[fit, fit, fit]} position={[0, (barH + 0.03) * fit / 2, 0]}>
              <ViroMuxBridgeSurface
                {...surfaceRest}
                url={initialUrl.current ?? undefined}
                width={width}
                height={height}
                loop={loop}
                muted={muted}
                onReady={onReady}
                onError={onError}
                onTextureId={(id) => {
                  console.log(`[VXMUX] dock${dockId} textureId=${id}`);
                  patchMuxDock(dockId,{ textureId: id });
                }}
              />

              {/* Hamburger — playlist drawer toggle, video top-left. */}
              {entries.length > 0 && (
                <IconButton
                  icon="menu"
                  size={0.09}
                  position={[-width / 2 + 0.075, height / 2 - 0.075, 0.02]}
                  onClick={() => {
                    const open = !(getMuxDockState(dockId)?.drawerOpen ?? false);
                    console.log(`[VXMUX] dock${dockId} drawer ${open ? "open" : "close"}`);
                    patchMuxDock(dockId,{ drawerOpen: open });
                  }}
                />
              )}

              {/* Control bar — below the video. */}
              <ViroNode position={[0, barY, 0.01]}>
                <ViroNode>
                  <ViroUIPanel width={barW} height={barH} />
                </ViroNode>
                <IconButton
                  icon={dock.isPlaying ? "pause" : "play"}
                  size={btnSize}
                  position={[-barW / 2 + btnSize * 0.75, 0, 0.004]}
                  onClick={togglePlay}
                />
                <ViroNode position={[trackX, 0, 0.004]} scale={[sliderScale, sliderScale, 1]}>
                  <ViroUISlider width={trackW / sliderScale} value={playedFrac}
                    steps={canSeek ? Math.ceil(dock.durationSec) : 1} disabled={!canSeek}
                    onChange={(frac) => {
                      patchMuxDock(dockId, { scrubbing: true, scrubFrac: frac });
                      commitSeek(frac, false);
                    }}
                    onChangeEnd={(frac) => {
                      commitSeek(frac, true);
                      patchMuxDock(dockId, { scrubbing: false });
                    }}
                  />
                </ViroNode>
              </ViroNode>

              {/* Playlist drawer — slides out to the left on open (unmounts on close). */}
              {dock.drawerOpen && entries.length > 0 && (
                <ViroNode
                  position={[drawerClosedX, drawerY, 0.03]}
                  animation={{ name: drawerAnim, run: true, loop: false }}
                >
                  <ViroUIPanel width={drawerW} height={drawerH} />
                  {entries.map((entry, i) => {
                    const rowY = drawerH / 2 - drawer.padding - entryH / 2 - i * entryH;
                    const active = i === dock.activeIndex;
                    return (
                      <ViroNode
                        key={`${entry.playbackId}-${i}`}
                        position={[0, rowY, 0.004]}
                      >
                        <ViroUIPressable onPress={() => selectEntry(i)}>
                          <ViroPolygon vertices={ViroUI.roundedRect(drawerW - drawer.padding, entryH - drawer.rowGap, drawer.rowCornerRadius)}
                            holes={[]} materials={[active ? materials.controlLit : materials.control]} highAccuracyEvents />
                          <ViroUIImage
                            source={{ uri: `https://image.mux.com/${entry.playbackId}/thumbnail.png?width=256` }}
                            width={0.17} height={0.0956} x={-drawerW / 2 + 0.1}
                          />
                          <DockText text={entry.title} width={drawerW - 0.24} height={entryH * 0.6}
                            position={[0.1, 0, 0.003]} />
                        </ViroUIPressable>
                      </ViroNode>
                    );
                  })}
                </ViroNode>
              )}
            </ViroNode>
          </ViroUISlot>
        </ViroUICard>
      </ViroNode>
    </ViroNode>
  );
}
