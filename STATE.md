# STATE — 2026-12-15 ~00:10Z (FORGE slot d, M5 Studio 2, port 5182)

## Focus
**GRIND CITY baseline recorder #7780 — branch `forge/grindcity-baseline`, RED, not merged.**
Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-grindcity-baseline`,
head `84c48d8` (pushed). Checkpoint + fork question posted on #7780:
comment 7751962276, question issue **#7853** (awaiting Jon; default = A).
Draft PR #7790 (qa/squads2-baseline) stays superseded — comment when mine merges.

## What shipped this shift (on the branch, unmerged)
- **World-clock migration** of every canvas-affecting presentation channel
  (index.jsx / art.js / camrig.js): pose time `actor.tick*DT`, pose wind blend
  (WIND_STEP fake half-step removed), camera chase ease on tick delta
  (`camKdT`), camCut/sunFlare/monIgn/revertCam decays on `worldDt84`,
  stepLife-driven city, gems, pulses. Reset drops the lens clean
  (`camRig.reset()` + rig/ghost pw null). grindcheck.mjs pose pins rewritten
  for the new blend law — **NOT re-run yet**.
- **THE FROZEN-FRAME DOOR** (index.jsx draw pass, ~2905): while the contract
  holds the loop, a draw whose key `sim.tick : ghostSim.tick : hashState(sim)`
  is unchanged, with no fresh events and zero pdt/world dt, RETURNS before
  touching the canvas. Proven: two grabs around arbitrary held-draw gaps are
  byte-identical in-session (diffPx 0; pre-door 412k px).
- **Contract `frame()` repaints synchronously** (gameContract.js): calls
  `spec.draw()` in the readback's task; GrindCity supplies `draw` = one loop
  body with a `syncDraw84` guard so it never arms a second rAF chain.

## What is red and why
`DEV_PORT=5182 node scripts/grindbaselinecheck.mjs` = 2 FAIL (flat game+judge).
In-session determinism is PROVEN; cross-session the two recordings land on
different sim moments and the pattern FLIPS run to run (sparse 200-1900 px
residuals one run, ~300k px full-canvas boxes the next) — a race on this box,
not a reproducible state leak. Ruled out by probe (`/tmp/forge/probe-hold.mjs`):
per-draw mutators (crouch trail counters, slateFrame/wear doors, rollFrame,
`clock` consumers — all DOM/audio), unseeded random / wall-clock in canvas
paths, pre-reset attract leak, pose blend pw.w, camera (stamped identical),
hashState coverage (full `stateOf` JSON, heading included). Remaining suspect:
the readback/present path itself, or a presentation-side state the door key
(sim-only) cannot see. Next lane: extend the door key with a presentation
fingerprint (pw.w, camRig pos, particle seed) and re-probe cross-session.

## Environment
- Dev server: background shell serving this worktree on **5182**
  (`/tmp/forge/dev5182.log`); stop ONLY via `scripts/devstop.sh 5182`.
- Probes: `/tmp/forge/probe-hold.mjs` (in-session held-draw no-op test),
  `scripts/.shots/framediff.mjs --batch <dirA> <dirB> [thr]` (parent dirs of
  `run-*`), check output `/tmp/forge/grindbaseline-check/{a,b}/6c290cd`.
- Not run this shift: `npm run grindcheck` (pins rewritten), baselines,
  `--flags`, PR, merge. depth/statepark: item NOT complete — no depth record.

## Ladder position
Rung: #7780 claimed, red. Jon's fork #7853 decides: A instrument + dig
(default), B narrow the proof, C recorder-owned synchronous render hook.