#!/usr/bin/env bash
# last-of.sh <folder> <artifact>...
# For jobs that share some work, each leaving an artifact, where one of them has to put it all together: whoever is last does,
# so no machine stands idle waiting for another. Call it after your own is uploaded. With all of them there it downloads
# them into <folder> and ends with 0. Otherwise somebody else is still at it, and it ends with 3. Two that end at the same moment may both
# be told they are last. Needs GH_TOKEN.
set -euo pipefail
into="$1"
shift
run="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"

# The list may be a moment behind, so it is looked at again before anybody leaves it to the others. An answer that doesn't come is asked
# for again as well.
there=
for try in 1 2 3; do
  [ "$try" = 1 ] || sleep 3
  said="$(gh api "$run/artifacts?per_page=100" --paginate --jq '.artifacts[].name')" || continue
  there="$said"
  missing=()
  for name in "$@"; do grep -qxF -- "$name" <<< "$there" || missing+=("$name"); done
  [ "${#missing[@]}" -gt 0 ] || break
done
[ -n "$there" ] || { echo "::error::GitHub doesn't say what this run has made"; exit 1; }
if [ "${#missing[@]}" -gt 0 ]; then
  echo "Not the last: ${missing[*]} is still to come"
  exit 3
fi
here="$(dirname "${BASH_SOURCE[0]}")"
for name in "$@"; do bash "$here/wait-for-artifact.sh" "$name" "$into" "$name"; done
