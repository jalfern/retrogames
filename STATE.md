# STATE — lane b (M3 Studio 2), 2026-12-18/19 session

**Shipped: GRIND CITY slide family — tailslide, bluntslide,
noseslide (squad slice #8801). PR #8884, merged `05cc8d2`. Recorded
2026-12-19T06:0xZ, hat lifted.**

## What shipped

- **The slide family** (forge slot b, claimed #8801 off the empty
  ladder): the board slide's reach variants, shipped the #8096 bar
  way. The direction at the BITE (inside the Boardslide band,
  `ang >= 18`) names the trick: UP Bluntslide, LEFT Tailslide, RIGHT
  Noseslide, bare Boardslide. The `ang < 18` `'50-50'` band keeps
  precedence — measured: an along-axis drop with left held still says
  50-50 (band checked before the fork; the frozen word never moved).
- **Pay ladder**: Tailslide 110, Noseslide 120, Bluntslide 130 — above
  Boardslide 100, below Big Air 150. Paid ONCE at the bite
  (`addTrick` inside `tryLatch`, the `trick:<name>:<pts>` event fires
  on the latch tick); the 150-tick ride-out re-pays nothing (measured
  `pays === 1` on all four drives).
- **Physics never read the name**: all four drives latch
  byte-identical (tick 23, vt 4.7711, travel +1, side −1). `stateOf`
  carries `grinding` as a boolean and never the word — the frozen
  streams' sample hashes are name-blind, no re-recording; grindcheck's
  replay legs re-prove it end to end.
- **Art**: `SLIDE_POSES` (art.js, next to GRIND_LEAN) swings the deck's
  raw yaw onto the steel at the bite (Tailslide 0.5, Noseslide −0.5,
  Bluntslide 0.78), lean/tuck ride the wind targets; Boardslide and
  50-50 have no entry and keep the frozen pose byte-exact. `poseKeyOf`
  grows the slide name so the pose channel is per-name. Shout regex
  (index.jsx) grown to the eight names.
- **grindcheck**: five new #8801 laws (bite names the slide; pay ladder
  pays once at the bite, no re-pay at exit; wire carries no latch word;
  50-50 band precedence; contact pose law — each slide snaps deck yaw
  to its own table value on a fresh rig) + the `slidepose` art mutant
  (prove-red: caught, 1 red — the contact law itself) + moved pins
  re-anchored (#8096 detour law text, slice-26 window, slice-124
  LATCH_FAMILY, slice-140 `tryLatch(s, input)` pair). Full run ALL
  GREEN (1516 lines). Gates: lint:mario/fps/ai clean (0 errors), build
  green, eslint clean on all four files.

## Evidence (lane b scratch, `$FORGE_SCRATCH`)

- Same-pose canvas pair before/after on the `rail` run:
  `before-tail.png` (shout, generic parallel pose) vs `after-tail.png`
  (shout, deck yaw rotated, tail on steel; zoom crops show it at pixel
  level); `before-board.png`/`after-board.png` control — byte-identical
  physics (heading 0.675, speed 4.77, y 0.74, side −1), only the pose
  moved, and for Boardslide it did not.
- Word/pay record (`probe-slidelatch.mjs`): bare/L/R/U all latchAt 23,
  vt 4.7711, travel +1, side −1, pays 1, wire nameless ×4.

## Open questions / gated work

- None from this lane. #8801's parent item (#7803 item 2) stays open
  per the slice law — the family shipped, the parent does not close on
  its own.
- Lane a's #8853/#8855 gate is their lane's business, not this one.

## Board state at wrap

- Ladder rungs 1–5 empty at session start → claimed #8801 (squad
  slice, slot b). Shipped same session; nothing queued.
- #8855 (lane b AWAITING jonq) — never waited on it, per law.
- Depth recorded: lane b, work #8801, peak 82063, compactions 8.
- No harness changes beyond grindcheck (game laws + one art mutant);
  no STATE/docs-only churn — the commit touches game code and its
  check, so the Vercel build runs as it should.