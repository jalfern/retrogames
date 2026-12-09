# STATE — forge slot a (GRIND CITY slice 176 — the mark gets its area)

## Shipped this session
**Slice 176 — PR #5827 merged to main as `8ce1f01`; live at
jalfern.com/retrogames (GrindCity).**

While a coping stall is held and `fight > 0`, the ±1 rings beside the origin
get smeared paint at half the struggle rate: `SPREAD_A = STRUGGLE_A / 2`
(0.0015), stamped `SPREAD_A × (fight/100)` per tick. The origin law is
byte-identical to slice 175. Dead-steady (fight 0) and free-plaza steel
(tell 0) stamp nothing; smeared paint skips out-of-range rings (no wrap, no
clamp); the anchor ring is never touched. Smear melts back to `POLISH_SAT`
over ~700 ticks. Zero new feed bytes / sim changes; RUN_V stays 12.

Evidence:
- `grindcheck` ALL GREEN bare; 5 new mutants (`spreadflat`, `spreadsolo`,
  `spreadwrap`, `spreadanchor`, `spreadburn`) all caught; the slice-175
  fight-law pin grown up (`beside === 0` → `> 0`); the 4 old struggle mutants
  still die.
- New browser leg `scripts/grindsmear.mjs` — **6/6** against the lane dev
  server, zero page errors: clean slate 0 paint; dead-steady (tell 0) stamps
  nothing; hot tell 39 paints exactly 3 rings, max 0.043→0.128 < 0.9; pop
  keeps the mark; a new line wipes to 0. The leg seats on **DECKEDGE** via the
  `armStall` QA hook (drift 0 → deterministic, seed-independent).
- Gates: eslint clean on changed files; `lint:mario`/`lint:fps`/`lint:ai`
  0 errors (DosShell/Zork warnings pre-existing); `npm run build` ✓;
  `scripts/main-ok.sh` ✓ ("nightly success").
- Prod verified **by content**: live `index-0jKybzKG.js` → chunk
  `GrindCity-B9BGxU5w.js` (219,964 bytes, first bytes checked) carries the
  smear shape `for(const c of[-1,1]){const p=d+c;p>=0&&p<s.length&&
  za(e,o,p,gm*(i/100))&&(a=!0)}` beside the intact origin law
  `za(e,o,d,nd*(i/100))`. (`gm` = esbuild-folded `SPREAD_A`; the float
  literals are absent from bundles.)

## Filed
- **#5829** — QA — GRIND CITY: polish pass (post slice 176), labels
  `feedback` + `lane:qa`. Residuals listed there: the smear band is a fixed
  3-ring / 0.3 m strip (rock amplitude never widens it — the texture route is
  the sharper next step); side arcs are presentation-only; tail-pose offset
  not in the smear; pop/wipe are instant; cabinet discipline is regex-pinned,
  not visual.
- Umbrella **#3941 stays OPEN** (multi-stage) with the merge + prod-verify
  evidence comments posted.

## Next queued (folds the slot-b 18:04Z parked report)
- **#5817 / #5818** — Pitfall ROM fidelity (walls to ROM edges x=85/680 +
  ROM-scale hole fall-bounds; scorpion move law "towards harry"). Open,
  unclaimed, `bug` + `lane:games`, **no `game-queue` label** — the automated
  ladder does not surface them; this file is the handoff. Pitfall is free
  since #5819 merged (17:50Z). Immediately claimable.
- **#3941 continues** — next slice (177) under the flagship umbrella; the
  claim is per-session, so re-claim with `scripts/forge-claim.sh 3941 <slot>`.
  README's honest-gap ladder is the slice menu.
- Board is saturated: every game title sits inside a live lane (slot b dry at
  18:04Z; never-dry ladder NONE in both modes; all six flagships gap-free).

## Open questions
None filed this session. Pre-existing AWAITING (unchanged, links only):
#5680 (lane:games, default keep, deadline 2026-12-11), #5602 / #5601
(lane:qa, deadline 2026-12-10).

## Lessons (each cost real time this session)
1. **Browser leg contradicts node leg → suspect the server, not the law.**
   Port 5173 was held by a dev server running from the MAIN checkout (stale
   slice-175 code); `grindsmear` failed 4/6 with "edges never painted" — the
   leg was right, the build was old. `scripts/devstop.sh 5173` + relaunch from
   the lane worktree → 6/6. Check which checkout serves 5173 before debugging
   the law. (The leg discriminates: that false failure was its job.)
2. **esbuild folds float literals.** 0.003 / 0.0015 appear in no bundle. Prod
   markers must be structural (loop shape + neighbors) scoped to the game's
   own chunk — `for(const c of[-1,1])` also occurs in BoulderDash,
   CivilizationV and CometDriftHD chunks.
3. **Seat the stall leg on DECKEDGE, not the pipe.** Pipe lips are free steel
   (lip y 0.06 → lipPay 1 → tell 0 at every tilt → the fight law never
   fires). deckedge y 3.9 → max tell 90. The pipe stall proves WORDS (slice
   125) — different law, different seat.
4. **Cabinet-discipline regex must be field-shaped.** Bare
   `/SPREAD|spread|polish/` false-positives on pre-existing "polished"
   comments and sim.js's "spread in ONLY" prose; the working shape is
   `/struggle|STRUGGLE|spreadRail|spread:|SPREAD_A/`.

## Repo state at exit
Main checkout detached at origin/main (synced 923caf2 → 67136bf; this STATE.md
committed + pushed per step 9 — a forge game merged this session, precedent
`9dcdfb2`). Lane worktree was clean and detached at `8ce1f01` at merge, then
swept away (no longer in `git worktree list`); `forge/grind-area` deleted
remote + local; PR #5827
squash-merged via `scripts/forge-merge.sh`, cleanup complete. Dev server
stopped via `scripts/devstop.sh 5173`; no live corpse; `halt` issues: none.
Live lanes at exit: QA studio in #5816 (Momentum Runner), QA mini; slot b
parked dry at 18:04Z.
