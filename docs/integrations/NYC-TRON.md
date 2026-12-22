# NYC-Tron integration

[Package adapter](../../packages/nyc-tron/README.md) · [Viro External UI](../../packages/ui/README.md) · [Capability matrix](../CAPABILITIES.md)

## Responsibility split

- **NYC-Tron UI** owns semantic theme values, typography, density, ordinary React Native/web components and its `TronThemeProvider`.
- **Spatial Jetpack / XR contracts** own spatial intent, capabilities, placement and modality semantics. Reuse the existing workspace and interaction contracts.
- **Viro External** owns `SpatialPanel`, `PanelHeader`, `PanelButton`, `SpatialScrollView`, workspace composition, media and native host lifecycle.
- **ReactVision Viro / Moyo fork** owns the renderer and ViroUI palette/material implementation.

## Actual theme contract

NYC-Tron 2.0's validated `TronTheme` is exported from `@nyc-tron/core/theme`. It includes semantic colors (`primary`, `onPrimary`, `surfaceRaised`, `surfaceSunken`, `border`, `text`, `textMuted`, `focus`, and optional status colors), shape metrics, density and motion. Available built-in presets on the inspected main branch are neutral Tron light/dark and InfraX light/dark. Neon and Classic are accepted as app-defined `TronTheme` values, but stable named preset exports were not present on that branch at inspection time.

## Adapter behavior

`@viro-external/nyc-tron` translates a validated `TronTheme` into the ViroUI palette and exposes diagnostics for values that do not have a direct ViroUI role. `applyTronThemeToViro` uses ViroUI's existing `setTheme` API, which is process-wide; it is an app-level theme owner, not a subtree provider. The Viro fork needs the explicit `primaryText`, `dangerText`, `successText` and `warningText` roles from [Viro PR #99](https://github.com/mikevocalz/viro/pull/99). The adapter checks for those roles and fails fast rather than silently losing `onPrimary` / `onDanger` contrast. If a custom danger color is supplied, the app must also provide `onDanger`; when danger falls back to primary, the adapter reuses `onPrimary`. Custom success/accent colors must be opaque hex values so the adapter can calculate contrast-safe button text.

Theme-aware ViroUI text, buttons and QuickDraw paper use the mapped palette defaults; explicit per-component colors still take precedence. Spatial dimensions are not interchangeable: NYC-Tron's card radius is CSS pixels while Viro's panel corner radius is metres. The adapter maps it only when the app supplies an explicit `metersPerCssPixel` scale. Control radius, border width, density, motion, info and focus are reported as unmapped rather than being assigned misleading Viro meanings.

## Qualification

Portable token mapping tests are part of this PR. The following remain independent qualification work, not implied by typecheck or unit tests:

1. Merge/consume the Viro palette-role change and pin the corresponding Viro fork revision in the external workspace.
2. Wire one app-level theme owner and validate theme changes while a Viro scene is mounted.
3. Add screenshot comparisons for each actually available Tron/InfraX/app-defined theme on web and native.
4. Validate controller, hand and browser input; focus, scroll, drag and resize on the exact renderer builds.
5. Record Android, iOS, Quest, PICO and web evidence independently. Do not mark visionOS supported until its Viro UI kit and native renderer path are tested.

The adapter does not create a new spatial panel system, duplicate UI primitives, or claim native/device support.
