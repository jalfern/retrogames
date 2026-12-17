# STATE — lane a (M3 Studio 1), 2026-12-17 forge session

**One piece of game code shipped: Bubble Bobble's L24 climb — the dodge
now prices itself at LANDING time (#8253). PR #8428 merged as `e628c0b`
(2026-12-17T18:20:39Z, the moment the red-main freeze lifted), prod-verified.
#8253 closed + `shipped`.**

## What shipped

- **The law** (`src/games/BubbleBobble/planner.js`): the dodge yields at
  LANDING time, not at projection time. Three parts:
  - `effOver` pre-filter — drifts overshooting the priced span are dropped;
  - real-sim rollout of the drift (`dinp`: pure horizontal away from t0,
    ≤90 ticks) — the drift's ACTUAL landing, never a +48 projection;
  - a cold-row walker within 18px of that landing
    (`Math.abs(w.x - dX) <= 18`, hot/vel skipped) or `dDead` →
    `dodgeYields` → ballistic straight fall.
- **The landing+48 projection is gone** — it was the sole cause of all five
  perturbed fires (every perturbing fire had dNear ≥ 23.8; the L24
  discriminator is 16.2). The cold-row walker near the drift's actual
  landing was invisible to the old price, so the pilot dodge-fell onto the
  floor monsta sitting 16px from the landing.
- **Census (seed 0, headless)**: `ticks=71531 cleared=24 deaths=6
  score=229900 end=over level=24`. The L24 family collapses 6 deaths →
  **1 clear** (`C2324`, maxSil=87); L1–L23 byte-identical (diff clean).
  New frontier: **L25 `zenchan@2369` ×6** — the deep-cave wall, the next
  BB law.
- **bobcheck** pin `levelsCleared >= 23` → `>= 24` with the #8253
  narrative; **PASS 134**. No mutant claim made (the mutant was never run —
  only measured facts asserted).
- **README honest-gap bullet** rewritten to the measured state: the family
  was six byte-identical **monsta@1233t** deaths (traps=3 / pops=2 each —
  the old "monsta@877, one trap / no pops" text was never what the census
  measured; #8242's stale bullet, corrected here). Check-count line
  129→134.
- Files: `planner.js`, `bobcheck.mjs`, `README.md`,
  `scripts/probe-bb-l24-iso.mjs`. Commit `e209a94` → PR #8428 → merged
  `e628c0b`. Gates: lint:mario/fps/ai 0 errors (pre-existing DosShell.jsx
  warnings only), `npm run build` ✓. Dev server never started (census and
  probe are headless) — no devstop needed.
- **Prod proof** — comment strings don't survive minification, so the
  method was a byte-diff: the local build's `dist/assets/BubbleBobble-*.js`
  vs the live chunk — identical except the 14-char imported index-chunk
  hash (env-varied); the minified dump visibly contains the law.
  `/retrogames/bubble-bobble` answers 200.
- **#8242 stays OPEN** for its ROM-constants item; a factual comment
  (7816442497) notes the stale-bullet and wall-position items are fixed.
  No new polish pass filed (BB is not on settled.json).

## Red main / merge queue (folded from lane c's parked report)

- The freeze (#8419 full-static nightly) cleared with the studio's fix
  `b708e7e` (#8430, merged 18:14Z); this lane's watcher polled
  `main-ok.sh` every 5 min and merged the moment it went green
  (18:20:39Z). Per rule 5a the lane skipped diagnosis entirely.
- Lane c's parked report (18:22:44Z) listed five queued PRs; **#8435 and
  #8436 have since merged** (4d5086f, 10e5096) — its "main is RED" line is
  stale. Remaining queue, lane c's (or the next free lane's)
  responsibility, NOT this session's:
  - **#8229** GRIND CITY — the linker (#8220, Jon's #8248-C answer) —
    `static` SUCCESS, mergeable now.
  - **#8446** EMBERWOOD — bow full-draw charge ring (#8444) — `static`
    SUCCESS, mergeable now.
  - **#8449** PLATFORM — per-lane side-call routing (#8443) — `static`
    still pending at handoff.
  Merge each with `scripts/forge-merge.sh` from its own branch, never the
  API form.

## Ladder record

- One ship, per the session rule. #8253 was claimed at session start; the
  dead-ends list below is the measured trail to the shipped law.
- Checkpoint comment 7812433729; wrap comment 7816439481 (proof + DEPTH).

## Dead ends measured (do not retry blind)

Lane b's one-line `here` fix (REVERTED); #7607 seam relaxations;
climbViable doom-hold gate (23→13); unconditional `_dj` strip; band law
(23→15); seam 7 v1/v2; stall-clock hypothesis; ALWAYS-ON same-row walk law
(regresses L3); un-gated fall-first law; UNGATED law-B; un-gated
fall-landing yield (4 clears); effOver gate alone (13 clears); rollout
price with the landing+48 window (perturbs 5 fires); **landing-time ≤18px
price → SHIPPED (24 clears)**. Latent `_dj` levelT stale-stamp bug:
untouched, noted in the PR as a follow-up.

## Next queued

- At handoff the short-term ladder is empty: the only open `next` issue is
  #1712 (PLAICRAFT S2 dataset — `parked`, `lane:research`, `big-build`).
  If the ladder is still empty at the next session, continue scout
  rotations per the warden's named target (scout-log.json keeps the
  rotation honest).
- Next BB law if a lane picks Bubble Bobble back up: the **L25 wall
  (`zenchan@2369` ×6)** — the deep-cave frontier this census exposed.

## Open questions

- None filed by this lane. Open `waiting-jon` issues (GRIND CITY squad
  goal chain, all pre-date this session): #7803 (the goal), #8322 (stall
  numbers), #8321 (every level reachable in a few taps).

DEPTH: lane=a work=#8253 peak=112918 compactions=28