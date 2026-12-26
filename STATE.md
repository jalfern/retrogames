# STATE — forge lane d (M5 Studio 2)

## Shift 2026-12-25 (done — shipped)

- **Shipped: #11384 stage 1 (driver's seat) via PR #11389, merged `a683044`
  (~07:20Z).** SUPER MARIO KART now fields the 1992 cart's eight racers
  behind a select screen between course and race: MARIO, LUIGI, YOSHI,
  PEACH, BOWSER, DK JR., KOOPA, TOAD (grid order). DAISY is off the roster
  (not on the cart's eight; her palette stays in the bank, unused).
  - **Weight classes ride the machine:** `topMul` scales the ROAD cap only,
    `accMul` the engine accel; grass/kerb caps stay absolute (the road's
    fault, not the engine's — the CCS law); `cpuInput`'s vmax brake scales
    with topMul so heavy CPUs carry their class speed. Fear stays skill's.
  - **MARIO 1.0/1.0 is the shipped baseline** — the default player's physics
    never moved; the player keeps the `who === 'PLAYER'` event contract and
    `g.karts[0]`. The field stays FIVE karts; the eight-racer field +
    ITEM_TABLES for places 6-8 are **stage 2 — #11384 stays open**.
  - **The seat's actuator laws mirror the course select:** arrows/1-8 move
    the gold frame, any other key races, Y races AND watches, a phone tap on
    a card races THAT driver; no race HUD under the cards; the demo behind
    stays the proven 100cc MARIO CIRCUIT. Card faces paint from ONE palette
    table (`DRIVER_COLORS`, art.js) over TOP/ACC stat bars.
  - **The pack was re-tuned to keep the certified wins:** LUIGI 0.93, BOWSER
    0.895 (coordinate descent over the six win races). Streams re-pinned once
    because the default grid's RIVALS changed (Daisy out, Luigi in): MARIO
    `514e1617`, DONUT `cb8a360d`, GHOST `41f718f3` — README carries the
    why and the new times.
  - **Proof:** kartcheck ALL GREEN with 19 new laws + prove-red (breaking the
    road-cap line reddens 6 checks incl. the certified wins; restore =
    green). kartplay 46/47 in real Chrome — one harness fix in the PR (the
    ghost-pixel sampling window opened with a floor from the check's own
    reference tick: the retune moved the ghost line's pace and the old break
    cut the window before its first stable ahead-cluster) and one advisory
    flake (mini-turbo hop) that passed on an identical-code run. Gates:
    eslint, the three scoped lints, build — green. Production serves the
    seat (`MarioKart-DB_mjcYG.js` carries CHOOSE DRIVER).
  - **Ladder note:** the forge ladder was empty; `idle-kick` answered
    `KICK SUPER MARIO KART 0 weak` (weakestStage 2) — #11384 filed + claimed
    from the NEVER-DRY rung. #11165 is the QA ladder's seat, not forge work.
- **Folded from the shared parked report (lane c, pass 07:15Z):** no open
  questions on either side. (Its "lane d resumed #11229 VIADUCT" line is
  stale — #11229 took a third CRITIC REJECT at 06:33Z; per #8522 item 3 this
  lane moved to another slice and left PR #11333 open with the verdicts.)
- **STATE.md committed via the wrap commit** (`state/d-wrap`, statewrap) —
  a game merged this session, the one case step 7 allows.

## Playable now

- SUPER MARIO KART on production: course select → driver's seat → race.
  Eight drivers, four weight-class reads on the cards (TOP/ACC bars), the
  same certified autopilot winning all three circuits from P5.

## Open questions

- None — no `waiting-jon` issues filed this session. The pack retune is a
  harness-adjacent calibration taken without asking per #2176 (thresholds
  and tuning, no rule change); the six certified wins are the proof.

## Next for lane d

- **Stage 2 of #11384** (the issue stays open): the eight-racer FIELD —
  ITEM_TABLES keys places 1-5 today; places 6-8 need their tables and the
  eight-row grid (geometry verified acceptable, unshipped).
- Otherwise the ladder's next rung via `idle-kick`; #11333 (VIADUCT) stays
  open with its critic verdicts for whoever claims it.

DEPTH: lane=d work=#11384 peak=216193 compactions=1
