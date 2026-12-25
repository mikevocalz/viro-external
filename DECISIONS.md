# viro-external — DECISIONS.md (workspace-level)

## 2026-12-23 — Viro 3.6.0 fork and Expo SDK 59.0.7

1. **`VIRO_REVISION`, `VIRO_SHA`, the checkout-viro ref and `VIRO_FORK_VERSIONS`
   move to viro `3.6.0-moyo.0`** ([viro #101](https://github.com/mikevocalz/viro/pull/101)),
   and `VIROCORE_SHA` to virocore `3.6.0-moyo.0`
   ([virocore #135](https://github.com/mikevocalz/virocore/pull/135)): the
   upstream ReactVision v3.5.1 and v3.6.0 merges.
2. **The shared Viro peer range gains `>=3.6.0-moyo.0 <4.0.0`.** Semver accepts a
   prerelease only when the range names one of the same `major.minor.patch`, so
   `>=3.5.0-moyo.0` rejected the 3.6 fork. Nothing here needs a 3.6 API, so 3.5
   stays supported.
3. **Expo packages follow `expo@59.0.7`'s `bundledNativeModules.json`:** `expo`
   59.0.7, `expo-modules-core` 59.0.6 and `@expo/config-plugins` 59.0.4. SDK 59 is
   still npm's `next` tag. React 19.3.0 and React Native 0.89.1 are what 59.0.7
   bundles, so they stay.

## 2026-11-28 — CI links Viro 3.3.0-moyo.1

1. **`VIRO_REVISION`, `VIRO_SHA`, the checkout-viro ref and `VIRO_FORK_VERSIONS`
   move to viro `main` `baa1a3787a80b61d15b3b07cb9b9d22ada359705`
   (`3.3.0-moyo.1`, viro #88).** 3.3.0-moyo.0 picked the Android canvasSource
   mode once per app from the Nitro classes it shipped, so an app with
   nitro-canvas-in-Vision rive.5 sent every value to the lookup path and the
   native whiteboard and Rive panels, which subscribe to `CanvasSurfaces`, drew
   blank. moyo.1 decides per value: `producer: "nitro"` (added by viro's
   `useCanvasPanel`) takes the Nitro path, and an untagged value always gets
   the Viro-owned Surface. `VIROCORE_SHA` stays at `8112fb1`; the renderer did
   not change. The move is a fast-forward of one commit.
2. **native-panels keeps its canvasSource values untagged.** A new
   `rive-panel.test.mjs` case fails if `mountNativeRivePanel` ever adds a
   `producer` key. The `QuickDrawBoardSurface` docs now tell hosts to build
   the whiteboard material without the tag and not through viro's
   `useCanvasPanel`: Android gives a tagged value to the Nitro path, never to
   `CanvasSurfaces`.

## 2026-11-28 — CI links the Viro 3.3.0 fork

1. **`VIRO_REVISION`, `VIRO_SHA`, the checkout-viro ref and `VIRO_FORK_VERSIONS`
   move to viro `main` `86b989271bdb6d28c5e5be4baa45e6034d1c1318`
   (`3.3.0-moyo.0`)**: the upstream ReactVision v3.3.0 merge, virocore 3.3.0
   binaries and the nitro-canvas-in-Vision rive.5 `nitro_canvas_lookup_v2`
   bridge. `VIROCORE_SHA` moves to virocore `main` `8112fb1` (v3.3.0), the
   source those binaries came from. Both moves are fast-forwards (viro 4
   commits, virocore 1). The sync script and the protected checkout now refuse
   anything but a `3.3.0-moyo.*` Viro and ViroCore release notes with `## v3.3.0`.
2. **`check-manifests.mjs` fails instead of warning** when the pinned fork
   version falls outside the shared `@reactvision/react-viro` range. With the
   pin inside the range, the warning had nothing left to report, and a future
   pin that drifts out should stop CI rather than print a line.
3. The sync script keeps the name `sync-viro-3-1.sh`: `release.sh` reads it by
   path at the ref it checks, and a rename would break checks of older refs.

## 2026-11-27 — npm refresh: Expo 58.1, Nitro nightly.138, QuickDraw 0.3, Viro 3.3 peers

1. **Expo-managed packages follow `expo@58.1.0`'s `bundledNativeModules.json`,
   not npm `latest`.** That keeps `react`/`react-dom` 19.3.0 (npm has 19.3.1),
   `react-native` 0.88.1, `react-native-worklets` 0.13.0 (npm has 0.14.0),
   `react-native-svg` 15.16.0 (npm has 15.16.1) and
   `react-native-safe-area-context` 5.11.1. `expo` goes to 58.1.0,
   `expo-modules-core` to 58.2.0, `@expo/config-plugins` to 58.0.14 and
   `@types/react` to 19.3.3 (Expo's `~19.3.0`). `metro-resolver` stays on the
   0.87 line (0.87.3) because RN 0.88's `@react-native/metro-config` and
   `@expo/metro` 58 use Metro 0.87; npm `latest` is 0.88.1. SDK-level peer
   ranges (`>=58.0.0 <59.0.0`) already accept 58.1.0 and are unchanged.
2. **Nitro moves to `1.0.0-alpha.nightly.138.g43e09c161101`**, the newest V1
   `alpha-nightly`. Regenerating both packages changed only generated Kotlin
   struct `equals`/`hashCode` (no `java.util.Objects`). `shared/c++` is
   unchanged, and NDK 27.1 clang syntax-checks every hand-written and
   generated C++ file against nitro-core 138.
3. **`@quickdrawjs/core` 0.3.0** adds a `cloud` geo kind, `props.labelScale`
   on geo labels, a bowed-polygon outline for dash `draw` geos (ellipse and
   cloud keep the wobble, with new step and amplitude), and Libre Baskerville
   for the `draw` font. The Kotlin whiteboard renderer and the
   `@viro-external/ui` headless geometry port all of it; the Android `draw`
   face moves from the system `casual` family to serif, since QuickDraw ships
   the font only as WOFF2. Freehand taper changes reach the renderer through
   `strokeOutline` with no port. Editor-only changes (grid styles, theme
   crossfade, default colour) do not touch the renderer, which draws no grid.
4. **`@reactvision/react-viro` peers and devDependencies are
   `>=3.3.0 <4.0.0 || >=3.3.0-moyo.0 <4.0.0`.** `check-manifests.mjs` now
   parses `||`, requires the range to accept 3.3.0 and 3.3.0-moyo.0, and
   rejects 3.0.x, 3.1.0-moyo.0 and 3.2.0. The workspace still linked the fork
   through the `link:../viro` override at `8075d97` (3.1.0-moyo.0), because the
   3.3.0 fork sync had not landed, and the checker printed a warning naming the
   pin. The 2026-11-28 entry moves the pin. `react-native-viro-webrtc` gained the same
   devDependency as every other Viro package: without one, pnpm 12.23
   auto-installed stock 3.3.0 from npm for its peer instead of applying the
   override.
5. **pnpm 12.29.0** in `packageManager` and every workflow. The stale
   `minimumReleaseAgeExclude` entries for Expo 58.0.x are gone; pnpm added
   `lucide-static@1.82.0`, published under a day before the install. pnpm 12.23
   also asks before a dependency provides agent skills; `typegpu` 0.12.12 ships
   `skills/`, and `permissions.typegpu.skills` is `false`.
6. Package versions: every package whose dependency ranges or code changed
   gets a minor bump. `meta-layout`, `openxr`, `pico-layout`, `specs`,
   `viture`, `web-layout`, `webspatial` and `xr-contract` had nothing to bump
   (TypeScript 7.0.2, `smol-toml` 1.9.1, `@webspatial/*` 2.0.0, `sharp`
   0.35.5 are already npm `latest`) and keep their versions.

## 2026-11-04 — SDK 58 patch line, Nitro V1 nightly.120, DAT 1.0.1

1. **Nitro moves to `1.0.0-alpha.nightly.120.g33ef045b96c0`.** V1 is still
   alpha-nightly; npm has no stable 1.0 (`latest` is 0.37.2). The 20 commits
   since nightly.100 only touch Android JNI glue (`JNICallback` renamed to
   `JCallback`, unsigned values kept as Kotlin `ULong`, invariant Kotlin
   callbacks, generated `Callback_*.fromKotlin` removed) and the
   `GlobalErrorHandler` Swift names. Regenerating both packages changed
   Android JNI and Kotlin output only; `shared/c++` and `shared/javascript`
   are byte-identical. No hand-written C++ or Kotlin uses a changed symbol.
2. **`react` devDependencies follow SDK 58 (`19.3.0`), not 19.3.1.**
   `expo@58.0.23`'s `bundledNativeModules.json` pins 19.3.0, so that is what
   `expo install --fix` gives an app. 19.3.1 only changed the React Server
   Components transport, which React Native does not load. The peer range
   stays `>=19.3.0 <20.0.0`. `meta-wearables`, `spatial-runtime` and
   `webspatial` pin `react` (and `react-dom` where Expo or the WebSpatial SDK
   pulls it in) to 19.3.0 as devDependencies, so no lockfile importer resolves
   19.3.1 through an auto-installed peer.
3. **`pnpm-workspace.yaml` gains `minimumReleaseAgeExclude`.** pnpm 12 wrote
   it during install because the Expo 58 patch releases are younger than its
   release-age floor. A `--frozen-lockfile` install needs those entries.
   Remove them once the versions age past the floor.
4. **Meta Wearables DAT moves to 1.0.1** (Maven Central
   `com.meta.wearable:mwdat-*`, `maven-metadata.xml` checked 2026-11-04). The
   1.0.1 changelog lists two streaming fixes and no API change. No other
   Meta artifact (`com.meta.spatial`, Horizon Platform SDK, OpenXR,
   `com.oculus`) and no `expo-horizon-*` package is a dependency in this
   workspace, so none was bumped.

## 2026-10-24 — react-native-viro-mux on Nitro V1 alpha

Moved `react-native-viro-mux` from Nitro 0.37.1 to `1.0.0-alpha.nightly.100.g107f6fc66597`
(`react-native-nitro-modules`, `nitro-core`, `nitrogen`). It is the only Nitro
package in the workspace. Peers are optional `*` per the V1 docs, so the app's
copy wins.

1. **`ViroGPUTextureModule` is all-static.** JS used one lazily created
   instance and the Kotlin handle counter was already process-wide, so the four
   methods are `static` on the spec and live on the Kotlin
   `companion object : HybridViroGPUTextureModuleSpec.Companion`. No public
   constructor.
2. **`MuxPlayer` declares no implementation** (`allowMultipleImplementations:
   true`, no constructor). The 0.37 `nitro.json` autolinked it to
   `HybridMuxPlayer`, a class that never existed, so creating it would have
   failed at runtime. V1's generated Kotlin references the implementation class
   directly, which would have broken the Kotlin compile. Playback stays on the
   classic `ViroMuxPlayer` module. Re-add `implementation` + `constructor()`
   when `HybridMuxPlayer` exists.
3. **JS binds to `#nitro/ViroGPUTextureModule`, not the spec.** The spec's
   `@Android` decorator does not parse under the stock
   `@react-native/babel-preset` (verified: `MissingOneOfPlugins`
   `decorators`). The package ships `src/`, so `src/ViroGPUTexture.ts` imports
   the spec as a type only and reads the generated getter per call.
4. **Only `@Android` is declared.** Nitrogen V1 accepted it (2/2 HybridObjects
   generated). iOS needs SwiftPM and Swift 6.4 under V1; see
   `packages/react-native-viro-mux/doc/Native-iOS.md`.
5. **Not verified:** an Android compile of the package. There is no app in this
   workspace and the package has no Gradle wrapper. A consumer app build on
   RN 0.88 is the gate. `.cjs` resolution in Metro is verified with
   `metro-resolver`; Expo's Metro config adds `cjs` to `sourceExts`, bare
   `@react-native/metro-config` 0.88 inherits Metro's default list, which does
   not include `cjs`.

## 2026-10-01 — Viro 3 / Expo SDK 58 baseline (versions refreshed 2026-10-24)

The July 2026 dependency matrix is historical. The active workspace baseline is now:

| Package / tool | Active baseline |
|---|---|
| `@reactvision/react-viro` | **3.0.3** upstream; local Moyo fork is **3.0.3-moyo.1** |
| `expo` | **SDK 58 / 58.x** |
| `react-native` | **0.88.1** (SDK 58 line) |
| `react` | **19.3.0** (SDK 58 `bundledNativeModules.json`) |
| `react-native-nitro-modules` / `nitro-core` / `nitrogen` | **1.0.0-alpha.nightly.120.g33ef045b96c0** (all three, dist-tag `alpha-nightly`) |
| `@expo/config-plugins` | **58.0.12** |
| `expo-modules-core` | **58.0.30** |
| `zustand` | **5.0.16** |
| `sharp` | **0.35.5** |
| `lucide-static` | **1.61.0** |
| `typescript` | **7.0.2** |
| `pnpm` | **12.8.1** |

### Compatibility rules

1. **Viro 2.x is no longer a valid workspace target.** Every external package must declare a Viro 3 peer range.
2. **Expo SDK 58 wins over the generic npm `react-native@latest` tag.** SDK 58 is on the React Native 0.88 line; do not downgrade to RN 0.87 just because npm's generic latest tag temporarily points there.
3. The root `pnpm.overrides["@reactvision/react-viro"] = "link:../viro"` is intentional for side-by-side development against the Moyo Viro fork. That sibling checkout must be Viro 3.x.
4. Nitro runtime (`react-native-nitro-modules` + `nitro-core`) and Nitrogen codegen move together on one exact version. After a Nitro version change, regenerate the committed `nitrogen/generated` trees (including `shared/javascript/*.cjs` and `hybrid-classes.json`) before merging. The optional `react-native-nitro-modules` and `nitro-core` peers of a package with generated code start at that version (`>=<pin>`), because the generated headers need it; `scripts/ci/check-manifests.mjs` enforces this.
5. Package peers are ranges for consumers; workspace dev dependencies are pinned to the validated SDK 58 toolchain.
6. TypeScript is a build-time tool here, so the workspace tracks the current stable compiler rather than Expo's starter-template TypeScript pin. CI/typecheck is the gate for compiler compatibility.
7. pnpm 12 stays pinned for CI, but `pmOnFail: ignore` keeps `pnpm-lock.yaml` single-document so GitHub's dependency graph and Dependabot can continue to read the project dependency graph.

## 2026-07-09 — PROMPT 21 Phase 0: version manifest re-resolution

Re-resolved against npm + Google Maven (`npm view`, `dl.google.com/android/maven2`):

| Package | Manifest pin | Resolved today | Drift |
|---|---|---|---|
| `expo` | 57.0.4 | **57.0.4** | none |
| `react-native` | 0.86.0 | **0.86.0** | none |
| `react-native-nitro-modules` / `nitrogen` | 0.36.1 | **0.36.1 / 0.36.1** | none |
| `@reactvision/react-viro` | 2.57.3 | **2.57.3** | none |
| `@fishjam-cloud/react-native-client` | 0.28.3 | **0.28.3** | none |
| `androidx.media3` | resolve at execution | **1.10.1** (latest stable; 1.11.0-beta01 excluded) | see note |
| reanimated / worklets / gesture-handler | 4.5 / 0.10 / 2.32 | **4.5.1 / 0.10.2 / 3.0.2** | gesture-handler is 3.x on npm latest — SDK 57 bundles 2.32; follow `npx expo install --fix`, never npm latest |

**media3 note:** the consuming host app + virocore `AVPlayer` currently pin **1.1.1**;
workspace rule is ONE ExoPlayer copy (`react-native-viro-mux` declares media3
`compileOnly`). The 1.1.1 → 1.10.1 bump is a G5 decision: read media3 release
notes for `SurfaceTexture` / `VideoFrameMetadataListener` changes AND check what
virocore 2.57.3's `AVPlayer.java` (rewritten in #344) expects, then move app +
virocore + mux together.

## 2026-07-09 — G0 fork assessment (drift from prompt assumptions)

1. **Fork base is `v2.57.2`, NOT 2.56.0.** `~/virocore` = `v2.57.2-16-g186d2145`,
   16 commits ahead (15 ours + 1 upstream-merge). The 2.56.0 claim in the prompt
   is stale. G0 is a mechanical 15-patch cherry-pick onto `v2.57.3`.
2. **Upstream `v2.57.2..v2.57.3` = one squash (#344):** drops `libvrapi.so` /
   deprecates OVR (fixes the Android 16KB launch crash — directly serves our
   16KB mandate), `AVPlayer.java` lifecycle rewrite (ViroVideo teardown
   deadlocks), `VideoTexture` fixes, iOS LiDAR/AR fixes. **No changes** to
   `VRORenderPass`, choreographer pass hooks, texture substrate, or
   `VROSceneRendererOpenXR` → §2/§5 architecture assumptions hold.
3. **Conflict surface (files both sides touch):** `android/sharedCode/CMakeLists.txt`,
   `cpp/jni/VRORenderer_JNI.cpp`, `java/com/viro/core/Renderer.java` —
   our `getChoreographerRef` JNI accessor + custom-pass registration vs their
   OVR removal.
4. **The fork's extension-pass mechanism is `VROChoreographer.setCustomPostOpaquePass`
   + `Renderer.getChoreographerRef()`** — there is no `VROMultiplexRenderPass`
   in this fork's stack (prompt terminology is stale). orb-pass / splat-pass
   attach via the choreographer hook. pano-pass must re-validate its "draws
   first, background" requirement against the choreographer's available hook
   points; note virocore's existing portal-background sphere (our 360 fixes
   already patch `VROPortal.cpp`) is a candidate pre-existing seam for the
   pano sphere instead of a brand-new pass. Decide at G2 design, record here.

## Fork patch stack (v2.57.2..HEAD, to be cherry-picked onto v2.57.3)

017fb6aa PICO compat: OpenXR scene-renderer + multi-profile controller bindings
af7fc39b Add VROExternalSurfaceTexture + surface_texture shader-modifier hook
c028a6c1 VROExternalSurfaceTexture per-platform import (iOS / visionOS / Android)
2a8edc15 Trim VROExternalSurfaceTexture file headers + drop section dividers
701b57e3 Nitro Canvas: propagate _shaderUniformTextures through material copy
61ca87e4 ViroViewOpenXR: stop swallowing KEYCODE_BACK in panel-mode dev builds
83b7f427 VROChoreographer: setCustomPostOpaquePass + OpenXR loader 1.1.60
0e3dd083 Renderer: getChoreographerRef JNI accessor for extension passes
0d732997 fix(openxr): create passthrough layer paused — fixes PICO passthrough
8895f9a5 docs: note for upstream PICO passthrough PR
434737e6 WIP: input controller, Gizmo drag type, ExternalSurfaceTexture bridge
cf3863af feat(openxr): JS-triggerable controller haptics
9685f1a8 fix(openxr): 360 background artifacts + passthrough-toggle crash
37b16e5b fix(openxr): per-eye FBO + own depth renderbuffer — fixes right-eye artifact
186d2145 fix(360): Repeat wrapS on background sphere — kills equirect seam speckle

## 2026-07-09 — G0 rebase executed

- Branch `v2.57.3-xr` in `~/virocore`: all 15 fork patches cherry-picked onto
  `v2.57.3` with ZERO conflicts (the 3-file overlap auto-merged; verified
  `getChoreographerRef`/`setCustomPostOpaquePass` and the OVR removal both
  survived — vrapi references remaining in CMakeLists are comments only).
- `:viroreact:assembleRelease` builds clean (1m44s). AAR dropped into
  `~/viro/android/viro_renderer/viro_renderer-release.aar`.
- **16KB check (G2 pre-verified):** every `.so` in the AAR has LOAD align
  ≥ 0x4000 (libgvr* at 0x10000). `libvrapi.so` no longer ships.
- `-Wl,-z,max-page-size=16384` was already present upstream
  (sharedCode/CMakeLists.txt:528) — our packages' CMake must match (G1).
- **G0 remaining (blocked on device):** orb-pass + splat-pass on-device 72fps
  re-verification on PICO OS6 + Quest 3S — Quest currently disconnected from
  adb. App-side note for that build: purge stripped/merged native-lib
  intermediates in the consumer app or Gradle serves the STALE renderer .so
  (verify against merged_native_libs, not stripped).
