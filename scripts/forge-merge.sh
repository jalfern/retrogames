#!/bin/zsh
# #3013 — the merge path, in one command: AGENTS.md rule 5 verbatim
# (main-ok → wait on the required check `static` → squash-merge), plus the
# recovery that rule-5's inline form could not do. `gh pr merge --squash
# --delete-branch` merges server-side but dies on its local bookkeeping when a
# stale worktree squats on `main`, and then never deletes the remote branch
# (#2975 first bite, #3012 second). #7487 added a worse bite: that bookkeeping
# can `git worktree remove` ANOTHER lane's worktree holding the head branch —
# a live lane's uncommitted work, destroyed by a merge run from elsewhere. So
# this wrapper never passes --delete-branch: gh merges server-side and touches
# nothing local; every cleanup step is ours (mergeclean post), and ours names
# what it refuses to destroy. This wrapper:
#   preflight  names main-squatters and safely removes the clean ones
#   merge      the law's chain, unchanged semantics (static-only wait; #3269:
#              when the rollup stays silent the verdict is read from the
#              check-runs API at the head SHA instead; #7642: when the rollup
#              answers CANCELLED — a superseded run — the API's NEWEST static
#              run at the head SHA decides instead of an instant refusal;
#              #11226: "the API" means the PR's OWN suite — a workflow_dispatch
#              run's static is advisory, never the verdict, because branch
#              protection evaluates the PR's check suite and a dispatch-run
#              success does not flip mergeable_state)
#   post-merge trusts PR *state* from GitHub, not gh's exit code, and completes
#            every cleanup step gh skipped; exits 0 only when the PR is MERGED,
#            exits non-zero (touching nothing) when nothing merged.
set -u
REPO=${REPO:-jalfern/retrogames}
export REPO
cd "$(git rev-parse --show-toplevel)"
branch=$(git branch --show-current)
if [[ -z "$branch" ]]; then
    echo "forge-merge: detached HEAD — run this from the PR branch's worktree" >&2
    exit 1
fi
if [[ "$branch" == main ]]; then
    # #3070: a half-finished merge can leave a lane parked on local `main`;
    # merging from there would chase the wrong PR. Re-detach first (post-merge
    # cleanup now prevents this state itself).
    echo "forge-merge: lane is on \`main\`, not a PR branch — run: git checkout --detach origin/main" >&2
    exit 1
fi
# #7928 — the machine-local witness, before any merge traffic. A worktree on
# this box holding the branch with unpushed commits or uncommitted work is a
# live session inside it — evidence no comment race can erase (the 2026-12-16
# mini collision: a merge fired over a verifying session's worktree, deleted
# it, and killed its server). Fail-closed like the critic gate: a branch that
# predates the witness must rebase onto origin/main, never bypass it.
if [[ ! -f scripts/lib/unpushed.mjs ]]; then
    echo "forge-merge: scripts/lib/unpushed.mjs is not on this branch — rebase onto origin/main and re-run (#7928: the unpushed-work witness is never bypassed)" >&2
    exit 1
