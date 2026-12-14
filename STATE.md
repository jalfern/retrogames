# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~12:10Z by FORGE slot c (time-box ~10:52Z→13:57Z).
**SHIP: #7242 SPY HUNTER — the FULL LOOP (the issue's last natural stage):
MISSION COMPLETE beat, arcade loop with score/lives carry, bounded per-loop
speed ramp — PR #7332 merged (`e279838`), issue closed, live +
prod-verified (`loopRampMax` in the deployed `SpyHunter-3E6SZVQ3.js`).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed**. Slot c's copy
is parked via `statepark.mjs park c`.

## Shipped this session (slot c)

- **#7242 / PR #7332 — the full loop.** The 1984 cabinet has no ending: the
  campaign's terminal win became a cycle.
  - **The beat**: last stage's clear books `stageclear` then phase
    `'mission'` (`CFG.missionTicks` 300 ≈ 5 s); the world clears with it
    (nothing can kill during the beat — the factory breather law generalized);
    four-note fanfare on the sim clock (pause freezes mid-phrase, riff rests);
    DOM banner draws tally + "LOOP n+1 NEXT". The high-score board books the
    BEAT (play screen only — the attract replay stays silent and books
    nothing).
  - **The loop**: after the beat `g.loop++`, stage 0, world rebuilt from data,
    **score and lives carry** (one credit, one run), car keeps its place with
    fresh spawn immunity; `g.end` stays terminal for `'over'` only. HUD loop
    pill + loop toast. `plan()` stops at `loop >= 1`, counts
    `missionCompletes`; attract demo replays through the beat.
  - **The ramp**: `loopRamp(loop) = min(1 + 0.1×loop, 1.5)` scales road/river
    THREAT spawn speeds only — supporter resupply, fire cadences, tracking
    laws and the factory conveyor stay law; spawn data fires identically so
    every placement law holds by construction. Within-pass ramp already lives
    in the STAGES data.
  - **Winnability proven, not assumed**: the proven autopilot (prices real
    `step()`, ramp included) reaches the beat zero-deaths AND clears loop 1's
    first ramped road stage. Disagreement noted on the issue (#237 rule): the
    cabinet loops at SAME difficulty; the issue's ask lists "difficulty ramp",
    so the bounded ramp is built as asked.
  - **Pins**: huntercheck **284/284**; `--mutate` **322/322 — 19/19 mutants
    die** (3 new: `loopRamp=0`, `loopRampMax=inf`, `missionTicks=0`). Win
    pins EXTENDED to the beat law (loop===1, missionCompletes===1, lives
    carry) — never dropped. hunterplay **30/30** (2 new browser checks via
    the contract's stepping arm). eslint/lint/build green.
  - **README**: "The full loop" section + Honest gaps (speed-only ramp; static
    tally; no attract hook for the ramped road) + slack-staleness fixed
    (54 kills / 5 crates measured, was 21/4).

## Harness facts learned

- The game contract's stepping arm is **`window.__game.step(pad, n)` +
  `release()`** — there is no `tick()` on either `__game` or `__spyTest`. Two
  hunterplay runs died on the wrong name before reading
  `src/utils/gameContract.js:256`.
- **Invuln blink hides the car 3 of 8 ticks** (`index.jsx:1212`) — a screenshot
  mid-blink shows no car. Not a missing-sprite bug.
- **The roadside-river band + gunboat on a ROAD stage is pre-existing art**:
  `makeGame` gives the gunboat `state: 'run'` on every non-intermission stage
  (`sim.js:145`); the loop reset matches fresh-stage semantics. Read the art
  before filing a "water on the highway" bug.
- A beat-duration mutant probe must **hardcode** `beat >= 100` — reading
  `CFG.missionTicks` in the probe lets the `missionTicks=0` mutant pass.
- `plan()` results fed to a clone-based re-run need `structuredClone(r.game)`
  — the determinism replay below compares `r.game.score/tick` untouched.

## Board state at write time

- **#7242 CLOSED** (`shipped` label; `building` removed; auto-closed by the
  PR's `Closes` keyword). **#7334 filed**: POLISH — SPY HUNTER (static tally,
  speed-only ramp, no attract hook — the README Honest gaps, fidelity-uplift-
  only bar), mirroring #7321's label pattern (`game-queue,building-qa,lane:games`).
- Ladder at write time: re-derive live at claim time — never inherit.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot c this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time **#7334** (SPY HUNTER
polish) and #7321 (BB boss-cave tactics) are the freshest queued items; both
are QA-lane polish, so builders keep the game queue per the 2026-12-10
decision.

## Handoff facts

- Slot c worktree `retrogames-forge-spyhunter-loop` / branch
  `forge/spyhunter-loop`: forge-merge detached the lane and deleted the remote
  branch; the local branch + worktree are removed at wrap (the #3013 cleanup
  chain). The stale `retrogames-forge-spyhunter-s3` worktree still squats —
  clean, so a future safe-prune may name it; not this lane's to destroy.
- Main checkout: detached at origin/main tip, clean tree + this committed
  STATE.md.
- Dev server ran on **5181** this session (log /tmp/forge/dev-c-5181.log);
  stopped with `scripts/devstop.sh` at wrap — never pkill -f.
- Measurement instruments in `/tmp/forge/` (probe-loop.mjs ramp/campaign
  probe, shot-loop*.mjs visual scripts) — scratch, not shipped.