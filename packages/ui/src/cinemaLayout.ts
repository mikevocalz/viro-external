import type { CinemaMode } from "./CinemaControls";

export function cinemaModes(panorama: boolean, curved: boolean): CinemaMode[] {
  const modes: CinemaMode[] = ["flat", "theater", "mini"];
  if (curved) modes.push("curved");
  if (panorama) modes.push("360");
  return modes;
}

/** Keep the video within the authored window, including after corner drags. */
export function cinemaLayout(w: number, h: number, mode: CinemaMode, aspect: number) {
  const factor = mode === "mini" ? 0.55 : mode === "theater" ? 1.5 : 1;
  const width = mode === "360" ? 1.42 : Math.max(0.95, w * factor);
  const dock = width * 0.138;
  const height = mode === "360" ? dock + 0.04 : Math.max(h * factor, dock + 0.35);
  const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const videoW = Math.min(width * 0.966, (height - dock - 0.065) * ratio);
  return { width, height, videoW, videoH: videoW / ratio, y: dock / 2, dockY: -height / 2 + dock / 2 + 0.015 };
}