fi
node scripts/lib/unpushed.mjs --branch "$branch" --self "$(pwd -P)" || { echo "forge-merge: unpushed-work witness refused — not merging (#7928)" >&2; exit 1; }
node scripts/lib/mergeclean.mjs reap   # advisory; a dirty squat is named, not destroyed
# #3735 — the plumbing checkout must hold HEAD truth when a merge lands: a lane's
# stray edits there make every cleanup/prune decision ambiguous (#2047's shape).
# Park any foreign dirt verbatim (STATE.md permitted) and restore the tree; if
# parking can't complete, refuse rather than merge over a tree that lies.
node scripts/lib/plumbguard.mjs park || { echo "forge-merge: plumbing checkout carries foreign dirt that could not be parked — refusing to merge (#3735)" >&2; exit 1; }
scripts/main-ok.sh || exit 1
# #3120 — an unknown state is NOT the end of the wait. `gh pr checks` exits
# non-zero while CI has not registered runs for the pushed head yet ("no checks
# reported on the branch"), and the old `while s=$(...)` read that as loop-over:
# the next statement merged seconds after a push, unverified. Unknown/empty now
# polls on; only `static` SUCCESS merges. A live check (PENDING/…) restarts the
# clock; if nothing ever reports inside MERGE_WAIT_TIMEOUT the merge is refused
# — silence never merges. (Knobs exist for mergecheck's sandbox; defaults are
# the old 20 s poll and a generous never-reported window.)
POLL=${MERGE_POLL:-20}
WAIT=${MERGE_WAIT_TIMEOUT:-900}
# #3269 — how many polls of total silence (no `static` entry at all) before the
# check-runs fallback starts asking about the head SHA directly.
FALLBACK_AFTER=${MERGE_API_FALLBACK_AFTER:-2}
# #11226 — the verdict's SOURCE is law, not just its freshness. Branch
# protection evaluates the PR's OWN check suite: a same-ref workflow_dispatch
# run's static check-run is visible at the check-runs API and in the checks UI,
# yet never flips mergeable_state (#11202, 2026-12-25: dispatch static green
# 18:20:25Z, the merge fired ~18:52Z and GitHub refused — "the base branch
# policy prohibits the merge"; the PR's own rerun's static went green and the
# merge landed 19:09:27Z). So the merge verdict comes ONLY from static
# check-runs whose Actions run event is pull_request — mapped
# check_suite.id == run.check_suite_id — and a dispatch-run static is
# ADVISORY, never decisive. #7642's sort law is kept INSIDE the PR-suite set:
# the API does not guarantee list order and a rerun parks its check-run beside
# the superseded one, so sort by started_at and only the newest PR-suite
# run's conclusion/status ever answers. A failed or shapeless runs read yields
# "" — silence, which never merges (#3120 holds at both levels).
api_verdict() {
    local sha=$1
    local prsuites
    prsuites=$(gh api "repos/$REPO/actions/runs?head_sha=$sha&per_page=50" \
        --jq '[.workflow_runs[]? | select(.event=="pull_request") | .check_suite_id] | unique | tostring' 2>/dev/null) || prsuites=""
    # Fail-closed shape check: gh api has no --argjson, so the suite ids are
    # injected into the jq program below — only a bare JSON array of integers
    # may ride; anything else reads as no PR-suite runs (silence never merges).
    # tostring keeps the array on one line (gh's jq pretty-prints otherwise)
    # and the whitespace strip is the belt to that suspenders.
    prsuites=${prsuites//[[:space:]]/}
    [[ "$prsuites" =~ ^\[[0-9,]*\]$ ]] || prsuites="[]"
    gh api "repos/$REPO/commits/$sha/check-runs" \
        --jq '[.check_runs[]? | select(.name=="static") | select((.check_suite.id // -1) as $s | ('"$prsuites"' | index($s)) != null)] | sort_by(.started_at // "", .completed_at // "") | last | if . == null then "" else ((.conclusion // .status) | ascii_downcase) end' 2>/dev/null
}
# #11226 — a merge the gate refuses AFTER our own wait read a PR-suite SUCCESS
# means the gate's view of the suite is stale. The recovery is bounded: rerun
# the PR's own latest COMPLETED pull_request run at the head sha, re-wait, and
# retry the merge ONCE; a second refusal falls through to post with gh's
# message shown. The wait state re-initializes per attempt, so a retry re-reads
# the head (a push during the refusal re-points the wait at the new suite).
merge_attempt=0
while :; do
    deadline=$(( $(date +%s) + WAIT ))
    misses=0
    api=""
    while :; do
    # #7267 — a PR that conflicts with main NEVER gets a pull_request run:
    # GitHub cannot build refs/pull/N/merge, so `static` stays silent forever
    # and the wait below would freeze into its full timeout before refusing.
    # Read mergeability each poll; an explicit conflict refuses at once with
    # the recovery. null (GitHub still computing — or never computing, which
    # is what a dropped event looks like) is not a verdict: only false.
    m=$(gh pr view --json mergeable --jq '.mergeable' 2>/dev/null) || m=""
    [[ "$m" == "null" ]] && m=""
    if [[ "$m" == "false" ]]; then
        echo "forge-merge: PR is dirty — it conflicts with main, and a conflicting PR never gets pull_request runs (#7267). Rebase onto origin/main, push, and re-run." >&2
        exit 1
    fi
    # A missing `static` entry must read as NO ENTRY: `[][0].state` on an empty
    # rollup makes jq print the string "null", which is indistinguishable from a
    # state by `-z` alone (and a dropped pull_request event looks exactly like
    # that). `// ""` plus the normalize covers both jq and gojq.
    s=$(gh pr checks --json name,state --jq '(map(select(.name=="static"))[0].state) // ""' 2>/dev/null) || s=""
    [[ "$s" == "null" ]] && s=""
    case "$s" in
        SUCCESS) break ;;
        FAILURE|ERROR|TIMED_OUT)
            echo "forge-merge: required check \`static\` is $s — not merging" >&2
            exit 1 ;;
        CANCELLED)
            # #7642 — a rollup CANCELLED is usually a SUPERSEDED run, not a dead
            # one: a same-ref workflow_dispatch (or a re-push) cancels the
            # pull_request `static` run, and dispatch check-runs never appear in
            # the rollup (#3269's shape, inverted), so `gh pr checks` can answer
            # CANCELLED forever while another run at the same head sha is still
            # in_progress or already passed. Refusing here wedged the merge
            # permanently (PR #7630, mini). Consult the check-runs API at the
            # head SHA: the NEWEST PR-SUITE static run decides (#11226 — a
            # dispatch-run static is advisory and can never answer here) —
            # success merges, live restarts the clock and re-queries next poll,
            # dead or absent refuses exactly as #3120 always did.
            head=$(gh pr view --json headRefOid --jq '.headRefOid' 2>/dev/null) || head=""
            api=""
            if [[ -n "$head" ]]; then
                api=$(api_verdict "$head") || api=""
                [[ "$api" == "null" ]] && api=""
            fi
            case "$api" in
                success)
                    echo "forge-merge: \`static\` SUCCESS via check-runs API at ${head:0:7} (#7642 — the rollup's CANCELLED was a superseded run; the newest PR-suite static at the head sha passed; #11226: a dispatch-run static is advisory and never answers here)"
                    break ;;
                failure|timed_out|cancelled|action_required|startup_error|startup_failure|stale|neutral)
                    echo "forge-merge: required check \`static\` is $api via check-runs API at ${head:0:7} (#7642 — the newest PR-suite run at the head sha is dead) — not merging" >&2
                    exit 1 ;;
                in_progress|queued|waiting|requested|pending)
                    deadline=$(( $(date +%s) + WAIT )) ;;   # CI is alive: restart the clock, re-query next poll
                *)
                    # No PR-suite static entry at the head sha (or an unrecognised
                    # verdict): the #7642 consult must not weaken #3120 — silence
                    # never merges. #11226: the usual shape is a workflow_dispatch
                    # run's static standing alone at the sha — the gate evaluates
                    # the PR's OWN suite and a dispatch verdict never flips it, so
                    # this refusal names the recovery instead of burning an attempt.
                    echo "forge-merge: required check \`static\` is CANCELLED and the check-runs API has no PR-suite verdict at ${head:0:7} — not merging (#7642; #3120: silence never merges). #11226: a workflow_dispatch run's static never satisfies the required-check gate — re-run the PR's own run (gh run rerun <id>) or re-push to re-fire the pull_request suite." >&2
                    exit 1 ;;
            esac ;;
        PENDING|IN_PROGRESS|QUEUED|WAITING|BLOCKED|REQUESTED)
            deadline=$(( $(date +%s) + WAIT )) ;;   # alive: the never-reported clock restarts
    esac
    # #3269 — GitHub can drop the `pull_request` event for a lane ref: slot b
    # lost ~30 min on 2026-11-25 because three PRs on two refs produced no run
    # object at all while `gh pr checks` answered nothing, yet a
    # `workflow_dispatch` at the SAME head SHA ran and passed `static`. Dispatch
    # check-runs never appear in `gh pr checks`/statusCheckRollup, so #3120's
    # law read that silence as "never reported" and froze — correctly refusing
    # to merge blind, but blind in both directions. After FALLBACK_AFTER silent
    # polls, ask the API for the check-runs at the PR's CURRENT head sha (never
    # a cached one). Only an explicit conclusion moves the merge; silence at
    # both levels still refuses, and the log names where the verdict came from.
    if [[ -z "$s" ]]; then
        misses=$(( misses + 1 ))
    else
        misses=0
    fi
    if (( misses >= FALLBACK_AFTER )); then
        head=$(gh pr view --json headRefOid --jq '.headRefOid' 2>/dev/null) || head=""
        api=""
        if [[ -n "$head" ]]; then
            # #7642: api_verdict sorts by created_at — the raw list order put the
            # superseded run last and `| last` read it as the verdict.
            api=$(api_verdict "$head") || api=""
            [[ "$api" == "null" ]] && api=""
        fi
        case "$api" in
            success)
                echo "forge-merge: \`static\` SUCCESS via check-runs API at ${head:0:7} (#3269 fallback — the PR's own suite's static, read at the current head sha; #11226: a dispatch-run static is advisory and never answers here)"
                break ;;
            failure|timed_out|cancelled|action_required|startup_error|startup_failure|stale|neutral)
                echo "forge-merge: required check \`static\` is $api via check-runs API at ${head:0:7} (#3269 fallback) — not merging" >&2
                exit 1 ;;
            in_progress|queued|waiting|requested|pending)
                deadline=$(( $(date +%s) + WAIT )) ;;   # the API says CI is alive: restart the clock
        esac
    fi
    if (( $(date +%s) >= deadline )); then
        echo "forge-merge: \`static\` never reported a state (last seen: ${s:-none}${api:+, api: $api}) — refusing to merge unverified (#3120)" >&2
        # #7267 — total silence usually means GitHub dropped the pull_request
        # event (zero runs at the head sha). Name the recovery path at the
        # exact moment a lane hits it; re-attach is scoped, not --all.
        prn=$(gh pr view --json number --jq '.number' 2>/dev/null || echo '')
        echo "forge-merge: if this PR has zero runs (dropped event, #7267), re-attach: scripts/ci-reattach.sh ${prn:-<pr-number>}" >&2
        # #11226 — the dispatch verdict a re-attach buys is ADVISORY: the gate
        # evaluates the PR's OWN suite, so the pull_request run must report.
        echo "forge-merge: #11226 — a workflow_dispatch run's static never satisfies the required-check gate; re-push (git commit --allow-empty -m reattach && git push) or re-run the PR's own run (gh run rerun <id>) so the pull_request suite reports." >&2
        exit 1
    fi
    sleep "$POLL"
    done
    # #7487 — never --delete-branch: gh's local bookkeeping worktree-removes
    # whatever tree holds the head branch (git's dirt test is the only guard).
    # mergeclean post below owns every local step and names what it keeps.
    #
    # #7781 — the critic gate. A squad slice that changes something a player can
    # see merges only with a fresh CRITIC verdict on the PR; a REJECT never
    # merges, and a missing or stale verdict never merges (the critic runs on
    # every squad merge — the gate lives here because lanes merge their own PRs).
    # Non-squad and non-visible PRs skip inside the gate. Fail-closed: a branch
    # that predates the gate must rebase onto origin/main, never bypass it.
    if [[ ! -f scripts/lib/criticgate.mjs ]]; then
        echo "forge-merge: scripts/lib/criticgate.mjs is not on this branch — rebase onto origin/main and re-run (#7781: the critic gate is never bypassed)" >&2
        exit 1
    fi
    node scripts/lib/criticgate.mjs || { echo "forge-merge: critic gate refused — not merging (#7781)" >&2; exit 1; }
    # #11226 — the merge, with the one bounded recovery: a base-branch-policy
    # refusal ("not mergeable: the base branch policy prohibits the merge")
    # after a PR-suite SUCCESS means the gate's view of the suite is stale —
    # rerun the PR's own latest completed pull_request run, re-wait, retry once.
    # Any other merge failure falls through to post untouched (the trap exit of
    # #3013/#7487 lands the merge server-side; post reads PR *state*, not rc).
    merge_out=$(gh pr merge --squash 2>&1)
    merge_rc=$?
    [[ -n "$merge_out" ]] && print -r -- "$merge_out"
    if (( merge_rc != 0 )) && (( merge_attempt == 0 )) \
        && print -r -- "$merge_out" | grep -qiE 'prohibits the merge|base branch policy'; then
        merge_attempt=$(( merge_attempt + 1 ))
        head=$(gh pr view --json headRefOid --jq '.headRefOid' 2>/dev/null) || head=""
        rid=""
        if [[ -n "$head" ]]; then
            rid=$(gh api "repos/$REPO/actions/runs?head_sha=$head&per_page=50" \
                --jq '[.workflow_runs[]? | select(.event=="pull_request" and .status=="completed")] | sort_by(.created_at // "") | last | .id // empty' 2>/dev/null) || rid=""
        fi
        if [[ -n "$rid" ]]; then
            echo "forge-merge: the gate refused the merge although static reported from the PR's own suite — rerunning the PR's run $rid and re-waiting (#11226)"
            if gh run rerun "$rid" --repo "$REPO"; then
                sleep "$POLL"
                continue
            fi
            echo "forge-merge: gh run rerun $rid failed — not retrying (#11226)" >&2
        else
            echo "forge-merge: no completed pull_request run to rerun at ${head:0:7} — not retrying (#11226)" >&2
        fi
    fi
    break
done
node scripts/lib/mergeclean.mjs post "$branch"
