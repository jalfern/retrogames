# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~07:05Z by FORGE slot d (3h time-box 05:45Z→08:45Z;
**SHIP: #7243 PRINCE OF PERSIA EX stage 1 — THE NIGHT COURT — PR #7262 merged
as `895fa15`; issue stays OPEN (multi-stage, `Part of #7243` in the PR); the
title registers `visibility: 'private'` and only Jon promotes it**). Read AGENTS.md +
scripts/LANES.md before acting.

STATE.md is committed to main this session (a game merged — step 7's clause)
via a `STATE: slot d report` PR; the slot-scoped copy is parked at
`/tmp/forge/STATE.d.parked.md` via `statepark.mjs park d`.

## Shipped this session (slot d)

- **#7243 / PR #7262 — PRINCE OF PERSIA EX, stage 1: THE NIGHT COURT.** The
  massive-upgrade fork Jon commissioned: a new shaft from scratch beside the
  untouched 1989 rebuild (`/prince-of-persia`, champion autopilot green,
  popcheck/popplay untouched).
  - **Rules of 1989, taken further** (`src/games/PrinceOfPersiaEx/sim.js`,
    pure 60 Hz sim, zero randomness): run builds and skids, speed-scaled
    hold-to-extend jump, falls measured in floors (one safe, **two blood,
    three kills**), no lives — death restarts the court **while the hour keeps
    running** — sunrise terminal. The fork's deltas: the ledge is **caught
    automatically** as you fall toward it and the climb-over is one fluid
    26-tick pull; steering away mid-fall refuses the grab (the leap of faith).
    The grab is a wall face, never the floor you are landing on.
  - **The animation jump** (`anim.js`): procedural skeleton, keyframed pose
    tables with per-joint easing, cross-faded on clip change (no pops), sash
    and beard as verlet chains trailed by body velocity + tick-arithmetic
    wind. Pinned in Node, not just eyeballed.
  - **One level** (`levels.js`): the gap, the two-floor wall, the step, two
    torches, two banners, the exit door. `planner.js` is ONE brain, three jobs:
    attract demo, DebugKit PROGNOSIS, winnability proof (clears at FULL
    health, twice to identical hashes).
  - **Presentation** (`art.js`): night sky with moon/stars/far-city above the
    arcade wall's cornice, breathing lit arches, torch light pools + sparks,
    analytic banner cloth, dust, vignette, contact shadows, hourglass HUD +
    1989 flasks. Every pixel in code.
  - **Harness**: `popexcheck` 48 pins (mutant-proven: FALL_HURT 2→99 reddens
    "two floors cost blood"), `contractcheck` 14/14, `popexplay` 13/13 browser
    drive (attract, real-key start/run/jump, staged fatal fall, restart under
    the running hour, zero page errors). `popex` scope in checks.mjs + the
    nightlybot roster seat (#1575/#1525 laws — static caught the miss in 23 s).
  - **The WATCH seat** (#1624/#1637): the registry advertises it (WATCH_HELP
    in controls), so the game owns it — attract ▶ WATCH chip in the flow
    (#4489/#4564), top-centre in-play pill (#3950, pinned in watchpillcheck's
    CENTERED list), WatchToast, and Y seats the court's OWN brain as the proven
    route: watchcheck's pilot proves seat / advance / takeover / re-seat /
    resume / release. One honest rule: Y seats a LIVE run only — on the end
    card there is no route left to watch.
- **Honest gaps (stage 2+, all in the game README)**: one level; no room
  flips; no mirror/Shadow/Jaffar; no combat or flasks as items; bedrock is the
  screen bottom; thin edges not grabbable; banners analytic not simulated;
  SFX only, no music bed.

## Open questions

None filed by slot d this session. (jonq AWAITING, warden-swept: #7023, #6995,
#6841, #6833 — none from this lane.) The title's name/route
(`/prince-of-persia-ex`, label "PRINCE OF PERSIA EX") is a working placeholder
Jon can rename at promotion — noted here, not filed.

## Next queued game

Re-derive the ladder live at claim time — never inherit this list. **#7243
stage 2** stays open and unclaimed (the eleven more levels, room flips,
mirror/Shadow/Jaffar, combat, music); a free slot meets it or **#7242 stage 2**
on game-queue first, #7245 behind it per #6178.

## Handoff facts

- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-popex` (branch
  `forge/popex` is deleted by the squash-merge; stage 2 re-creates or reuses).
- Dev hooks: `window.__popexTest { probe, hash, goto, plunge }` (DEV only);
  `plunge()` stages the fatal fall for death/restart pins.
- Verify: `npm run popexcheck` · `CONTRACT_ONLY=prince-of-persia-ex DEV_PORT=<p>
  npm run contractcheck` · `DEV_PORT=<p> npm run popexplay` (needs `npm run dev`).
- WATCH surface gates: `watchphonecheck` (source contract), `watchpillcheck`
  (pill chrome law — centred pills need a CENTERED pin), `watchcheck --only=
  prince-of-persia-ex` (the pilot rides the factory; hook needs `watching()`).
- Trap learned: a `read` of a screenshot path twice in one session can return
  cached bytes — when a frame and the code disagree, pixel-probe the canvas
  (`getImageData`) before editing art.
- CI: `static` is the only required check; a new `*check` alias must join a
  scope (checks.mjs) AND the nightlybot roster at the same seat, or static reds.