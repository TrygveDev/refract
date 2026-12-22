#!/usr/bin/env bash
# The Calx checks CI runs, from the repository's root: calx-ci.sh check | fmt | test
#
# Every tracked .calx file under engine/, tools/ and plugin/ is covered, so a new package is
# picked up without a change here. plugin/ builds on Calcite's plugin SDK, which is not committed:
# plugin/get-sdk.sh fetches it first, at the Calcite commit it pins. Each mode goes on after a failure and lists everything that failed,
# so one run shows all the damage, and exits 1 if there was any.
#
# `check` also builds the engine as Calcite builds a plugin: `--safe-only`, no `unsafe` and no
# `extern` anywhere (Calcite forces `allow_unsafe_modules = ["calcite.abi"]` on a source plugin,
# docs/dev/CALCITE_LIMITS.md), and the plugin's entry the same way, with only the SDK's
# `calcite.abi` blessed by its calx.toml. Add an entry file to `safe_only` when another package
# must stay loadable as a plugin.
#
# `check` and `test` take several files at a time: as many as there are processors on GitHub, two elsewhere, or
# what JOBS says. Builds may share Calx's cache, and no test here touches a file, a port or the clock.
set -uo pipefail

# One file of `check` or `test`, for the calls of xargs below: calx-ci.sh one <folder> <n> <calx's arguments ...>
# leaves what calx said in <folder>/<n> and how it ended in <folder>/<n>.status.
if [ "${1:-}" = one ]; then
  shift
  said="$1/$2"
  shift 2
  calx "$@" > "$said" 2>&1
  echo "$?" > "$said.status"
  exit 0
fi

cd "$(git rev-parse --show-toplevel)"
export NO_COLOR=1

mode="${1:?usage: calx-ci.sh check|fmt|test}"
if [ -n "${CI:-}" ]; then jobs="${JOBS:-$(nproc)}"; else jobs="${JOBS:-2}"; fi
mapfile -t files < <(git ls-files engine tools plugin | grep '\.calx$')
if [ "${#files[@]}" -eq 0 ]; then
  echo "::error::No .calx files found under engine, tools or plugin."
  exit 1
fi
if ! bash plugin/get-sdk.sh; then
  echo "::error::Could not get Calcite's plugin SDK for plugin/ (plugin/get-sdk.sh)."
  exit 1
fi

calx --version
failed=()

summary() {
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"
  fi
}

said="$(mktemp -d)"
trap 'rm -rf "$said"' EXIT
calls=()
# Adds a call of calx to those `run_calls` makes. They are numbered from 0 in the order they were added.
call() { calls+=("$(printf '%q ' one "$said" "${#calls[@]}" "$@")"); }
run_calls() { printf '%s\n' "${calls[@]}" | xargs -P "$jobs" -I{} bash -c "bash .github/scripts/calx-ci.sh {}"; }
# How call number $1 ended. One that left no word, whatever became of it, has failed.
ended() { cat "$said/$1.status" 2> /dev/null || echo 1; }

finish() {
  # $1 is the line to print and to put on the job's summary page.
  echo "$1"
  summary "- ${RUNNER_OS:-local}: $1"
  if [ "${#failed[@]}" -gt 0 ]; then
    for f in "${failed[@]}"; do
      echo "::error file=$f::calx $mode failed for $f"
    done
    exit 1
  fi
}

case "$mode" in
  check)
    safe_only=(engine/refract.calx plugin/refract_plugin.calx)
    names=()
    for f in "${files[@]}"; do
      call check "$f"
      names+=("$f")
    done
    for f in "${safe_only[@]}"; do
      call check --safe-only "$f"
      names+=("$f (--safe-only)")
    done
    run_calls
    for i in "${!names[@]}"; do
      if [ "$(ended "$i")" -ne 0 ]; then
        echo "::group::calx check ${names[$i]} failed"
        cat "$said/$i"
        echo "::endgroup::"
        failed+=("${names[$i]}")
      fi
    done
    finish "calx check: ${#files[@]} files and ${#safe_only[@]} safe-only entries, ${#failed[@]} failed"
    ;;

  fmt)
    if ! calx fmt --check "${files[@]}"; then
      echo "::error::Some Calx files are not formatted. Run 'calx fmt' on them."
      failed+=("(see the list above)")
    fi
    finish "calx fmt --check: ${#files[@]} files, ${#failed[@]} problems"
    ;;

  test)
    # These take 10 to 25 seconds each, so they go first and the short ones fill the gaps.
    slow=(engine/steps/stand_in_test.calx engine/dig_speed.calx engine/steps/looks_test.calx)
    tests=()
    skipped=0
    passed=0
    failed_tests=0
    for f in "${slow[@]}" "${files[@]}"; do
      if [[ " ${tests[*]} " == *" $f "* ]] || [ ! -f "$f" ]; then continue; fi
      # `calx test` exits 1 for a file with no @test function, so those are left out. Only an
      # attribute at the start of a line counts, not the word in a comment.
      if ! grep -q -E '^[[:space:]]*@test([[:space:]]|$)' "$f"; then
        skipped=$((skipped + 1))
        continue
      fi
      tests+=("$f")
      call test "$f"
    done
    tested="${#tests[@]}"
    if [ "$tested" -eq 0 ]; then
      echo "::error::No file with @test found, so nothing was tested."
      exit 1
    fi
    run_calls
    for i in "${!tests[@]}"; do
      f="${tests[$i]}"
      out="$(cat "$said/$i" 2> /dev/null)"
      status="$(ended "$i")"
      line="$(printf '%s\n' "$out" | grep -E '[0-9]+ passed, [0-9]+ failed' | tail -n 1)"
      if [[ "$line" =~ ([0-9]+)\ passed,\ ([0-9]+)\ failed ]]; then
        passed=$((passed + BASH_REMATCH[1]))
        failed_tests=$((failed_tests + BASH_REMATCH[2]))
      fi
      if [ "$status" -ne 0 ]; then
        echo "::group::calx test $f failed"
        echo "$out"
        echo "::endgroup::"
        failed+=("$f")
      else
        echo "ok  $f: ${line:-no tally printed}"
        if [ -z "$line" ]; then
          echo "::error file=$f::calx test passed but printed no tally"
          failed+=("$f")
        fi
      fi
    done
    finish "calx test: $passed tests passed, $failed_tests failed, in $tested files ($skipped files have no tests)"
    ;;

  *)
    echo "unknown mode $mode"
    exit 2
    ;;
esac
