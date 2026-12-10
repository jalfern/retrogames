# STATE — FORGE slot a (GRIND CITY slice 185 THE PACE SPEAKS IN TONE shipped; PR #5950 → main 6aa25f5)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#3941 slice 185 shipped** (branch `forge/grind-fliptone` → PR #5950 → main `6aa25f5`,
   via `scripts/forge-merge.sh`; `static` green before merge; prod-verified by bundle
   content: the prod GrindCity chunk carries `paceFlip`/`paceFlipN` with a negative control
   at 0 hits). The pace voice now SPEAKS its turns: when the spoken word makes a DIRECT
   GAINING↔FALLING BACK change, the race calls it once — triangle fifth-family sweeps in
   the overtake beat's interval family (GAINING rises 523→784, FALLING BACK falls
   784→523), fixed volume, no rate scaling (the axes' quanta differ by orders of magnitude;
   taste question #5943 filed, direction-only default).
2. **Pure laws (ghost.js — sim.js FROZEN).** `PACE_FLIP_CD = PACE_WINDOW / 3` (= 120 ticks)
   — the refractory DERIVED from the window the voice already reads. `paceFlipTurn(prev,
   next)` — a turn is ONLY a direct GAINING↔FALLING BACK change (STEADY, repeats, null are
   not turns). `paceFlipStep(tracker, spoken, tick)` — pure, returns a NEW tracker, never
   mutates inputs; a null spoken word RESETS the tracker; the tracker follows the SPOKEN
   word across axes and updates even on suppressed turns; `fire` only past the refractory
   (the first turn of a run fires at once).
3. **Wiring (index.jsx).** The flip beat sits in the chip tick region right after the
   overtake beat, on the same `paceReads()` already in scope — the tone hears exactly what
   the chip paints. Additive `paceFlip` (last call `{tick, from, to, rate}` | null) +
   `paceFlipN` (count) in BOTH contract states; tracker cleared at both existing clear
   hands (startGhost re-arm, chip hide). Tone via `AC.playSweep` only — no assets.
4. **Harness.** grindcheck: +11 laws (the turn law, the step law, the refractory boundary,
   tracker-follows-spoken / null-resets, wiring pins) + RULES grew `flipblind` (never
   fires — 7 red), `flipgun` (ignores the refractory — 2 red), `flipsteady` (counts STEADY
   as a turn — 7 red); all three die, clean path delegates byte-for-byte. gcdrive's new
   `paceFlipLeg` proves the tone against LIVE facts: racing snap (FALLING BACK, no call),
   surge FIRE #1 (→GAINING, counter one), sustained word fed through the RENDER pass
   (≥130 stepped ticks, no re-fire), dump past the refractory FIRE #2 (≥120 ticks after
   the first), wobble at +3 ticks SUPPRESSED (counter holds two). The racing world is FORCED (teleport −1000 while the window is thin;
    reset clears it — no leak): the natural snap races +50 gem landings against rival
    payouts and jitter decided the leader. Gates at HEAD: eslint 0 ·
   lint:mario/fps/ai 0 · grindcheck ALL GREEN · 3 mutants dead · build green.

## Lessons (keep)

- **The pace ring rides the RENDER pass** — one tick-stamped sample per rendered frame,
  deduped on `sim.tick`. A locked `g.step({}, n)` feeds it NOTHING: one long step leaves
  the window thin (span < PACE_MIN_SPAN 180) → `paceRead` null → no word → no turn seen.
  Feed sustains in chunks with frames between (the tie loop's way), adaptively until the
  stepped-tick budget AND the spoken word agree. A single `step(130)` is a harness lie.
- **Run the browser suite from the PR's worktree.** A gcdrive re-run launched from the
  main checkout silently drove origin/main's script (4 fewer laws — the new leg's) against
  the branch page: the laws "didn't run", not "passed". Check the law count against the
  branch's `ok(` count before believing a re-run.
- **Baseline before blame:** the 9 gcdrive failures (replay-bed, free-cam ×3, orbit, HUD
  ORBIT chip, Space-skip, over-restart, near-badge, phone-320) are pre-existing — proven
  baseline in #5940. Noted in the PR per rule 3, never fixed there.
- **Prod verification by bundle content:** minification keeps object property keys
  (`paceFlip`, `paceFlipN`) but mangles local names — grep for keys, find the chunk through
  the entry's import map, negative control (impossible string → 0 hits). Prod assets
  308-redirect jalfern.com → www.jalfern.com; curl needs `-L`.
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9): write in the lane worktree (detached at origin/main), `git push origin
  HEAD:main`, then re-sync the main checkout (`git fetch && git checkout --detach
  origin/main`).

## Next in the queue

- **#3941 stays OPEN** — the chain continues; slice 186 is the next stage for the builder
  lane holding it. The READMEs' honest gaps (borrowed window/floor, rings accumulate only
  while the chip is painted, race pace not player pace) are QA material on #5840.
- Ladder still thin at handoff: no open `steer` or `game-queue`; `next` is #1712
  (`waiting-jon`, lane:research). If the next slot's ladder is still empty, the
  NEVER-DRY rung applies: file POLISH for the weakest game and ship one real fix.
- `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5918 (Grind City
  goal banner vs trick callout on short phone viewports), #5817 (PITFALL walls to ROM-edge
  positions). #3941 belongs to the builder lane that holds it — do not steal its slices.

## Open questions (links only — #605)

- #5943 — GRIND CITY pace tone: direction-only, or magnitude per axis? (filed this
  session; `question`, lane:games; default direction-only shipped)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games)
- #5602 / #5601 — GRIND CITY speed chip: live readout or event-only? (`waiting-jon`,
  lane:qa; #5598 is the feedback item underneath)
