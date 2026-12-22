import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("premium exposes only the canonical UI, not legacy GUI panel shells", () => {
  const premium = read("packages/premium/src/ui.ts");
  assert.match(premium, /export \* from ["']@viro-external\/ui["']/);
  assert.doesNotMatch(premium, /@viro-external\/gui|HolographicSlate|CylinderPanel|ViroSlate/);
});

test("legacy HolographicSlate forwards one surface to SpatialPanel", () => {
  const source = read("packages/viro-external-gui/src/HolographicSlate.tsx");
  assert.match(source, /@viro-external\/ui/);
  assert.match(source, /<SpatialPanel\b/);
  assert.match(source, /surfaceMaterial=\{contentMaterialName\}/);
  assert.match(source, /registerPanelSurfaceMaterial/);
  assert.ok(!source.includes("ViroMaterials.createMaterials"), "one material registry only");
  assert.match(source, /snapTo=\{snapTo\}/);
  for (const redundant of ["<MovableNode", "<PanelHeader3D", "<ViroGeometry", "useState("]) {
    assert.ok(!source.includes(redundant), `HolographicSlate must not render ${redundant}`);
  }
});

test("legacy CylinderPanel uses a single canonical panel, keeping only curved child layout", () => {
  const source = read("packages/viro-external-gui/src/CylinderPanel.tsx");
  assert.match(source, /@viro-external\/ui/);
  assert.match(source, /<SpatialPanel\b/);
  assert.match(source, /<Container3D\b/);
  assert.match(source, /surfaceOffset=\{/);
  assert.match(source, /-radius \* Math\.cos\(arcRadians \/ 2\)/);
  assert.match(source, /const z = radius \* \(Math\.cos\(arcRadians \/ 2\) - Math\.cos\(theta\)\)/);
  assert.doesNotMatch(source, /<MovableNode\b|<PanelHeader3D\b|<ViroGeometry\b|useState\(/);
});

test("canonical SpatialPanel owns shape, snap, header and isolated state", () => {
  const source = read("packages/ui/src/SpatialPanel.tsx");
  assert.match(source, /buildCurvedPanelGeometry/);
  assert.match(source, /nearestWorldSlot/);
  assert.match(source, /createPanelStore/);
  assert.match(source, /<PanelHeader\b/);
  assert.match(source, /surfaceMaterial \?\?/);
  assert.match(source, /useId\(\)/);
  assert.match(source, /viroTag=\{panelTag\}/);
});

test("production example uses one snapped, curved panel per workspace slot", () => {
  const source = read("docs/examples/SpatialWorkspaceExample.tsx");
  assert.match(source, /<SpatialWorkspaceFrame\b/);
  assert.equal((source.match(/<SpatialPanel\b/g) ?? []).length, 3);
  for (const slot of ["left", "center", "right"]) {
    assert.match(source, new RegExp(`snapTo=["']${slot}["']`));
  }
  assert.doesNotMatch(source, /<SpatialWorkspaceSlotNode\b|@viro-external\/gui/);
});

test("canonical panel controls do not introduce parallel React useState owners", () => {
  for (const path of [
    "packages/ui/src/SpatialPanel.tsx",
    "packages/ui/src/PanelHeader.tsx",
    "packages/ui/src/PanelButton.tsx",
    "packages/viro-external-gui/src/HolographicSlate.tsx",
    "packages/viro-external-gui/src/CylinderPanel.tsx",
  ]) {
    const source = read(path);
    assert.ok(!source.includes("useState("), `${path} must use Zustand/ref state`);
  }
  const button = read("packages/ui/src/PanelButton.tsx");
  assert.match(button, /<ViroUIButton\b/);
  assert.doesNotMatch(button, /createStore|onHover=|<ViroText\b|<ViroQuad\b/);
});

test("3.5 panel faces and controls use the themed kit while preserving custom mesh UVs", () => {
  const face = read("packages/ui/src/SpatialPanel.tsx");
  const header = read("packages/ui/src/PanelHeader.tsx");
  const content = read("packages/ui/src/PanelContent.tsx");
  assert.ok(face.includes("<ViroUICard"));
  assert.ok(header.includes("<ViroUIPanel "));
  for (const source of [face, header]) {
    assert.ok(source.includes("ViroUI.useTheme()"));
    assert.ok(source.includes("texcoords={"));
  }
  assert.ok(header.includes('<ViroUIIconButton icon="close"'));
  assert.ok(content.includes("<ViroUIText "));
  assert.ok(content.includes("<ViroUIImage"));
  assert.doesNotMatch(content, /<Viro(Text|Image)\b/);
});

test("native swipe rows own the drag gesture and indexed lists retain their callback", () => {
  const scroll = read("packages/ui/src/SpatialScrollView.tsx");
  const button = read("packages/ui/src/PanelButton.tsx");
  assert.ok(scroll.includes("<ViroUIScrollView "));
  assert.ok(scroll.includes("<ViroUISlot "));
  assert.ok(scroll.includes("!onIndexChange"));
  assert.ok(scroll.includes("onIndexChange?.(value)"));
  assert.doesNotMatch(button, /onDrag=|onPinch=/);
});

test("wearable and player controls keep interactive ViroUI components", () => {
  const wearable = read("packages/ui/src/WearableUIKit.tsx");
  const player = read("packages/react-native-viro-mux/src/ViroMuxPlayerDock.tsx");
  for (const source of [wearable, player]) assert.ok(source.includes("<ViroUISlider "));
  assert.ok(wearable.includes("<ViroUIToggle "));
  const { drawer } = JSON.parse(read("packages/react-native-viro-mux/config/defaults.json")).mux;
  assert.ok(player.includes("drawer.rowCornerRadius"));
  assert.ok(drawer.rowCornerRadius > 0 && 2 * drawer.rowCornerRadius <= drawer.rowHeight - drawer.rowGap);
  assert.ok(player.includes("disabled={!canSeek}"));
  assert.ok(player.includes("onChangeEnd="));
});

test("legacy menus, slates and sliders share the kit and keep texture and geometry overrides", () => {
  const menu = read("packages/viro-external-gui/src/TouchHolographicMenu.tsx");
  assert.ok(menu.includes("<SpatialPanel"));
  assert.doesNotMatch(menu, /<(MovableNode|ViroSlate)\b/);
  const slate = read("packages/viro-external-core/src/ViroSlate.tsx");
  assert.ok(slate.includes("<ViroUIPanel "));
  assert.ok(slate.includes("<ViroUIText "));
  assert.ok(slate.includes("materials={[contentMaterial]}"));
  const slider = read("packages/viro-external-gui/src/Slider3D.tsx");
  assert.ok(slider.includes("<GlassesSlider "));
  assert.ok(slider.includes("!trackMaterial && !thumbMaterial"));
});

test("a nested menu grid inherits movement and Mux preserves its curved hit targets", () => {
  const layout = read("packages/viro-external-gui/src/PanelLayout.tsx");
  assert.ok(layout.includes("useInsideMovablePanel()"));
  assert.ok(layout.includes("if (nested ||"));
  assert.ok(layout.includes("<SpatialPanel"));
  for (const group of ["StackPanel3D", "VolumeBasedPanel", "RadialMenu3D"]) {
    const source = read("packages/viro-external-gui/src/" + group + ".tsx");
    assert.ok(source.includes("<PanelLayout"));
    assert.doesNotMatch(source, /<MovableNode|onPinch=/);
  }
  const mux = read("packages/viro-external-gui/src/MuxPlayerPanel.tsx");
  assert.match(mux, /import \{ CinemaControls \} from ["']@viro-external\/ui["']/);
  assert.equal((mux.match(/<CinemaControls\b/g) ?? []).length, 1);
  assert.ok(mux.includes("onTogglePlay={togglePlay}"));
  assert.ok(mux.includes("onSeek={(seconds) =>"));
  assert.ok(mux.includes("onVolume={(volume) =>"));
  assert.ok(mux.includes("entries.length > 0"));
  assert.ok(mux.includes("positionByIndex"));
  assert.ok(mux.includes("ViroSphere"));
  assert.ok(mux.includes("arcF && arcDrawer"));
});

test("all exported video panels share the canonical CinemaControls surface", () => {
  const generic = read("packages/ui/src/VideoPlayerPanel.tsx");
  const legacyMux = read("packages/viro-external-gui/src/MuxPlayerPanel.tsx");
  const canonicalMux = read("packages/ui/src/MuxSpatialPlayerPanel.tsx");
  for (const [name, source] of [["generic", generic], ["legacy Mux", legacyMux], ["canonical Mux", canonicalMux]]) {
    assert.ok(source.includes("CinemaControls"), name + " must use CinemaControls");
  }
  assert.ok(legacyMux.includes("@viro-external/ui"), "legacy GUI must consume the shared UI package");
  assert.equal((generic.match(/<CinemaControls\b/g) ?? []).length, 1);
  assert.equal((legacyMux.match(/<CinemaControls\b/g) ?? []).length, 1);
  assert.equal((canonicalMux.match(/<CinemaControls\b/g) ?? []).length, 1);
  assert.doesNotMatch(generic, /SpatialMediaControlBar/);
  assert.ok(legacyMux.includes("ViroMuxBridgeSurface"), "legacy native renderer remains the media surface");
  assert.ok(legacyMux.includes("positionByIndex"), "playlist resume state remains supported");
  assert.ok(legacyMux.includes("ViroSphere"), "immersive 360 renderer remains supported");
  assert.ok(legacyMux.includes("isBuffering: typeof st.bufferedSec"));
  assert.ok(legacyMux.includes("onRetry={() =>"));
  assert.ok(legacyMux.includes("player.stop(current.textureId)"));
  assert.ok(legacyMux.includes("curved: next === \"curved\""));
  assert.match(legacyMux, /<CinemaControls\s+width=\{chromeW\}\s+position=\{\[0, ctrlY, 0\.012\]\}/, "curved transport sits at the video origin");
  assert.match(legacyMux, /closed: false, exitPhase: "idle"/, "a closed panel reopens when it is mounted again");
  assert.doesNotMatch(legacyMux, /<ViroUISlider\b|<ViroUIProgressBar\b/, "legacy transport chrome must not be duplicated");
});

test("ViroUICard owns movement and corner resizing on every panel and dock", () => {
  for (const path of [
    "ui/src/SpatialPanel", "viro-external-core/src/ViroSlate",
    "viro-external-gui/src/MuxPlayerPanel", "react-native-viro-mux/src/ViroMuxPlayerDock",
  ]) {
    const panel = read("packages/" + path + ".tsx");
    assert.equal((panel.match(/<ViroUICard\b/g) ?? []).length, 1, path);
    assert.match(panel, /movable=\{movable/);
    assert.match(panel, /resizable=\{resizable/);
    assert.match(panel, /onResize=\{/);
    assert.doesNotMatch(panel, /<MovableNode|onPinch=|dragType=\{GIZMO\}/);
  }
});

test("drawing boards share the parent bar or mount one fixed-size card", () => {
  for (const name of ["QuickDrawSpatialSurface", "quickdraw-input/QuickDrawNativeBoard"]) {
    const board = read("packages/ui/src/" + name + ".tsx");
    assert.match(board, /pose.nested \? paper/);
    assert.match(board, /<ViroUICard/);
    assert.match(board, /resizable=\{false\}/);
    assert.doesNotMatch(board, /<MovableNode|GRIP_HEIGHT_M/);
  }
});

test("standalone native and fallback Rive surfaces share one card and nested surfaces inherit it", () => {
  const rive = read("packages/native-panels/src/rive/ViroNativeRivePanel.tsx");
  assert.equal((rive.match(/<SpatialPanel\b/g) ?? []).length, 1);
  assert.match(rive, /useInsideSpatialPanel\(\)/);
  assert.match(rive, /!nested && card !== false/);
  assert.match(rive, /if \(!standalone\) return content/);
  assert.match(rive, /<NativeRivePanelBody/);
  assert.match(rive, /<ViroRivePanel /);
  assert.match(rive, /variant="transparent"/);
  assert.match(rive, /usePanelNodeWorld/);
  assert.match(rive, /useBoardPaperInput/);
  assert.doesNotMatch(rive, /<MovableNode|onPinch=|<ViroUICard/);
});
