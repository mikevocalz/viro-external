import test from "node:test";
import assert from "node:assert/strict";
import { createTronSpatialTheme, toTronSpatialPanelProps } from "../src/index.ts";

const resolveTokens = (mode) => ({
  color: {
    surface: "#101820",
    surfaceElevated: "#18232d",
    border: "#36f5c5",
    text: "#ffffff",
    mutedText: "#aab8c4",
    accent: "#36f5c5",
    accentText: "#06110e",
  },
  panel: { opacity: mode === "classic" ? 1 : 0.96, glass: mode === "neon", cornerRadiusM: 0.04, curvature: 0.24 },
  effects: { glow: mode === "neon" ? "medium" : "off" },
});

test("maps each supported theme mode without mutating Viro global theme", () => {
  for (const mode of ["neon", "classic", "infrax"]) {
    const theme = createTronSpatialTheme({ mode, resolveTokens });
    const panel = toTronSpatialPanelProps(theme);
    assert.equal(panel.variant, mode === "neon" ? "glass" : "solid");
    assert.equal(panel.opacity, mode === "classic" ? 1 : 0.96);
    assert.equal(panel.cornerRadius, 0.04);
    assert.equal(panel.curvature, 0.24);
    assert.equal(theme.mode, mode);
  }
});

test("rejects invalid panel opacity", () => {
  assert.throws(() => createTronSpatialTheme({
    mode: "neon",
    resolveTokens: () => ({ ...resolveTokens("neon"), panel: { opacity: 2 } }),
  }), /opacity/);
});

test("does not invent a material from a color token", () => {
  const theme = createTronSpatialTheme({ mode: "classic", resolveTokens });
  assert.equal(toTronSpatialPanelProps(theme).surfaceMaterial, undefined);
});
