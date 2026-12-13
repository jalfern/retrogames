#!/bin/zsh
# #6271: clear a red main in minutes, not hours — verify the fix with the
# failed checks ONLY, through nightly.yml's own dispatch input.
#
#   scripts/redmain-verify.sh            # diagnose + dispatch the targeted run
#   scripts/redmain-verify.sh --status   # diagnose only, never dispatch
#   scripts/redmain-verify.sh --wait     # dispatch, then block to the verdict
#   scripts/redmain-verify.sh --labels "lint:pw,grindcheck -- --mutate"
#   scripts/redmain-verify.sh --force    # dispatch even with a nightly in flight
#
# The flow: read the last DECIDED nightly.yml verdict on main (the same read
# scripts/main-ok.sh makes — that file is pinned by nightlyverdictcheck C1 and
# stays untouched, so the read is duplicated here ON PURPOSE; change one,
# change both). If it is red, pull the failed check labels out of the run's
# log (`NIGHTLY RED (n): a, b` / `TARGETED VERIFICATION RED (n): a, b`),
# validate them against main's own run-checks table (`--plan`, no execution),
# and dispatch `gh workflow run nightly.yml --ref main -f only="..."`. The
# targeted run keeps the static tier and skips the browser tier — the 2–3 h
# this path exists to cut. A passing targeted run is the newest DECIDED
# verdict on main, so main-ok.sh lifts the freeze with no change to it.
#
# Exit codes: 0 = main green / dispatched / waited-out green with main-ok ok;
# 1 = still red (the targeted verdict failed); 2 = cannot express (the night
# died in build/infra, the failures are browser-tier, or the labels fail
# validation); 3 = a nightly is already in flight (its verdict is coming) or
# --wait ended inconclusive (cancelled / 2 h timeout).
#
# Labels may contain spaces ("grindcheck -- --mutate") but never commas —
# the label list is comma-joined, so the split is unambiguous. Quarantined
# labels (#2176) are skipped by run-checks and never redden a targeted run.

set -u
REPO=${REPO:-jalfern/retrogames}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
ACTIONS_URL="https://github.com/$REPO/actions"

usage() {
    cat <<'EOF'
usage: scripts/redmain-verify.sh [--status] [--wait] [--force] [--labels "a,b"]

  (no flags)   read the governing nightly verdict; if red, extract the failed
               static-tier labels and dispatch a targeted verification run
               (returns immediately — keep building; --wait blocks instead)
  --status     diagnose only: verdict, labels, validation, in-flight; no dispatch
  --wait       after dispatching, poll to the verdict, then re-run main-ok.sh
  --labels     skip log extraction; verify and dispatch exactly these labels
  --force      dispatch even while a nightly.yml run is queued/in progress

exit 0 green/dispatched · 1 still red · 2 cannot express · 3 in flight
EOF
}

MODE=dispatch
WAIT=0
FORCE=0
LABELS=""
while (( $# > 0 )); do
    case "$1" in
        --status) MODE=status; shift ;;
        --wait) WAIT=1; shift ;;
        --force) FORCE=1; shift ;;
        --labels)
            if [[ -z "${2:-}" ]]; then echo "redmain-verify: --labels needs a value" >&2; exit 2; fi
            LABELS="$2"; shift 2 ;;
        --labels=*) LABELS="${1#--labels=}"; shift ;;
        -h|--help) usage; exit 0 ;;
        *) echo "redmain-verify: unknown flag $1 (see --help)" >&2; exit 2 ;;
    esac
done

# Mirror of scripts/main-ok.sh's latest() — #4280: the last DECIDED verdict
# ({success, failure, timed_out}), not the newest completed row; #4977: a
# transport error fails CLOSED (rc 2). main-ok.sh is pinned by
# nightlyverdictcheck C1, so this read lives here duplicated on purpose.
latest() {
    local out rc attempt
    for attempt in 1 2; do
        out=$(gh run list --repo "$REPO" --workflow "$1" --branch main --status completed --limit 20 --json conclusion,url,databaseId 2>/dev/null)
        rc=$?
        if (( rc == 0 )); then
            out=$(printf '%s' "$out" | jq '[.[] | select(.conclusion == "success" or .conclusion == "failure" or .conclusion == "timed_out")][0] // empty')
            rc=$?
        fi
        if (( rc == 0 )); then
            printf '%s\n' "$out"
            return 0
        fi
        (( attempt == 1 )) && sleep "${MAIN_OK_RETRY_DELAY:-2}"
    done
    return 2
}

# Validate labels against this checkout's run-checks table (--plan, no
# execution). The dispatched workflow runs MAIN's copy of the table, so if the
# two drift the dispatched run re-validates and fails safe in both directions:
# a label main no longer knows reddens the targeted run, a label main knows but
# we lack just refuses the dispatch. What we must never do is run an OLD
# run-checks.mjs: it would IGNORE --only and replay the whole night — rc 4.
validate_labels() {
    local labels="$1" nrc
    if ! grep -q -- '--only' "$ROOT/scripts/run-checks.mjs" 2>/dev/null; then
        echo "redmain-verify: this checkout's run-checks.mjs predates --only (#6271) —" >&2
        echo "  update the checkout to origin/main first; an old script would replay the whole night" >&2
        return 4
    fi
    node "$ROOT/scripts/run-checks.mjs" --plan --only "$labels"
    nrc=$?
    (( nrc == 0 )) && return 0
    return 2
}

verdict=$(latest nightly.yml); verdict_rc=$?
if (( verdict_rc != 0 )); then
    echo "REDMAIN UNKNOWN: gh read failed for the nightly verdict — cannot plan (#4977 pattern, fails closed)" >&2
    exit 2
