import assert from "node:assert/strict";
import test from "node:test";
import {
  canShowGuide,
  activeCue,
  captionAt,
  loadSection,
  matchingCues,
  prepareCues,
  textPages,
} from "../src/cinema-cues.ts";

test("sorts without mutating the host and removes unusable cues", () => {
  const a = { start: 1, end: 6, text: "First" };
  const b = { start: 7, text: "Next" };
  const input = Object.freeze([
    b,
    a,
    null,
    { ...b, start: NaN },
    { ...b, end: 1 },
    { ...a, start: -1 },
    { ...a, text: " " },
  ]);
  const cues = prepareCues(input);
  assert.deepEqual(cues, [a, b]);
  assert.equal(activeCue(cues, 0), undefined);
  assert.equal(activeCue(cues, 1), a);
  assert.equal(activeCue(cues, 6), undefined);
  assert.equal(activeCue(cues, 7), b);
  assert.equal(activeCue(cues, NaN), undefined);
  assert.equal(activeCue(cues, 999), b);
  assert.equal(captionAt(cues, 13, 1.2), undefined);
});

test("transcript search normalizes composed characters and whitespace, retaining seek offsets", () => {
  const cue = { start: 3.5, text: "Café\n   Music" };
  const cues = [cue, { start: 4, text: "Other" }];
  assert.equal(matchingCues(cues, "  CAFE\u0301 music ")[0], cue);
  assert.equal(matchingCues(cues, "   "), cues);
  assert.deepEqual(matchingCues(cues, "unknown"), []);
});

test("caption pages fit the interval before the next cue and clear during silence", () => {
  const cues = [
    { start: 2, text: "中文測試字幕" },
    { start: 4, end: 5, text: "OK" },
  ];
  assert.equal(captionAt(cues, 2, 0.22), "中文\n測試");
  assert.equal(captionAt(cues, 3.5, 0.22), "字幕");
  assert.equal(captionAt(cues, 4, 0.22), "OK");
  assert.equal(captionAt(cues, 5, 0.22), undefined);
});

test("long text and unbroken words paginate without discarded characters", () => {
  const text = "unbrokenword".repeat(60) + " 🎥 你好";
  const pages = textPages(text, 19, 9);
  assert.ok(pages.length > 1);
  assert.ok(pages.every((page) => page.split("\n").length <= 9));
  assert.equal(pages.join("").replace(/\s/g, ""), text.replace(/\s/g, ""));
  assert.deepEqual(textPages(" ", 19, 9), []);
});

test("rejects mismatched payloads and discards results if a provider ignores cancellation", async () => {
  const controller = new AbortController();
  const { signal } = controller;
  const load = async (kind, id, token) => {
    assert.equal(kind, "summary");
    assert.equal(id, "playback-id");
    assert.equal(token, signal);
    return "Story";
  };
  assert.deepEqual(await loadSection(load, "summary", "playback-id", signal), { summary: "Story" });
  await assert.rejects(loadSection(async () => "invalid", "chapters", "id", signal));
  const pending = loadSection(load, "summary", "playback-id", signal);
  controller.abort();
  assert.equal(await pending, undefined);
});

test("only enables guide sections with content or a callable action", () => {
  assert.equal(canShowGuide(), false);
  assert.equal(canShowGuide({ chapters: [], summary: "" }), false);
  const playlist = [{ playbackId: "video", title: "Lesson" }];
  assert.equal(canShowGuide({ playlist }), false);
  assert.equal(canShowGuide({ playlist, onSelect: () => {} }), true);
  assert.equal(canShowGuide({ load: async () => [] }), true);
  assert.equal(canShowGuide({ transcript: [{ start: 1, text: "Hi" }] }), true);
});
