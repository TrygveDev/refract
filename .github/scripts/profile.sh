#!/usr/bin/env bash
# Makes the profile a release is compiled after (docs/dev/BUILDING.md, "After a profile"): plays with a copy of the plugin that counts
# which ways its code goes, and writes the counts to a file for CALX_PGO.
#
#   profile.sh <folder of Refract's sources> <out.profdata>
#
# For Linux with Ubuntu 24.04, as GitHub's machines are. Needs calx on the PATH, REFRACT_CALCITE for the server and the harness's packages.
# It fetches two of LLVM's own packages. They only count and add up: nothing of them is in what the libraries are compiled from.
set -euo pipefail

sources="$(cd "${1:?usage: profile.sh <sources> <out.profdata>}" && pwd)"
out="$(mkdir -p "$(dirname "${2:?usage: profile.sh <sources> <out.profdata>}")" && cd "$(dirname "$2")" && pwd)/$(basename "$2")"
harness="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d "${RUNNER_TEMP:-/tmp}/profile.XXXXXX")"
mkdir "$work/raw"
step() { echo "::endgroup::"; echo "::group::$1, after $SECONDS s"; }

echo "::group::LLVM's tools for profiles"
# Calx brings a clang of its own, without the library a counting program needs. LLVM has it for each major version, and what a clang
# counts is only read by one of the same.
clang="$(dirname "$(dirname "$(command -v calx)")")/toolchain/bin/clang"
major="$("$clang" -dumpversion | cut -d. -f1)"
curl -fsSL --retry 5 https://apt.llvm.org/llvm-snapshot.gpg.key | sudo tee /etc/apt/keyrings/llvm.asc > /dev/null
echo "deb [signed-by=/etc/apt/keyrings/llvm.asc] https://apt.llvm.org/noble/ llvm-toolchain-noble-$major main" | sudo tee /etc/apt/sources.list.d/llvm.list
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends "llvm-$major" "libclang-rt-$major-dev" > /dev/null
profdata="/usr/lib/llvm-$major/bin/llvm-profdata"
# Beside a copy of the compiler, as GitHub keeps the one in the home folder for every other run.
cp -a "$(dirname "$(dirname "$clang")")" "$work/toolchain"
clang="$work/toolchain/bin/clang"
library="$("$clang" -print-resource-dir)/lib/linux"
mkdir -p "$library"
cp "$(find "/usr/lib/llvm-$major" -name 'libclang_rt.profile*.a' | grep -v i386 | head -1)" "$library/libclang_rt.profile-$(uname -m).a"

step "A plugin that counts, and the engine by itself"
export CALX_PGO=generate CALX_CC="$clang" CALCITE="$REFRACT_CALCITE"
level=""; if [ "$(uname -m)" = x86_64 ]; then level="--cpu x86-64-v2"; fi
bash "$harness/.github/scripts/together.sh" <<EOF
REFRACT_OUT='$work/plugin' bash '$sources/plugin/build.sh'
cd '$sources' && calx build --release --fuel $level tools/xlate/xlate.calx -o '$work/xlate'
EOF
unset CALX_PGO CALX_CC CALCITE

# Each program writes its counts to a file as it ends.
export LLVM_PROFILE_FILE="$work/raw/%m-%p.profraw"
play="node '$harness/tests/harness/bin"
counting="--plugin '$work/plugin/refract.calcite'"

step "An evening"
bash "$harness/.github/scripts/together.sh" <<EOF
$play/evening.js' --slot 100 $counting --players 14 --clients 1.8.9,1.12.2,1.16.5,1.18.2,1.20.1,1.21.1,1.21.8 --minutes 3 --rest 5 --log-dir '$work/evening'
EOF

# The compiler makes what it never saw small instead of fast, so it also has to see what is rare but long: Calcite turns a plugin off whose
# calls take too long too often. What the bots think of what they saw is no matter here, as what they had the plugin do is counted either way.
step "What takes long: full windows, the packs, a large server's join on every version"
bash "$harness/.github/scripts/together.sh" <<EOF || echo "::notice::Something of the profile's long calls went wrong. The profile has what was played, and the round shows whether the file is all right."
$play/slowest.js' '$work/xlate'
$play/evening.js' --slot 110 $counting --players 6 --clients 1.12.2,1.16.5,1.20.1 --town --minutes 1 --rest 5 --log-dir '$work/town'
$play/survival.js' --slot 120 $counting --jobs 2 --no-rerun --clients 1.8.9,1.12.2,1.16.5,1.20.1 --stages hoard,signs,scoreboard,recipe-book,map,worlds --log-dir '$work/hoards' --out '$work/hoards.json'
EOF
unset LLVM_PROFILE_FILE

step "The profile"
"$profdata" merge -o "$out" "$work"/raw/*.profraw
"$profdata" show --topn=20 "$out"
echo "::endgroup::"
echo "What $(ls "$work/raw" | wc -l) programs did is in $out, $(stat -c %s "$out") bytes, after $SECONDS s"
