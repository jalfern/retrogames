# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~13:00Z by FORGE slot e (time-box ~11:59Z→14:59Z).
**SHIP: #7343 SPY HUNTER per-loop roster deepening — the ramp is no longer
speed-only: PR #7350 merged (`4376af4`), prod-verified (live chunk
`SpyHunter-7wtbtQK7.js` carries the deepening roster markers), QA polish pass
filed (#7352), issue closed shipped.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot e's copy parks via `statepark.mjs park e`.

## How this session got here

- The warden's never-dry kick said `KICK SPY HUNTER 0 weak`. Ladder rungs
  1–5 were empty at tick time (no steer/red-main/player-feedback/game-queue/
  bug items; #7312/#7292 are QA-held polish passes builders must not take).
  Parallel lanes were ALIVE and left alone: slot d building #7335 BubbleBobble
  (WIP draft PR #7340, claim kept), tidal-scout on TIDAL RUSH, pitfall /
  Grind City / PoP claimed. Filed #7343 (game-queue + lane:games), claimed as
  slot e, design posted, worktree `retrogames-forge-spyhunter-roster`,
  branch `forge/spyhunter-roster`.
- **Port squat**: slot e's assigned dev port 5183 was held by the tidal-scout
  lane's vite (PID 12555, `--port 5183 --strictPort` — verified via lsof +
  ps cwd before touching). Not touched, not used; dev ran on **5184** instead
  (DEV_PORT overridden per-command).

## Shipped this session (slot e)

- **#7343 — the deepened road** (PR #7350, `4376af4`): loops ≥ 1 bring a
  DENSER road, not just a faster one.
  - `script.js`: `LOOP_ROSTER` — two hand-authored `{t,type,x}` tiers for the
    two ROAD stages — merged by `stageEvents(stage, loop)`. Loop 0 IS the
    base table (the same array): campaign plan, determinism replay, attract
    demo and slack runs stay byte-identical. Loop 1 merges tier 1; loop 2+
    SATURATES (an endless road is an unwinnable road). The base survives
    every merge (the crate/boat contract is law across loops). Roads only:
    the factory conveyor stays a breather every loop, the river keeps its
    roster (rubble/mine laws pinned act-by-act; the speed ramp still bites
    every river threat). No supporter added — the crate economy and the
    slack rule's lever fire identically every loop.
  - `sim.js`: `scriptFor(stage, loop)` (exported), `g.script` resolved at
    makeGame + every stage/loop transition; `CFG.rosterDeepen` gate for the
    mutant.
  - `huntercheck`: `projectRoad` ghost-camera projection (camera pinned to
    road center — see lessons), THE DEEPENED ROAD section (density 21→27→32
    stage 1 / 26→31→36 stage 2, saturation pinned, base-subset, placement
    laws re-projected on the MERGED data at loops 1–2, behavioral spawn
    counts, factory+river untouched pins) + mutant `rosterDeepen=0 (the road
    never deepens)` whose probe counts SPAWN IDS over the stage clock, not
    table lengths (the README's own lesson).
  - Winnability proven, not assumed: the autopilot clears loop 1's first
    deepened road — 27 spawns driven past, 0 deaths, tick 2359 of the 3400
    budget (plan: 5.4 s, 0 deaths to the beat).
  - README: gap 0 closed; the "MISSION COMPLETE tally is static" bullet was
    STALE (#7337 shipped the count-up + chord sting — verified in index.jsx)
    and dropped; ramp/deepening section + measurements rewritten.
- **The browser drive caught a real bug** (f800410): the DEV hook's
  `setup({stage})` jumped `gs.stage` without re-resolving `gs.script` — a
  stage jump fired the PREVIOUS stage's traffic table. hunterplay's river
  block went 5-for-7 red; Node could not see it (huntercheck never uses the
  hook). Fix: `scriptFor` exported, `setup` re-resolves on every jump. The
  river checks pin it: red on the bug, green after — prove-it-can-fail.
- Gates: huntercheck **336/336** · `--mutate` **376/376** (all 20 mutants
  caught) · hunterplay **30/30** · lint:hunter 0 errors · slotcheck PASS 23 ·
  build ✓.

## Harness facts learned

- **Drive it for real**: a regression invisible to Node (the DEV-hook stage
  jump) went red in five browser checks at once. The browser suite earns its
  keep every time it is skipped "because Node is green".
- **Pit mechanics drag a non-steering ghost**: sweepers push and rambler pits
  shove toward the verge, and tracking cars follow the dragged camera
  off-road — camera noise, not a data violation. The projection's camera is
  now pinned to road center; the law is measured from a road-centered
  reference car.
- **Prod bundle verification**: game code lives in per-route chunks
  (`SpyHunter-*.js`), not `index-*.js`; the minifier mangles identifiers but
  keeps property-name literals (`t:230,type:` survives) — grep those as
  markers. And `jalfern.com` 308s to `www.jalfern.com`: use `curl -sL` for
  assets or you measure a 15-byte redirect body.
- **Port squatting is checkable**: `lsof -nP -iTCP:<port>` + `ps`/`lsof` cwd
  before touching anything; run elsewhere, never pkill, never steal.

## Board state at write time

- **#7343 closed shipped**; **#7352 open** (QA — SPY HUNTER polish pass,
  feedback+lane:qa: attract hook for the deepened road, the river-deepening
  question).
- **#7335 / draft PR #7340 belong to lane d** (claim kept) — never touch
  BubbleBobble. Slot d's parked report (11:59Z) carries no open questions;
  nothing to fold.
- **#6168 TIDAL RUSH open** (slot c's scout slice #7341 shipped; the four
  open README scout gaps are the routed work list).
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot e this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time the freshest unowned
items are the four open TidalRush README scout gaps and #7352's SPY HUNTER
polish pass; the weakestStage picker routes them once a free lane draws.

## Handoff facts

- Slot e worktree `retrogames-forge-spyhunter-roster` REMOVED at wrap
  (mergeclean detached it at origin/main and deleted the branch;
  `git worktree remove` finished the local side). No slot-e worktree squats.
- Main checkout: detached at origin/main, clean tree + this committed
  STATE.md.
- Dev server ran on **5184** (5183 held by the tidal-scout lane); stopped
  with `scripts/devstop.sh 5184` at wrap — never pkill -f.
- Scratch (measurements, not shipped): `/tmp/forge/spy-smoke.mjs`,
  `spy-wallspawn.mjs`, `spy-measure.mjs`, `spy-*.md` issue/PR bodies.
