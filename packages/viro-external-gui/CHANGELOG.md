# Changelog: @viro-external/gui

Versions follow semver with the 0.x rule: a minor bump may break the API, a
patch bump never does.

## 0.3.0 (unreleased)

### Changed

- Renamed the exports that carried a host app's name to neutral ones. Old names still work in 0.3.0, marked `@deprecated`, and are removed in 0.4.0:

  | 0.2.0 (deprecated) | 0.3.0 |
  | --- | --- |
  | `DecaSlate` | `MorphSlate` |
  | `DecaSlateProps` | `MorphSlateProps` |
  | `DecaTheme` | `CyberTheme` |
  | `registerDecaTheme` | `registerCyberTheme` |
  | material names `vxg_deca_*` | `vxg_cyber_*` |
  | material name `vxg_decaslate_headerbtn` | `vxg_morphslate_headerbtn` |

  `registerCyberTheme()` and `MorphSlate` register both the new and the 0.2.0 material names with identical specs, so a scene that names an old material keeps rendering. The deep-import paths `src/DecaSlate` and `src/decaTheme` re-export the deprecated aliases until 0.4.0.
- `doc/DecaSlate-Morph-SpatialModel.md` moved to `doc/MorphSlate-SpatialModel.md`.
