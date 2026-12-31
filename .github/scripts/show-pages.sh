#!/usr/bin/env bash
# show-pages.sh
# Makes the pages that say how much works on each version, and shows the table on the run's page with what the change does to them. It fails
# when they can't be made. The copies in the repository may be old, as they are renewed after a round of work, so it compares with what the
# commit before, which for a pull request is main, makes of its own sources.
set -euo pipefail
pages="$RUNNER_TEMP/pages" before="$RUNNER_TEMP/before"
make_before() {
  git worktree add -q --detach "$before" HEAD^1 &&
    ln -s "$PWD/tests/harness/node_modules" "$before/tests/harness/node_modules" &&
    NODE_OPTIONS='' node "$before/tests/harness/bin/compatibility.js" --out "$pages/before"
}
# The other system makes the same, and once is enough to read. Both at the same time, as each uses one processor.
if [ "$RUNNER_OS" = Linux ]; then make_before & fi
node tests/harness/bin/compatibility.js --out "$pages/now"
[ "$RUNNER_OS" = Linux ] || exit 0

changes() {
  [ "$made_before" = 0 ] || { echo "The commit before can't make them, so there is nothing to compare with."; return; }
  local page changed none=yes
  for page in docs/COMPATIBILITY.md docs/BLOCKS.md README.md; do
    # Only what changed of a line, with where it stands. Without a change `git diff` ends with 0, and with one with 1.
    changed="$(git diff --no-index -U0 --word-diff=porcelain "$pages/before/$page" "$pages/now/$page" |
      LC_ALL=C.UTF-8 sed -E '1,/^@@/d; /^(~|@@ .*)$/d; s/^( .{100}).{20,}$/\1 …/')" || true
    [ -n "$changed" ] || continue
    none=no
    printf '**%s**\n\n```diff\n%s\n```\n\n' "$page" "$changed"
  done
  [ "$none" = no ] || echo "Nothing."
}
made_before=0
wait $! || made_before=$?
# In the log too, where `gh run view --log` finds it.
{ printf '## What this changes on the pages\n\n'; changes; } | tee -a "$GITHUB_STEP_SUMMARY"
{ echo; cat "$pages/now/docs/COMPATIBILITY.md"; } >> "$GITHUB_STEP_SUMMARY"

if [ "$GITHUB_EVENT_NAME" = pull_request ]; then
  brought="$(git diff --name-only HEAD^1 HEAD -- assets/compatibility.svg docs/BLOCKS.md docs/COMPATIBILITY.md | paste -sd ' ')"
  [ -z "$brought" ] || echo "::warning::This changes $brought. Unless it is there to renew them, they only bring conflicts: git checkout origin/main -- $brought"
fi
