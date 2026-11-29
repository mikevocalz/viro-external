// The 0.3.0 rename of @viro-external/gui keeps every 0.2.0 name working until
// 0.4.0: deprecated aliases resolve to the new exports, and the old material
// names register with the same specs as the new ones.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import "./support/metro-like-resolve.mjs";
import "./support/viro-materials-mock.mjs";

const gui = (path) => new URL(`../packages/viro-external-gui/src/${path}`, import.meta.url);

test("registerCyberTheme registers the new and the 0.2.0 material names with identical specs", async () => {
  const { CyberTheme, registerCyberTheme } = await import(gui("cyberTheme.ts"));
  registerCyberTheme();
  registerCyberTheme();
  const calls = globalThis.__viroMaterials ?? [];
  assert.equal(calls.length, 1, "registration runs once");
  const [materials] = calls;
  for (const [key, name] of Object.entries(CyberTheme)) {
    assert.match(name, /^vxg_cyber_/);
    const legacy = name.replace(/^vxg_cyber_/, "vxg_deca_");
    assert.ok(materials[name], `${key}: ${name} registered`);
    assert.deepEqual(materials[legacy], materials[name], `${key}: ${legacy} matches ${name}`);
  }
  assert.equal(Object.keys(materials).length, Object.keys(CyberTheme).length * 2);
});

test("deprecated theme aliases are the new exports", async () => {
  const next = await import(gui("cyberTheme.ts"));
  const old = await import(gui("decaTheme.ts"));
  assert.equal(old.DecaTheme, next.CyberTheme);
  assert.equal(old.registerDecaTheme, next.registerCyberTheme);
});

test("package root exports new names and deprecated aliases", () => {
  const index = readFileSync(gui("index.ts"), "utf8");
  for (const name of ["MorphSlate", "MorphSlateProps", "CyberTheme", "registerCyberTheme", "DecaSlate", "DecaSlateProps", "DecaTheme", "registerDecaTheme"]) {
    assert.match(index, new RegExp(`\\b${name}\\b`), `index.ts exports ${name}`);
  }
  const alias = readFileSync(gui("DecaSlate.tsx"), "utf8");
  assert.match(alias, /@deprecated Use \{@linkcode MorphSlate\}/);
  assert.match(alias, /export const DecaSlate = MorphSlate;/);
  assert.match(alias, /export type DecaSlateProps = MorphSlateProps;/);
});

test("MorphSlate registers its header material under the new and the 0.2.0 name", () => {
  const source = readFileSync(gui("MorphSlate.tsx"), "utf8");
  assert.match(source, /HEADER_MAT = "vxg_morphslate_headerbtn"/);
  assert.match(source, /LEGACY_HEADER_MAT = "vxg_decaslate_headerbtn"/);
  assert.match(source, /\[HEADER_MAT\]: HEADER_SPEC, \[LEGACY_HEADER_MAT\]: HEADER_SPEC/);
});
