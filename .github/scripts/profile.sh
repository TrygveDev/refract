#!/usr/bin/env bash
# Makes the profile the libraries are compiled after (docs/dev/BUILDING.md, "After a profile"): plays with a copy of the plugin that counts
# which ways its code goes, and writes the counts to a file for CALX_PGO.
#
#   profile.sh <folder of Refract's sources> <out.profdata> [<the profile there is>]
#
# It also says how well the one there is still fits the sources, and writes nothing when the new one has seen much less than that.
# For GitHub's machines with Ubuntu 24.04. Needs calx on the PATH, REFRACT_CALCITE for the server and the harness's packages.
# It fetches LLVM's own tools for it. They only count and add up: nothing of them is in what the libraries are compiled from.
set -euo pipefail

sources="$(cd "${1:?usage: profile.sh <sources> <out.profdata> [<old.profdata>]}" && pwd)"
out="$(mkdir -p "$(dirname "${2:?usage: profile.sh <sources> <out.profdata> [<old.profdata>]}")" && cd "$(dirname "$2")" && pwd)/$(basename "$2")"
harness="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d "${RUNNER_TEMP:-/tmp}/profile.XXXXXX")"
old="${3:-}"; if [ -f "$old" ]; then old="$(cd "$(dirname "$old")" && pwd)/$(basename "$old")"; else old=; fi
mkdir "$work/raw"
step() { echo "::endgroup::"; echo "::group::$1, after $SECONDS s"; }

echo "::group::LLVM's tools for profiles"
# Calx brings a clang of its own, without the library a counting program needs. That has to be of the same LLVM, as each reads only its own counts.
toolchain="$(dirname "$(dirname "$(command -v calx)")")/toolchain"
major="$("$toolchain/bin/clang" -dumpversion | cut -d. -f1)"
curl -fsSL --retry 5 https://apt.llvm.org/llvm-snapshot.gpg.key | sudo tee /etc/apt/keyrings/llvm.asc > /dev/null
echo "deb [signed-by=/etc/apt/keyrings/llvm.asc] https://apt.llvm.org/noble/ llvm-toolchain-noble-$major main" | sudo tee /etc/apt/sources.list.d/llvm.list
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends "llvm-$major" "libclang-rt-$major-dev" > /dev/null
profdata="/usr/lib/llvm-$major/bin/llvm-profdata"
# Beside a copy of the compiler, as GitHub keeps the one in the home folder for every other run.
cp -a "$toolchain" "$work/toolchain"
clang="$work/toolchain/bin/clang"
beside="$("$clang" -print-resource-dir)/lib/linux"
mkdir -p "$beside"
cp "$(find "/usr/lib/llvm-$major" -name 'libclang_rt.profile*.a' | grep -v i386 | head -1)" "$beside/libclang_rt.profile-$(uname -m).a"

step "A plugin that counts, and the engine by itself"
export CALX_PGO=generate CALX_CC="$clang" CALCITE="$REFRACT_CALCITE"
level=""; if [ "$(uname -m)" = x86_64 ]; then level="--cpu x86-64-v2"; fi
bash "$harness/.github/scripts/together.sh" <<EOF
REFRACT_OUT='$work/plugin' bash '$sources/plugin/build.sh'
cd '$sources' && CALX_NO_INCR=1 calx build --release --fuel $level tools/xlate/xlate.calx -o '$work/xlate'
EOF
unset CALX_PGO CALX_CC CALCITE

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
$play/evening.js' --slot 100 $counting --players 14 --clients 1.8.9,1.12.2,1.16.5,1.19.3,1.20.1,1.21.4,26.3 --among 20 --minutes 3 --rest 5 --log-dir '$work/evening'
EOF
played "$work/evening" 14

# What plugins and data packs put up: blocks, items and text that spin, tip over and slide, and a hat and a name of two lines over each cow. All of
# them are told in one tick how to go on, which is the longest tick a server has with them (#1006).
step "Displays that move, hats and name tags"
load="$play/mobs-load.js' $counting --players 4 --shown 32 --seconds 10 --clients 1.8.9,1.12.2,1.16.5,1.19.3,1.21.4"
bash "$harness/.github/scripts/together.sh" <<EOF
$load --slot 100 --mob block_display --mobs 96 --moves spin --every 10 --data 'block_state:"minecraft:resin_bricks",Glowing:1b' --log-dir '$work/blocks' --out '$work/blocks.json'
$load --slot 110 --mob item_display --mobs 48 --moves tip --every 10 --data 'item:{id:"minecraft:mace",count:1}' --log-dir '$work/items' --out '$work/items.json'
$load --slot 120 --mob text_display --mobs 48 --moves slide --every 20 --data 'text:"A name\\nand a line below it",billboard:"center"' --log-dir '$work/texts' --out '$work/texts.json'
$load --slot 130 --mob cow --mobs 24 --walk --data 'Passengers:[{id:"minecraft:text_display",text:"A name\\nand a line below it",billboard:"center"},{id:"minecraft:item_display",item:{id:"minecraft:pale_oak_planks",count:1}}]' --log-dir '$work/hats' --out '$work/hats.json'
EOF

# The compiler makes what it never saw small instead of fast, so it also has to see what is rare but long: Calcite turns a plugin off whose
# calls take too long too often. If any of it fails there is no profile: nobody has measured a plugin that is compiled after half of one.
step "What takes long: full windows, the packs, a large server's join on every version"
bash "$harness/.github/scripts/together.sh" <<EOF
$play/slowest.js' '$work/xlate'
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
