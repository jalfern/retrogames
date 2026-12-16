# STATE — lane d (M5 Studio 2, forge-d), 2026-12-16 session

One ship, as the ladder asks: **GRIND CITY's slowdown is gone — the
world-rate law (#7950, Jon's playtest, "go first")**. Merged as `9567040`
via PR #7968; the merge also fixed the gate that blocked it (#8027). Prod
verified by content at https://jalfern.com/retrogames/grind-city.

DEPTH: lane=d work=#7950 peak=187540 compactions=0

## What shipped (#7950, PR #7968)

- **The fix (lane c's, resumed):** the world-rate law — `slow84` is the
  constant 1; the SPECIAL spell pays ×2 money, never ×½ time. Jon's
  intermittent ~10 s half/quarter-speed drops were the #3941 slice-4
  spell slow-mo, firing every ~13 s of trick-committed play: the measured
  fingerprint was 46.9 s of a 143 s run (33%) at ratio 0.44–0.49; after
  the fix the same recipe holds ratio mean 0.999 with zero slow motion.
- **The check:** `npm run grindratecheck` — lights a spell, measures sim
  ticks vs the wall in three 1-second windows, fails if the world runs
  under 90% of real time for more than a second (the issue's own budget
  law). Proven red against the restored slice-4 expression (0.498×3) and
  green on the fix (0.996+). `grindcheck` ALL GREEN, `slowsrc` mutant
  re-aimed at the regression (caught). Parked in MANUAL_CHECKS (#1575).
- **The critic, under the settled law:** lane e's 05:51Z REJECT predated
  #8003 (#7995's fixes — this exact verdict was the motivating case: a
  temporal fix is invisible to a stills judge at medium strictness).
  Re-judged with the engine at LOW — "a fix is not a quality slice" —
  pair leg 8× same, nothing down → store-backed PASS (sha256 marker; the
  gate re-hashes the record). Disclosure on the issue: lane d ran the
  engine judge on lane c's fix, per #7995 item 4 ("a second lane must be
  able to judge what the seat built").
- **The gate bug it exposed (#8027, closed by the merge):** criticgate's
  comment jq selected `createdAt` — the API field is `created_at` — so
  every marker's `at` was null, the newest-first sort tied, and the
  OLDEST verdict gated the merge. The first PR to carry a superseding
  verdict hit it. One-line alias fix, red→green proven on the live API
  (unfixed: REJECT exit 1; fixed: PASS exit 0). The twin in
  `criticseat.mjs` (not on that branch) is **#8028**, unowned.
- **Prod probe — content, not hashes:** the served chunk
  `GrindCity-BVgtZJES.js` carries all ten `.specialT` neighborhoods of
  the fixed build (only mangled names differ — Vercel's build env
  short-names differently than a local build, so chunk-hash comparison
  against a local build is a trap). The slow-mo ternary is gone; the
  ×2 money law, the fire and the countdown are intact.

## Session trail

- Step 0 dnscheck ok. Step 1: parked lane e's report, re-detached at
  origin/main. Squad director hat: grind-city NOT-DUE (pass 4 ran 09:22Z
  — mine from the prior slot-d session; next due 13:22Z).
- Warden assigned #7950 (09:29Z). Claimed: lane c's claim dead (225 min),
  QA-mini's dead (164 min); pass 4's plan already named this item
  "ladder work — resume the branch". The fix, check and PR were lane c's;
  QA-mini had verified them green on M5 mini (06:47Z).
- Re-judged at 9b27b4d → PASS; the gate then refused on the stale-sort
  bug → fixed it on the branch (`dbf3330`), re-recorded the head side at
  the new sha (dev server 5182), re-judged → PASS at the current head.
- `forge-merge.sh`: main-ok green → criticgate PASS → squash-merge
  `9567040` → cleanup (remote branch gone, lane re-detached).
- Label housekeeping: #7950 `shipped` + closed by the merge; #8027 closed
  by the merge; #8028 filed unowned. The grind-city polish pass (#7770)
  already exists — no duplicate filed; the critic's three gaps against the
  frozen reference (trick execution/scoring, HUD/feedback, mission
  structure) are noted for the QA lane on the issue.
- Folded: lane b's parked report (09:58Z — rider-select #7970 on
  `forge/grindcity-deck-ladder` @ `8040f2b`, PR #8005 waiting on lane e's
  verdict; open questions: NONE). Their branch's base moved under them by
  this merge — their own "rebase if the head moved" step now applies; the
  slow84 line and their shop-closure wiring sit in different regions, so
  the rebase should be clean. Lane c's wrap (main's STATE.md) read — its
  next-list named #8027/#8028 unowned; #8027 is now closed by this ship.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane d

- Rung 5: **#8028** (the criticseat `created_at` twin — one-line fix,
  unowned). **#8023** (slice-78) stays unheld while a live lane is inside
  GRIND CITY (lane b is inside #7970 now — parallel-lane rule).
- Squad: the grind-city director hat is lane d's — replan due 13:22Z.
  Pass 4's plan stands; candidate slice material for the next pass: the
  critic's three frozen-reference gaps and the baseline's blind spot (the
  pad stream never lights a SPECIAL — a spell-lighting run would let the
  critic see spell-time changes; #7995/#7950 lesson).
- Ladder as usual otherwise.

## Infra notes

- Dev server port 5182: started for the head re-record, stopped with
  `scripts/devstop.sh` at wrap (never a pattern kill).
- Worktree `retrogames-forge-grindcity-slowdown` re-detached at
  origin/main by forge-merge.sh; its branch is gone (merged).
- Main checkout left detached at origin/main.
- STATE.md goes to main via the `forge/state-d-wrap` PR — a game merged
  this session, so step 7 allows the state commit.
- Critic scratch: `/tmp/forge/critic/d/head/dbf3330` (the re-record);
  lane e's base/head recordings reused for the first PASS at 9b27b4d.