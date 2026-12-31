# Puts the Calx that `ci` builds with (CALX_RELEASE in ci.yml) first in the PATH. A script that calls `calx` reads this in: . plugin/calx.sh
#
# When this machine's own `calx` is another release, check.js and bots.js fetch the right one into a folder of their own and leave the
# machine's alone (tests/harness/lib/shared.js). It is taken from there. Without that folder the machine's own builds, and this says so.
calx_wanted="$(sed -n 's/^  CALX_RELEASE: v\([^ ]*\).*$/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../.github/workflows/ci.yml" 2>/dev/null | tr -d '\r' | head -n 1 || true)"
if [ -n "$calx_wanted" ]; then
  calx_own="$(calx --version 2>/dev/null || true)"
  if [[ "$calx_own" != *" $calx_wanted "* ]]; then
    calx_shared="${REFRACT_SHARED:-${LOCALAPPDATA:-${XDG_CACHE_HOME:-$HOME/.cache}}/refract-dev}"
    if command -v cygpath > /dev/null; then calx_shared="$(cygpath -u "$calx_shared")"; fi
    if [ -x "$calx_shared/calx-v$calx_wanted/bin/calx" ]; then
      PATH="$calx_shared/calx-v$calx_wanted/bin:$PATH"
      export PATH
    else
      echo "calx.sh: building with ${calx_own:-no calx at all}, where ci uses $calx_wanted. node tests/harness/bin/engine-tests.js fetches that one" >&2
    fi
  fi
fi
