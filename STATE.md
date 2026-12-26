# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, QBERT SCOUT round 1 (issue #11525). Shipped: PR
#11545 merged as ce35e1e — Coily's ball-descent + hatch phase built, 3 open
gaps logged in the README for round 2.

## What shipped (QBert scout round 1, #11525)

Scout played as a player on both form factors, zero pageerrors on every leg:
desktop 1280x720 real keys (attract dwell, organic arc to round 3, bonus
rounds via `NEXT ROUND` dbg after the mode-2 clear stall was proven a HELPER
limitation — `ALL GREEN BUT APEX` clears mode-1 rounds only), phone 390x844
touch-only on trusted CDP (tap-start, stick hop, pad found all five
`[data-vc]` elements — the keyboard-hides-pad scare was #290 by design, the
touch-only leg proved it works). Held against the 1982 Gottlieb cabinet.

**Found 4, built the top: Coily's ball-descent + hatch phase.** He used to
spawn straight as a snake at the apex; the cabinet drops him as a purple
ball that bounces randomly down and hatches into the chasing snake, lethal in
both forms, disc-ride lure working in either phase.

- `sim.js`: `COILY_HATCH_ROW = 5`, `COILY_BALL_TICKS = 20` (red ball's own
  pace); `spawnSnake` pushes `ball: true`; the ball branch bounces one row per
  bounce via `gs.rng` among the two valid down-neighbors; hatches at row 5
  (inset-skirt dead-end never entered); ball phase lethal; disc lure (board
  + in-loop) covers both phases.
- Art: `PAL.coilyBall` + `coilyBallSprite` (R=6/W=26 vs red ball 4.5/22 —
  plainly larger), vault sprite + `chrome.coily` in both palettes, purple
  hatch burst, `coilyball`/`coilyhatch` voices.
- `qbertcheck`: +9 literal-number pins — 205 → 214/214.
- `planner.js`: predictive ball band (r+1/r+2) + red-ball 3-cube path
  blocking + inBand flee — all 8 pilot seeds clear3+slack2 against the new
  rng stream; sim ball rules untouched. (Pilot deaths after the build were the
  rng-stream shift's timing, fixed in evasion, never in sim.)
- README: 4 scout bullets (1 built, 3 open). scout-log.json: QBert round 1.

**Open gaps (README, not built):** Ugg/Wrongway flat capsules in off-palette
cyan/salmon (cabinet: green bouncing ball characters); BONUS ROUND banner
green-on-green; disc ride crosses the top-centre ROUND n HUD text.

**Ruled out by play, not filed:** the two top blue discs are ambient sky
traffic (faithful); the bonus field is always clearable by parity placement
(the zigzag stall was a script artifact); the phone "dead pad" was a driver
artifact (#290).

## Merge status

Main was RED at session start (#11510, studio-owned) — no diagnosis, no
re-run per #6192. Studio cleared it mid-session (PR #11531); `main-ok.sh`
exits 0, so PR #11545 merged through the rule-5 chain (ce35e1e,
17:09Z; `static` green, advisory smoke flaked and was rerun once per the
law). The post-merge cleanup crashed once on this worktree's dirty STATE.md
(mergeclean step b); the report was parked first, the worktree restored and
`mergeclean post` re-run to finish the re-detach.

DEPTH: lane=a work=#11525 peak=81890 compactions=8

## Next queued

- QBert scout round 2 is the natural next rung: the 3 open README gaps
  (Ugg/Wrongway bounce rework is the biggest — art, not sim).
- No WIP on this lane beyond the open PR.

## Open questions

- None — no waiting-jon issues filed this session.