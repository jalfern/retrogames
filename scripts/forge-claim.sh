#!/bin/bash
# forge-claim.sh <issue> <slot> "<plan>" — the ONLY way a builder session claims an issue.
#
# #1258: two builder slots plus QA lanes that can reach into the game queue
# mean a hand-written `FORGE: claimed` is no longer enough — the old way never
# checked against the OTHER builder slot or against QA-held items (#878 was
# enforced by reading the issue list at session start, which goes stale at
# exactly the moment a second stream exists). This mirrors qa-claim.sh: read
# the issue LIVE at claim time, one liveness namespace for every lane
# (`FORGE (<slot>):` / `QA (<node>):` — any comment in it except the explicit
# releases, #3072), newest claim wins a collision, the loser yields and picks
# another item.
#
# exit 0 = the item is yours (claimed now, or already yours: resume it)
# exit 1 = another lane holds a live claim, or one landed with yours: pick another item
# FORGE_CLAIM_DRY=1 reads everything and changes nothing.
set -euo pipefail
n=${1:-}; slot=${2:-}; plan=${3:-}
repo=jalfern/retrogames
[ -n "$n" ] && [ -n "$slot" ] || { echo "usage: forge-claim.sh <issue> <slot a|b> \"<plan>\""; exit 2; }

# #9312: a claim on a CLOSED issue is a corpse claim — 2026-12-20, slot a's
# forge-claim on #9308 succeeded 10 s after lane d closed it, labeled the
# corpse `building` and burned a session on done work. Read the issue state
# before any fence or resume path: CLOSED refuses here — the gap-dedup
# refusal's shape. FAIL-OPEN on a gh error (same posture as squadgate and
# gapdedup — a lookup blip must not brick every claim; the liveness fence
# still guards the race window). GitHub answers the state LOWERCASE ("closed");
# the comparison is case-insensitive — the first cut compared against "CLOSED"
# and waved every real answer through (the live dry-run on #850 caught it).
ISSUE_STATE=$(${GH:-gh} api "repos/$repo/issues/$n" --jq .state 2>/dev/null) || ISSUE_STATE=""
case "$(printf '%s' "$ISSUE_STATE" | tr '[:upper:]' '[:lower:]')" in
  closed)
    echo "forge-claim: refusing #$n — already closed. Pick another item." >&2
    exit 1 ;;
esac

# #7557: the claim-time squad fence. A lane inside a squad claims only that
# squad's issues (the item-6 fallback excepted — the gate checks the shelf),
# and a `squad:<game>` issue is claimed only by the squad's lanes. The gate
# fails open internally (a broken gate must not brick claims); REFUSE exits 1
# here — the lane picks another item, same as a lost claim race.
# FORGE_SCOUT=1 (#8464) exempts fresh warden-kick issues from the shelf fence;
# squadgate reads it straight from the environment this script inherits.
SG=$(node "$(dirname "$0")/squadgate.mjs" "$n" "$slot" 2>/dev/null) || SG=""
case "$SG" in
  REFUSE*) echo "$SG"; echo "Pick another item."; exit 1 ;;
esac

# newest live claim on the issue, either namespace, as "<lane-id> <minutes since
# the newest liveness comment>" — same liveness rule as qa-claim.sh (#1234,
# widened by #3072): ANY comment in the lane namespace extends the lock; only
# the documented explicit releases ("yielding", "claim dead", "waiting on Jon")
# free it. Requiring the literal words claimed|checkpoint starved live lanes:
# on 2026-11-23 a `FORGE (b): <sha> — sim core live` checkpoint refreshed
# nothing on #3067 and the warden re-kicked that item off a demonstrably live
# slot twice (#3053).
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
    # released claim still held for the full 90 min. Free when EITHER holds:
    #  (1) the newest lane comment is a release by the author of the newest
    #      claim, after it — a race yield cancels only the yielding lane; or
    #  (2) the author of the newest claim released it and every lane comment
    #      since is a release (nothing picked the item back up).
    # Same rule as qa-claim.sh — one namespace, one answer (#1258).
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
if [ -n "$who" ] && [ "$who" != "$slot" ] && [ "$age" -lt 90 ]; then
  echo "REFUSED: #$n is held by $who (newest claim/comment ${age} min ago). Pick another item."
  exit 1
fi
if [ "$who" = "$slot" ] && [ "$age" -lt 90 ]; then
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
  echo "forge-claim: refusing #$n — a sibling open issue owns this gap. Pick another item." >&2
  exit 1
fi

note=""
[ -n "$who" ] && note=" (last claim was $who's; no live comment for ${age} min)"
body="FORGE ($slot): claimed $(date -u +%Y-%m-%dT%H:%MZ)$note — plan: $plan"
if [ -n "${FORGE_CLAIM_DRY:-}" ]; then echo "DRY: would label building and post: $body"; exit 0; fi
${GH:-gh} api -X POST "repos/$repo/issues/$n/labels" -f 'labels[]=building' >/dev/null
# leave every queue/override/QA label behind — the item is being BUILT now
# (idempotent on GitHub; failures here are noise, the claim itself is the lock)
for l in game-queue next steer feedback building-qa; do
  ${GH:-gh} api -X DELETE "repos/$repo/issues/$n/labels/$l" --silent >/dev/null 2>&1 || true
done
${GH:-gh} api "repos/$repo/issues/$n/comments" -f body="$body" >/dev/null

# a claim that landed with ours: the newest one wins, the other yields
sleep 5
read -r who _ <<<"$(holder)" || true
if [ "$who" != "$slot" ]; then
  ${GH:-gh} api "repos/$repo/issues/$n/comments" -f body="FORGE ($slot): yielding to $who" >/dev/null
  echo "YIELDED: $who claimed #$n at the same time. Pick another item."
  exit 1
fi
echo "CLAIMED #$n for slot $slot."
