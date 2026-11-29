import { ViroMaterials } from "@reactvision/react-viro";

/**
 * Cyber theme — the orb's ember palette (deep red → rose over dark chrome,
 * additive neon glow). Shared by the radial menu, the account panel, and any
 * HUD element that should match the orb.
 *
 * Each value is a material name; call {@linkcode registerCyberTheme} once
 * before a scene uses one.
 *
 * Colors are Android-order #AARRGGBB (alpha FIRST). Orb embers: deep red
 * #FF3040, mid #FF5060, light rose #FF7888.
 */
export const CyberTheme = {
  plate: "vxg_cyber_plate",
  plateHover: "vxg_cyber_plate_hover",
  back: "vxg_cyber_back",
  ember: "vxg_cyber_ember",
  emberHot: "vxg_cyber_ember_hot",
  emberDim: "vxg_cyber_ember_dim",
  rose: "vxg_cyber_rose",
  hit: "vxg_cyber_hit",
} as const;

type CyberThemeKey = keyof typeof CyberTheme;

/**
 * @deprecated Material names from 0.2.0. {@linkcode registerCyberTheme}
 * registers them with the same specs as {@linkcode CyberTheme}, so scenes
 * that name them keep rendering. Removed in 0.4.0.
 */
const LEGACY_MATERIAL_NAMES: Record<CyberThemeKey, string> = {
  plate: "vxg_deca_plate",
  plateHover: "vxg_deca_plate_hover",
  back: "vxg_deca_back",
  ember: "vxg_deca_ember",
  emberHot: "vxg_deca_ember_hot",
  emberDim: "vxg_deca_ember_dim",
  rose: "vxg_deca_rose",
  hit: "vxg_deca_hit",
};

type MaterialSpec = Parameters<typeof ViroMaterials.createMaterials>[0][string];

const SPECS: Record<CyberThemeKey, MaterialSpec> = {
  // Near-opaque dark chrome with a red bias — the glass the embers sit on.
  plate: { diffuseColor: "#F0140909", lightingModel: "Constant" },
  plateHover: { diffuseColor: "#F0241012", lightingModel: "Constant" },
  back: { diffuseColor: "#F51A0A0A", lightingModel: "Constant" },
  // Additive ember glow — idle deep red, hot mid-red, dim + rose accents.
  ember: { diffuseColor: "#9CFF3040", lightingModel: "Constant", blendMode: "Add" },
  emberHot: { diffuseColor: "#F0FF5060", lightingModel: "Constant", blendMode: "Add" },
  emberDim: { diffuseColor: "#48FF3040", lightingModel: "Constant", blendMode: "Add" },
  rose: { diffuseColor: "#D8FF7888", lightingModel: "Constant", blendMode: "Add" },
  // Hit surface: black + additive blend = renders (so it stays hit-testable,
  // not culled) but adds nothing to the framebuffer → truly invisible on any
  // background. Kills the faint square box behind the round menu/panel shapes.
  // (The rotation glitch was the 72 MP 360 texture, not this — safe to keep.)
  // writesToDepthBuffer:false — else the invisible box still carves a
  // box-shaped DEPTH hole over whatever renders behind it (360 background),
  // showing up as a phantom box.
  hit: { diffuseColor: "#000000", lightingModel: "Constant", blendMode: "Add", writesToDepthBuffer: false },
};

let registered = false;

/**
 * Registers every {@linkcode CyberTheme} material with Viro. Safe to call on
 * every render; only the first call does work. Also registers the 0.2.0
 * material names, which are removed in 0.4.0.
 */
export function registerCyberTheme(): void {
  if (registered) return;
  registered = true;
  const materials: Record<string, MaterialSpec> = {};
  for (const key of Object.keys(SPECS) as CyberThemeKey[]) {
    materials[CyberTheme[key]] = SPECS[key];
    materials[LEGACY_MATERIAL_NAMES[key]] = SPECS[key];
  }
  ViroMaterials.createMaterials(materials);
}
