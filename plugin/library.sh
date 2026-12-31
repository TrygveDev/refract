#!/usr/bin/env bash
# Builds the plugin's library for this machine and puts it in a folder, under the name Calcite looks for in a plugin's file:
#
#   library.sh <folder>        such as <folder>/linux-x64.so
#
# It is compiled after the profile for its processor in profiles/ (docs/dev/BUILDING.md, "After a profile"). CALX_PGO says otherwise: another
# profile, or nothing (`CALX_PGO= bash plugin/library.sh out`) for none.
set -euo pipefail

folder="$(mkdir -p "${1:?usage: library.sh <folder>}" && cd "$1" && pwd)"
cd "$(dirname "$0")"
bash get-sdk.sh

case "$(uname -s)" in
  Linux*) os=linux; ext=so ;;
  Darwin*) os=macos; ext=dylib ;;
  MINGW* | MSYS* | CYGWIN*) os=windows; ext=dll ;;
  *) echo "library.sh: unknown system $(uname -s)" >&2; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64 | amd64) arch=x64 ;;
  arm64 | aarch64) arch=arm64 ;;
  *) echo "library.sh: unknown CPU $(uname -m)" >&2; exit 1 ;;
esac

# From here and not from the root of the disk, as Calx keeps what it compiled under the profile's path too. For the C file of Calcite's SDK
# that path is all it goes by, so with a new profile under the old name it took the one compiled after the old profile, and nothing linked
# (run 52516692957). So the profile is read under a name that says what is in it. A Mac's compiler may be Apple's, which reads only
# profiles of its own.
profile="profiles/$arch.profdata" after="${CALX_PGO:-}"
if [ -z "${CALX_PGO+said}" ] && [ -f "$profile" ] && [ "$os" != macos ]; then
  sum="$(sha256sum "$profile" | cut -c1-12)"
  export CALX_PGO="../build/profiles/$arch-$sum.profdata"
  # Two builds may be at it at the same time.
  if [ ! -f "$CALX_PGO" ]; then mkdir -p ../build/profiles && cp "$profile" "$CALX_PGO.$$" && mv "$CALX_PGO.$$" "$CALX_PGO"; fi
  after="$profile, $sum"
fi
if [ -n "$after" ]; then echo "library.sh: $os-$arch, compiled after the profile $after"; else echo "library.sh: $os-$arch, compiled without a profile"; fi

# An x64 library is built for x86-64-v2, as Calcite builds the plugins it publishes: its Legacy server runs on processors
# without AVX2, and a library that needs it ends the server as it starts. Calx takes no level on ARM.
level=()
if [ "$arch" = x64 ]; then level=(--cpu x86-64-v2); fi
calx build --plugin --plugin-interrupt --release ${level[@]+"${level[@]}"} refract_plugin.calx
# calx writes the library beside the entry file, with a header, an import library and debug symbols on Windows.
lib="refract_plugin.$ext"
if [ ! -f "$lib" ]; then lib="librefract_plugin.$ext"; fi
mv "$lib" "$folder/$os-$arch.$ext"
rm -f refract_plugin.h refract_plugin.lib refract_plugin.pdb refract_plugin.exp
