// Resolves the workspace's published packages the way a React Native app's
// Metro does (package exports on, "react-native" condition) and fails if any
// lands outside src/. dist/ is not committed, so a Metro app that resolved to
// it would break on a fresh clone.
import { createRequire } from "node:module";
import { existsSync, readdirSync, statSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { resolve } = require("metro-resolver");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
// [origin file, package] pairs. Workspace consumers resolve through their
// pnpm node_modules symlinks, exactly as Metro would in an app. specs has no
// workspace consumer, so it gets a throwaway one with a symlink.
const tmp = mkdtempSync(path.join(os.tmpdir(), "metro-consumer-"));
mkdirSync(path.join(tmp, "node_modules/@viro-external"), { recursive: true });
symlinkSync(path.join(root, "packages/specs"), path.join(tmp, "node_modules/@viro-external/specs"));
symlinkSync(path.join(root, "packages/spatial-shell"), path.join(tmp, "node_modules/@viro-external/spatial-shell"));
const checks = [
  [path.join(root, "packages/native-panels/src/rive/ViroNativeRivePanel.tsx"), "@viro-external/ui"],
  [path.join(root, "packages/meta-layout/src/index.ts"), "@viro-external/xr-contract"],
  [path.join(root, "packages/pico-layout/src/index.ts"), "@viro-external/xr-contract"],
  [path.join(root, "packages/spatial-shell/src/index.ts"), "@viro-external/meta-layout"],
  [path.join(root, "packages/spatial-shell/src/index.ts"), "@viro-external/xr-contract"],
  [path.join(tmp, "index.ts"), "@viro-external/specs"],
  [path.join(tmp, "index.ts"), "@viro-external/spatial-shell"],
];

// The linked fork ships compiled JS. Check imports from its real location,
// including dependencies that TypeScript never reads from a .d.ts file.
const viroDist = path.resolve(root, "../viro/dist");
const panelSource = path.join(root, "packages/native-panels/src/rive/ViroNativeRivePanel.tsx");
const canvas = path.join(viroDist, "components/CanvasPanel/useCanvasPanel.js");
const runtimeChecks = [
  [panelSource, "@reactvision/react-viro", path.join(viroDist, "index.js")],
  [path.join(viroDist, "components/UI/index.js"), "./components/ViroUICard", path.join(viroDist, "components/UI/components/ViroUICard.js")],
  [path.join(viroDist, "components/ViroRivePanel.js"), "./CanvasPanel/useCanvasPanel", canvas],
  [canvas, "zustand"],
  [canvas, "zustand/vanilla"],
];

const fileSystemLookup = (p) => {
  if (!existsSync(p)) return { exists: false };
  const st = statSync(p);
  return { exists: true, type: st.isDirectory() ? "d" : "f", realPath: realpathSync(p) };
};

const context = {
  allowHaste: false,
  assetExts: new Set(),
  customResolverOptions: {},
  disableHierarchicalLookup: false,
  dev: true,
  extraNodeModules: null,
  fileSystemLookup,
  doesFileExist: (p) => existsSync(p) && statSync(p).isFile(),
  getPackage: (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null),
  // Closest package.json at or above the candidate, stopping at node_modules,
  // as Metro's file map computes it.
  getPackageForModule: (candidate) => {
    let dir = candidate;
    while (dir !== path.dirname(dir)) {
      const pj = path.join(dir, "package.json");
      if (existsSync(pj)) {
        return {
          rootPath: dir,
          packageJson: JSON.parse(readFileSync(pj, "utf8")),
          packageRelativePath: path.relative(dir, candidate),
        };
      }
      if (path.basename(dir) === "node_modules") return null;
      dir = path.dirname(dir);
    }
    return null;
  },
  isESMImport: true,
  mainFields: ["react-native", "browser", "main"],
  nodeModulesPaths: [],
  preferNativePlatform: true,
  redirectModulePath: (p) => p,
  resolveAsset: () => null,
  resolveHasteModule: () => undefined,
  resolveHastePackage: () => undefined,
  sourceExts: ["ts", "tsx", "js", "jsx", "json"],
  unstable_conditionNames: ["require", "import", "react-native"],
  unstable_conditionsByPlatform: { web: ["browser"] },
  unstable_enablePackageExports: true,
  unstable_logWarning: (m) => console.warn(m),
};

// Package exports on (RN 0.79+ default) and off (older RN, or apps that turn
// it off, where Metro falls back to the "react-native" field, then "main").
const modes = [
  ["exports on ", { unstable_enablePackageExports: true }],
  ["exports off", { unstable_enablePackageExports: false }],
];

// Every relative specifier inside these packages' src/ must resolve too.
// Metro has no ".js" -> ".ts" substitution, so "./ui.js" in a .ts file breaks
// the bundle even when the package entry resolves.
const relativeSpecifier = /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g;
const sourceFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return sourceFiles(file);
    return /\.tsx?$/.test(name) ? [file] : [];
  });
for (const pkg of ["packages/xr-platform-contract/src", "packages/meta-layout/src", "packages/spatial-shell/src", "packages/specs/src"]) {
  for (const file of sourceFiles(path.join(root, pkg))) {
    for (const m of readFileSync(file, "utf8").matchAll(relativeSpecifier)) {
      checks.push([file, m[1]]);
    }
  }
}

let failed = false;
for (const [label, overrides] of modes) {
  for (const platform of ["android", "ios"]) {
    const resolveRuntime = (origin, name) => {
      let result;
      try {
        result = resolve({ ...context, ...overrides, originModulePath: origin }, name, platform);
      } catch (error) {
        throw new Error(`${name} from ${path.relative(root, origin)}: ${error.message}`);
      }
      if (result.type !== "sourceFile") throw new Error(`Expected JS source for ${name}`);
      return realpathSync(result.filePath);
    };
    try {
      const react = resolveRuntime(panelSource, "react");
      for (const [origin, name, expected] of runtimeChecks) {
        const file = resolveRuntime(origin, name);
        if (expected && file !== realpathSync(expected)) throw new Error(`${name} resolved to ${file}`);
        if (resolveRuntime(file, "react") !== react) throw new Error(`${name} uses a second copy of React`);
      }
      console.log(`ok   [${label} ${platform}] ViroUI, Rive, Zustand and shared React`);
    } catch (error) {
      failed = true;
      console.error(`FAIL [${label} ${platform}] linked Viro runtime: ${error.message.split("\n")[0]}`);
    }
  }
  for (const platform of ["android", "web"]) {
    for (const [origin, name] of checks) {
      let line;
      try {
        const res = resolve({ ...context, ...overrides, originModulePath: origin }, name, platform);
        const file = res.type === "sourceFile" ? realpathSync(res.filePath) : null;
        const ok = file !== null && /\/src\//.test(file);
        line = `${ok ? "ok  " : "FAIL"} [${label} ${platform}] ${name} from ${path.basename(path.dirname(path.dirname(origin)))} -> ${file ? path.relative(root, file) : JSON.stringify(res)}`;
        if (!ok) failed = true;
      } catch (e) {
        line = `FAIL [${label} ${platform}] ${name} from ${path.relative(root, origin)}: ${e.message.split("\n")[0]}`;
        failed = true;
      }
      console.log(line);
    }
  }
}
rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
