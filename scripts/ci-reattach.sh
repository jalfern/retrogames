#!/bin/bash
# ci-reattach.sh <pr> — recover a PR whose `pull_request` CI event GitHub dropped (#7267).
#
# The symptom (#7267): a PR gets ZERO Actions runs across opened/reopened/
# synchronize while sibling PRs attach within ~a minute — the event never
# reaches Actions (Vercel's app still sees it), `static` never reports, and
# forge-merge correctly refuses to merge unverified (#3120). Reopen and empty
# pushes do not re-create the run object; a plain `gh workflow run ci.yml`
# dispatch does run but scopes to --all (300+ steps). ci.yml now takes a `pr`
# input: the scope job reads the PR's own file list from the API and gates
# exactly what a pull_request run would have. The dispatched run's check-runs
# land at the branch tip; forge-merge's #3269 fallback reads `static` from the
# check-runs API at the current head sha, so the merge chain unblocks itself.
set -euo pipefail
n=${1:-}
repo=jalfern/retrogames
[ -n "$n" ] || { echo "usage: ci-reattach.sh <pr-number>"; exit 2; }
case "$n" in ''|*[!0-9]*) echo "pr number must be numeric, got '$n'" >&2; exit 2 ;; esac

info=$(gh api "repos/$repo/pulls/$n" --jq '{state: .state, branch: .head.ref, sha: .head.sha}' 2>/dev/null) \
  || { echo "ci-reattach: cannot read PR #$n" >&2; exit 1; }
state=$(echo "$info" | jq -r .state)
branch=$(echo "$info" | jq -r .branch)
sha=$(echo "$info" | jq -r .sha)
total=$(gh api "repos/$repo/actions/runs?head_sha=$sha&per_page=1" --jq '.total_count' 2>/dev/null || echo '?')
echo "PR #$n ($branch @ ${sha:0:7}, $state): $total Actions run(s) at the head sha"
[ "$state" = "open" ] || { echo "ci-reattach: PR is $state — nothing to re-attach"; exit 1; }
if [ "$total" != "?" ] && [ "$total" -gt 0 ]; then
  echo "ci-reattach: runs exist — the event was not dropped; watch with: gh pr checks $n --watch"
  exit 0
fi

gh workflow run ci.yml --repo "$repo" --ref "$branch" -f "pr=$n"
echo "ci-reattach: dispatched ci.yml at $branch with pr=$n — scoped to the PR's file list."
echo "ci-reattach: forge-merge.sh picks the verdict up from the check-runs API (#3269 fallback)."
echo "ci-reattach: watch with: gh run list --repo $repo --branch $branch --workflow ci.yml --limit 3"
