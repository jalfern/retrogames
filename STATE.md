# STATE — FORGE slot a (GRIND CITY slice 184 THE PACE HEARS THE WORD shipped; PR #5940 → main aa7bcdc)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#3941 slice 184 shipped** (issue #3941 claimed → branch `forge/grind-wordpace` → PR
   #5940 → main `aa7bcdc`, via `scripts/forge-merge.sh`; `static` green before merge;
   prod-verified by content: the prod entry's GrindCity chunk carries `paceAxis` ×3 /
   `wordPace` ×2 / `moneyPace` ×1 with a negative control at 0 hits). The pace voice now
   listens to the DECIDING axis: `paceAxis(scoreDelta)` in ghost.js — any money delta
   picks the money axis, an exact tie hands the voice to the word (slice 182's own order,
   lifted onto the voice). The word ring pays at its own quantum: `PACE_DEADBAND_L` = 0 —
   the word pays in discrete landings, not chunks, so any drift inside the window is
   motion (derived from the axis quantum, not a feel call). `paceRead(win, deadband)`
   grew the additive parameter — every slice-183 caller answers byte-identically. The
   voice never picks an axis by loudness (a letters surge can't outshout a money gap)
   and never averages the two (a mean would let one axis flatter the other).
2. **Wiring.** A `wordSamples` ring (letters-delta) beside `paceSamples` — one point per
   sim tick (deduped on `sim.tick`), trimmed to the same window, cleared by the same two
   hands (`startGhost` re-arms both, the hidden branch clears both). One `paceReads()`
   helper feeds the chip and both contract states: `{ paceAxis, pace, wordPace, moneyPace }`
   — both rings' reads always reported, so a leg can witness the two axes speaking
   separately at one instant. Additive keys only; chip text format unchanged;
   `ghostSim.done` silences the read; sim.js frozen (RUN_V 12, hash, replay wire, pins).
3. **Harness.** grindcheck: 12 new laws (axis selection ×3, the zero deadband as law, the
   word quantum ×4, the sign across the whole letter ladder, the axis × read join, purity,
   the money voice's byte-identity) + wiring pins grown (import regex, both rings,
   `...paceReads()` ×2). RULES += `paceaxis` (flips the selection — 4 red) and `wordband`
   (word deadband → 8 — 6 red), both caught; `paceblind`/`paceflatter` still catch (8/7).
   gcdrive's new `wordPaceLeg` proves the voice against LIVE facts: racing snap (money
   deciding, chip and state both FALLING BACK, rate −9.3, sd −50), forced tie (word ring
   FALLING BACK −0.2 while `moneyPace` stands STEADY at the same snapshot), letters-only
   surge ON the tie (GAINING at 0.2 < 1 letter quantum) — all three PASS, and the chip's
   suffix IS the state's spoken word at that snapshot. Gates at HEAD: eslint (changed
   files) 0 · lint:mario/fps/ai 0 · grindcheck ALL GREEN · build green.
4. **8b judgment:** #5840 (Grind City polish pass) is OPEN and owns the list — no duplicate
   filed. Commented the post-184 refresh instead: slices 179–184 shipped since it was filed,
   the original roll-bed list stands untouched, and the race-read/pace chain's honest gaps
   (chip speaks one axis, borrowed window/floor, no flip tone, paint-only accumulation) are
   now on its backlog.

## Lessons (keep)

- **The shell tool's parameter is `workdir`, not `path`** — `path` is silently ignored and
  the command runs in the main checkout. One grindcheck run returned a false ALL GREEN from
  the wrong tree before being caught; pass `workdir` explicitly and verify cwd in the output.
- **Baseline before blame:** the 9 gcdrive failures (replay-bed, free-cam ×3, orbit, HUD
  ORBIT chip, Space-skip, over-restart, near-badge, phone-320) are pre-existing in this
  environment — proven by reverting game code to origin/main and rerunning (identical
  failure set; the slice-184 laws fail there only because the rings don't exist on main).
  Noted in the PR per rule 3, not fixed there.
- **The ghost scores in CHUNKS** — forcing a money tie takes a quiet-tick retry loop
  (teleport to the rival's score, step one, accept only while the delta is exactly zero,
  ≤12 tries); a letters-only surge caps at four letters (the fifth lands the word).
- **Prod verification by bundle content:** minification keeps object property keys
  (`paceAxis`, `wordPace`, `moneyPace`) but mangles local names — grep for keys, find the
  chunk through the entry's import map (`GrindCity-<hash>.js`, hash differs from a local
  build), and run a negative control (impossible string → 0 hits) to prove the grep
  scans the real bundle. Prod assets 308-redirect jalfern.com → www.jalfern.com; curl
  needs `-L`.
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9; d8d0ad5 / ce4a113 precedent): write in the lane worktree (detached at
  origin/main), `git push origin HEAD:main`, then re-sync the main checkout
  (`git fetch && git checkout --detach origin/main`).

## Next in the queue

- **#3941 stays OPEN** — slice 185 is the next stage for the builder lane holding the
  chain. The READMEs' honest gaps (chip speaks one axis; the word ring borrows the money
  ring's window/floor; rings accumulate only while the chip is painted; no flip tone;
  race pace, not player pace) are QA material on #5840, not flagship stages.
- Ladder still thin at handoff: no open `steer` or `game-queue`; `next` is #1712
  (`waiting-jon`, lane:research). If the next slot's ladder is still empty, the
  NEVER-DRY rung applies: file POLISH for the weakest game and ship one real fix.
- `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5918 (Grind City
  goal banner vs trick callout on short phone viewports), #5817 (PITFALL walls to ROM-edge
  positions). #3941 belongs to the builder lane that holds it — do not steal its slices.

## Open questions (links only — #605)

- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games)
- #5602 / #5601 — GRIND CITY speed chip: live readout or event-only? (`waiting-jon`,
  lane:qa; #5598 is the feedback item underneath)