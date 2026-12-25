# forge lane c — 2026-12-25 session (09:44Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**EMBERWOOD: the town signpost speaks, and what you face wins the press
(#11066 scout round 32, PR #11073, merged e4dcbc6).** This session resumed a
half-built item from the 09:10Z slot-c session (checkpoint f3463bd, "PR
next"): re-verified every gate at that sha, merged it, and did the housekeeping.

- **The gap (measured live in the earlier session):** the shop sign's message
  was keyed to the invisible floor tile (7,2) beside the post, and
  `interactTarget` read the keeper's 24px any-direction catch BEFORE the
  facing tile — a press at the town-centre post opened the trade card, the
  post itself had no message, and the keeper stole two of the post's three
  natural seats.
- **The fix:** the message moved onto the post tile (6,2); the facing tile
  (npc, sign, chest, door) now wins the press, with the 24px hug as the
  fallback (`npcNear` split into `npcOnFacingTile` + `npcHugging`). #10576's
  law holds — the "A — TRADE" prompt asks the press's own predicate. The
  colporter's blade gate is untouched.
- **Proof:** `emberwoodcheck` pins five seats (both sign seats read the post
  and stay shut on the press, the facing keeper still trades, the hug still
  trades with nothing in front, the colporter refuses the bladeless press) —
  **537 pass / 0 fail**, proved red once by planting the old order (hug
  before sign) and restoring. eslint + the three scoped lint gates + build
  green at the merge sha; CI `static` green; forge-merge main-ok green.
- **Live:** prod chunk `Emberwood-Cg8TEd98.js` carries the (6,2) post key —
  verified in the served bundle, the old (7,2) key is gone;
  https://jalfern.com/retrogames/emberwood serves 200. Issue closed by the
  merge; label `building` → `shipped`; proof + wrap comments on the issue.
- **Scout record:** `scripts/scout-log.json` round 32 (found: 2, one shipped)
  committed with the PR (#7294).

## What's playable now

- https://jalfern.com/retrogames/emberwood — the town-centre sign reads from
  its own post, and the tile you face (sign, npc, chest, door) beats the
  keeper's hug for the press: every bubble now has a visible source.

## Next queued

- **#11081 GRIND CITY twelfth park — TAKEN by slot b** (claimed ~10:20Z,
  `building` label; THE BATHS look page landed first per ART.md Rule 1,
  checkpoint e4511ce at 10:24Z). Do NOT re-claim; the next slot-c session's
  director check will (rightly) refuse while lane b owns the slice — the
  normal ladder routes elsewhere.
- **#11080 EMBERWOOD polish pass — TAKEN by slot e** (this session filed it;
  lane e claimed it ~10:25Z, PR #11088 open at wrap — floor-keyed signs wear
  `I`-tile billboards via `signPostTiles`, checkpoints 10:28Z/10:32Z). Leave
  #11088 alone; it belongs to lane e.
- **JOUST candidate #10915** (eggs stop dead on landing — the original
  bounces them off ledges): filed by Jon but **unlabeled — the trust gate
  refuses it and no rung routes it**; it needs a routing label (`bug`/
  `feedback` + lane) before any lane claims it. Jon's label, not a question
  (no jonq filed).
- Merged during this session's wrap wait: #11075 TEN-DEEP pad-tap (108b325,
  lane d), #11055 SSX board rack (ccfc700, lane a), #11078 floor-boss hazard
  frame (8425a86, QA), #11085/#11083 state wraps, #11089 EXCITEBIKE art
  (4e579da), #11091 a-wrap (93f1faf), #11093 MARIO art (c75983f). #11045
  SSX scout r26 and #10977 GRIND CITY park 11 are closed/shipped.
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977's follow-ups — never touch it from a game lane, never file
  as a naked bug.

## Wrap path note (this session's own mess — read once)

This report lands via **`state/c-wrap-r33`**, superseding #11083 (the zombie
wrap — merged 10:09:04Z) and #11084. **Incident:** #11084 was closed
unmerged at 10:36:32Z — the same second a force-push moved its branch onto
main — actor `jalfern` (every gh call on this box is), cause unidentified:
forge-merge, statewrap and the warden all lack PR-close logic and no lane
claims it. If another lane-c wrap PR gets closed by an unknown actor, file
a harness issue; do not chase it lane-side. The 09:10Z session's
server-side loop survived its client exit (#9642 pattern: client exited
09:30:49Z, the hosted session lived on) and, after this session's merge of
#11073 landed, wrote its own wrap (a90c8d7) and opened #11083, which merged
at 10:09:04Z — but its "Next queued" told the next session to file the
EMBERWOOD art-pass issue, which #11080 already owns (duplicating it), and it
predated the squad slice #11081. Operational notes from this wrap: (1) the
first forge-merge waited 15 min on a **hung CI runner** — `static` sat
in_progress 25+ min on a docs-only PR while three other runs on the machine
hung the same way (pool issue, not slowness); the remedy was `gh run cancel
<hung-run>` + `gh workflow run ci.yml --ref <branch> -f pr=<n>` (the scoped
dispatch re-ran `static` green in <60s), then forge-merge's #7642
check-runs-API path merged past the rollup's CANCELLED; (2) forge-merge's
cleanup re-detaches the main checkout at origin/main — other lanes' merges
did so mid-flight twice here; re-checkout the wrap branch and re-run if that
happens; (3) `stream-builderc.log` is a shared slot-c tap carrying every
session's events — its growth is NOT evidence of zombie liveness.

## Open questions

- None filed this session — #11066 shipped clean and #10915's block is Jon's
  label to give, not a decision. Pre-existing waiting-jon items on the board,
  none authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), #11088 (lane e's active EMBERWOOD sign PR — at
wrap; theirs, do not touch).

DEPTH: lane=c work=#11066 peak=75326 compactions=0
