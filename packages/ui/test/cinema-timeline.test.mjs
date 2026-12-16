import { test } from "node:test";
import assert from "node:assert/strict";
import { clampedSeconds, cinemaClock, cinemaTileUV } from "../src/cinemaTimeline.ts";

test("VOD transport clamps skips and seeks without quantizing fractional times", () => {
  assert.equal(clampedSeconds(-5, 80), 0);
  assert.equal(clampedSeconds(13.7, 80), 13.7);
  assert.equal(clampedSeconds(96, 80), 80);
  for (const d of [0, NaN, Infinity, -1]) assert.equal(clampedSeconds(5, d), 0);
  assert.equal(clampedSeconds(NaN, 90), 0);
});

test("elapsed labels roll over at one hour and tolerate incomplete events", () => {
  assert.equal(cinemaClock(3599.9), "59:59");
  assert.equal(cinemaClock(3600), "1:00:00");
  assert.equal(cinemaClock(3723), "1:02:03");
  assert.equal(cinemaClock(NaN), "0:00");
  assert.equal(cinemaClock(-3), "0:00");
});

test("a sprite sample stays inside its own tile at all four edges", () => {
  const board = { spriteWidth: 320, spriteHeight: 180 };
  const tile = { x: 160, y: 90, width: 160, height: 90 };
  assert.deepEqual(cinemaTileUV(board, tile), [160.5/320,90.5/180,319.5/320,179.5/180]);
  for (const change of [{ width: 0 }, { x: -1 }, { y: 91 }, { x: NaN }, { height: Infinity }]) {
    assert.equal(cinemaTileUV(board, { ...tile, ...change }), undefined);
  }
});
