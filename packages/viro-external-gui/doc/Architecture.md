# Architecture — @viro-external/gui

Babylon's GUI3D control tree is retained as a compatibility API, but standard
spatial primitives are delegated to ReactVision Viro UI Kit 3.5.0+. The
package adds composition and capabilities that are not in the kit; it must
not fork the kit's standard cards, text, buttons, sliders or scrolling.

- `@reactvision/react-viro`: Viro UI Kit primitives, theme, native rendering,
  pointer handling and controls.
- `@viro-external/ui`: canonical spatial panel, header, button, scrolling,
  media and theme-aware adapters.
- `react-native-viro-mux`: compatibility movement, texture and media bridge.
- `@viro-external/core`: spatial geometry and native core extensions.

## Primitive ownership and migration map

| Component | UI Kit ownership | Retained external responsibility |
| --- | --- | --- |
| `Control3D` | Viro pointer events | Babylon-compatible callback contract |
| `Button3D` | `PanelButton` → `ViroUIButton` by default | Custom image/material button fallback and legacy dimensions |
| `HolographicButton` | Custom-only | Volumetric backplate, glow, tooltip and Fluent material behavior |
| `Text3D` | `ViroUIText` for supported text | Custom font family, truncation and baseline compatibility |
| `PanelHeader3D` | `ViroUIPanel` and `ViroUIIconButton` for close | Curved header geometry and pin affordance |
| `Slider3D` | `GlassesSlider` → `ViroUISlider` | Legacy keyed Zustand state and custom-material thumb fallback |
| `ScrollPanel3D` | `ViroUIScrollView` + `ViroUISlot` | Fixed-size legacy row contract |
| `StackPanel3D` / `Container3D` | No direct equivalent | Deterministic legacy child arrangement |
| `HolographicSlate` / `CylinderPanel` | `SpatialPanel` → `ViroUICard` | Legacy prop names and cylindrical child layout |

## Design rule

When Viro adds a standard primitive, use it through the canonical adapter.
Do not recreate the same control with quads, polygons, custom hit targets or
parallel state. Preserve bespoke geometry only when it provides a spatial
capability absent from the UI Kit.

## Platform qualification

The UI Kit is documented as confirmed on iOS, Android, Meta Quest and web.
visionOS qualification must remain separate until the exact native renderer
and UI Kit path is tested. PICO support must likewise be recorded from actual
device evidence, not inferred from Quest or Android support.
