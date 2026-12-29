#!/usr/bin/env bash
# Builds the plugin for this machine and packs it as build/plugin/refract.calcite, ready to copy
# to a Calcite server's plugins/ folder. Packing needs a Calcite binary: $CALCITE, or the one in
# $REF/calcite-server/calcite/.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/.." && pwd)"

calcite="${CALCITE:-}"
if [ -z "$calcite" ] && [ -n "${REF:-}" ]; then
  for c in "$REF/calcite-server/calcite/calcite" "$REF/calcite-server/calcite/calcite.exe"; do
    if [ -x "$c" ]; then calcite="$c"; fi
  done
fi
if [ -z "$calcite" ]; then
  echo "build.sh: set CALCITE to a Calcite binary, or REF to the reference folder, to pack the plugin" >&2
  exit 1
fi

out="${REFRACT_OUT:-$root/build/plugin}"
# A fresh staging directory keeps bundles for previously built platforms out.
mkdir -p "$out"
out="$(cd "$out" && pwd)"
tmp="$(mktemp -d "$out/pack.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT
stage="$tmp/refract"
mkdir -p "$stage/native" "$stage/assets"
cp "$here/description.md" "$stage/assets/description.md"
cp "$root/LICENSE" "$root/NOTICE" "$stage/assets/"
cp "$here/plugin.toml" "$stage/plugin.toml"
bash "$here/library.sh" "$stage/native"
# Optionally bundle other platforms built from this exact source revision.
# Extra libraries must use Calcite's platform filenames (e.g. linux-x64.so).
for extra in "$@"; do
  name="$(basename "$extra")"
  case "$name" in
    linux-x64.so|linux-arm64.so) ;;
    windows-x64.dll|windows-arm64.dll|macos-x64.dylib|macos-arm64.dylib) ;;
    *) echo "Unknown platform library: $name" >&2; exit 1 ;;
  esac
  if [ -e "$stage/native/$name" ]; then
    echo "Repeated platform library: $name" >&2; exit 1
  fi
  cp "$extra" "$stage/native/$name"
done
(cd "$tmp" && "$calcite" --pack-plugin refract)
mv "$tmp/refract.calcite" "$out/refract.calcite"
echo "packed $out/refract.calcite"
