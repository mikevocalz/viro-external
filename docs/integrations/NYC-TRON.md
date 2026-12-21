# NYC-Tron integration

[Package adapter](../packages/nyc-tron/README.md) · [Viro External UI](../packages/ui/README.md) · [Capability matrix](CAPABILITIES.md)

## Responsibility split

- **NYC-Tron UI** owns visual language and semantic theme tokens (neon, classic, InfraX), typography, density and responsive non-spatial UI.
- **Spatial Jetpack / XR contracts** own spatial presentation intent, capability negotiation, placement and interaction semantics. Reuse the existing workspace and interaction contracts; do not create a parallel panel system.
- **Viro External** owns Viro scene components and host adapters: `SpatialPanel`, `PanelHeader`, `PanelButton`, `SpatialScrollView`, workspace slots, media and native surface lifecycle.
- **ReactVision Viro / Moyo fork** owns scene rendering and renderer-native surfaces.

## Adapter contract

The optional `@viro-external/nyc-tron` package accepts a token resolver from the app, so it does not pin or import a specific NYC-Tron runtime. It snapshots semantic colors and maps only supported panel presentation props. The app must resolve the actual NYC-Tron API for its pinned version. Viro material names are never synthesized from CSS color values; a host may pass a registered `surfaceMaterial`.

This first adapter deliberately does not wrap every Viro UI primitive or duplicate their behavior. Existing Viro External components remain the interaction/rendering implementation. App-owned Tron components remain the source for ordinary mobile/web UI.

## Qualification gates

1. Wire the resolver to the actual NYC-Tron 2.x public token API and add a compile-time integration fixture against that exact release.
2. Add screenshot comparisons for neon/classic/InfraX on web and native.
3. Validate theme changes during an active Viro scene without global theme mutation or remounting unrelated app state.
4. Validate controller/hand/browser input, focus, scroll, drag and resize on the supported renderer builds.
5. Record Android, iOS, Quest, PICO and web evidence independently. Do not mark visionOS supported until its exact Viro renderer/native path is tested.

The package's portable tests do not satisfy native or headset qualification.
