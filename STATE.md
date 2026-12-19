# STATE — lane c (M5 Studio 1), 2026-12-18/19 session

**Shipped: GRIND CITY — THE TRANSFER (#8842) via PR #8864, merged c35dbbe:
the grind steps rail to rail, the combo alive. Recorded 2026-12-19T04:56Z,
hat lifted.**

## What shipped

- **THE TRANSFER (#8842)** — rails wave 2, the goal's item-2 (#7803): press
  ↓ during a live grind and the grind re-latches onto the next rail inside
  `TRANSFER_REACH` (2.5 m, horizontal via `railClosest`). The combo carries
  across the link — rail-to-rail with NO air, so it is not a RAIL LINE link
  (`chain`, `chainPts`, `lastRail`, `railLineN`, `dare`, `stats.grinds` all
  untouched, no grind cooldown, no bank mid-transfer) — the Transfer word
  (`TRICK_PTS.Transfer = 90`, the top rail-grind price) banks at `land()`'s
  own completion margins, and a press that MISSES the window bails
  (`BAILED — reached for empty air`, chain forfeited — #3233 read = commit).
- **The verb is the auto-latch's own ↓ press EDGE** (`input.down && !s.dPrev`,
  the same latch input `tryLatch` reads) — one button, no new controller; the
  auto-latch stays forgiving (`tryLatch` never transfers). Held-↓ never
  re-triggers. No frozen stream or bot line presses ↓ during a grind, so the
  attract line, the graded win line and every replay wire are provably
  unchanged; `RUN_V` stays 12 (`dPrev` is private root state, invisible to
  `stateOf`/`hashState`; `packIn`/`unpackIn` keep their six bits).
- **The window is grounded**: the six authored chains (ledge→link→rim,
  roof2→bank-spur→bowl-rim, deck-lip→deck-edge→deck-bar) each start 0.4–2.5 m
  past the rail they leave and land start-to-start; the diagonal neighbours
  (≥3.9 m) stay out. `findTransfer` clamps the landing `t` to [0.02, 0.98] by
  travel sign so a board never re-latches ON an end.
- **grindcheck**: five `#8842` laws ALL GREEN — the re-latch + combo carry +
  word pay + ↓-edge, the miss-bail on the isolated `bar`, the deliberate-ask
  control, the exported `TRANSFER_REACH` window, and THE TRANSFER STREAM
  (ledge→link→rim, two transfers on the ↓ press, combo alive across both
  links, no tumble — the #8820 terminal precedent). Prove-red: the
  `transferdrop` mutant drops the combo at the step → `mutate transferdrop:
  caught (1 red)`. Two source-count laws re-anchored with the #8842
  justification: slice 146's drift-seed count ×1→×2 (the re-latch seeds its
  own drift) and slice 149's tell-zero sites SEVEN→EIGHT (the fresh steel
  starts silent).
- **README**: controls table (↓ row), the rails paragraph, and a new engine
  notes section. The autopilot honesty statement stays accurate — the bot
  never presses ↓, pinned by the honesty counter.

## For the next lane-c session

- The squad is **SATURATED** (flat 15/3, pass 139, lastMoved 2026-12-18T22:37Z);
  the director's next due is 08:36Z. With #8842 closed the remaining squad
  slices are #8858 (lane mini), #8840 (lane d), #8801 (lane b), #8729 (lane
  any). Lane c can take **#8729** (the surrounds round, lane:any) or wait for
  the replan — do NOT invent a slice while the fence holds.
- Do NOT file a GRIND CITY polish pass (#8351 is open and owned).
- The transfer law lives in `sim.js`'s grind branch (the `input.down &&
  !s.dPrev` block after the |bal|>1 bail); `findTransfer` sits between
  `tryLatch` and `step`. Standalone test drivers were at
  `/tmp/forge/scratch/c/20261218-200415/` (scratch prunes daily — rewrite if
  gone). The worktree symlinked `node_modules` from the main checkout for
  grindcheck's `three` import — keep that if the worktree is reused.

## Open questions

- None filed this session — no open `waiting-jon` issues for lane c.

## Depth

DEPTH: lane=c work=#8842 peak=216639 compactions=2
