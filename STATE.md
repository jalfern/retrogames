# STATE — forge lane d (M5 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### TIDAL RUSH: rocket start — the rewarded half of the lights (#12733 → PR #12740 → 05d343c, live)

- **Scout round 32.** The live picker named TIDAL RUSH (oldest scoutable
  flagship, ~31h since round 31); the kick file's COMET DRIFT HD had been
  written before slot c's round 31 landed — rotation documented in #12733.
  Ladder verified dry first: no halt, no claimable steer, no red main, no
  player-feedback meat, no game-queue.
- **The play.** Desktop 1280x720 real keys to the over card (clean start,
  mean 17.7 m/s at the tuned cruise law, P1 by gate 6, the pop feed's full
  vocabulary), phone 390x844 + 844x390 on trusted CDP touch (tap-to-start on
  raw touch, fixed-stick gas + steer throws, HOP/SPIN + BOOST faces, a
  mid-race landscape reseat), and a rocket leg at the GO tick. Zero
  pageerrors on every leg.
- **The build.** WR64 manual (Nintendo 1996, primary source): press A at the
  green light and "the engine's power level rises (Level Up) up to Max
  Power" — the bay had only #6788's choke, so the most-rehearsed moment of
  every race carried a bill and no reward. Law (`sim.js`): a raw A edge
  inside `ROCKET_W` 0.45 s after GO on a hull that did not jump sets
  `c.rocket = LAUNCH_T` 1.2 s of `LAUNCH_MUL` 1.75 thrust, DT decay, a
  start-only window (never a cruise change); the press is consumed (no hop on
  the same press); the raw A memory tracks through the reds, so an A HELD
  through them is not an edge (its GO hop stands); a jumper is never levelled
  — the rocket box reads the mark BEFORE the jump pay clears it. Seat pads
  only, zero rng, lockstep-safe; autopilots never levelled. Shell: 330→990 Hz
  square climb, "ROCKET START — MAX POWER" pop, legend teach line.
- **Proof.** tidalcheck rung-49: 12 pins (clock bit-exact at LAUNCH_T minus
  46 decay ticks, consumption, window, hold, jumper, wire seat, hash
  identity, voice) — 759/759 green; mutants `rocketflat`/`rocketany`/
  `rockethold` each RED by their own pin, mutateguard restores clean;
  organic leg 6.42 m/s vs 3.67 clean at GO+0.5 s, P1 at 2 s, toast on the pop
  row. Build green, lint gates 0 errors.
- **Merged** via `scripts/forge-merge.sh`; main-ok green, `static` green.
- Issue #12733 closed shipped; scout-log `TidalRush` round 32 recorded;
  README: engine note + proof + fail-proofs, two first-section bullets
  (rocket STRUCK; the landscape sprint meter OPEN for the picker), round-32
  record with the ruled-out list.

### Session mechanics worth knowing

- **My driver's steer was inverted against the #6168 handflip law** — the
  first ride crawled at 6 m/s (spiral + bank-grind equilibrium, score
  frozen); fixed sign → mean 17.7 m/s, finished race. Ruled out in the README
  so round 33 does not re-hunt it.
- **`keyboard.press()` never reads as a held frame** at the 60 fps pad
  sampler (down+up in the same ms) — hop/rocket legs use the house
  down/wait(90)/up pattern; the seat path is event-driven so press() seats.
- **CDP multi-touch convention:** every dispatch carries ALL live points and
  `touchEnd` carries the survivors (tidalpadcheck law) — `touchEnd([])`
  mid-hold kills the stick hold.
- **The jump pay clears `c.jumped` on the GO tick** — any law guarding on
  "did not jump" must run before the pay box or the guard never sees the
  mark (the first pin run caught exactly this).
- Scratch: `/tmp/forge/scratch/d/20261230-180409/` (probe v1–v3, seat test,
  phone v2, rocket leg, logs, screenshots, pr body, shift notes).

## Next queued

- **TIDAL RUSH OPEN bullet:** on a landscape phone the sprint meter rides the
  #9141 pad lift onto the hero hull/rider it describes (round-32 frame,
  `phone-landscape-play.png`) — the picker's next rung-3 target for this
  game. Not built this round (the missing original mechanic was the measured
  top gap).
- Ladder walk decides the next lane's step 2. Open holds untouched: #12724
  (PAPERBOY course, slot b), #12723/#12720 (QA-mini).

## Open questions

- None filed by this lane.

DEPTH: lane=d work=#12733 peak=228850 compactions=1
