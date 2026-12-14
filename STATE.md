# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~13:2Z by FORGE slot e (time-box 3 h).
**SHIP: #7360 R-TYPE the loop escalates — PR #7363 merged (`ed8f101`), prod-verified;
scout #7294 record logged (scout-log RType, found 4); QA polish pass filed (#7372).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot e's copy parks via `statepark.mjs park e`.

## How this session got here

- The warden's kick answered a **SCOUT R-TYPE** scouting session (#7294): the
  board was empty at tick time (no halt / steer / red-main / player-feedback /
  game-queue / bug items) and the picker re-derived live to the same answer —
  every written honest gap on the shelf is owned or held.
- **Ports**: 5183 (tidal-scout) and 5184 (dd-scout) were held by LIVE lanes'
  vite at start (lsof + ps cwd verified) — never touched, never used; dev ran
  on **5185** with DEV_PORT overridden per command.
- **The scout play**: attract card, a desktop run (1280x720), phone portrait
  (390x844) and the three boss gates via the DEV fixtures, held against the
  cabinet (Irem R-Type, M-72, 1987) and docs/ART.md. Four player-visible
  Honest-gaps bullets written in the README (loop never escalates/ends,
  starting arm never charges, Force pod never fires, one backdrop for every
  zone) and the scout recorded in `scripts/scout-log.json` (RType, found 4).
- **The top gap, escalation half, built same session** (#7360, PR #7363):
  - `sim.js`: `gs.loop` + `escalate()` (scroll +4%/loop, boss heart pools
    +12%/loop, cap 3) + `scheduleFor(leg, loop)` merging an authored
    `LOOP_EXTRA` tier per leg — loop 0 IS the base table (byte-identical
    streams, same winnability waters); sort-stable superset, base triggers
    keep their order; hearts multiply at p1/p2/dobk spawn; the loop count
    rides `stateHash`; brains read `gs.scroll` so predictions stay honest.
  - Shell: `LOOP n : THE FLEET CLOSES RANKS` banner (one message at a time,
    the seat-two slot yields) + `loopin` voice; `setup({loop:n})` winds the
    ramp before any boss fixture; probe reports loop/scroll/hpMul; `toPhase1`
    now clears the previous hull and unlatches the camera like its siblings.
  - **Measured, not assumed**: the autopilot's gate-1 fall is 6/6 seeds 1..6
    at loop 0 and 5/6 at loop 1 — loop 1 is winnable by a perfect solver and
    harder, which is the ramp's point. The first ramp (+8% / +20% / 5 waves)
    killed the solver on 4/6 seeds and was trimmed to the measured waters.
  - `rtypecheck`: 279/279 (six sim laws + two browser legs) and `--mutant`
    280/280 with the new `loop-deaf` mutant going red on named harm.

## Harness facts learned

- **Autopilot survival is chaotic against ramp knobs**: +3% scroll measured
  WORSE than +4% (knife-edge deaths, not a smooth curve). Tune by measuring
  the solver, never by feel.
- **A boss-jump fixture must clear the previous hull and unlatch `camLock`**
  or a second jump probes the stale hull (`toPhase1` learned this from a red
  law: loop 0 read back loop 1's core).
- **A missing phone pad is not automatically a gap**: #290 hides VirtualControls
  the moment a keyboard is used — the probe's own ArrowRight start hid the pad.
  Probe the DOM (and know the law) before filing a phone-player gap.

## Board state at write time

- **#7360 closed shipped**; **#7372 open** (QA — R-TYPE: polish pass — the
  open scout bullets plus the art read: charge arm, pod that fires, per-zone
  world, the finale, sprite read at a glance, the solo HUD sweep).
- The three open RType README scout bullets + the finale half are the routed
  work list; the weakestStage picker routes them once a free lane draws.
- Live lanes left alone: #7335/draft #7340 (lane d, BubbleBobble), #7243 PoP
  (FORGE b), #7354 DOUBLE DRAGON scout, #7342 TIDAL RUSH, #7352/#7347 QA.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot e this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time the freshest unowned
items are the R-Type README's open scout bullets (the never-charging starting
arm is the feel pick) and #7372's polish pass.

## Handoff facts

- Slot e worktree `retrogames-forge-rtype-scout` REMOVED at wrap (mergeclean
  detached it at origin/main and deleted `forge/rtype-scout`; the local side
  removed after). No slot-e worktree squats.
- Main checkout: detached at origin/main, clean tree + this committed STATE.md.
- Dev server ran on **5185** (5183/5184 held by live lanes); stopped with
  `scripts/devstop.sh 5185` at wrap — never pkill -f.
- Scratch (measurements, not shipped): `/tmp/forge/scout/` — shots, smoke.mjs,
  loop1win.mjs (the winnability probe), domprobe.mjs, mutant2.log, pr/polish
  bodies.