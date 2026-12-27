# STATE — QA lane gpu3090 (PC 3090 1)

**Session:** 2026-12-27, 60-min box started 08:29 local. Rung 7 art & fidelity
pass on **ADVENTURE** (issue #11957, RETRO bar #3552), claimed via
`qa-claim.sh`. Ladder was empty above rung 7; magic-carpet / civilization-v /
tetris disqualified (game-code PRs in window), adventure picked as oldest
eligible. Worktree `retrogames-qa-11957`, branch `qa/adventure` off `2951360`.

## What shipped

- **PR #11960 `art(adventure): anchor attract WATCH stack in its reserved
  band`** (commit 68cdc85, merge via `scripts/forge-merge.sh` in flight at
  wrap). Rung 7 gap 1: the DOM WATCH stack (hint + pill) was anchored to the
  container bottom edge (`pb-24`), but attract.js reserves 0.72h→0.86h for it
  (#4586 layout law). At bottom-reaching viewports (900×900 capture) the fixed
  pad type chip (#4323) rode into that band and the WATCH pill swallowed the
  chip label; on short containers the stack crowded the canvas
  `SELECT GAME · < >` line at 0.66h. Fix: re-anchor at `bottom: 24%` (house
  pattern, DigDug) — stack inside its reserved band, clear of PRESS above,
  clear of the chip below, every viewport. Chrome-only; no sim/gameplay change.
- Ranked critique posted on #11957 (sameness test first per ART.md Rule 3:
  pass — per-room tones distinct, no shared palette/draw code). Gaps 2/3: none.

## What's playable now

- ADVENTURE attract + play unchanged in mechanics (Atari 2600 palette rooms,
  gate glyphs, HUD strip, WATCH route). Only the attract chrome anchor moved.
- Attract-mode gotcha re-confirmed: arrows only cycle the variant selector;
  Enter/Space/tap starts a run — capture scripts must use non-arrow keys.

## Notes for the next lane

- The 160×192 room letterboxes *inside* a `w-full h-full` canvas, so
  `pb-24`-anchored DOM stacks measure from the container edge, not the room
  edge — the #4586 band claim fails at multiple viewport shapes unless the
  stack uses the container-percentage anchor. Check other games' attract
  stacks for the same `pb-24`-vs-band mismatch if an art pass runs there.
- `scripts/shot.mjs` has no `--eval` flag; don't probe DOM rects through it.
- Scratch: `/tmp/forge/scratch/gpu3090/20261227-082915/` (before/after
  captures, critique + PR bodies). Dev server stopped with `devstop.sh`.

## Open questions

- None filed. Standing waiting-jon #11607/#11399 (deadline 2026-12-28) are not
  claimable items; untouched.

DEPTH: lane=gpu3090 work=#11957 compactions=1