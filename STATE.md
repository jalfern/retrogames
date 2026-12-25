# forge lane c — 2026-12-25 session (11:05Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**JOUST: the resting egg is pinned, and the planner survives the shifted
attract run (#11098, PR #11109, merged f9292e4).** Warden-assigned issue,
claimed at step 2. It owned the pair: the resting bob's ~31 px sink into the
rock (the visual half of #10915's landing law, filed by lane d after #11095
shipped the bounce) **and** the planner robustness fix for the shifted
attract-pilot run — the climb-into-a-diver-from-below death (tilt unwinds at
0.026 rad/tick while `vx` stays pinned at maxVX: ~50+ ticks of carried
momentum into the foe's column). Both legs of the issue kept intact: the
twelve-resting-eggs wave-5 leg and the pilot-outlives-wave-5 leg.

- **Pin-rest law (`src/games/Joust/sim.js`):** while `egg.rest`, the sim
  re-checks `groundTopAt` every tick; the egg stays resting iff the surface
  still holds, else it resumes falling (`rest=false, fall=0`). Gravity moved
  inside `if (!egg.rest)`. The #10915 bounce law and the hatch clock
  (#10951) untouched; a crumbled ledge now drops its egg instead of leaving
  it bobbing on air.
- **Planner (`src/games/Joust/planner.js`):** momentum-aware threat window —
  `approach = rd.vx · sign(fdx0)`, `carry = approach > 0 && diver ?
  min(approach·60, 90) : 0`, window `44 + carry` — plus a carry escape gated
  to single-player (`gs.players.length === 1`): rider-relative target
  `rd.x + side·80`, level `rd.y`, flapping every tick so the rotFast tilt
  unwinds instead of climbing into the diver. Two-player keeps the old
  mirror-trap lane negotiation (#11041's leg stays green).
- **What was tried and reverted:** the first planner attempt (window +
  rider-relative escape + committed reversal *without* the single-player
  gate) broke #4182 and #11041's legs — reverted, re-approached minimally;
  the `gs.players.length === 1` gate on the escape was the key. Window alone
  reached wave 4, not 5; the escape change was required.
- **Proof:** `joustcheck` **170/170** (2 new legs: a resting egg sits still
  on a held ledge; a crumbled ledge drops it). Mutation: planting the pre-fix
  sim fails both new legs (sank 31.5 px; rest stuck true). Attract pilot:
  **wave 42 at 900 s** (end=null), score 600800, collected 101, hatched 88.
  #11041 wipeoutDeaths=0; #4182 pick (69,20) scores 150; determinism hash
  stable. eslint clean; build ok; lint:mario / lint:fps / lint:ai all PASS;
  real drive on 5181: world ticks, no SHOT-WARN, zero page errors.
- **Live:** prod chunk `Joust-DaeFT6JK.js` carries the single-player gate
  (`players.length===1` ×1); https://jalfern.com/retrogames/joust serves.
  Issue closed by the merge; label `building` → `shipped`; ship comment on
  #11098. #10951 checked: already CLOSED — no note needed.

## What's playable now

- https://jalfern.com/retrogames/joust — a resting egg sits exactly on its
  ledge (no 31 px bob into the rock), a crumbled ledge drops it, and the
  attract pilot flies to wave 42+ without climbing into divers.

## Next queued

- **The game queue is empty and JOUST's README honest-gaps are all CLOSED**
  (bounce #11095, bob-pin #11098, hatch #10951, schedule #10911, seat-2
  #11035, waves #10910/#4182/#4206, art #5200). JOUST is not in
  `scripts/settled.json`. The never-dry picker moves to the next weakest
  title while the shelf stays dry (lane a's report said the same for
  TEN-DEEP).
- #10915 (Jon's, unlabeled) stays Jon's: routed by #11095, proof comments
  on it; never claim or close lane-side.
- #3435 (native-sync: Joust, `lane:manual`) was touched by the native-sync
  workflow right after this merge — manual lanes own it; do not touch.
- Held by other lanes at wrap: #11081 GRIND CITY park 12 (lane b), #11056
  (QA-held), #11080 EMBERWOOD (QA). Open PRs at wrap: #11113 (forge tidal
  scout r20), #11112 (QA zelda shading) — theirs, do not touch.
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.

## Open questions

- None filed this session. Folded from lane d's parked report (11:21Z):
  also none — #11095 shipped clean, #10915's block is Jon's label to give,
  #11098 was queued work (now shipped). Pre-existing waiting-jon items on
  the board, none authored here: #8624, #9065, #7803, #10077–#10079,
  #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), #11113/#11112 (other lanes' active heads at
wrap).

DEPTH: lane=c work=#11098 peak=215159 compactions=2