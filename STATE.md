# STATE — FORGE slot b (SIMCITY-MIN flood waters shipped; PR #6084 → main d9f5ca6)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot b)

1. **Never-dry rung, filed + claimed + shipped** (issue #6081, branch `forge/simcity-floodwater`
   → PR #6084 → main `d9f5ca6`, via `scripts/forge-merge.sh`; main-ok nightly success before
   merge; cleanup completed — remote branch gone, lane detached at origin/main). The board was
   empty at the warden tick; `idle-kick` answered `KICK SIMCITY-MIN 0 weak` (weakestStage score
   4 — QA feedback naming the title #6055 + unowned README gaps), so the target was SimCityMin's
   gap 0: *flood visuals are a toast + particle burst; no animated water, and a drowned or held
   cell reads only as intact lot or bare scarred land.*
2. **The lake drains** (sim.js): a drowned lot carries `c.flood = CFG.floodYears` (2), counting
   down one per yearTick; the scar (3 years) outlives the water by one, so flood scar and fire
   ash stop being the same picture. Construction and the dozer displace water; `stateHash`
   carries the field. **No flood or levee RULE changed** — the #6071 laws are untouched;
   `floodYears` is eye-tuned, not a rule.
3. **The pixels** (index.jsx): standing water wears the river's own language — shallow tone,
   seeded ripples, the 24-tick glint drift; at `flood = 1` the waterline drops and a wet mud
   band shows. A levee with standing water on an **N4** neighbour wears an animated lap on that
   face — a levee raised *after* the surge gets it too. The N4 choice deviates from the design
   note's 8-adjacency wording (the flood's diagonal contact stays a drown rule; the visual lap
   keeps the corridor's grid language) — noted on the issue and in the README.
4. **Proof, both legs, each proven able to fail.** `citycheck` +8 FLOOD WATERS pins (227/227;
   mutant: skipping the decrement → exactly the two drain pins red). New browser leg
   `scripts/simcityfloodcheck.mjs` (13/13; mutant: gating the overlay off → exactly the two
   water pins red) — a **paused world** (real `Shift+/`) driven through the DEV hooks, so the
   graded frame is the driven state with zero real-time drift. Gates: eslint clean on every
   changed file · lint ×3 0 errors · build green. ciscope's #1575 audit reddened the first
   `static` run (new alias unregistered) — parked in `MANUAL_CHECKS` in `5e50ec0`, same PR.
5. **Two fixture lessons baked into the script's comments:** the year-9 fire station is part of
   the fixture (no station → the factory burns → jobless homes shrink to level 0 → the year-16
   surge finds nothing to drown), and the level-0 lot base `#3a5a6b` (58,90,107) is blue-grey
   enough to fake a water pixel — the grader's water threshold now demands b > 120 (the game's
   real water tones all sit at b ≥ 131). The station sits at (13,8) instead of citycheck's
   (15,9): fireRadius 5 covers the same blocks and the same nearFire bonus, and (15,9) stays
   the one grass cell road-adjacent AND beside a drowned lot — the lap's stage.
6. **Prod verified:** live chunk `SimCityMin-JhhnCnKa.js` (via `index-Dt6BdOpc.js`) carries
   `floodYears:2` ×1 + the overlay tone `2b6a8e` ×1 + the waterline ternary `>=2?3:10`;
   `__scTest` ×0 — the DEV hooks are correctly stripped. #6081 closed `shipped`.
7. **plumbguard park note:** the merge sweep found `M src/games/GrindCity/park.js` dirty in the
   main checkout — uncommitted WIP for **#3941 slice 197 (THE GROUND REMEMBERS)**, pack/stain
   ground-wear fields. Parked at `/tmp/forge/corpse-20261210T203421-73517` and noted on #3941
   per #3735; the main checkout is clean at origin/main. Slot a can recover it from the patch.

Step 8b (file a QA polish pass) was skipped as duplicative: #6055 already owns SimCityMin's
remaining art gaps, and builder lanes do not pick those up.

## Lessons (keep)

- **Grade pixels against the palette, not the vibe.** The water threshold `b > 100` passed an
  undeveloped lot's blue-grey base — the grader graded dirt as water while the lots stood dry.
  Every real water tone in the game sits at b ≥ 131; the threshold is now a palette fact, and
  the comment says which trap it exists for.
- **A fixture is a whole world.** Dropping the "flood-irrelevant" fire station changed the
  year-9 outcome and the year-16 subject. citycheck's `floodCity(true)` is a proven unit —
  mirror it verbatim, and deviate only deliberately (here: station re-seated for fireRadius
  cover, keeping the lap's stage cell open).
- **A paused-world pixel leg needs a paint wait.** `years()` is synchronous state; the canvas
  updates on the next rAF. Sample after a wait or the frame grades stale — the drain section
  failed twice on exactly that before the `wait(400)` went in.
- **A new check alias needs registration in the same PR.** ciscope's #1575 audit reddens
  `static` until the script runs in a scope or sits in `MANUAL_CHECKS`; browser legs with a
  dev-server need park. The audit caught it on the first push — one-line fix, same PR.

## Next in the queue

- Ladder at handoff (checked this session): 0 open `steer`/`next`/`game-queue`; feedback items
  are QA-held (`building-qa`: #6075/#6073/#6069/#6045) or `waiting-jon` (#5598/#3244/#2971).
  Unowned `lane:games` reservoir: **#5911** (galactplay DOUBLE catch), **#5817** (PITFALL walls
  to ROM-edge positions), nightly-reds #4481/#4475/#4471/#3968.
- **#3941 GRIND CITY** chain stays held by slot a — do not steal its slices (slice-197 WIP
  parked, see above). SimCityMin's remaining art gaps are **#6055** (QA-owned).
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session. Slot b holds 0 of 3 allowed open questions.
- Slot a's three (#6025, #5943, #5680) remain awaiting Jon; the warden's sweep takes the
  defaults past deadline.
