#!/usr/bin/env bash
# Fails when a library asks for a newer glibc than 2.34, and names what does. Calcite's own nightlies ask for 2.34, and a plugin that asks
# for more shuts servers out.
#
#   oldest-linux.sh <library.so>...
set -euo pipefail

for library in "$@"; do
  # Such as `fmod@GLIBC_2.38`, which a library built on a newer Linux takes though an older one has an `fmod` too.
  asked="$(readelf --dyn-syms --wide "$library" | grep -o '[^ ]*@GLIBC_2\.[0-9.]*' | sed 's/@*GLIBC_/ /' | sort -u -k2,2V -k1,1)"
  newest="$(tail -1 <<< "$asked" | cut -d' ' -f2)"
  echo "newest glibc symbol of $library: $newest"
  [ "$(printf '%s\n2.34\n' "$newest" | sort -V | tail -1)" = 2.34 ] || {
    echo "::error::$library needs glibc $newest, for $(awk -v v="$newest" '$2 == v { print $1 }' <<< "$asked" | paste -sd' ')"
    exit 1
  }
done
