#!/bin/bash
# qa-claim.sh <issue> <node> "<plan>" — the ONLY way a QA session claims an item.
#
# Why a script: a session reads an issue once, at its start. On 2026-10-15 the
# MacBook read #270, spent 15 minutes thinking, then claimed it 16 minutes
# after the mini had — both lanes ended up on one branch. This checks the
# issue LIVE, at the moment of claiming, so a stale read cannot collide.
#
# exit 0 = the item is yours (claimed now, or already yours: resume it)
# exit 1 = another node holds a live claim, or one landed with yours: pick another item
# QA_CLAIM_DRY=1 reads everything and changes nothing.
set -euo pipefail
n=${1:-}; node=${2:-}; plan=${3:-}
repo=jalfern/retrogames
[ -n "$n" ] && [ -n "$node" ] || { echo "usage: qa-claim.sh <issue> <node> \"<plan>\""; exit 2; }

# #9312: a claim on a CLOSED issue is a corpse claim (the #9308 race hit the
# forge side; the QA side had the same hole). Read the issue state before any
# fence or resume path: CLOSED refuses here — the gap-dedup refusal's shape.
# FAIL-OPEN on a gh error (same posture as squadgate and gapdedup). GitHub
# answers the state LOWERCASE ("closed"); the comparison is case-insensitive.
ISSUE_STATE=$(${GH:-gh} api "repos/$repo/issues/$n" --jq .state 2>/dev/null) || ISSUE_STATE=""
case "$(printf '%s' "$ISSUE_STATE" | tr '[:upper:]' '[:lower:]')" in
  closed)
    echo "qa-claim: refusing #$n — already closed. Pick another item." >&2
    exit 1 ;;
esac

# #7557: the claim-time squad fence (same gate as forge-claim.sh — lane id
# matches by name in either namespace). Squad issues go to the squad only;
# squad lanes go to squad issues only (item-6 fallback excepted). The gate
# fails open internally; REFUSE exits 1 — pick another item.
# FORGE_SCOUT=1 (#8464) exempts fresh warden-kick issues from the shelf fence;
# squadgate reads it straight from the environment this script inherits.
SG=$(node "$(dirname "$0")/squadgate.mjs" "$n" "$node" 2>/dev/null) || SG=""
case "$SG" in
  REFUSE*) echo "$SG"; echo "Pick another item."; exit 1 ;;
esac

