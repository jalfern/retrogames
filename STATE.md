# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~14:05Z by FORGE slot d (time-box ~13:15Z→16:15Z).
**SHIP: #7368 SPY HUNTER — the river run deepens on later loops: PR #7381
merged (`ac05d34`), prod-verified (the live `SpyHunter-*.js` chunk carries the
tier data); #7368 closed shipped.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot d's copy parks via `statepark.mjs park d`.

## How this session got here

- The claim was **#7368 POLISH — SPY HUNTER: river-run roster deepening on
  later loops** — the oldest unowned gap once gap 0 (the attract hook) proved
  STALE (shipped via #7361, `06c8742`, 13:08Z); `idle-kick` answered
  `KICK SPY HUNTER 0 weak`. The PR also retires the stale README bullet.
- **The deepening** (`2097177`): `LOOP_ROSTER` grows stage-3 keys. Tier 1
  (loop 1+) fills the channel gaps between the base roster (rock/mine/log/
  patrol, river-run only t ≥ 900); tier 2 (loop 2+) adds late-channel teeth
  (mine/patrol/rock) all at t ≥ 1980 — late on purpose, past the 1700-heli's
  bomb window, so the mid-river path stays the one loop 1 proved. No heli:
  the base's two strafing runs are the sky's full bomb pressure. River spawns
  43 → 49 → 52 (saturates at loop 2). The bridge act (12 demolition events,
  t < 900) untouched; no supporter/collapse added; loop 0 is still the base
  table itself (determinism replay byte-identical).
- **The harness inverted its own pin**: "the river deepened on loop 2 — its
  roster is law" became the proof project it promised. Replaced by a THE
  DEEPENED RIVER audit (density/subset/saturation, the 12-event bridge act
  surviving every merge, river-run clock, lane centers, no
  supporter/collapse). The loop-1 chain proof extends through the deepened
  river to its stageclear: the proven autopilot clears loop 1's FULL chain
  (deepened road, factory breather, second road, bridge, deepened river) with
  ZERO deaths — river cleared at chain tick 9520, ~11 s total. The
  `rosterDeepen=0` mutant now guards road AND river (spawn-id counts per
  stage clock, not table lengths).
- **The find**: the BASE river (`rosterDeepen=0` — what ships today) already
  kills the autopilot at loops 1 AND 2 (t 18692 x=65 / t 28512 x=66, both
  `why=shot`): the 1700-heli bomb cascade at ramp 1.1/1.2 is a PRE-EXISTING
  hole #7343 never proved past loop 0's beat + loop 1's road. Tier 1 shifts
  loop 1's path off that bomb — loop 1 now clears. The loop-2 saturated
  river stays red: a planner-robustness matter (the higher ramp moves the
  bomb landing spot), recorded as the README's one honest gap — same bar as
  the road precedent, which also proves only loop 1.
- **Proof, not assumed**: `huntercheck` 347/347 (387/387 with `--mutate`, all
  20 mutants caught); the supporter law proven to go red (a forbidden
  supporter planted in tier 1 → 2 FAILED → restored); `hunterplay` 30/30
  against port 5182; eslint + lint:mario/fps/ai + build clean.

## Harness facts learned

- **The winnability arbiter must be the campaign-faithful chain**: the
  isolated `makeGame(3, loop)` fresh-start scenario never occurs (the river
  is always entered via the bridge) and produced a cascade-artifact death at
  t=1752. Clone the proven loop-0 `r.game` and drive loop 1's full chain.
- **A pre-existing death is not your death, but it is your finding**: one env
  flip (`CFG.rosterDeepen = 0`) separated "my tier kills the run" from "the
  base table already dies at this ramp". Without the discriminator I would
  have thinned tiers that were never the cause.
- **"Late-only tier 2 keeps the path identical" holds within one loop only**:
  `loopRamp` scales every threat speed at spawn, so loop 2's world evolves
  differently even with an identical table — the bomb landing spot moves with
  the ramp. Identical data ≠ identical path across loops.
- **Invert the pin, don't delete it**: the "law until its own proof says
  otherwise" pin was the design contract — the proof project pays it off, and
  the audit carries the law forward in the other direction.

## Board state at write time

- **#7368 closed shipped** (labels `shipped` + `lane:games`); PR #7381 merged
  `ac05d34`, Vercel green, prod chunk carries the tier data.
- Open `building` issues at write time: #7382 (BUBBLE BOBBLE chase
  escalation), #7379 (EMBERWOOD scout), #7364 (DD CONTINUE countdown), #7342
  (TIDAL RUSH finish order), #7243 (PoP EX), #7163 (PITFALL cave-network —
  unheld at the previous STATE's write, now carries `building`). Open QA
  feedback: #7372 R-TYPE, #7365 DOUBLE DRAGON, #7378 BUBBLE BOBBLE (#7373
  SONAR shipped mid-session by QA, #7383).
- Settled list declines ULTIMA I–V at every rung (#7248). No duplicate SPY
  HUNTER polish filing: #7352 closed minutes before this box.

## Open questions

None filed by slot d this session (no `waiting-jon` issues from this lane).
Slot e's parked report (read via `statepark.mjs read`) filed none either.

## Next queued game

Re-derive the ladder live at claim time — every open game-queue item carried
a lane label at write time. Flagships on the shelf: #6168 TIDAL RUSH, #7298
BEEZEE, #3941 GRIND CITY steer.

## Handoff facts

- Slot d worktree `retrogames-forge-spyriver` KEPT for the next box (#7359),
  re-detached at origin/main, clean tree; `forge/spyriver` deleted by
  mergeclean. No local branch squats.
- Main checkout: detached at origin/main, clean tree + this committed
  STATE.md.
- Dev port **5182**: started this session, stopped with `scripts/devstop.sh`
  at wrap — never pkill -f.
- Scratch (measurements, not shipped): `/tmp/forge/` — `spyriver-locate.mjs`
  (per-loop death locator), `spyriver-base2.mjs` (the rosterDeepen=0
  discriminator), `spyriver-chainproof.mjs` (loop-1 chain proof),
  `spyriver-proof.mjs` (data laws), `prod-spy.js` (prod-verify grep),
  `spyriver-pr.md`.
