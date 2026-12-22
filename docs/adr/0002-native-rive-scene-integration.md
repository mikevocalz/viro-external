# ADR 0002: First-class native Rive scene content

- Status: Accepted for implementation
- Date: 2026-12-21
- Owners: ViroCore, Viro External
- Supersedes: no existing ADR; extends ADR 0001's producer/material route

## Context

The ReactVision Viro UI Kit is declarative scene composition, not a UIKit/Android View hierarchy. Its React components describe Viro scene nodes, geometry, materials, layout and input. Rive is different: it owns a document runtime (File, Artboard, StateMachine, ViewModel), animation advancement and vector rendering. A Rive React Native view cannot become a Viro scene node by JSX nesting.

The current Viro External implementation already has a real native Android producer:
- `VRORivePanel` owns a worker thread, Rive runtime objects and a dedicated EGL context.
- The ordinary panel path renders to a Viro-owned Android Surface through `CanvasSurfaces`. In `ViroNativeRivePanel`, this native mode and its existing fallback use the shared ViroUI card affordances for move/resize.
- The OpenXR path can render into a shared-context texture ring and publish frames to the XR compositor. This compositor route is separate from the `ViroUI` card: the spatial-panels compositor handle cannot resize in place; callers must dispose and recreate it when dimensions change.
- Nitro V1 C++ HybridObjects expose files, panels, typed view-model writes, pointer dispatch and lifecycle.
- `@viro-external/ui` currently exposes a host adapter contract; it does not instantiate a native Viro scene node itself.

This is meaningful native rendering, but the two Android producer paths are not yet a single renderer-owned scene-content abstraction. iOS/visionOS does not have an equivalent native Rive producer in this integration. The existing `nativeRive` flag must therefore remain opt-in until each platform's implementation and fallback are proven.

## Decision

Build Rive as a first-class **Viro scene content producer**, following the Viro UI Kit's separation of declarative composition from native scene/rendering primitives.

Ownership boundaries:

1. **Rive runtime** owns file parsing, artboards, state machines, view models, animation advancement and Rive pointer semantics.
2. **ViroCore** owns scene-node placement, renderer scheduling, GPU resource lifetime, material/texture integration, depth testing, hit testing and spatial transforms.
3. **Nitro** exposes a narrow asynchronous control plane. It must never shuttle animation frames or per-frame transforms through JS.
4. **Viro External UI** owns React composition, panel/card integration, app-level binding diffs and normalized spatial interaction contracts.
5. **Zustand** owns application state only. The native runtime owns frame-rate animation state; no React `useState` animation loop is permitted.

Do not implement this as a UIKit/Android View, WebView, screenshot, GIF, per-frame JS canvas, or a second competing panel system.

## Target architecture

```text
React: ViroRive / ViroRivePanel / SpatialPanel
  -> Viro External UI composition + normalized input
  -> Nitro HybridObject control plane (load, select, bind, pointer, lifecycle)
  -> ViroCore Rive content handle / scene node
  -> Rive File + Artboard + StateMachine + ViewModel
  -> renderer-owned GPU content for the active backend
  -> Viro scene graph: transform, material, depth, hit testing, compositor
```

A renderer-owned content handle is the canonical boundary. It should support:
- create/load/replace/dispose with explicit ownership and idempotent teardown;
- play/pause/reset and lifecycle activation;
- artboard/state-machine selection and enumeration;
- typed view-model writes (boolean, number, string, trigger, enum, color) and change subscriptions;
- normalized pointer down/move/up/cancel/exit with stable pointer identity;
- renderer invalidation only when Rive has a new frame or content update;
- fit/alignment and physical panel dimensions;
- alpha/color-space contract, clipping and shared corner coverage;
- renderer/device capability reporting.

## Backend strategy

Do not assume one GPU interop strategy works everywhere.

