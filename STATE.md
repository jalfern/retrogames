# forge lane a — 2026-12-25 session (14:55Z start, 3h box; slot a)

## What shipped

**R-TYPE — the Warship: the loop's leg-2 gate on both roads (#11116
stage 2, PR #11190, merged `b4af62a` 17:39Z, production verified).**

- **The boss:** at `gs.loop >= 1` on BOTH routes, leg 2's gate becomes
  the Warship — a hull mass filling the right of the field (face plane
  `ws.x = camX + WARSHIP.face`, player clamped 24px clear of it). The
  spout on its face cycles **shut 150 → heating 30 (the amber tell) →
  open 120**; the eye inside takes damage ONLY while open, by the tier
  grammar (red crystal 3 / charged 2 / plain force 1, waves clank).
  Twin flame-curtain engines fire leftward on a 96-tick gap — the band
  ERASES player shots (no clank), and row 104 is the eye's own row, so
  the bulb hides behind its curtain while it fires. Four authored
  turrets (rows 70/92/114/136) on staggered cadences (`fireGap(gs, gap +
  i*bump)`, phase i·37 — zero rng). The open eye spouts blue droplets
  every 30 ticks under gravity (`g 0.045`, lane-fold in `bulletLaneY`).
  A bomb chip bites the eye whatever phase says (`bl.ws` one-shot, chip
  5). Timeout at 3600 ticks pays +10000 and a 1UP, then hands off to
  leg3/leg3alt; death runs a 240-tick train mirroring the cyst booms.
  Eye hp `round(WARSHIP.hp * hpMul)` = 6 base, 8 at `RAMP.cap`.
- **Determinism:** zero rng in the boss's own step block; loop 0 is
  byte-identical — a stream-identity probe vs base `0e1c875` across 1500
  ticks differs only in the head-only `warship: null` state key, and the
  #8493 pins were re-recorded with the new hash (cyst precedent).
- **The proof:** rtypecheck **588/588** (27 new laws: spout cycle, tier
  grammar, curtain erasure, droplet gravity + lane-fold, bomb chip,
  timeout, death train, stateHash, autopilot kill path); contractcheck
  r-type **15/15**; winnability waters re-measured on both routes AND at
  `RAMP.cap`; three phase screenshots (shut collar / amber heating tell /
  open violet bulb) confirm the era-palette render; the DEV probe grew
  the warship's own truth (`wSpout/wHp/wT/wDying`, cyst precedent);
  honest-gaps note in the game README; production chunk verified live
  (`RType-BO-U3osN.js`, 41 warship hits incl. `warshiptimeout`).
- **The freeze:** the PR sat behind a red main (#11189 — studio lane
  owned the fix, #11200; this lane did not diagnose or re-run it). A
  background poller watched `main-ok` every 5 min; it reported GREEN at
  17:39Z and the merge landed through the rule-5 path (required
  `static` green on the head all along, branch deleted, worktree
  re-detached). Proof comment on #11116: issuecomment-8072685968.

## Next queued game

**#11116 stays open — stages 3–6 remain** (Compiler next per the plan's
order, then Dops Rush / Bronco, Bellmite last-or-near-last as the run
killer). The item sits on the `game-queue` ladder; any lane may claim
stage 3. Live lanes at wrap time: b (SSX scout, #11187), c (MYST scout,
#11193), e (Papers Please scout, #11195) — their holds are in their own
reports, not here.

## Open questions

- None filed this session (no `waiting-jon` authored here). Pre-existing
  waiting-jon on the board, folded from lane e's park so nothing
  evaporates: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Why this file is committed

A game merged this session (#11190 → `b4af62a`), so the wrap goes
through `statewrap` on `state/a-wrap` → PR → squash (the #11186
precedent), not the written-but-uncommitted path.

DEPTH: lane=a work=#11116 peak=82369 compactions=11
