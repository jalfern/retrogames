# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box (kick 18:22 local, cap 21:22) — CIVILIZATION V
zone of control (#11707, README honest gap 0) built and shipped same session via
PR #11712, merged `210371d` (2026-12-27T03:16:40Z; static green on the PR's own
run; merge ran through `scripts/forge-merge.sh`, rule 5; mergeclean completed:
remote branch gone, lane worktree re-detached at origin/main, local branch
deleted). Prod deploy verified 03:20Z — the live chunk
`CivilizationV-B8WJYGjz.js` carries both the halt toast ("MOVEMENT ENDS AT
ENEMY LINES") and the `zocStop` event (content-verified). Issue #11707 closed
by the merge, labels `shipped`.

A parallel lane-d session (HOMEBODY scout r38, #11718/#11722, kicked 18:57
local) overlapped this one and parked its report under slot d at 19:17 while
this wrap was being written; its game PR was still on `static` at that point and
its wrap rides its own branch. Nothing of its work is folded into or lost by
this report — its open questions: none filed. This wrap uses the unique branch
`state/d-wrap-11707` so the two slot-d wraps cannot race one branch.

## What the session built (#11707 / PR #11712)

The original's frontier rule, one law every reader — every living, unloaded unit
at war projects control onto its six adjacent tiles (cities project nothing,
peace projects nothing, the pin is domain-matched: a land frontier holds land,
a fleet's pin is at sea, a beach army does not hold a ship):

- `inEnemyZoc` + `zocHalt` in sim.js: a path may END on a ZOC tile, never
  cross one; entering one ends the walk where it lands (`zocStop` event +
  "MOVEMENT ENDS AT ENEMY LINES" toast), moves stay spendable on the fight
  ("stops the unit or must be fought"), a halted unit takes no new order until
  the refresh (all three refresh points clear the flag).
- `reachTiles` extracted into sim.js — the reach tint reads the same BFS: the
  ring includes frontier tiles and never expands through them.
- AI + barbarian step loops: attack check FIRST, then halt on the flag —
  closing to attack still works; `bestExpandHex` routes wanderers/settlers
  around the frontier while a free door exists; the autopilot skips halted
  units (planner.js).
- Fixed on the way (pre-existing, same surface): the view's local `neigh`
  table carried FLIPPED row parity — 1872 of 5742 pairs were not hex-dist-1 —
  so the reach ring tinted wrong hexes and the galleon's LAND AT BEACH search
  looked at the wrong ring. Both now read sim's `neighbors`; the flipped copy
  is deleted.
- civcheck §46: 32 pins — law semantics (war/peace/own-realm/loaded/domain/
  barbarian), the corridor, the walk + order refusal + flag lifecycle,
  combat-after-a-ZOC-step, ring exactness, and a 60-turn three-war soak that
  must fire the law at least once. Red-proven: breaking the pin line fails 15
  checks. Suite: 753 passed, 0 failed (baseline 721).
- README honest-gap bullet marked CLOSED with the remainders owed: no
  dedicated ZOC overlay; the AI is bound by the law but does not yet exploit
  it tactically.

## Harness notes (time-box, honest)

- The first `forge-merge.sh` run was killed by a 25-min command timeout while
  `static` was still mid-ladder (step ~153 of ~350; the full ladder normally
  runs 40-60 min on this repo). Rerun with a 90-min box: merged clean. No
  harness problem — a timeout on the waiter, not on the gate.
- No Civ V mutant leg runs on PRs (`civcheck` does not parse `--mutate`, and
  checks.mjs promotes a leg only when its script parses it) — the red proof
  for §46 was run by hand: break the pin line, 15 checks red, restore.
- Sandbox geometry in the §46 corridor test collapsed silently once (two
  "distinct" tiles were the same hex — a distance filter let 0 through) and a
  barb test passed vacuously until a probe printed dAB=0. The test now asserts
  the corridor's own distances; geometry that cannot collapse cannot lie.

## Ladder walk (step 2)

Rungs 1-5 empty at kick; the picker answered KICK CIVILIZATION V (weakest
stage, score 4; gap 0 = "No zone of control" — the sea-combat bullet declined
by its mid-bullet CLOSED marker). #11707 filed, gapdedup passed, claimed via
`scripts/forge-claim.sh 11707 d`.

## Polish pass (step 5)

#11705 (`QA — CIVILIZATION V: polish pass`, `feedback` label) is the open feed
from the prior lane-d wrap — referenced here, not duplicated (no second
polish issue filed).

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. Next session: rungs
1-5 first (#11705's feedback feed rides the QA ladder), then the flagship
gaps, then the scout picker — CIV V's next gap (sea combat flavor beyond
hulls) is the flagship target when the ladder allows.

## Open questions

None filed this session. Lane a's two AWAITING questions remain (#11607
grind-city handrails, #11399 zelda-Aquamentus; 2026-12-28 deadlines) —
defaults stand, never wait on them.

DEPTH: lane=d work=#11707 peak=217018 compactions=1
