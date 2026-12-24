#!/usr/bin/env bash
# An experiment, not for main: builds the plugin after a profile of an evening, and with a cheaper way to a thread's own variables.
# Beside the ordinary file in bundle/ it leaves refract-profiled, refract-profiled-all and refract-descriptors.
set -euo pipefail
root="$GITHUB_WORKSPACE"
work="$RUNNER_TEMP/try"
mkdir -p "$work/profile"
export CALCITE="$root/calcite-bin/calcite"
tool="$HOME/.calx/toolchain"
step() { echo "::endgroup::"; echo "::group::$1 ($(date -u +%T))"; }

echo "::group::LLVM's profile tools"
wget -qO- https://apt.llvm.org/llvm-snapshot.gpg.key | sudo tee /etc/apt/trusted.gpg.d/apt.llvm.org.asc > /dev/null
echo "deb http://apt.llvm.org/noble/ llvm-toolchain-noble-23 main" | sudo tee /etc/apt/sources.list.d/llvm-23.list
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends llvm-23 libclang-rt-23-dev ninja-build cmake > /dev/null
runtime="$(find /usr/lib/llvm-23 -name 'libclang_rt.profile*.a' | grep -v i386 | head -1)"
"$tool/bin/clang" --version
folder="$("$tool/bin/clang" -print-resource-dir)/lib"
for to in linux/libclang_rt.profile-x86_64.a x86_64-unknown-linux-gnu/libclang_rt.profile.a; do mkdir -p "$(dirname "$folder/$to")"; cp "$runtime" "$folder/$to"; done

step "Calx with calx#249"
git clone -q https://github.com/ellipog/calx "$work/calx"
git -C "$work/calx" fetch -q origin refs/pull/249/head
git -C "$work/calx" checkout -q ad5d2d6f569642315810a1ab0d9040c1dd75be91
cmake -S "$work/calx/compiler" -B "$work/calx/build/compiler" -G Ninja -DCMAKE_CXX_COMPILER=clang++ -DCMAKE_BUILD_TYPE=Release > /dev/null
ninja -C "$work/calx/build/compiler" | tail -2
mkdir -p "$work/bin" && ln -sf "$work/calx/build/compiler/calx" "$work/bin/calx"

# build <name> [VARIABLE=value ...]: bundle/<name>.calcite
build() {
  local name="$1"; shift
  step "$name"
  env PATH="$work/bin:$PATH" CALX_CC="$tool/bin/clang" CALX_CACHE="$work/cache" REFRACT_OUT="$work/$name" "$@" bash "$root/refract/plugin/build.sh"
  mv "$work/$name/refract.calcite" "$root/bundle/$name.calcite"
  ls -l "$root/bundle/$name.calcite"
}

# The ordinary build, of the same Calx.
build refract-same
build refract-counting CALX_PGO=generate
mv "$root/bundle/refract-counting.calcite" "$work/"

step "The evenings"
(cd "$root/harness" && npm ci --prefix tests/harness --no-audit --no-fund > /dev/null)
export REFRACT_CALCITE="$CALCITE" REFRACT_HARNESS_CACHE="$RUNNER_TEMP/harness-cache" LLVM_PROFILE_FILE="$work/profile/%m-%p.profraw"
(cd "$root/harness" && node tests/harness/bin/evening.js --slot 100 --plugin "$work/refract-counting.calcite" --players 14 --clients 1.8.9,1.12.2,1.16.5,1.18.2,1.20.1,1.21.1,1.21.8 --minutes 3 --rest 5 --log-dir "$work/evening" | tail -40)
(cd "$root/harness" && node tests/harness/bin/evening.js --slot 100 --plugin "$work/refract-counting.calcite" --players 6 --clients 1.12.2,1.16.5,1.20.1 --town --minutes 1 --rest 5 --log-dir "$work/town" | tail -20)
unset LLVM_PROFILE_FILE
ls -l "$work/profile"
/usr/lib/llvm-23/bin/llvm-profdata merge -o "$root/bundle/evening.profdata" "$work"/profile/*.profraw
/usr/lib/llvm-23/bin/llvm-profdata show --topn=25 "$root/bundle/evening.profdata"

build refract-profiled CALX_PGO="$root/bundle/evening.profdata"
build refract-profiled-all CALX_PGO="$root/bundle/evening.profdata" CALX_LTO=all

# The clang that finds a thread's variables through descriptors.
mkdir -p "$work/descriptors"
for f in "$tool"/bin/*; do ln -sf "$f" "$work/descriptors/$(basename "$f")"; done
rm -f "$work/descriptors/clang"
printf '#!/bin/sh\nexec "%s" "$@" -mtls-dialect=gnu2\n' "$tool/bin/clang" > "$work/descriptors/clang"
chmod +x "$work/descriptors/clang"
build refract-descriptors CALX_CC="$work/descriptors/clang" CALX_CACHE="$work/cache-descriptors"
unzip -p "$root/bundle/refract-descriptors.calcite" native/linux-x64.so > "$work/d.so"
echo "descriptors in it: $(readelf -Wr "$work/d.so" | grep -c TLSDESC || true), lookups: $(/usr/lib/llvm-23/bin/llvm-objdump -d --no-show-raw-insn "$work/d.so" | grep -c '__tls_get_addr' || true)"
echo "::endgroup::"
