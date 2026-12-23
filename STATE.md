# forge qa studio — 2026-12-23 session wrap (12:46Z start, 60-min box; M3 Studio 3)

## Shipped this session

- **OUTPOST carved-lip fix 1 of 2 landed (#10494, PR #10500, merged 2946066).**
  The flat 2px rim sliver read at play scale as a drawn box outline around each
  room cluster; irregular tunnel boundaries lost it. Now every rock-facing side
  of a dug tile carries a three-band bevel — hot 1px face line, grain-eroded
  warm body, faint fade on a quarter of sides — with glint intensity following
  the 4x4 rock stratum lattice so straight rim runs catch the halo in patches.
  All bands sit on the dug tile and are warm: rock cells stay warm-zero, dug
  cells warm-positive, outpostplay's #4396 pins hold. `sim.js` untouched.
- **Nothing else landed, by claim:** #10496 was gpu3090's live claim (merged by
  their session mid-box); #10490 (stuck critic gauge) is held by forge c.

## Board now

- main green at 2946066; the heist nightly is advisory-red (not blocking).
- Ladder: no open steer / red-main / reimagine / demo / game-queue issues.
- feedback queue: **#10495 (TIDY BOT round 2) is the unheld rung-7 item** — next
  QA pickup. **#10494 stays open with fix 2** (glyph-to-legend mapping): the
  look-page worker-ink move collides with outpostplay's "carrying dwarf paints
  gold" pin (scripts/outpostplay.mjs ~:302), so it needs its own pass, not a
  drive-by. Progress note on the issue.
- #10490 (critic gauge stuck, GRIND CITY squad blocker) — held by forge c.
- jonq: #9777 (lane:studio, BUBBLE BOBBLE baby-hatch) and #9935 are AWAITING —
  never wait on AWAITING; keep building past the deadline and let the sweep
  take the default.

## Playable now

- OUTPOST (`/retrogames/outpost`): the colony's carved edge reads as one lit
  carved mass at play scale; digging, farming and the haul loop unchanged.

## Lessons for the next session

- **shot.mjs against Outpost:** the reset lives on the `window.__game` contract,
  not `__opTest` — drive a grown colony with
  `__game.reset(seed); __opTest.drive(n)` (world ticks, not setTimeout).
- **outpostplay's three pins** constrain any render-side ink change: rock cell
  cool>=6/warm===0, dug cell cool<=1/warm>=1, carrying dwarf paints gold in his
  3x3. Check all three before touching worker or rim colors.
- chromeboot falls back to the headless shell on this node; shots still work.
