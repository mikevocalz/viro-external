// A scene renderer for the linked Viro build. Run the real kit, Rive panel,
// canvas lifecycle and pointer router. Replace only native hosts and devices.
import { build } from "esbuild";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("@reactvision/react-viro"));
const here = import.meta.dirname;
const ui = resolve(here, "../../../ui/src");
const host = join(here, "scene-primitives.js");

export async function loadScene() {
  const temp = await mkdtemp(join(tmpdir(), "rive-scene-"));
  const outfile = join(temp, "scene.cjs");
  try {
    await build({
      bundle: true, platform: "node", format: "cjs", jsx: "automatic", outfile,
      stdin: {
        resolveDir: here,
        contents: `
          export { ViroNativeRivePanel } from "../../src/rive/ViroNativeRivePanel";
          export { SpatialPanel, QuickDrawNativeBoard, createBoardInputRouter } from "@viro-external/ui";
          export { ViroUICard, ViroRivePanel } from "@reactvision/react-viro";
        `,
      },
      alias: {
        "react-native": host,
        "react-native-nitro-modules": join(here, "fake-react-native-nitro-modules.cjs"),
      },
      plugins: [{ name: "scene-host", setup(api) {
        // Use the same React as react-test-renderer.
        api.onResolve({ filter: /^react(\/.*)?$/ }, ({ path }) =>
          ({ path: require.resolve(path), external: true }));
        api.onResolve({ filter: /^(@reactvision\/react-viro|@viro-external\/ui|nitro-canvas-in-Vision)$/ },
          ({ path }) => ({ path, namespace: "scene" }));
        api.onResolve({ filter: /\/(ViroNode|ViroGeometry|ViroPolygon|ViroQuad|ViroMaterials|ViroAnimations|ViroImage|ViroText|ViroAmbientLight|ViroDirectionalLight)$/ },
          () => ({ path: host }));
        api.onLoad({ filter: /.*/, namespace: "scene" }, ({ path }) => {
          if (path === "nitro-canvas-in-Vision") return { contents: "module.exports = globalThis.canvas" };
          if (path === "@viro-external/ui") return {
            resolveDir: ui,
            contents: `
              export * from "./SpatialPanel";
              export * from "./usePanelNodeWorld";
              export * from "./quickdraw-input/QuickDrawNativeBoard";
              export * from "./quickdraw-input/board-geometry";
              export * from "./quickdraw-input/useBoardPaperInput";
              export * from "./quickdraw-input/createBoardInputRouter";
            `,
          };
          return {
            resolveDir: dist,
            contents: `
              export * from "${host.replaceAll("\\", "/")}";
              export * from "./components/UI/index";
              export * from "./components/ViroRivePanel";
            `,
          };
        });
      }}],
    });
    return require(outfile);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
