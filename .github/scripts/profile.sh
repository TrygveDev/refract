#!/usr/bin/env bash
# Makes the profile the libraries are compiled after (docs/dev/BUILDING.md, "After a profile"): plays with a copy of the plugin that counts
# which ways its code goes, and writes the counts to a file for CALX_PGO.
#
#   profile.sh <folder of Refract's sources> <out.profdata> [<the profile there is>]
#
# It also says how well the one there is still fits the sources, and writes nothing when the new one has seen much less than that.
# For GitHub's machines with Ubuntu 24.04 or Windows. Needs calx on the PATH, REFRACT_CALCITE for the server and the harness's packages.
# It fetches LLVM's own tools for it. They only count and add up: nothing of them is in what the libraries are compiled from.
set -euo pipefail

# Windows' own programs are given these too, and take no path that begins with /c/.
real() { if command -v cygpath > /dev/null; then cygpath -m "$1"; else echo "$1"; fi; }
sources="$(real "$(cd "${1:?usage: profile.sh <sources> <out.profdata> [<old.profdata>]}" && pwd)")"
out="$(real "$(mkdir -p "$(dirname "${2:?usage: profile.sh <sources> <out.profdata> [<old.profdata>]}")" && cd "$(dirname "$2")" && pwd)")/$(basename "$2")"
harness="$(real "$(cd "$(dirname "$0")/../.." && pwd)")"
work="$(real "$(mktemp -d "$(real "${RUNNER_TEMP:-/tmp}")/profile.XXXXXX")")"
old="${3:-}"; if [ -f "$old" ]; then old="$(real "$(cd "$(dirname "$old")" && pwd)")/$(basename "$old")"; else old=; fi
mkdir "$work/raw"
step() { echo "::endgroup::"; echo "::group::$1, after $SECONDS s"; }

echo "::group::LLVM's tools for profiles"
# Calx brings a clang of its own, without the library a counting program needs. That has to be of the same LLVM, as each reads only its own counts.
toolchain="$(dirname "$(dirname "$(command -v calx)")")/toolchain"
if [ "${OS:-}" = Windows_NT ]; then
  exe=.exe system=windows
  mingw="$(sed -n 's/.*llvm-mingw \([0-9]*\).*/\1/p' "$toolchain/../toolchain.txt" | head -1)"
  curl -fsSL --retry 5 -o "$work/llvm.zip" "https://github.com/mstorsjo/llvm-mingw/releases/download/$mingw/llvm-mingw-$mingw-ucrt-x86_64.zip"
  # Git's Bash has no unzip. Windows' own tar reads a zip.
  mkdir "$work/llvm"
  "$SYSTEMROOT/System32/tar.exe" -xf "$work/llvm.zip" -C "$work/llvm" '*/bin/*' '*/lib/clang/*'
  profdata="$(find "$work/llvm" -name llvm-profdata.exe | head -1)"
  library="$(find "$work/llvm" -path '*/lib/windows/libclang_rt.profile-x86_64.a' | head -1)"
  named=libclang_rt.profile-x86_64.a
  # The compiler packs the functions' names, and this llvm-profdata is built without what unpacks them.
  export CCC_OVERRIDE_OPTIONS='#+-mllvm +-enable-name-compression=false'
else
  exe='' system=linux
  major="$("$toolchain/bin/clang" -dumpversion | cut -d. -f1)"
  curl -fsSL --retry 5 https://apt.llvm.org/llvm-snapshot.gpg.key | sudo tee /etc/apt/keyrings/llvm.asc > /dev/null
  echo "deb [signed-by=/etc/apt/keyrings/llvm.asc] https://apt.llvm.org/noble/ llvm-toolchain-noble-$major main" | sudo tee /etc/apt/sources.list.d/llvm.list
  sudo apt-get update -qq
  sudo apt-get install -y -qq --no-install-recommends "llvm-$major" "libclang-rt-$major-dev" > /dev/null
  profdata="/usr/lib/llvm-$major/bin/llvm-profdata"
  library="$(find "/usr/lib/llvm-$major" -name 'libclang_rt.profile*.a' | grep -v i386 | head -1)"
  named="libclang_rt.profile-$(uname -m).a"
