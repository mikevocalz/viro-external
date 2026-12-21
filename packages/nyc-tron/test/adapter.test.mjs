import test from "node:test";
import assert from "node:assert/strict";
import { getUnmappedTronThemeTokens, toTronSpatialPanelProps, toViroUIPalette } from "../src/palette.ts";

const theme = {
  colors: {
    primary: "#f37021",
    onPrimary: "#000d1a",
    surfaceRaised: "#ffffff",
    surfaceSunken: "#f8fafc",
    border: "#dbe3eb",
    text: "#000d1a",
    textMuted: "#64748b",
    focus: "#b04d0c",
    danger: "#b42318",
    onDanger: "#ffffff",
    accent: "#b04d0c",
    info: "#1d5fa8",
    success: "#1e7a3c",
  },
  shape: { controlRadius: 4, cardRadius: 6, borderWidth: 1 },
  density: "comfortable",
  motion: { fastMs: 120, standardMs: 240 },
};

test("maps validated NYC-Tron semantic colors to ViroUI roles", () => {
  assert.deepEqual(toViroUIPalette(theme), {
    card: "#ffffff",
    panel: "#f8fafc",
    control: "#ffffff",
    controlLit: "#b04d0c",
    primary: "#f37021",
    primaryLit: "#b04d0c",
    primaryText: "#000d1a",
    dangerText: "#ffffff",
    successText: "#FFFFFF",
    warningText: "#FFFFFF",
    success: "#1e7a3c",
    successLit: "#1e7a3c",
    warning: "#b04d0c",
    warningLit: "#b04d0c",
    danger: "#b42318",
    dangerLit: "#b42318",
    track: "#dbe3eb",
    fill: "#b04d0c",
    text: "#000d1a",
    secondaryText: "#64748b",
    disabledText: "#64748b",
  });
});

test("does not assume CSS pixels are spatial metres", () => {
  assert.deepEqual(toTronSpatialPanelProps(theme), {});
  assert.deepEqual(toTronSpatialPanelProps(theme, { metersPerCssPixel: 0.001 }), { cornerRadius: 0.006 });
});

test("rejects invalid unit conversion", () => {
  assert.throws(() => toTronSpatialPanelProps(theme, { metersPerCssPixel: 0 }), /finite positive/);
  assert.throws(() => getUnmappedTronThemeTokens({ metersPerCssPixel: 0 }), /finite positive/);
});

test("rejects incomplete or invalid theme data", () => {
  assert.throws(() => toViroUIPalette({ ...theme, colors: { ...theme.colors, onPrimary: "" } }), /validated NYC-Tron/);
  assert.throws(() => toViroUIPalette({ ...theme, colors: { ...theme.colors, onDanger: undefined } }), /onDanger/);
  assert.throws(() => toTronSpatialPanelProps({ ...theme, shape: { ...theme.shape, cardRadius: -1 } }), /cardRadius/);
});

test("falls back to primary colors and foregrounds when optional status colors are absent", () => {
  const minimal = { ...theme, colors: { ...theme.colors, accent: undefined, success: undefined, info: undefined, danger: undefined } };
  const palette = toViroUIPalette(minimal);
  assert.equal(palette.primaryLit, theme.colors.primary);
  assert.equal(palette.success, theme.colors.primary);
  assert.equal(palette.successText, theme.colors.onPrimary);
  assert.equal(palette.warning, theme.colors.primary);
  assert.equal(palette.warningText, theme.colors.onPrimary);
  assert.equal(palette.danger, theme.colors.primary);
  assert.equal(palette.dangerText, theme.colors.onPrimary);
});

test("reports theme tokens without a ViroUI equivalent", () => {
  assert.deepEqual(getUnmappedTronThemeTokens(), [
    "colors.info",
    "colors.focus",
    "shape.controlRadius",
    "shape.borderWidth",
    "density",
    "motion.fastMs",
    "motion.standardMs",
    "shape.cardRadius",
  ]);
  assert.deepEqual(getUnmappedTronThemeTokens({ metersPerCssPixel: 0.001 }).slice(-1), [
    "motion.standardMs",
  ]);
});

test("derives readable status foregrounds from opaque hex theme colors", () => {
  const darkAccent = {
    ...theme,
    colors: { ...theme.colors, accent: "#5fd0bf", success: "#6fd08c" },
  };
  const palette = toViroUIPalette(darkAccent);
  assert.equal(palette.warningText, "#000000");
  assert.equal(palette.successText, "#000000");
  assert.throws(() => toViroUIPalette({
    ...theme,
    colors: { ...theme.colors, accent: "var(--color-accent)" },
  }), /opaque #RGB or #RRGGBB/);
});
