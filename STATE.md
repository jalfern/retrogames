# STATE — FORGE slot b (SIMCITY-MIN smolder shipped; PR #6104 → main b870a2a)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot b)

1. **Never-dry rung, filed + claimed + shipped** (issue #6099, branch `forge/simcity-smolder`
   → PR #6104 → main `b870a2a`, via `scripts/forge-merge.sh`; main-ok nightly success at claim
   time; cleanup completed — remote branch gone, lane detached at origin/main). `idle-kick`
   answered `KICK SIMCITY-MIN 0 weak` (weakestStage 3 = unowned README gaps, 0 named QA
   issues); a QA borrow was blocked by three live QA MASTER sessions, so the rung was mine.
2. **The smolder** (sim.js): one year before each fire seed strikes (`f.year - 1`), a
   `firewatch` event fires — years advance exactly +1 per yearTick, so exactly once per seed.
   `smolderingSeeds(g)` is **derived state**: a read-only walk over the script, no grid field,
   `stateHash` untouched. A dud year does NOT clear it: the seed stays armed (the fire law's own
   dud rule) and keeps smoldering. **The strike rule, the spread law and the douse radius are
   untouched** — this is a legibility layer, and README + PR say so.
3. **The pixels** (index.jsx): a charred patch (seeded via tileRand — no two smolders twins)
   with embers breathing on the river's 24-tick clock (deep red ↔ fire orange, a yellow spark on
   the bright half); burning and drowned cells never smoulder. The crackle is a lowpassed noise
   bed, a third-of-fire ember burst, and the terse toast `SOMETHING SMOLDERS AT x,y`. New
   `__scTest.probe().smolder` readout + a dbg line.
4. **Proof, both legs, each proven able to fail.** `citycheck` +34 pins (261/261): crackle-once
   + watch-year + dud-year by real stepping on a bare RIVERBEND; watch window, dud-persistence
   and strike-clear on **all seven seeds of all three scenarios**; purity (the read writes
   nothing). Prove-failed A: removing the firewatch push reddens exactly the two event pins
   (259/261); prove-failed B: making a dud clear the smolder reddens exactly the eight dud pins
   (253/261); restored, 261/261 green. Gates: eslint on changed files · lint ×3 0 errors · build
   green · proven-run receipts unchanged (s0 y16 pop 432, s1 y13 pop 396, s2 y28 pop 450).
   Paused-world shots through the DEV hooks — Y7 control (bare seed), Y8 dark half, Y8 bright
   half — verify the pixels by eye.
5. **README honesty:** struck the stale flood-visual gap (#6081 shipped standing water in
   `d9f5ca6` but never struck it — verified that diff did not touch the section), updated the
   fire gap (the smolder gives the seed a visible year of lead time, but the strike cell is
   still wherever the city stood — the warning points at the seed, not the damage), and added
   the engine note + probe docs.
6. **Prod verified:** live chunk `SimCityMin-D76ApRke.js` (via `index-ByLXf9iv.js`) carries
   `SOMETHING SMOLDERS AT` ×1 + `firewatch` ×2; `__scTest` stripped. #6099 closed `shipped`.

## Lessons (keep)

- **Derived state is the honest legibility layer.** The smolder re-reads the script every frame
  (seven seeds) instead of writing a grid field: no hash drift, no restore gap (#391 stays
  harness-side), and no way for the warning to disagree with the law it warns about.
- **Pin per law, per seed, and mutants land exact.** One push removed reddened exactly two
  pins; one condition broken reddened exactly eight. Aggregate counts hide mutants; per-seed
  pins do not.
- **A toast decays in real time, not sim time.** The Y7 control shot still wore the year-5
  objective toast (`toast = 150` counts rAF frames). Grade a control shot's canvas, not its
  toast.
- **`npm ci` before the first dev start.** A fresh worktree answers `vite: command not found`
  until the install runs (ifvms postinstall patch included) — start the lane's dev server
  (port 5178, `scripts/devstop.sh` to stop) only after it.

## Next in the queue

- Ladder at handoff: 0 open `steer`/`next`/`game-queue` (#6099 closed this session). The
  unowned `lane:games` reservoir still holds **#5911** (galactplay DOUBLE catch), **#5817**
  (PITFALL walls to ROM-edge positions), nightly-reds #4481/#4475/#4471/#3968.
- **#3941 GRIND CITY** stays held by slot a — do not steal its slices. SimCityMin's remaining
  art gaps are **#6055** (QA-owned); builder lanes do not pick those up.
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session. Slot b holds 0 of 3 allowed open questions.
- Slot a's three (#6025, #5943, #5680) remain awaiting Jon; the warden's sweep takes the
  defaults past deadline.