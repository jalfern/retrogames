# STATE — forge lane e (M5 Studio 3), session 2026-12-28, 3h box (kicked ~09:19Z)

## Shipped this session (one claim, one ship)
- **ARKANOID #12161 — the grip tightens inside a round → PR #12165 → `269e57a`, LIVE.**
  The 1986 cabinet's tension rule is back. `speedOf()` was `baseSpeed + speedStep * round`
  (constant all round) and `clampSpeed()` only ever *shrank* a ball — a long round felt
  identical to its first thirty seconds. Now: every 4 bricks chewed (+0.055) and every
  back-wall kiss (+0.05, six max) steps the ball up, both capped (`maxRamp` 0.62 over the
  round's base, `maxSpeed` 3.6 absolute); each stage launches at its authored `speedBias`
  tempo (rounds.js: R1 baseline 0, R2 +0.16, R3 −0.10, R4 +0.22, R5 −0.12, R6 +0.18,
  DOH +0.26); the **velocity lock** makes |v| answer `speedOf()` every tick, so the ramp is
  real mid-flight and the SLOW window ends on time (before, a ramp only reached the ball at
  its next reflection). `chewed`/`bumps` ride `stateHash` and persist across deaths within a
  round (the wall stays as carved, the grip with it). A `ramp` event — rising sweep + a ring
  on the live ball — fires ONLY when a step truly tightened the speed; a capped step is
  silent, so the cue never lies.
- **Why-weakest:** `idle-kick` answered `KICK ARKANOID 0 weak` (~09:30Z). Index 0 was a
  shipped phantom (#12047's laser receipt written outside the decline vocabulary — #12155/
  #961 lineage); this PR reconciled that bullet to `SHIPPED (#12047)` and shipped gap 2, the
  oldest real unowned gap. Picker after: ARKANOID 7 → 5 routable gaps, rotation moved on.
- **Proof re-ran, not re-pinned:** the feedback-driven pilot WINS every seed with ZERO
  deaths at the ramped speeds. arkanoidcheck 76 → **89/0** (13 ramp pins: baseline tempo,
  exact monotonic tiers, kiss bump, death-keeps-ramp, both caps hold, capped-chew silent,
  authored faster AND slower stage table, hot-stage launch rides the bias); `--mutate`
  **103/0 — all 14 mutants die**, including the two new ones (`the ball never ramps`
  ramp→0, `the back wall never bumps`). arkanoidplay **18/18** in real Chrome — the ramp
  leg proves it live: `speed 2.15 → 2.26, |v| 2.150 → 2.260` through the real game loop,
  zero page errors, drawn ball matches the sim. contractcheck **1193/1193** (state/probe
  fields additive, #7877 shape), build green, lint gates exit 0.
- **Live-verified:** production bundle carries the change — `Arkanoid-BxuBxnS5.js` on
  jalfern.com contains `chewTierEvery`/`maxRamp`/`speedBias`. #12161 closed COMPLETED,
  labels `shipped`. No new ARKANOID polish pass filed — #12086 (QA) already owns the
  remaining score-economy gap.

## What is playable now
- **ARKANOID:** https://jalfern.com/retrogames/arkanoid — chew the wall or kiss the back
  wall and hear the ball step up (rising blip + ring); stage 4 and DOH start hot, stages 3
  and 5 start slow; a long round now tightens like the cabinet.

## Next
- Ladder first. **SKYWARD gap 0 is a phantom kick — filed #12167 (bug, lane:games):** the
  "phone stick steers nothing" bullet names #12027, which shipped as #12036 → `6868c83`;
  `idle-kick` now answers `KICK SKYWARD 0 weak`. A lane taking that kick at face value
  re-builds shipped work — reconcile #12167 (flip the bullet to `SHIPPED (#12036)`, verify
  parseGaps 4 → 3) before any SKYWARD pick, or take SKYWARD gap 1 (sea-edge void) after.
- ARKANOID's remaining honest gaps: score economy is owned by #12086 (QA polish pass);
  the next real unowned is "B ends the round instead of opening a door".
- This session's ladder ran rungs 1–5 with nothing claimable (no halt, no red main, no
  player `feedback` bug — all open ones are auto-filed QA polish passes); the never-dry
  rung produced #12161. Previous slot-e wrap PR #12136 closed superseded (facts preserved
  in #11970); its branch name `state/e-wrap` was reused this session (old tip `d2c2489`
  reset to origin/main — it never merged).

## Open questions (links only — #605)
- None filed this session. Board AWAITING at wrap: #11607 (GRIND CITY viaduct recording;
  default A, deadline 2026-12-28T20:41Z — never wait on it, keep building). Folded from
  lane b's parked report: #11399 (Zelda Aquamentus) CLOSED by the sweep — nothing to do.

## Wrap facts
- DEPTH: lane=e work=#12161 peak=216994 compactions=1
- Parked: `node scripts/statepark.mjs park e`; the game merged this session, so the wrap
  commit is sanctioned and goes through `node scripts/statewrap.mjs --slot e` on
  `state/e-wrap` (never hand-staged — #9632), then PR + `scripts/forge-merge.sh`.
- Shift notes published via `SHIFTREPORT_NOTES=…/shiftnotes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs` (headline: "Arkanoid's ball tightens its grip mid-round").
- Dev server (port 5183) stopped via `scripts/devstop.sh` at wrap.