fi
concl=$(printf '%s' "$verdict" | jq -r '.conclusion // empty')
run_url=$(printf '%s' "$verdict" | jq -r '.url // empty')
run_id=$(printf '%s' "$verdict" | jq -r '.databaseId // empty')

if [[ -z "$verdict" ]]; then
    echo "redmain-verify: nightly.yml has no DECIDED run on main yet — nothing to verify"
    exit 0
fi
if [[ "$concl" == "success" && -z "$LABELS" ]]; then
    echo "redmain-verify: main ok — last DECIDED nightly is $concl ($run_url); no red night to verify"
    exit 0
fi

# The red night's failed labels, straight out of the run's own log. The lines
# carry a "job<TAB>step<TAB>timestamp " prefix — match anywhere, never anchor.
if [[ -z "$LABELS" ]]; then
    LABELS=$(gh run view "$run_id" --repo "$REPO" --log-failed 2>/dev/null \
        | grep -E '(NIGHTLY|TARGETED VERIFICATION) RED \([0-9]+\): ' \
        | tail -1 \
        | sed -E 's/^.*RED \([0-9]+\): //')
    if [[ -z "$LABELS" ]]; then
        echo "redmain-verify: run $run_id ($concl) carries no check-table verdict line —" >&2
        echo "the night died in build/ciscope/infra, or the failures are browser-tier, which" >&2
        echo "a targeted dispatch cannot express. Fix forward, then dispatch a full nightly:" >&2
        echo "  gh workflow run nightly.yml --repo $REPO --ref main" >&2
        echo "(or pass --labels \"a,b\" if you know the failed static-tier checks)" >&2
        exit 2
    fi
fi

validate_labels "$LABELS"
vrc=$?
if (( vrc != 0 )); then
    if (( vrc == 4 )); then :; else echo "redmain-verify: labels rejected (see above) — a targeted dispatch cannot carry them" >&2; fi
    exit 2
fi

inflight=$(gh run list --repo "$REPO" --workflow nightly.yml --branch main --status in_progress --json databaseId --jq 'length' 2>/dev/null)
queued=$(gh run list --repo "$REPO" --workflow nightly.yml --branch main --status queued --json databaseId --jq 'length' 2>/dev/null)
inflight=${inflight:-0}; queued=${queued:-0}

if [[ "$MODE" == status ]]; then
    echo "redmain-verify status:"
    echo "  governing verdict : $concl ($run_url)"
    echo "  labels            : $LABELS"
    echo "  validation        : ok (plan above)"
    if (( inflight > 0 || queued > 0 )); then
        echo "  in-flight         : YES ($inflight in progress, $queued queued) — a dispatch would queue behind it (--force to queue anyway)"
        exit 3
    fi
    echo "  in-flight         : no — ready to dispatch"
    exit 0
fi

if (( ! FORCE )) && (( inflight > 0 || queued > 0 )); then
    echo "redmain-verify: a nightly.yml run is already going ($inflight in progress, $queued queued) —" >&2
    echo "its verdict is coming; wait for it, or --force to queue the targeted run behind it" >&2
    exit 3
fi

prev=$(gh run list --repo "$REPO" --workflow nightly.yml --branch main --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null)
gh workflow run nightly.yml --repo "$REPO" --ref main -f only="$LABELS" || {
    echo "redmain-verify: gh workflow run failed" >&2; exit 2; }

new_id=""
for _ in {1..12}; do
    sleep 5
    cur=$(gh run list --repo "$REPO" --workflow nightly.yml --branch main --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null)
    if [[ -n "$cur" && "$cur" != "$prev" ]]; then new_id="$cur"; break; fi
done
if [[ -z "$new_id" ]]; then
    echo "redmain-verify: dispatched (only=\"$LABELS\"), but the new run is not visible yet —"
    echo "  $ACTIONS_URL/workflows/nightly.yml"
    exit 0
fi
echo "redmain-verify: targeted run dispatched — only=\"$LABELS\""
echo "  $ACTIONS_URL/runs/$new_id"

if (( ! WAIT )); then
    echo "keep building — main-ok.sh still reads the old verdict until this run decides (--wait blocks instead)"
    exit 0
fi

echo "redmain-verify: waiting for run $new_id (up to 2 h)…"
# `run_status`, NOT `status`: in zsh `status` is a read-only special (alias of
# $?), so assigning to it kills the script — every --wait used to die here
# right after dispatch ("read-only variable: status", exit 1), skipping the
# block-to-verdict and the final main-ok proof.
run_status=""
conclusion=""
for _ in {1..240}; do
    sleep 30
    line=$(gh run view "$new_id" --repo "$REPO" --json status,conclusion --jq '"\(.status) \(.conclusion // "")"' 2>/dev/null)
    run_status=${line%% *}
    conclusion=${line#* }
    [[ "$run_status" == completed ]] && break
done
if [[ "$run_status" != completed ]]; then
    echo "redmain-verify: run $new_id still going after 2 h — inconclusive" >&2
    exit 3
fi
case "$conclusion" in
    success) ;;
    failure|timed_out)
        echo "redmain-verify: targeted run $new_id = $conclusion — main is still red" >&2
        exit 1 ;;
    *)
        echo "redmain-verify: run $new_id ended '$conclusion' — no verdict carried; main-ok.sh still reads the older verdict" >&2
        exit 3 ;;
esac
echo "redmain-verify: targeted run GREEN — the freeze verdict now reads:"
"$ROOT/scripts/main-ok.sh"
exit $?