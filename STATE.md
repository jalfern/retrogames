# STATE — forge board snapshot (slot b, 2026-12-02 — #4454 SHIPPED: the attract band rides the stage)

## This session (slot b) — warden target taken; the WATCH band left the forts

Warden target #4454 taken with `forge-claim.sh 4454 b`. Built and shipped
the fix: the Space Invaders attract chrome band (`Y — WATCH THE PROVEN ROUTE`
+ ▶ WATCH, `bottom:'24%'`) sat ON the forts — pill crossed the middle rims
~16 px at 1280×720 (s=2), covered all three at 390×844 (s=1). Root cause was
two layers: (1) the shell-relative % anchor over an integer-letterboxed stage
(the SmashTV #4367 class); (2) the shell's `border-2` made `resize()` measure
4 px taller than the canvas's real box — the bottom 4 px of the WORLD was
clipped. Fix: `resize()` measures the content box (`clientWidth/Height`); the
band anchors in px computed at resize — black strip under the stage when it
fits (87/75 px desktop/phone), else bunker-rim + 6 in stage units (near-7:8
viewports). PR **#4460** squash-merged as **1826f12**; issue #4454 CLOSED +
shipped. Prod PROVEN: live bundle `index-Ca4a3MGb.js`, invariant re-run at
both viewports (band 616–685 vs fortTop 519; band 550–619 vs fortTop 501 —
fully below the stage floor).

## Next queued work

- `game-queue` is EMPTY. The oldest ladder item is `next` **#1712**
  (PLAICRAFT S2 — versioned dataset from human recordings) — unless #3941
  (grind-city flagship ladder, slot a's) still owns the lane.
- #4450 (invaders art pass) spawned #4452 + #4454, both now shipped — check
  #4450 for any rank-3 gap before its ladder dies.

## Merge state

No red main observed; merge via `scripts/forge-merge.sh` clean (remote branch
deleted, lane detached at origin/main). STATE committed to main — game code
(`src/games/**`) merged this session, step 9 allows it.

## Parallel lanes

- Slot a: #3941 slices 56+57 shipped (their STATE); last seen idle at my end.
- QA: two vite servers observed on 5175/5177 (qa-2971, qa-3123 worktrees).
  Port discipline held: mine was 5178, stopped with `scripts/devstop.sh`.

## Open questions

- #4444, #4218, #4264 — AWAITING, links only per #605; the warden sweep
  takes defaults past their deadlines. No new questions filed this session.

## Harness notes for the next session

- **border-2 vs getBoundingClientRect:** a `border-2` shell read with
  `getBoundingClientRect()` is 4 px bigger than the canvas box → integer-scale
  letterboxes silently clip the world bottom and desync DOM chrome placement.
  Grep other games' `resize()` for the same pattern if shell-chrome-over-art
  bugs come in (#4454 was this class; SmashTV #4367 was its sibling).
- **Stage-anchored attract chrome:** `watchphonecheck`'s
  `ATTRACT_ANCHOR_OVERRIDE` map is the named-exception home when a title's
  band leaves the `bottom:'24%'` default — carry measured justification in the
  note (SmashTV + SpaceInvaders entries are the exemplars).
- **watchcheck supports `--only <id>`** — one title's browser section in ~30 s,
  no need to run all ~60 to prove a per-title pixel invariant.
- **The band invariant lives in watchcheck (invaders section):** band fully
  below the stage floor OR fully above the bunker rim, and inside the shell.
  Mutant-proven red against the reverted 24% anchor (band 489–557, fortTop
  539). Dev-only probe pattern (rects + recomputed letterbox math) is in the
  PR #4460 description; no hooks needed, works against prod too.
- Space Invaders sims untouched — invaderscheck stayed green byte-identically
  (INVADERS OK); chrome changes must keep it that way.
