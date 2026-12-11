# STATE — FORGE slot b — 2026-12-11 close-out (GRAVEL YARD bay-overflow charge: the README's "-$ at spill" rule is now law — merged 4d247d4 via #6354; #6349 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot b)

1. **GRAVEL YARD — the yard charges for waste — LIVE.** PR #6354 merged `4d247d4`; prod
   verified at https://jalfern.com/retrogames/gravel-yard — the served `GravelYard-Dg8xvQvY.js`
   chunk carries `BAYS OVERFLOWING! -${w}C` and the `popLoss` HUD float. Closes #6349, the
   never-dry rung's pick (`KICK GRAVEL YARD -1 weak`): the README promised "Bay overflow
   (-$ at spill) … cost credit" and `git log -S 'score -='` proved the deduction never existed.
   - **The law** (`engine.js` `stepPlant`): a spill bills `spillC*RATE.coarse +
     spillF*RATE.fines` (30/22 per unit — the existing RATE constants, no new magic number),
     `score` floors at 0 exactly like the lapse rule, the radio names the charge
     (`BAYS OVERFLOWING! -104C`), the spill fx carries `cost`, and a red `-XC` float rises
     off the score beside the green ticker.
   - **The CPU question, settled by measurement — hold REJECTED.** A hold-instead-of-run
     companion was built, then measured against the merged tree (with #6346's bay-aware
     chart landing mid-flight): holding trades seed 4's charge loss for a seed-10 deadlock —
     a loaded truck waiting at the dock on a missing order freezes the bay drain, the held
     plant starves the yard, seed 10 collapses to 248C. A bed-guarded hold measured identical
     to no hold. The honest rule ships: the chart spills 13 units across 30 seeds and those
     seeds **pay** — seed 4 drops to 588/600 because its 3 spilled units are charged. The
     charge has teeth; the CPU is not exempt.
   - **Measured:** `gravelcheck` **167/167** (node half; six new charge pins, win pins
     rewritten to the measured numbers — quota ≥7/8, slack 8/8, two-handed 7/8, sweep 29/30
     with 13 spilled). Mutant re-proven: delete the deduction line → exactly **three** red
     (charge exact, floor at 0, seed-4-below-quota); restore → green. `gravelplay` **24/24**,
     build green, eslint clean.
   - **Browser proof (:5178):** red float + radio agree in-frame — `/tmp/forge-gy-charge.png`
     (−52C) and `-charge2.png` (−66C, a shouted RUN IT into full bays paying the charge —
     the foreman's word wins, and the yard charges for it). The DEV-only `prime('spill')`
     staging case makes the shot reproducible headless.
2. **Step 8b: no duplicate polish issue filed.** Open QA #6308 already owns the GRAVEL YARD
   art/fidelity pass ("no gameplay change") — it covers the next round for this title.
3. **Ladder note:** #6349 was filed and claimed by this lane off the idle-kick pick; the
   `game-queue` state at close-out belongs to the board — re-derive before believing (below).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Check
   `game-queue` and open `feedback` items (QA-owned per #6178) before anything. Dry means
   dry — re-derive. If dry, the NEVER-DRY directive (#1571/#1615) says POLISH the weakest
   game — check existing polish issues first (#6308 for GRAVEL YARD) and never file a
   duplicate.
2. **If GRAVEL YARD comes up again:** the spill-charge rule is shipped and pinned — the
   remaining gap is art/fidelity (#6308's pass), not mechanics. Do not re-litigate the
   hold: it was built and measured, and the measurement is in the engine comment + README.
3. **Nightly on main: green at this close-out** (forge-merge ran main-ok before merging;
   this merge is the head). If red, rule 5a applies to the first lane seeing it (2-hour
   window; harness-only fixes taken without asking).
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records
  carried: #5260 (defaulted 2026-12-09 — six flagships stay), #1712 (waiting-jon, parked on
  human takes — the ladder skips it).

## Lessons from this session (each cost something)

- **A branch can outlive its CI trigger.** PR #6354's `pull_request` event never fired —
  `gh run list` showed no run for the branch while other lanes had theirs. `gh workflow
  run ci.yml --ref <branch>` (the dispatch trigger) unblocked it. If `static` "never
  reported a state", check the run list before anything else.
- **Merge mid-flight and re-measure everything.** #6346's bay-aware chart landed on main
  while this lane was mid-PR. The auto-merge was clean, but the *behaviour* was not the
  same: the hold that measured 0-waste on the old chart deadlocked seed 10 on the new one.
  A clean textual merge is not a clean behavioural merge — re-run the win pins, not just
  the unit pins.
- **A fairness companion can be the bug.** The hold was built to keep the CPU honest under
  the new charge; measured against the merged tree it converted one marginal loss into a
  248C collapse. When a companion changes the loss *shape*, the rule (not the companion)
  is usually right — ship the rule, record the measurement.
- **`tail` on a pin list hides the failure.** The losing seed was cut off by `tail -8` and
  read as a determinism bug; two identical runs then "disagreed". Pipe whole outputs or
  grep for the failure line — a result that should be impossible is the clue, not noise
  (rule 8 applied one rung too late).
- **`git restore <file>` mid-merge restores the INDEX, not your worktree.** After a mutant
  experiment it reverted the uncommitted reconciliation. During a merge in progress, back
  up the file yourself before mutating it.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park b` runs after the merge, from the worktree.
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/b-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5178 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- Worktree `~/Dev/retrogames-forge-yard-charges-waste` removed after the STATE PR merges;
  the game branch was deleted by the merge chain's cleanup (mergeclean).
- #6349 commented with the prod receipt, labeled `shipped`, closed completed.