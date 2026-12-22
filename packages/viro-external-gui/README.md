# @viro-external/gui — compatibility and premium spatial controls

This package preserves the original GUI3D API for existing applications while
delegating standard spatial UI primitives to ReactVision's Viro UI Kit.

New development should use **`@viro-external/ui`** or the
**`@viro-external/premium`** umbrella. These packages provide the canonical
`SpatialPanel`, `PanelHeader`, `PanelButton`, `SpatialScrollView`, content
primitives and provider-neutral media panels.

## Viro UI Kit ownership

Standard scene UI is rendered by the native Viro UI Kit wherever an equivalent
exists:

- `SpatialPanel` uses `ViroUICard` for standard rounded cards and retains
  custom geometry only for curved, glass, transparent or explicitly materialled
  surfaces.
- `PanelButton` and the default `Button3D` path use `ViroUIButton`.
- `Text3D` uses `ViroUIText` for supported text styles; `ViroText` remains
  for custom font families and layout modes the kit does not expose.
- `SpatialScrollView` and `ScrollPanel3D` use `ViroUIScrollView`.
- `Slider3D` uses the `GlassesSlider` adapter over `ViroUISlider`.
- `PanelHeader3D` uses `ViroUIIconButton` for close; the pin control remains
  custom because the current kit has no pin icon.

Custom geometry remains only where it provides capabilities the kit does not
supply: cylindrical/curved panels, volumetric holographic buttons, clipped
images, spatial placement, media surfaces, Rive, QuickDraw and wearables.
Those are extensions around the kit, not a second implementation of its
standard controls.

## Panel migration — no duplicate chrome

`HolographicSlate` and `CylinderPanel` are compatibility adapters that render
**one** `@viro-external/ui/SpatialPanel` each. Only the latter retains its
cylindrical child layout. Pin, close, snapping, curved backing, movement and
material ownership belong to the canonical panel, not independent GUI3D
states or renderers.

For all new app UI import `SpatialPanel` from `@viro-external/ui` or
`@viro-external/premium` only. Do **not** nest these legacy adapters inside
`SpatialPanel` or `SpatialWorkspaceSlotNode`. See
[one-panel system](../../docs/ONE-PANEL-SYSTEM.md).
