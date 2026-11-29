// Replaces @reactvision/react-viro with a recorder for ViroMaterials calls,
// so material registration can run under node:test without the renderer.
import { registerHooks } from "node:module";

const MOCK = `data:text/javascript,${encodeURIComponent(
  "export const ViroMaterials = { createMaterials(m) { if (!globalThis.__viroMaterials) globalThis.__viroMaterials = []; globalThis.__viroMaterials.push(m); } };",
)}`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@reactvision/react-viro") return { url: MOCK, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
