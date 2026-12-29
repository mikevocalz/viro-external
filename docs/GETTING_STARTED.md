# Getting started

[Handbook](README.md) · [Layouts](LAYOUTS.md) · [Status](CAPABILITIES.md)

## 1. Choose the lane

For ordinary scene UI and media, use the focused core/media/UI packages or the Premium umbrella. For native OS windows, Rive, WebRTC, drawing, or renderer extensions, first identify the required native host and its tested runtime. A TypeScript import is not an autolinking, entitlement, or presentation check.

This is a private source workspace. Publication/registry access is not established by the README; do not assume every directory is an independently installable public npm package.

## 2. Prepare sibling checkouts

Use your existing GitHub authentication; never paste credentials into commands or source files.

```sh
mkdir -p spatial-dev
cd spatial-dev
git clone https://github.com/mikevocalz/viro-external.git
cd viro-external
bash scripts/sync-viro-3-1.sh   # clones or safely fast-forwards sibling 3.5 source repos
corepack enable
corepack prepare pnpm@12.29.0 --activate
pnpm install --frozen-lockfile --strict-peer-dependencies=false
```

The helper fetches `main` but checks out the **pinned Viro 3.6.0 (`3.6.0`) and ViroCore 3.6.0 commits** in detached mode. It refuses dirty or divergent checkouts. A clean main branch that already contains the pinned commit can switch to it without losing the branch. Re-run it safely to restore the matched pair; advancing a source version requires coordinated binary/ABI verification. CI uses its own pinned Viro SHA for reproducibility. The fork's GitHub default branch is `main` (as it is for nitro-canvas-in-Vision), but `main` moves ahead of the validated pin, so an unqualified `git clone` of Viro alone is not sufficient. `pnpm-workspace.yaml` overrides `@reactvision/react-viro` to `link:../viro`, so a normal `git clone` without the explicit checkout silently picks the wrong renderer. The pinned Viro checkout contains the paired Android AARs and iOS frameworks. Use the corresponding artifact linked in [the release checklist](../RELEASE.md#360-coordinated-release-candidate) for visionOS. Keep ViroCore alongside Viro for reproducible native rebuilds; the web/WASM renderer is separate. The repo requires Node >=22.13; CI uses Node 24 and Expo SDK 59 / React Native 0.89.1. Avoid npm `latest` on React Native independently of Expo's compatibility line.

Viro does not commit `dist/`, and its package `types` entry points there. Build the declarations once per Viro checkout, then move Viro's own `node_modules` aside so the link below resolves React types from this workspace only. Without the build, TypeScript falls back to Viro's `index.ts` and reports thousands of errors from the fork source under this repository's stricter options.

```sh
(cd ../viro && npm ci --ignore-scripts --no-audit --no-fund && npm run build && mv node_modules ../viro-build-node_modules)
```

Link the workspace React runtime and restore the fork's locked Zustand package. Viro's canvas and Rive components use Zustand at runtime. Copying the package keeps its hooks on the same React instance as the scene.

```sh
mkdir -p ../viro/node_modules/@types
ln -sfn "$PWD/packages/media/node_modules/react" ../viro/node_modules/react
ln -sfn "$PWD/packages/media/node_modules/react-native" ../viro/node_modules/react-native
ln -sfn "$PWD/packages/media/node_modules/@types/react" ../viro/node_modules/@types/react
cp -R ../viro-build-node_modules/zustand ../viro/node_modules/
```

Use a dedicated source workspace for these steps. Native applications must also link the appropriate renderer. The fallback Rive runtime requires `nitro-canvas-in-Vision`. See the [Rive integration guide](guides/native-rive-panels.md).

## 3. Verify before integrating an application

```sh
pnpm typecheck
pnpm test:rive-contract
pnpm --filter @viro-external/native-panels test
pnpm test:workspace-surface
pnpm check:metro
pnpm --filter @viro-external/ui test:world-slot
node --experimental-strip-types --test packages/pico-layout/test/windowContainerHost.test.mjs
```

For legacy binding work, run `pnpm specs` and inspect `git status`; generated changes must be intentionally committed. After #60 lands, use its generated-file guard and follow its CI security guide. Its protected environment must be configured separately; this handbook never supplies a credential.

Use your application's existing verified Viro/Expo native configuration and development build. Copy the [scene example](examples/SpatialWorkspaceExample.tsx) into that application and render it inside its Viro scene. This repository's example is not a prebuilt Expo host, a navigator replacement, or a guarantee that Expo Go contains the native integration.

## 4. Use the correct public surface

```tsx
import { SpatialPanel, PanelText } from "@viro-external/ui";
// Or use the Premium umbrella for core/media/UI:
import { SpatialPanel as PremiumPanel } from "@viro-external/premium";
```

Do not deep-import implementation files in application code. Tests in this repository may import source directly to validate dependency-free contracts. Do not import the compositor proposal as though it were a runtime module.

## Troubleshooting

| Symptom | Check first |
| --- | --- |
| `ViroExternalVideo` or `ViroExternalVideoProps` is missing | Confirm the sibling Viro commit and root override. The fork must expose the specific 3.5.0-moyo renderer APIs; do not substitute a public npm package older than 3.5.0. Do not hide the error with casts or ambient stubs. |
| Every surface remains in one app window | Check the runtime capability report, host configuration, window budget, and fallback entries. A scene panel is not a promoted native window. |
| `snapTo` throws | Supply `SpatialWorkspaceFrame` or `worldOrigin`; do not put two world-transform owners around a panel. |
| Workspace moves unexpectedly | Capture a settled origin; use a new key only when recentering. Unpinned panels billboard their orientation, not their world-space position. |
| Rive factory exists but no artboard appears | Verify the injected host actually mounts into the active renderer and reports capabilities. A mock host cannot establish GPU output. |
| Web content renders but drag/scroll fails | Verify the Viro web input bridge and ViroCore WASM build; the UI package alone cannot emit native/web input events. Test wheel input over hit-testable descendants. |
| PICO open call returns `requested` | This means a request was accepted, not that presentation completed or independent subwindows exist. |
| CI is green but native behavior is unknown | Inspect job names and skipped jobs. Portable contracts are not native builds or device verification. |

When reporting a problem, include the application commit, Viro/ViroCore revisions, platform/runtime, release versus debug mode, actual capability report, and the smallest reproducer. Keep renderer problems separate from missing deployment credentials.