- **Android scene view / legacy GL:** retain the Surface producer as a compatibility route while moving ownership behind the ViroCore content handle.
- **Android OpenXR:** use the existing shared-context texture-ring producer and frame sequence invalidation; do not copy through an Android Surface.
- **iOS / visionOS Metal:** implement a Metal-native Rive renderer path or a documented Rive-supported Metal interop path. Do not bridge an EGL/GL texture into Metal or claim parity from the existing Android code.
- **Web:** keep the WASM/WebGL renderer as a distinct backend with the same public content and input contract.

The content handle must report backend capabilities. Unsupported combinations must fail closed and use the existing `ViroRivePanel` fallback; never report `nativeRenderer: true` merely because a host adapter object exists.

## Migration and compatibility

- Preserve `ViroRivePanel` and the current `nativeRive={false}` default during migration.
- Keep `ViroNativeRivePanel` as the compatibility component while its native implementation is moved behind the ViroCore content handle.
- Keep `SpatialPanel` as the one canonical panel/card system. Rive supplies content; it does not own a second card chrome implementation.
- Do not remove the Android Surface path until scene-view and OpenXR paths pass their respective tests.
- Make backend selection explicit and observable in diagnostics.

## Implementation sequence and acceptance gates

### Gate 1 — Native contract and source audit
- Inventory all Rive code in ViroCore, Viro React, Viro External and runtime build scripts.
- Record renderer/backend, Rive runtime commit, binary exports, ABI, texture format, alpha and color-space assumptions.
- Define the content-handle API and lifecycle/threading rules.
- Add compile-time and runtime capability checks.

### Gate 2 — Android renderer-owned content
- Adapt the existing `VRORivePanel` worker/texture ring behind a ViroCore-owned content handle.
- Connect scene node transforms, material binding, hit testing and depth to the same handle.
- Preserve OpenXR zero-copy/shared-context behavior and existing Surface fallback.
- Add renderer invalidation driven by frame sequence, not polling.

### Gate 3 — Rive runtime completeness
- Add enum/color view-model writes and subscriptions where the pinned runtime supports them.
- Add artboard/state-machine/view-model enumeration.
- Enable required embedded image decoders and referenced asset resolution with explicit asset-provider ownership.
- Test replacement, context loss, suspend/resume, surface revoke and disposal races.

### Gate 4 — Metal implementation
- Implement the native Metal backend for iOS/visionOS against the ViroCore Metal render lifecycle.
- Prove alpha, color space, clipping, fit, depth and pointer mapping.
- Keep fallback active until device evidence exists.

### Gate 5 — Viro External UI
- Expose declarative `ViroRive` composition over the native content handle.
- Reuse Viro UI Kit geometry/materials for card chrome and SpatialPanel for layout.
- Keep animation and frame production out of React state.
- Use Zustand only for application state and discrete native events.

### Gate 6 — Verification and rollout
- Unit tests: config validation, pointer mapping, view-model writes, file validation, lifecycle state machine.
- Native tests: render output, GPU resource ownership, context loss, frame pacing, image decode and memory release.
- Integration tests: panel placement, ray hits, depth/occlusion, move/resize and source replacement.
- Device tests: Android phone, Quest/OpenXR, iPhone and visionOS where supported.
- Record captures, logs, renderer/runtime SHAs and frame-time/memory measurements.
- Enable native mode by default only for backend/device combinations that pass all gates.

## Explicit non-goals

- Replacing Viro UI Kit geometry or theming.
- Building a new panel/card framework.
- Streaming Rive frames through JS, Zustand or React state.
- Claiming cross-platform support based on Android compilation alone.
- Removing the fallback before native parity is demonstrated.

## Current evidence and known gaps

The current Viro External docs and source establish an Android arm64 implementation that links ViroCore's exported `VRORivePanel`. The ViroCore source also contains an OpenXR texture-ring path. The current External integration docs explicitly state that it has not been built/linked in the consuming app or device-validated, and that iOS has no implementation.

The exact native scene-node ownership boundary, Metal path, image decoders/assets, and full device validation remain implementation work. These are not marked complete by this ADR.
