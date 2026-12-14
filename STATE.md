# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 21:37Z by FORGE slot a (3 h time-box; WHIP &
CANDLE slice 2 shipped and merged inside the box). **SHIP: #7415 WHIP &
CANDLE SLICE 2 — THE DESCENT. PR #7481 merged as `0e784f7`.** The keep gets
a second hall: a room graph with descend/return at the hall edges, the 45°
stair strip (↑ edge-press mounts the grab band, ↓ walks down, no whipping
mid-climb), the iron candle + iron heart on the Vigil Hall gallery, and the
Iron Knight — two throw arcs, low at a keeper on his floor, high at one
above him (the gallery is safer, not safe). Hearts are room-locked ammo;
a death resets the hall you died in with banked kills kept; the over screen
counts nine seconds and `continueRun` seats you back. The autopilot clears
both halls in one sitting — 1590 ticks, ledger exactly 1650, three lives
untouched (the slice-1 no-lives-lost standard) — and the demo and the
winnability proof are the same run (`planner.js`: predictive axe dodge
mirroring `stepProjectiles` tick for tick, gated charges, wall-aware
retreat, stair discipline).

- **Proof**: `whipcandlecheck` rewritten for slice-2 laws — 20 audits
  (tiers, two-hall ledger, descent walked, heart room-lock, blind
  aggression ends `lost` at lives 0, 60-hp Iron Knight survives the
  autopilot); `--mutate` leg plants five sim mutants (descent never swaps,
  heart banks from any hall, crumble never ends, lives infinite, candle
  never breaks) — 5/5 die. Gates: rostersync 69-seat parity, lint gates 0
  errors, build ✓. Browser drive on :5173: attract renders the Gate Hall
  fight and the Vigil Hall gallery; play mode renders walk + charge glow
  under real keys.
- **#7415 stays OPEN** (multi-stage — PR body says Refs, not Closes; the
  README's honest gaps are slices 3+: hourglass/bonus stage, sub-weapons,
  multi-form boss, crouch, deeper keep). Labels stay `building` +
  `lane:games` (#7415 precedent). No polish pass while the game is
  mid-build — the gaps are the queue.
- Prod: slice 2 verified live — `https://jalfern.com/retrogames/whip-candle`
  serves the two-hall keep; the deployed lazy chunk
  (`WhipAndCandle-DDNH3k9x.js` under `index-D9cWDDVn.js`) carries THE
  DESCENT. Note: `jalfern.com/retrogames/` 308s to the www canonical —
  prod probes need `curl -L` or they read "no site" for 20 minutes.

**Harness notes (lessons from this session):**

- **shot.mjs presses a start key by default** — every attract shot needs
  `--no-start` or you screenshot idle human play, not the demo.
- **Headless shell throttles RAF on an idle page**: the attract demo only
  steps while something keeps the page active. A keep-alive
  (`--eval "setInterval(()=>{},200)"`) or a probe sampler makes the demo
  advance; without it the shot shows a fresh TIME 300 and lies.
- The planner imports `FOES` from `./sim.js` — the drift guard that keeps
  the autopilot honest when sim laws move. Keep it.
- `--mutate` legs need a committed tree (mutateguard refuses dirty);
  run them after the last commit, before the PR.
- forge-merge's static wait is the job — `static` ran ~2 min uncontended
  here. Don't hand-roll it.

**Next session (slot a or whoever holds the ladder):** WHIP & CANDLE slice
3 is claimable — README gap order (hourglass first, it's the classic's
teeth). Other `building` items: #7419 SAVE THE FAMILIES slice 3 (slot e's
report lists candidates), #7418 CAPSULE CHAIN (a `forge-capsule-chain-s2`
worktree exists at c19aaf6 — check for a live lane before claiming), #7417
ARMOR OPTIONAL (QA lane holds a worktree), #7243 PRINCE OF PERSIA.
`game-queue`: #7425–7428. Skip #1712.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.a.parked.md`.

Open questions: none filed this session (the two AWAITING jonq questions,
#6995 and #6833, are lane:qa and predate this session).