# newest live claim on the issue as "<lane-id> <minutes since the newest
# LIVENESS comment>" (#1234, widened by #3072) liveness = ANY comment in the
# lane namespace except the explicit releases ("claim dead", "yielding",
# "waiting on Jon"): those free the item they name, nothing else may extend the
# 90-min lockout. Word-matching (claimed|checkpoint only) silently starved live
# lanes — #3053: a `FORGE (b): <sha> — …` checkpoint refreshed nothing and the
# warden re-kicked #3067 off a live slot twice.
# #1258: the namespace is UNIFIED — a builder-held item
# (`FORGE (<slot>):`) is as held as a QA-held one, so a QA lane reaching into
# the game queue can never step onto a builder's game (#878), and vice versa.
holder() {
  ${GH:-gh} api --paginate "repos/$repo/issues/$n/comments?per_page=100" | jq -rs '
    def lane: capture("^(QA|FORGE) \\((?<n>[a-z0-9-]+)\\)").n;
    def released: test("^(QA|FORGE) \\([a-z0-9-]+\\): (yielding|claim dead|waiting on Jon)");
    (add // []) as $all
    | ([$all[] | select(.body | test("^(QA|FORGE) \\([a-z0-9-]+\\):"))]) as $ns
    | ($ns | last) as $nl
    | ([$ns[] | select(.body | test("^(QA|FORGE) \\([a-z0-9-]+\\): (?!yielding|claim dead|waiting on Jon)"))] | last) as $q
    | ([$ns[] | select(.body | test("^(QA|FORGE) \\([a-z0-9-]+\\): claimed"))] | last) as $c
    # #7173: an explicit release FREES the item it names (LANES.md dead-claim
    # law). #1234 only kept releases out of the liveness comment $q, so a
    # released claim still held for the full 90 min — #7140 sat REFUSED 30
    # min after its release. Free when EITHER holds:
    #  (1) the newest lane comment is a release by the author of the newest
    #      claim, after it — in a race a yield cancels only the claim of the
    #      yielding lane, so the newer claim by the winner survives; or
    #  (2) the author of the newest claim released it and every lane comment
    #      since is a release (nothing picked the item back up).
    # A release by a non-holder frees nothing; a checkpoint after any release
    # is liveness again (#3053) — both fall through to the rule below.
    | (if $c == null then false
       else ($nl != null and ($nl.body | released)
             and ($nl.body | lane) == ($c.body | lane) and $nl.created_at > $c.created_at)
       end) as $freed1
    | (if $c == null then null
       else ([$ns[] | select(.created_at > $c.created_at and (.body | released)
                             and (.body | lane) == ($c.body | lane))][0])
       end) as $R
    | (if $R == null then false
       else ([$ns[] | select(.created_at > $R.created_at
                             and ((.body | released) | not))][0] == null)
       end) as $freed2
    | if $freed1 or $freed2 then empty
      elif $c == null or $q == null then empty
      else
        "\($c.body | lane) \(((now - ($q.created_at | fromdateiso8601)) / 60) | floor)"
      end'
}

who=""; age=0
read -r who age <<<"$(holder)" || true
if [ -n "$who" ] && [ "$who" != "$node" ] && [ "$age" -lt 90 ]; then
  echo "REFUSED: #$n is held by $who (newest QA comment ${age} min ago). Pick another item."
  exit 1
fi
if [ "$who" = "$node" ] && [ "$age" -lt 90 ]; then
  echo "#$n is already yours: resume it."
  exit 0
fi

# #7893: one gap, one issue — refuse a claim whose `gap: <dir>#<index>` id an
# open sibling issue already owns (2026-12-15: #7869 vs #7871, PR #7891 burned).
# Fail-open: no gap id or a gh error passes the claim through.
GAPDUP_RC=0
GAPDUP=$(node "$(dirname "$0")/lib/gapdedup.mjs" "$n" 2>&1) || GAPDUP_RC=$?
if [ -n "$GAPDUP" ]; then echo "$GAPDUP"; fi
if [ "$GAPDUP_RC" -eq 1 ]; then
  echo "qa-claim: refusing #$n — a sibling open issue owns this gap. Pick another item." >&2
  exit 1
fi

note=""
[ -n "$who" ] && note=" (last claim was $who's; no live comment for ${age} min)"
body="QA ($node): claimed $(date -u +%Y-%m-%dT%H:%MZ)$note — plan: $plan"
if [ -n "${QA_CLAIM_DRY:-}" ]; then echo "DRY: would label building-qa and post: $body"; exit 0; fi
${GH:-gh} api -X POST "repos/$repo/issues/$n/labels" -f 'labels[]=building-qa' >/dev/null
# #1258 whole queue: when QA takes a game-queue item, it leaves the builder's
# pool the moment QA claims it (idempotent; noise failures here are harmless —
# the claim comment is the lock, and forge-claim.sh cross-checks it anyway).
for l in game-queue next steer; do
  ${GH:-gh} api -X DELETE "repos/$repo/issues/$n/labels/$l" --silent >/dev/null 2>&1 || true
done
${GH:-gh} api "repos/$repo/issues/$n/comments" -f body="$body" >/dev/null

# a claim that landed with ours: the newest one wins, the other yields
sleep 5
read -r who _ <<<"$(holder)" || true
if [ "$who" != "$node" ]; then
  ${GH:-gh} api "repos/$repo/issues/$n/comments" -f body="QA ($node): yielding to $who" >/dev/null
  echo "YIELDED: $who claimed #$n at the same time. Pick another item."
  exit 1
fi
echo "CLAIMED #$n for $node."
