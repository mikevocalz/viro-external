# Native Mux video for Viro

Use the [spatial Mux fork](https://github.com/mikevocalz/mux-react-native-player/pull/3) in the Expo 59 host, rebuild native code and use the paired Viro 3.5 package with ViroExternalVideo. Use the [Android surface fix](https://github.com/mikevocalz/viro/pull/95) for rapid window changes. The npm release of Mux 0.3.0 lacks the headless export. Install this workspace package and the media and UI packages in the host. Keep the native dependency in the application, outside the shared Viro UI package.

```tsx
import { getMuxSpatialModule } from "@mux/mux-react-native-player";
import { createMuxAdapter } from "@viro-external/mux";
import { MuxSpatialPlayerPanel } from "@viro-external/ui";

const engine = createMuxAdapter(getMuxSpatialModule());

export function Cinema({ playbackId }: { playbackId: string }) {
  return (
    <MuxSpatialPlayerPanel adapter={engine} source={playbackId}
      projection="equirectangular" presentation="360"
      title="Panorama" position={[0, -0.5, -1.6]} />
  );
}
```

Place Cinema at the scene root. Use a stitched 2:1 equirectangular Mux asset. The sphere stays at the scene origin while the movable controls remain a separate card. Adjust panoramaRotation for the camera's initial heading. Leave projection and presentation unset for a regular film. Setting projection alone starts a panorama in a flat window. The View menu changes the mesh while the native player and its material keep their identities. On Android and iOS, packed stereo uses Viro's built-in stereo video components.

## Controls

- Drag the grab bar, pull a corner, or switch between Mini and Theater. Bind onTheaterChange to the scene's lighting or backdrop to dim it and restore it on exit. Controls hide after four seconds during windowed playback. Tap the screen or Show to restore them. Set autoHideMs to zero for always-on controls.
- Scrub to preview storyboard tiles. A missing storyboard leaves seeking available. The quality menu sets a maximum rendition. Signed sources take their limits from the playback token. For private assets, pass separate thumbnail and storyboard tokens. Protected textures are rejected.
- CC selects the supplied timed transcript or the first native caption track. Set guide.transcript to timed cues in seconds. Supply guide.onSearch for host text entry and guide.onSelect for playlist navigation. Static cues require no backend.
- The optional guide loader calls the four routes in the fork's example/scripts/robots-server.cjs. Supply your authenticated HTTPS client and validate asset access on the server. Generating a missing section may start a billable Mux job. Sections load only on request. Keep Mux signing keys off the device.

```ts
import { createMuxGuideLoader } from "@viro-external/mux";
const guide = {
  load: createMuxGuideLoader({
    baseUrl: backendOrigin,
    assetId: id => authorizedAssets[id].assetId,
    request: authenticatedFetch,
  }),
  onSearch: openSearchKeyboard,
};
```

## Platform checks

Android uses a borrowed Media3 surface. iOS uses native AVPlayer frame output. Run the [device checklist](https://github.com/mikevocalz/mux-react-native-player/blob/main/docs/spatial-video.md) before release on each headset. Expo's headless module targets iOS and Android. On these platforms, Viro provides standard playback and 360° projection when the adapter is absent. Switching built-in video types can rebuffer. Curved playback on Android headsets requires the native adapter.

On visionOS, supply a host playback adapter that attaches the host's AVPlayerItem to MuxSpatialVideoFrames. Use a monoscopic asset and leave stereoMode unset. Viro 3.5 omits the built-in video and 360° views on this platform. The panel explains the missing adapter or unsupported stereo format if it cannot start playback.

On web, omit the native adapter and use a browser with native HLS.
