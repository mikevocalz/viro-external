import type { MuxStoryboard, MuxStoryboardTile } from "@viro-external/media";

export function clampedSeconds(value: number, duration: number) {
  if (!Number.isFinite(value) || !Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(duration, Math.max(0, value));
}

export function cinemaClock(seconds: number) {
  const time = Number.isFinite(seconds) ? Math.floor(Math.max(0, seconds)) : 0;
  const hours = Math.floor(time / 3600);
  const minutes = Math.floor((time % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (hours ? hours + ":" + pad(minutes) : minutes) + ":" + pad(time % 60);
}

// ViroQuad takes the two UV corners. Keep each sample half a pixel inside
// its tile so linear filtering doesn't bleed in the adjacent preview.
export function cinemaTileUV(
  board: MuxStoryboard,
  tile: MuxStoryboardTile
): [number, number, number, number] | undefined {
  const { spriteWidth: w, spriteHeight: h } = board;
  const { x, y, width, height } = tile;
  if (![w, h, x, y, width, height].every(Number.isSafeInteger) ||
      x < 0 || y < 0 || width < 2 || height < 2 || x + width > w || y + height > h) return;
  return [(x + 0.5) / w, (y + 0.5) / h, (x + width - 0.5) / w, (y + height - 0.5) / h];
}
