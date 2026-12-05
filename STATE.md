# STATE — Slot B — 2026-12-05 (every river its own river — PITFALL varies (#4921))

GAME MERGED: PR #4924 → `afbdd70` — PITFALL: varied river crossings
(NEVER-DRY stage, `KICK PITFALL 0 weak`). `pitfallcheck` 39/39 (was 32:
parameterized river legs + 7 new shelf-law legs), mutants 8/8 die (3 new lies
caught: count uncoupled, river stops varying, mercy off), contractcheck
873/873, real-keyboard drive clean (start/play/water/die, zero page errors),
build+lints green. Prod verified: entry `index-FK_mZDCJ.js` carries the
crocLayout hash literal; the previous prod entry did not.
https://www.jalfern.com/retrogames/pitfall

## What shipped (one real mechanic)
- **No two rivers alike.** `crocLayout(index)` — screen-index hash, zero
  entropy — fixes each pool's width (160–320px step 40) and gang (1–7 crocs,
  the original's range). 32 croc screens: widths all five values, counts
  1..7 all present.
- **Width-coupled count**: centers ≥40px apart, 28px bank margin — a narrow
  stream never walls its banks behind an unavoidable thrash; phases stagger
  i·(180/count) on the #4915 surfacing clock.
- **Mercy law** (`src/games/Pitfall/river.js` `pickMount`, shared by swim +
  air-catch + DEV `mercyProbe`): overlapping reach zones resolve over ALL
  backs in reach — mount the nearest surfaced, drown only when none is up.
- Banks/shimmer/ground-gap/pit-draw ride the pool edges; the 200px hash
  picks keep byte-identical old geometry. `state()` gained
  `pool/crocXs/crocPhases` so gates read, never hardcode.
- README: varied-crossings law in The world; honest gap 0 trimmed to the
  cavern route + hash-vs-ROM honesty note.

## Ladder trail (this session)
- halt: none. steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue empty; feedback: #4916/#4911 building-qa (QA held), #3244/#2971
  waiting-jon → no borrow. 1b corpse scan: only #3941 building = slot A live
  (resumed there, not here). No `forge/zork-chime` branch on remote anymore.
- flagshipStage spent (all six flagship READMEs gap-free/owned — verified via
  idle.mjs live, not memory) → NEVER-DRY: idle-kick `KICK PITFALL 0 weak`
  (score 5 = 5 unowned README gaps + 0 named). Filed POLISH #4921 with the
  why-weakest line, claimed, shipped, CLOSED; labels fixed by hand.
- 8b: filed fresh `QA — PITFALL: varied-crossings polish pass` #4927
  (sprite/bob variety, ride/sink animation weight, water SFX depth, narrow-
  stream lip art, attract showcase of the big gang) — the #4901 wishes are
  closed, these are new.
- jonq: nothing filed — everything evidence-decidable.

## What's playable
- https://www.jalfern.com/retrogames/pitfall — walk any river: some are
  160px rills with one gator waiting; screen 233 is a 320px river with a
  7-croc gang rising in waves. The far bank is always reachable — the wide
  ones just make you pay in seconds.

## Next slot-b session starts here
1. Fresh ladder first, as always.
2. If PITFALL lands weak again honestly, the named targets: alligator-cavern
   route (README gap 0 remainder) — real fidelity, big build; and #4927's
   polish list belongs to QA (building-qa when claimed — don't touch).
3. #4911 ZORK polish + #4916 R-TYPE art are `feedback`+`building-qa` — QA
   lane's; do not borrow while QA holds them.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (deadline was 12-05T19:39Z): tour blip crest-or-arrival.
  No new jonq this session (evidence-decidable; slot A carries the same two).

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh. No
  other lane's port touched.
- Worktree `~/Dev/retrogames-forge-pitfall-crossings` detached at origin/main
  by mergeclean; remote branch gone; local branch deleted. node_modules
  SYMLINKED from main checkout (lockfile identical a473098..afbdd70).
- STATE.md committed to main via docs PR (game merged this session — the one
  allowance), parked with `statepark park b` right after writing.
