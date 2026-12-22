# @viro-external/nyc-tron

Optional adapter from NYC-Tron's validated `TronTheme` contract to Viro External's existing spatial UI and ReactVision Viro UI kit.

## What it connects

NYC-Tron 2.0 exports `TronTheme`, `validateTheme`, `themeCssVariables`, `tronLightTheme` / `tronDarkTheme`, and the InfraX presets from `@nyc-tron/core`. Its theme provider remains the authority for the ordinary React Native/web subtree. This adapter translates that same validated theme into Viro's world-space UI palette.

`@nyc-tron/core` is not on npm, so this package does not list it as a peer dependency. The app supplies it from its own NYC-Tron checkout. The adapter only needs an object with the `TronTheme` shape.

```tsx
import { useLayoutEffect, useState } from "react";
import { tronLightTheme } from "@nyc-tron/core/presets/tron";
import { INFRAX_THEME } from "@nyc-tron/core/presets/infrax";
import { TronThemeProvider } from "@nyc-tron/ui/components/theme/TronThemeProvider";
import { SpatialPanel, PanelText } from "@viro-external/ui";
import { applyTronThemeToViro, toTronSpatialPanelProps, getUnmappedTronThemeTokens } from "@viro-external/nyc-tron";

function AppRoot() {
  const theme = INFRAX_THEME; // or tronLightTheme / tronDarkTheme / app-defined TronTheme
  const [viroThemeReady, setViroThemeReady] = useState(false);
  useLayoutEffect(() => {
    applyTronThemeToViro(theme); // one app-level owner; reapply on theme changes
    setViroThemeReady(true);
  }, [theme]);

  const unmapped = getUnmappedTronThemeTokens(); // report tokens with no direct ViroUI equivalent
  const panelProps = toTronSpatialPanelProps(theme); // no CSS px -> metre conversion assumed

  return (
    <TronThemeProvider theme={theme}>
      <App />
      {viroThemeReady ? (
        <ViroSceneRoot>
          <SpatialPanel title="Inspector" {...panelProps}>
            <PanelText text="Theme-aware spatial content" width={1.1} height={0.18} />
          </SpatialPanel>
        </ViroSceneRoot>
      ) : null}
    </TronThemeProvider>
  );
}
```

`applyTronThemeToViro` calls `ViroUI.setTheme`, which is process-wide in the current Viro UI kit. It is intentionally an application-level operation, not a subtree provider. The app must have one theme owner and must not mount competing panel-level theme owners.

## Semantic mapping

| NYC-Tron `TronTheme` | ViroUI palette |
| --- | --- |
| `surfaceRaised` | `card`, `control` |
| `surfaceSunken` | `panel` |
| `primary` / `onPrimary` | `primary` / `primaryText` |
| `accent` (fallback `primary`) | `controlLit`, `primaryLit`, `fill`, `warning` / derived `warningText` |
| `success` (fallback `primary`) | `success` / derived `successText` |
| `danger` / `onDanger` | `danger` / `dangerText` |
| `border` | `track` |
| `text` / `textMuted` | `text` / `secondaryText`, `disabledText` |

The adapter requires Viro's explicit `primaryText`, `dangerText`, `successText` and `warningText` palette roles (tracked in [Viro PR #99](https://github.com/mikevocalz/viro/pull/99)) so NYC-Tron's `onPrimary` and `onDanger` contrast tokens are not incorrectly applied to ordinary panel text. If a custom `danger` color is supplied, `onDanger` must also be supplied; when danger falls back to primary, `onPrimary` is reused. Custom `success` and `accent` values must be opaque `#RGB` or `#RRGGBB` colors so the adapter can calculate a high-contrast black/white foreground; absent values fall back to primary/onPrimary. The adapter fails fast if the loaded Viro fork does not contain all four roles.

## Spatial units

NYC-Tron's `cardRadius` and `controlRadius` are CSS-pixel theme metrics; Viro's `SpatialPanel.cornerRadius` is world-space metres. The adapter does not silently equate them. If the app has an explicit design-scale conversion, pass `metersPerCssPixel` to `toTronSpatialPanelProps`. Otherwise it leaves the Viro panel's authored radius unchanged. Border width, density and motion remain host/control metrics and are not misapplied to panel geometry.

```tsx
const panelProps = toTronSpatialPanelProps(theme, {
  metersPerCssPixel: 0.001, // example only: use the app's measured design scale
});
<SpatialPanel {...panelProps}>...</SpatialPanel>
```

## Ownership

- NYC-Tron owns semantic theme values, type scale, density and ordinary app UI.
- Spatial Jetpack / the shared XR contracts own spatial intent, capabilities, placement and modality semantics.
- Viro External owns `SpatialPanel`, `PanelHeader`, `PanelButton`, scrolling, workspace composition and native host lifecycle.
- ReactVision Viro owns the renderer and ViroUI material/palette implementation.

This adapter does not duplicate panel controls, invent a separate spatial workspace, or claim a new renderer/platform capability.

## Theme preset availability

This adapter accepts any valid `TronTheme`, including app-defined neon/classic themes. The currently inspected NYC-Tron 2.0 main branch exposes the neutral Tron light/dark presets and InfraX light/dark presets; it does not yet expose stable named `neon` or `classic` theme constants. Do not import those names until the NYC-Tron theme work lands and publishes them. `getUnmappedTronThemeTokens()` reports theme values without a direct ViroUI equivalent (`info`, `focus`, radius/border metrics, density and motion; plus `cardRadius` until an explicit metres conversion is supplied).
