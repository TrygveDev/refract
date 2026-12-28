#!/usr/bin/env bash
# write-pages.sh
# Makes the pages again that say how much works on each version, and puts them on main when they have changed (pages.yml).
#
# main takes only a commit for which `ci` is green, from this as from everybody. GitHub starts nothing by itself for what a workflow
# pushes. So the commit goes to a branch, `ci` is started there, and when it is green main moves on to that same commit.
# Needs GH_TOKEN, which may write contents and actions.
set -euo pipefail
branch="pages/$GITHUB_RUN_ID"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
trap 'git push -q origin --delete "$branch" 2> /dev/null || true' EXIT

for _ in 1 2 3 4 5; do
  git fetch -q --depth=1 origin main
  git checkout -q --force --detach FETCH_HEAD
  base="$(git rev-parse HEAD)"
  node tests/harness/bin/compatibility.js --write
  if git diff --quiet; then
    echo "The pages are those of $base already" | tee -a "$GITHUB_STEP_SUMMARY"
    exit 0
  fi
  git commit -q -a -m "Make the compatibility pages again"
  made="$(git rev-parse HEAD)"
  git push -q origin "+$made:refs/heads/$branch"
  # It runs what this change reaches, as it would for a pull request.
  gh workflow run ci.yml --ref "$branch" -f base="$base"
  said=""
  until [ -n "$said" ]; do
    sleep 10
    said="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?head_sha=$made&event=workflow_dispatch" --jq '.workflow_runs[0] | select(.conclusion) | "\(.conclusion) \(.html_url)"')" || said=""
  done
  [[ "$said" = success\ * ]] || { echo "::error::ci for the new pages: $said"; exit 1; }
  if git push -q origin "$made:refs/heads/main"; then
    echo "The pages are new on main, as $made. ci: ${said#* }" | tee -a "$GITHUB_STEP_SUMMARY"
    exit 0
  fi
  # Somebody has merged meanwhile, so it begins again from there. If nobody has, there is another reason, which git has said.
  git fetch -q --depth=1 origin main
  [ "$(git rev-parse FETCH_HEAD)" != "$base" ] || { echo "::error::GitHub doesn't take $made on main"; exit 1; }
done
echo "::error::main has moved on five times while ci ran for the new pages"
exit 1
