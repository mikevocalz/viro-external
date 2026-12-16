#!/usr/bin/env bash
# Reproducible Viro 3.5.0 + ViroCore 3.5.0 source pair for Expo SDK 59.
# Never reset local work, move an unrelated branch, or substitute a newer
# native renderer without its matching React bridge and ABI verification.
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "$0")/.." && pwd)"
PARENT="$(dirname "$ROOT")"
readonly VIRO_SHA="f148172e46ef3159cbdaed049f7e392ba8163ead"
readonly VIROCORE_SHA="c2d44e1ad0df3f9fe8d60b5ec270fa0cfd890eed"

sync_repo() {
  local name="$1"
  local wanted="$2"
  local dir="$PARENT/$name"
  local origin="https://github.com/mikevocalz/$name.git"
  local remote

  if [[ ! -e "$dir" ]]; then
    git clone --branch main "$origin" "$dir"
  else
    git -C "$dir" rev-parse --is-inside-work-tree >/dev/null ||
      { printf 'ERROR: %s exists but is not a Git checkout\n' "$dir" >&2; return 1; }
    if [[ -n "$(git -C "$dir" status --porcelain)" ]]; then
      printf 'ERROR: %s has local changes; commit or stash first. Nothing was reset.\n' "$dir" >&2
      return 1
    fi
    remote="$(git -C "$dir" remote get-url origin)"
    case "$remote" in
      "https://github.com/mikevocalz/$name"|"https://github.com/mikevocalz/$name.git"|"git@github.com:mikevocalz/$name"|"git@github.com:mikevocalz/$name.git") ;;
      *) printf 'ERROR: unexpected origin for %s: %s\n' "$name" "$remote" >&2; return 1 ;;
    esac
  fi

  # Fetch the immutable source even when the pin is still on a release branch.
  git -C "$dir" fetch --no-tags origin main "$wanted"
  if ! git -C "$dir" cat-file -e "${wanted}^{commit}" 2>/dev/null; then
    printf 'ERROR: expected %s revision %s was not fetched\n' "$name" "$wanted" >&2
    return 1
  fi
  # A clean main checkout may already include the pinned release as a merge parent.
  if ! git -C "$dir" merge-base --is-ancestor HEAD "$wanted" &&
     ! git -C "$dir" merge-base --is-ancestor "$wanted" HEAD; then
    printf 'ERROR: %s has a divergent commit. Preserve it; inspect and reconcile manually.\n' "$dir" >&2
    return 1
  fi
  git -C "$dir" checkout --detach "$wanted"
}

sync_repo viro "$VIRO_SHA"
sync_repo virocore "$VIROCORE_SHA"

node - "$PARENT/viro/package.json" "$PARENT/virocore/VERSION" <<'NODE'
const fs = require('node:fs');
const viro = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const notes = fs.readFileSync(process.argv[3], 'utf8');
if (viro.version !== '3.5.0-moyo.1') {
  throw Error('Expected Viro 3.5.0 Moyo SDK 59 fork; found ' + viro.version);
}
if (notes.trim() !== viro.version) {
  throw Error('ViroCore version does not match the bridge; stop before building.');
}
console.log('Verified Viro source: ' + viro.version + ' (Expo SDK 59 / RN 0.89 fork)');
console.log('Verified ViroCore source: v3.5.0');
console.log('Source validation alone does not update AARs, Apple frameworks or web/WASM binaries.');
NODE
printf 'Viro revision: '; git -C "$PARENT/viro" rev-parse HEAD
printf 'ViroCore revision: '; git -C "$PARENT/virocore" rev-parse HEAD
