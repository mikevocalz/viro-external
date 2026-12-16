export const ViroNode = "ViroNode", ViroGeometry = "ViroGeometry", ViroPolygon = "ViroPolygon";
export const ViroText = "ViroText", ViroQuad = "ViroQuad", ViroImage = "ViroImage";
export const ViroAmbientLight = "ViroAmbientLight", ViroDirectionalLight = "ViroDirectionalLight";
export const ViroMaterials = {
  createMaterials(values) { Object.assign(globalThis.materials, values); },
  deleteMaterials(names) { for (const name of names) delete globalThis.materials[name]; },
};
export const ViroAnimations = { registerAnimations() {} };
export const Platform = { OS: "android" };
export const AppState = { currentState: "active", addEventListener: () => ({ remove() {} }) };