fi
# Beside a copy of the compiler, as GitHub keeps the one in the home folder for every other run.
cp -a "$toolchain" "$work/toolchain"
clang="$work/toolchain/bin/clang$exe"
beside="$(real "$("$clang" -print-resource-dir)")/lib/$system"
mkdir -p "$beside"
cp "$library" "$beside/$named"

step "A plugin that counts, and the engine by itself"
export CALX_PGO=generate CALX_CC="$clang" CALCITE="$REFRACT_CALCITE"
level=""; if [ "$(uname -m)" = x86_64 ]; then level="--cpu x86-64-v2"; fi
bash "$harness/.github/scripts/together.sh" <<EOF
REFRACT_OUT='$work/plugin' bash '$sources/plugin/build.sh'
cd '$sources' && CALX_NO_INCR=1 calx build --release --fuel $level tools/xlate/xlate.calx -o '$work/xlate$exe'
EOF
unset CALX_PGO CALX_CC CALCITE CCC_OVERRIDE_OPTIONS

# Each program writes its counts to a file as it ends.
export LLVM_PROFILE_FILE="$work/raw/%m-%p.profraw"
play="node '$harness/tests/harness/bin"
counting="--plugin '$work/plugin/refract.calcite'"

# An evening ends well even if Calcite has turned the plugin off or somebody never came in. Its counts are of no use then.
played() {
  node -e '
    const { people, summary: { refract } } = JSON.parse(fs.readFileSync(process.argv[1]))
    const came = people.filter(p => p.joins).length
    if (came >= process.argv[2] && refract?.calls && !refract.faults) process.exit()
    console.log(`::error::No profile from this evening: ${came} of ${process.argv[2]} players came in, ${refract?.calls ?? 0} calls and ${refract?.faults ?? 0} faults of the plugin`)
    process.exit(1)' "$1/report.json" "$2"
}

# With newer mobs about, everybody is offered the pack, as on a server whose owner has set up nothing.
step "An evening"
bash "$harness/.github/scripts/together.sh" <<EOF
$play/evening.js' --slot 100 $counting --players 14 --clients 1.8.9,1.12.2,1.16.5,1.18.2,1.20.1,1.21.1,1.21.8 --among 20 --minutes 3 --rest 5 --log-dir '$work/evening'
EOF
played "$work/evening" 14

# The compiler makes what it never saw small instead of fast, so it also has to see what is rare but long: Calcite turns a plugin off whose
# calls take too long too often. If any of it fails there is no profile: nobody has measured a plugin that is compiled after half of one.
step "What takes long: full windows, the packs, a large server's join on every version"
bash "$harness/.github/scripts/together.sh" <<EOF
$play/slowest.js' '$work/xlate$exe'
$play/evening.js' --slot 110 $counting --players 6 --clients 1.12.2,1.16.5,1.20.1 --town --minutes 1 --rest 5 --log-dir '$work/town'
$play/survival.js' --slot 120 $counting --jobs 2 --no-rerun --clients 1.8.9,1.12.2,1.16.5,1.20.1 --stages hoard,signs,scoreboard,recipe-book,map,worlds --log-dir '$work/hoards' --out '$work/hoards.json'
EOF
played "$work/town" 6
unset LLVM_PROFILE_FILE

step "The profile"
"$profdata" merge -o "$work/new" "$work"/raw/*.profraw
"$profdata" show --topn=20 "$work/new"
echo "::endgroup::"
ran() { "$profdata" show --covered "$1" | grep -c .; }
new="$(ran "$work/new")"
if [ -n "$old" ]; then
  # Two evenings of one commit saw 8,745 and 8,723 functions run (runs 52383068207 and 52383857262). Where so much has been taken out of Refract, delete the old one first.
  was="$(ran "$old")"
  [ $((new * 100)) -ge $((was * 95)) ] || { echo "::error::No profile: only $new functions ran, and $was in the one there is"; exit 1; }
  told() { "$profdata" overlap "$work/new" "$old" | sed -n "s/^ *$1: *//p" | head -1; }
  changed="$(told '# of functions mismatch')" share="$(told 'Mismatched count percentage (Edge)')"
  echo "FITS $(basename "$old" .profdata): $new functions ran, $was in the one there is. That one no longer fits ${changed:-0} functions, which have ${share:-0%} of the counts"
fi
cp "$work/new" "$out"
echo "What $(ls "$work/raw" | wc -l) programs did is in $out, $(stat -c %s "$out") bytes, after $SECONDS s"
