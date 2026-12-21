# Video UI Kit parity

This document is the acceptance contract for migrating every Viro External video
surface to the ReactVision Viro UI Kit. It is intentionally separate from the
media-rendering contract: the UI Kit owns standard spatial controls and chrome;
Viro's native video renderer / the media adapter owns decoding and frame output.

## Current source audit (2026-12-21)

| Surface | Current implementation | Status |
| --- | --- | --- |
| `@viro-external/ui/MuxSpatialPlayerPanel` | Uses `CinemaControls`; transport controls use `ViroUIIconButton`, `ViroUIButton`, `ViroUISlider`, `ViroUIText`; flat panel uses `SpatialPanel`; curved backing geometry is custom | Canonical Mux path; UI Kit-backed |
| `CinemaCompanion` / `CinemaCaptions` | Uses Viro UI Kit text, panels, dropdowns, buttons and pressables | UI Kit-backed; custom row composition is retained for transcript/playlist semantics |
| `@viro-external/ui/VideoPlayerPanel` | Uses shared `CinemaControls` for play/pause, seek, mute/volume and presentation selection; renderer remains `SpatialVideoPlayerView` | Source migrated; typecheck/runtime validation pending |
| `@viro-external/gui/MuxPlayerPanel` | Legacy `ViroMuxBridgeSurface` renderer with its own chrome, custom title/close/pin controls, custom drawer and curved scrubber; it uses some Viro sliders/progress primitives but does not delegate the standard control surface to `CinemaControls` | Migration gap; keep only as a compatibility facade after parity is proven |
| `@viro-external/gui` exports | Still publicly exports `MuxPlayerPanel` | Must preserve source compatibility while routing standard controls to the canonical UI |

## Ownership rules

1. **Do not replace the renderer with UI Kit primitives.** The native video surface,
   external texture, Mux session, projection mapping and frame lifecycle remain in
   `@viro-external/media` / Viro renderer components.
2. **One standard control implementation.** Play/pause, seek, mute/volume, captions,
   playback speed, quality, retry, mode selection and standard menu behavior must
   come from the canonical UI package. Do not keep a second set of hit targets,
   state machines, labels or button visuals in `@viro-external/gui`.
3. **Use UI Kit primitives directly or through canonical adapters.** Prefer
   `ViroUIIconButton`, `ViroUIButton`, `ViroUISlider`, `ViroUIProgressBar`,
   `ViroUIDropdown`, `ViroUIPanel`, `ViroUICard`, `ViroUIText` and
   `ViroUISlot` where they match the interaction.
4. **Custom geometry is allowed only for spatial presentation.** Curved/cylindrical
   control backplates, curved hit-target placement, panorama spheres, external
   video textures, captions placement and bespoke spatial composition may remain
   custom. Their interactive controls must still delegate to the canonical UI Kit
   controls wherever an equivalent exists.
5. **Legacy API compatibility is not permission for duplicate UI.** Preserve
   `MuxPlayerPanel` props and behavior through an adapter/facade where feasible.
   If a legacy-only capability cannot be mapped, document it explicitly and keep
   its implementation isolated rather than silently dropping it.

## Required parity matrix

The canonical path and every compatibility facade must be verified for:

- Flat video, curved video, theater presentation, mini presentation and immersive
  360/equirectangular video.
- Play/pause, seek and seek preview, elapsed/total time, buffering, error/retry,
  mute, volume, playback rate, quality cap and captions.
- Playlist selection, transcript/chapters/summary guide, close behavior and
  visibility/auto-hide behavior where supported by the API.
- Playback continuity when switching flat/curved/360 modes, resizing/repositioning
  the panel, changing quality, hiding/showing controls and returning from buffering.
- Correct pointer ownership: controls receive their gestures; the video surface
  wakes hidden chrome; controls never accidentally move the panel or rotate the
  panorama.
- Correct cleanup: native session, texture/material, timers, subscriptions,
  storyboard requests and guide requests are released on close/unmount.

## Required work before calling the migration complete

- `VideoPlayerPanel` now delegates its transport surface to shared `CinemaControls`.
- Legacy `MuxPlayerPanel` now delegates play/pause, seek, mute and volume to the
  same shared `CinemaControls`; its native Mux bridge remains the renderer, while
  its playlist drawer, persisted per-entry resume, movable/resizable card,
  pin/follow, curved presentation and 360 sphere remain intact. Duplicate legacy
  play/seek/volume chrome has been removed from its render tree.
- Validate both adapters with contract tests and full package typechecks. Confirm
  mode transitions, seek clamping, volume/mute restoration and cleanup on a real
  Viro runtime; source-level parity alone is not device qualification.
- Run all public workspace checks and the protected private Viro validation on
  the merge candidate. Keep physical device/headset qualification separate and
  report exactly which platforms were exercised; do not infer visionOS or PICO
  qualification from Quest/Android coverage.

## Evidence already present

- Viro External PR #91 added the canonical Mux cinema path and Viro UI Kit-backed
  controls; it does not by itself migrate every older exported player.
- Viro External PR #96 migrates standard legacy GUI primitives, but its scope
  does not include the legacy video player implementation.
- The Viro UI Kit documents dedicated icon buttons for media controls and a
  progress bar for video position; use those rather than recreating standard
  controls with custom geometry.

The two legacy entry points now use the shared standard transport component.
The native bridge adapter still needs runtime/typecheck verification, and no
physical headset/device qualification is claimed by this source migration.
