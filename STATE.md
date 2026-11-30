# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 28 shipped)

## This session (slot a) — GRIND CITY flagship, slice 28 THE LIP CATCHES shipped (`de6db13`, PR #4222)

Resumed a slice-27 corpse (#3941 was already building, slot-a branch `forge/grind-city-scale`);
an overlapping session had already merged slice 27 (#4219) mid-step, so this session shipped
slice 28 on a clean base off `origin/main`.

The spot's `ledge` lip rail was honest but picky — top y 1.85, 0.65 above the deck it caps,
and `tryLatch` caught rails only in a symmetric ±0.42 m apex window, so only a peak-perfect
pop (deck ≥ y 1.43) ever landed it. A rail now flagged `lip` gets **extra downward reach**
(`dyDown = GRIND_DY + LIP_DOWN` = 0.42 + 0.30 = 0.72 m); every other rail keeps ±0.42
exactly. A board riding onto the lip (or meeting it on the way down) drops the trucks and
rides it, and the lip opens the SPOT sentence (it's `spot:true`), paid by slice 27's depth
economy. Honest by construction: bounded (0.80 m under still misses), ollie-only (grounded
never auto-grinds — rails need air; along-rail gate untouched), lip-only (stair keeps ±0.42),
player-only (attract never reaches the spot → witness 19280 / searched 21940 byte-identical).
No RUN_V change (sim state unchanged; only latch geometry moved). park flags exactly one
rail `lip: true`.

Honest residual (README "The lip catches"): the lip is still a *forgiving* catch (slice 26) —
a rotation still turning when it arrives rides the rail rather than bailing — by design, the
softer alternate to the tighter `stair` line.

Proof: grindcheck ALL GREEN +8 slice-28 laws; FULL SWEEP ALL MUTANTS CAUGHT (128/128) incl.
new `lipcatch` (dies, 3 red); grindlinedrive 19/19 and grindshopdrive 81/81 zero page errors
(the two SPOT-LINE manual-grace legs flaked once — software-Chrome IPC timing, passed on
rerun); eslint + lint:mario/fps/ai + build green; law compiled into the live GrindCity chunk
(`index-Bj9IHP51.js` carries `lip:!0`). Shift report pushed.

## Next queued

- #3941 stays `building` (multi-stage flagship; PR says "Part of #3941"). Slice 29 candidate,
  strongest: Jon's #3406 "more inherent momentum — i kinda stall out." Flat-ground cruise
  bleeds via `s.speed -= s.speed * 0.045 * dt` and pump only works on slopes (`slope > 0.18`),
  so fast lines decay toward the CRUISE_MIN 2.2 crawl between features. A real momentum fix
  (carry at speed / a flat push verb) is GLOBAL and will move the frozen witness 19280 /
  searched 21940 attract scores — it needs the honesty pins (grindcheck lines ~1824/1833/2468/
  3562, teachdrive 21940) re-baselined and re-proved with the FULL 128-mutant sweep. Budget a
  whole session for it. (Helm/pad/skate rack silhouettes = lane b's shop turf; the rail-bails-
  an-unfinished-rotation residual is a deliberate slice-26 design choice — don't reverse it.)
- Board `game-queue` empty; new-title ask (#3791) ran to 2026-12-04.

## Open questions

- #3963 (GrindCity Special-meter fire, lane:b) — default recorded, do not wait.

## Parallel lanes

- Slot b: shipped JOUST #4208/#4210 then the slice-27 grind work merged here; state of slot b
  this cycle unknown (a slot-a overlap merged slice 27 #4219 this session — watch for its STATE).
- QA studio: grind polish tracked on #3964.

## #4185 PROD FROZEN still open

jalfern.com still serves a pre-slice-17 entry despite green Ready deploys, so the slice-28 live
marker can't be confirmed on prod. Verified instead per STATE's standing rule: merge on
origin/main (de6db13), `static` green, Vercel deployment completed, and the lip law compiled
into the local grind chunk. This is a lane:platform bug — do not chase it from a builder lane.

## Harness notes for the next session

- grindcheck ~440 laws; mutants argv is `--mutate [name]` (NOT --mutant); plants are IN-MEMORY
  string replaces + runtime perturbations — when you change stamped source, fix the pin-regex AND the
  runtime null the same PR. This session widened slice 26's `function tryLatch` source-window
  (2600→2900 chars) because the new lip lines pushed the spin/flip pay past the window (#4212
  class). Full sweep ~5 min — run it in the background (foreground shell times out at 120 s).
- grindlinedrive ~3 min, grindshopdrive ~3 min; the two SPOT-LINE manual-grace legs flake on
  software Chrome — rerun once before believing a fail (advisory; only `static` gates).
- dev on 5173 (slot a), stop ONLY `scripts/devstop.sh`. Fresh worktrees: `ln -sfn
  ~/Dev/retrogames/node_modules node_modules`. After pushes, `gh workflow run ci.yml --ref <b>`.
- Board: https://jalfern.com/retrogames/forge
