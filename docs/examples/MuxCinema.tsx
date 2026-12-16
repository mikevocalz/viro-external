import React from "react";
import { getMuxSpatialModule } from "@mux/mux-react-native-player";
import { createMuxAdapter, createMuxGuideLoader } from "@viro-external/mux";
import { MuxSpatialPlayerPanel, type CinemaCompanionContent } from "@viro-external/ui";

// Bind once at module scope. The application supplies the Mux fork and optional guide API.
const adapter = createMuxAdapter(getMuxSpatialModule());
type Props = {
  playbackId: string;
  assetId?: string;
  playbackToken?: string;
  thumbnailToken?: string;
  storyboardToken?: string;
  muxDataEnvKey?: string;
  title: string;
  panorama?: boolean;
  backendOrigin?: string;
  authenticatedFetch?: typeof fetch;
  onSearch?: CinemaCompanionContent["onSearch"];
  onDim: (dim: boolean) => void;
  onClose: () => void;
};

/** Mount directly inside the scene so a panel gesture never transforms the panorama. */
export function MuxCinema(p: Props) {
  const load = React.useMemo(() => {
    const id = p.assetId;
    if (!id || !p.backendOrigin || !p.authenticatedFetch) return;
    return createMuxGuideLoader({
      baseUrl: p.backendOrigin, request: p.authenticatedFetch,
      assetId: playback => playback === p.playbackId ? id : "",
    });
  }, [p.assetId, p.playbackId, p.backendOrigin, p.authenticatedFetch]);

  return (
    <MuxSpatialPlayerPanel
      adapter={adapter}
      title={p.title}
      source={{
        provider: "mux", playbackId: p.playbackId, assetId: p.assetId,
        playbackToken: p.playbackToken, thumbnailToken: p.thumbnailToken,
        storyboardToken: p.storyboardToken,
        metadata: { envKey: p.muxDataEnvKey, videoTitle: p.title, playerName: "Viro Cinema" },
      }}
      projection={p.panorama ? "equirectangular" : "rectilinear"}
      presentation={p.panorama ? "360" : "flat"}
      position={p.panorama ? [0, -0.5, -1.6] : [0, 0, -2]}
      guide={load ? { load, onSearch: p.onSearch } : undefined}
      onTheaterChange={p.onDim}
      onClose={p.onClose}
    />
  );
}
