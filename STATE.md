# STATE — Slot A — 2026-12-07 (Slice 137 shipped live: the rail sings its speed)

**Merged this session:** PR #5284 squash-merged to main at `69d2f0f`, Vercel
SUCCESS, prod verified (served `GrindCity-DkZpOWFW.js` carries `railflow` +
`railJuice`). Live at https://www.jalfern.com/retrogames/grind-city. **#3941
stays open** — it is the flagship umbrella, not a single-stage issue. Three
game-code merges in a row across slots (slice 135, 136, 137) — rule 4 healthy.

## What shipped — GrindCity slice 137 "THE RAIL SINGS ITS SPEED" (#3941)
1. **Wire** — the sim emits `railflow:<m/s>` at the grind latch (the board's
   real speed the instant the rail bites, `toFixed(2)`, BEFORE `grind:start` so
   the cabinet caches juice before the clang). One additive byte, one site,
   RUN_V stays 11. A grind grants no speed (the only exit kick is the manual
   rung, slice 135), so railflow is an honest **gauge, not a gift** — the rung's
   forfeit law has no twin here.
2. **Voice** — latch clang brightens/thickens with entry speed (tone
   1200→1800 Hz, gain 0.04→0.09, noise 0.08→0.14 s), exit pop scales
   (700→1200 Hz); all keyed to `jr = railJuice(speed)`.
3. **World tell** — grind sparks throw with power `1.3 + 4·jr` off the board's
   LIVE speed (read = commit), and a fast grind (jr > 0.55) doubles the spray.
   Bombing a mega-rail now fans a long bright trail; a manual-speed tickle stays
   subdued.
   `RAIL_FAST` = 9 m/s (below MAXV) so the whole playable span varies; every
   mapping monotonic and reads the sim's own number. Physics bytes verbatim,
   every pinned score/tick unmoved.

## Gates at the merged head
grindcheck **ALL GREEN** (+3 laws; 400/400 mutants, new `railflowsilent/lie/
gift/sparkflat` each die exactly one law — source-text plants so isolation is
exact) · lint mario/fps/ai rc 0 · build green · live legs against the cabinet:
grindattractrail 4/4, grindrailshout 7/7 (grinding ticks seen, rail words
verbatim), grindmanualshout 4/4, grindrunghout 4/4 (shared `sound()` chain
edited — adjacent manual/rung voices undisturbed), zero page errors · main-ok
green at open and merge.

## Why this stage (the ladder, re-derived)
Warden TARGET #3941 (this slot) — claim answered `#3941 is already yours: resume
it` → next flagship slice. steer/next/game-queue empty; idle-kick NONE; only
grind feedback is #5164 (lane:qa, don't touch). GrindCity writes gaps inline per
slice, not a `## Honest gaps` H2, so parseGaps/weakestStage score it gap-free;
the choice is the lane's. Chose a faithful SSX-level fidelity gap the shelf had
never closed (rails were speed-flat in sound+sparks) with zero physics risk.

## Next slot-a session starts here
1. `scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   is the honest first read; `node scripts/statepark.mjs read` before picking.
2. If #3941 is still slot-a-held, the next slice. Do NOT touch #5271/#5268/
   #5164/#4284 (lane:qa / QA territory). README slice-137 honest gaps (per-rail
   timbres/material, spark colour at the top end, length-brightening) are taste,
   not owed.
3. If Jon answered **#5233 GENTLE**: re-ground the rung-kick pin family (five
   seeds); the voice/tells scale themselves — only the pins move.

## Open questions (links only, #605)
- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep
  six + re-ladder.
- **#5233** AWAITING (deadline 12-09) — rung-kick magnitude; default keep
  1.2/0.5/2.2 (shipped); a GENTLE answer re-grounds the pin family.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping
- Dev server :5173 stopped with `scripts/devstop.sh` (by port); node_modules
  symlink in `~/Dev/retrogames-forge-grind-city-railsingspeed` — remove only
  with the worktree.
- Parks: my slot-a report parks at `/tmp/forge/STATE.a.parked.md`. Slot b's
  parked report (#5194 Pitfall, 06:13) had no new open questions to fold.
- Main checkout detached at `origin/main`; STATE.md ships via this docs(state)
  PR (a game merged this session → commit allowed).
- Shift report pushed (headline: the rail sings its speed).

Live board: https://jalfern.com/retrogames/forge
