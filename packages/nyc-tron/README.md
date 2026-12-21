# @viro-external/nyc-tron

Optional bridge between NYC-Tron's semantic theme and the existing Viro External spatial UI. This package does not replace `SpatialPanel`, `PanelHeader`, `PanelButton`, `SpatialScrollView`, workspace placement, input, or native hosts.

## Install / workspace use

This repository is a source workspace with a sibling Viro fork. Add this package only to applications that use both NYC-Tron and Viro External. The adapter has no runtime dependency on NYC-Tron: the application supplies a resolver for its exact installed Tron version.

## Resolve the active Tron theme

```tsx
import {
  createTronSpatialTheme,
  toTronSpatialPanelProps,
} from "@viro-external/nyc-tron";
import { SpatialPanel } from "@viro-external/ui";

// resolveNyctronTokens is implemented by the app against its pinned Tron API.
const theme = createTronSpatialTheme({
  mode: "neon", // "classic" | "infrax"
  resolveTokens: (mode) => resolveNyctronTokens(mode),
});

<SpatialPanel
  title="Learning workspace"
  {...toTronSpatialPanelProps(theme)}
>
  <LessonContent />
</SpatialPanel>
```

## Ownership and limits

- NYC-Tron remains the source of truth for semantic colors, typography, density, and theme selection.
- This adapter snapshots the semantic colors and translates only the spatial panel options that Viro External already supports.
- The app may use `theme.tokens.color` when authoring Viro-native content and host-registered materials. Color strings are not silently treated as Viro material names.
- `surfaceMaterial` must already be registered by the host; this adapter does not allocate GPU resources or register renderer materials.
- SpatialPanel retains ownership of movement, resizing, pinning, snapping, headers, and input. Spatial Jetpack / XR contracts retain spatial behavior and capability negotiation.
- No new window, compositor, Rive, media, or renderer capability is implied.
- Theme changes should produce a new theme snapshot and rerender the scene; there is no process-global theme mutation.
- The adapter is optional. Web/mobile NYC-Tron rendering remains the app's existing semantic UI path.

## Platform evidence

This is a portable TypeScript token bridge. It is not evidence of a Viro native build, web renderer parity, controller/hand input, headset behavior, or visionOS support. Record those separately in the capability matrix after testing the exact dependency SHAs on real targets.
