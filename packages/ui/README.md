# @viro-external/ui

Use the 3.5 Moyo build pinned in [RELEASE.md](../../RELEASE.md) for the complete panel feature set. ViroUI supplies the card face, headers, actions, text, images, switches, sliders and native scroll areas. `PanelText` defaults to the active ViroUI text token. The native QuickDraw board keeps its paper white by default because its default ink is black; callers may supply an explicit paper color when they coordinate a contrasting ink palette.

`SpatialPanel` renders one `ViroUICard`. Drag its bottom bar to move it. Drag any corner to resize it while the opposite corner stays fixed. `movable` and `resizable` default to true. Use `minWidth` and `onResize(width, height)` to set a floor and observe size changes in metres. A child function receives the current dimensions. Fixed-size children scale uniformly. `ViroUIPanel` groups controls inside the card.

The old `draggable` and `pinchToScale` flags are compatibility aliases. The card uses its built-in fixed-distance movement and corner resizing. It ignores legacy axis locks and drag planes. The Moyo fork adds optional movement observers and a transparent card face for snapping and custom curved, glass, video, canvas and Rive surfaces. Stock 3.5 does not implement those extensions. Drawing boards share the parent bar when nested and keep a fixed drawing area for precise input.

The native scroll viewport uses `ViroUIScrollView` and fixed-height `ViroUISlot` rows. The web wheel and indexed controls keep discrete paging when a first row, custom step, hidden rail or index callback is requested. Keep persistent row state above the viewport because off-screen kit rows unmount.

## SpatialPanel

One panel primitive replaces separate ad-hoc square, rounded and curved panes.

    <SpatialPanel
      title="Lesson"
      subtitle="Biology"
      shape="curved"
      curvature={0.3}
      draggable
      resizable
      headerActions={[
        { id: "save", label: "Save", onPress: save }
      ]}
    >
      ...
    </SpatialPanel>

The panel owns the interaction boundaries that matter in XR:

- a bottom grab bar
- four corner resize handles
- pinned/follow behavior
- close action
- custom working header actions
- square, rounded and curved geometry
- solid and glass variants

## Scroll content

SpatialScrollView uses explicit viewport virtualization and visible up/down controls so it works with text, images, buttons and arbitrary Viro children without requiring an HTML surface.

## Media

VideoPlayerPanel composes @viro-external/media. It is provider-neutral and does not depend on the legacy Mux/Nitro player.


## Spatial workspace

Use `worldSlot()` or `SpatialWorkspaceSlotNode` for the shared LEFT / CENTER / RIGHT Viro composition.

```tsx
<SpatialWorkspaceSlotNode
  slot="left"
  headPosition={settledHead.position}
  headYawDeg={settledHead.yawDeg}
>
  <SpatialPanel title="Lessons">
    <LessonList />
  </SpatialPanel>
</SpatialWorkspaceSlotNode>
```

The default workspace places panels on a 2.6 m comfort arc with 28 degree side offsets. Placement should be computed from a **settled** head pose, not recomputed from every head-tracking frame.

Keep the surface, controls and input targets inside the same card. Adding a second draggable parent can separate the controls from the panel.

This engine-level layout is intentionally separate from OS-level Meta `SpatialWindow` and PICO `WindowContainer`/Subwindow presentation. The shared XR contract decides which presentation is appropriate.

## Web interaction parity

The premium UI uses the same Viro component tree on web.

The web renderer must support ViroUI gesture events. Indexed lists accept mouse-wheel and trackpad scrolling over a row and retain up/down buttons for controller input. Test browser and headset interaction with the paired renderer before shipping.

## Curved panels and world-space snapping

The `curved` boolean is shorthand for `shape="curved"`. When both are
supplied, explicit `shape` wins. `curvature` (default 0.32) tunes the arc.

```tsx
// Capture a SETTLED pose when entering the workspace, not every head frame.
<SpatialWorkspaceFrame
  headPosition={settledHead.position}
  headYawDeg={settledHead.yawDeg}
>
  <SpatialPanel curved snapTo="left" title="Navigation" />
  <SpatialPanel snapTo="center" title="Workspace" />
  <SpatialPanel curved curvature={0.24} snapTo="right" title="Inspector"
    onSnap={(slot) => console.log(slot)} />
</SpatialWorkspaceFrame>
```

`snapTo` sets the initial slot. By default, controller release near any
LEFT / CENTER / RIGHT slot snaps to that slot; release farther away than
`snapDistanceM` (default 0.8 m) leaves the panel fixed where dropped.
Use `snapOnRelease` alone for a free-positioned panel that also snaps.
`snapOptions` controls distance (2.6 m), side angle (28°), and height.

The origin is frozen on mount. To recenter, remount the `SpatialWorkspaceFrame`
with a changed React `key` and a new settled pose. Outside a frame, pass
`worldOrigin={{ headPosition, headYawDeg }}` explicitly.
Do **not** nest a snapping panel inside `SpatialWorkspaceSlotNode`:
both own world transforms.

Drag finish uses Viro `onDrag` plus `CLICK_UP` on the same node. Verify
controller/hand/browser release (especially release outside the hit target)
on real devices. This remains Viro geometry in the projection swapchain:
no independent per-panel OpenXR composition layer or Meta/PICO OS window.

## Native Meta windows and PICO containers (integration gate)

`MetaWorkspaceHost` renders an actual `SpatialWindow` for every promoted
entry. Provide the verified Viro fork's optional Meta wrapper components;
the app must install Meta's runtime peers and enable
`android.metaSpatialLayout` in its Expo config. This is **not** an
OpenXR compositor swapchain.

```tsx
import { ViroSpatialSceneProvider, ViroSpatialWindow } from "@reactvision/react-viro";
import { resolveMetaWorkspace } from "@viro-external/meta-layout";
import { MetaWorkspaceHost } from "@viro-external/ui";

const plan = resolveMetaWorkspace(intent, runtime);
return (
  <MetaWorkspaceHost
    plan={plan}
    SpatialSceneProvider={ViroSpatialSceneProvider}
    SpatialWindow={ViroSpatialWindow}
    renderSurface={(id) => <SurfaceContent id={id} />}
  />
);
```

Do not set `runtime.isSpatialAvailable` just because the JS packages
exist. Check Horizon OS requirements and the actual native SDK window path.
`MetaWorkspaceHost` renders fallback entries inline on unsupported devices.

For PICO OS 6, `PicoWindowContainerHost` (in
`@viro-external/pico-layout`) takes the actual `@expo-pico/spatial`
bridge functions: `getLayoutBridgeStatus`, `openWindowContainer`,
`closeWindowContainer`. It opens one **activity-backed** container only
when the SDK and platform probe are ready. A successful request does not
confirm presentation completion. Per-surface Subwindows/AttachmentPanels
are not yet implemented by the native bridge; Viro scene panels remain
their fallback. Never represent an activity container as multiple windows.
