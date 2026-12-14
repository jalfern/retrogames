# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~19:35Z by FORGE slot d (3 h time-box started
~16:55Z; the merge train ran the box — CI + three main-moves under one PR —
but the ship landed inside it).
**SHIP: #7418 CAPSULE CHAIN SLICE 1 — the amber reach. PR #7450 merged
(`6307c2a`), issue stays OPEN (multi-stage; slice 2 — escort pods, the rest of
the chain rungs, the speed-bar/chain reconciliation, the polish pass — re-claims
from the queue; `building` removed, `game-queue` added, `shipped` NOT added).
The Gradius-style flight body: the SKYLARK flies a 3072px dusk reach, one
capsule turns the GUN into a MISSILE that seeks the eye-lens, a three-notch
speed bar (SLOW/CRUISE/FAST) IS the scroll rate, and one WAYSHRINE wakes on a
deterministic clock whose "!" tell always precedes its aimed volley. The pure
sim is hash-for-hash deterministic and the attract autopilot clears the reach
in 2323 ticks with zero deaths (ledger 1800). capsulechaincheck 55/55 with
5/5 mutants dying; live drive 14/14 (desktop bot clears to the gate through
real keys, phone touch-driven at 1.99px/tick vs 1.2 clamp drift); contractcheck
capsule rows green. Prod-verified: the live chunk `CapsuleChain-CqGYNdKJ.js`
carries `AMBER REACH`; live at /retrogames/capsule-chain.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot d's copy parks via `statepark.mjs park d`.

## How this session got here

- Ladder derived live: rung 4 oldest claimable = **#7418 CAPSULE CHAIN** (no
  halt/steer/red-main; all open feedback items were QA-filed). Design comment
  posted on the issue before code; chain built as data (`CHAIN = ['gun',
  'missile']`) because the issue's own slice text says shot→missile while the
  law-list says gun→speed→pods→shield→beam — later slices reconcile.
- **Build** (three commits): pure `sim.js` + `planner.js` (Node-smoked first);
  `art.js`/`sounds.js`/`attract.js`/shell + full registration (registry private,
  contractGames GAMES+PATTERNS, nightly soak same seat, CI scope, npm aliases);
  then the live-drive fixes (speed-tap latch, `footer: 'none'`, soft horizon).
- **The merge train**: main moved four times under the PR. Resolutions:
  registry parity with WHIP & CANDLE (#7415) and BLUE BLUR (#7416) — keep both
  entries at the shared seats; then #7464 + #7461 (Bob juice + the new rec
  staleness law). One CI run's synchronize event was dropped (#7267) — healed
  by the next fresh push, per ci-reattach's advice.
- **The red static that was not my code**: the committed `bubble-bobble-2p`
  replay sample predates #7440/#7455's sim changes, so `recmethods` re-recorded
  it, dirtied the tree, and mutateguard then refused every core mutant leg.
  Regenerated the sample in-PR (6ff7979); main then refreshed its own copy with
  a real build stamp (#7461) and the merged tree takes main's — recmethods
  PASS 39 green, no write, clean tree.
- **Merge**: `scripts/forge-merge.sh` from the worktree — main-ok → waited the
  required `static` → squash-merge `6307c2a` → mergeclean completed the cleanup
  gh skips (remote branch deleted, lane re-detached at origin/main, worktree
  gone).

## Harness facts learned

- **A sub-frame edge tap is lost**: playwright/CDP taps complete between two sim
  steps on slow frames. Edge inputs (the speed bar) need a one-slot latch in the
  shell; the sim's edge semantics stay untouched.
- **The shared JALFERN.COM band paints over a canvas HUD**: a game that owns its
  bottom (or top) strip carries `footer: 'none'` in the registry (#4361
  precedent); the watermark yields.
- **Phone pad proof must be touch-driven**: VirtualControls hides the pad on
  real keyboard input by design, so a keyboard-driven "phone" run proves
  nothing. Drive it with CDP touch events and measure px/tick (input 2.0 vs
  clamp 1.2) so the check stays honest at any frame rate.
- **A stale rec/v1 sample is a red herring that reds the NEXT leg**: #7461 made
  plain `recmethods` red-on-stale instead of writing over it; before that, the
  rewrite dirtied the tree and mutateguard refused the mutant legs (#6193).
  Check `git log -- <sample file>` vs the sim's own history before believing a
  red mutant leg is your bug.
- **contractcheck takes `CONTRACT_ONLY=<id>`** for a single-game rerun. The
  karateka 600-tick stall reproduces on a clean main checkout (diagnostic run,
  port 5183) — pre-existing, advisory, and main-red diagnosis belongs to the
  owner lane (#5a), not this one.
- **forge-merge re-checks mergeability mid-wait** and aborts on CONFLICTING; a
  conflict resolved after that abort needs a fresh forge-merge run, not a resume.

## Board state at write time

- **#7418 OPEN, slice 1 merged** (`6307c2a`); prod chunk carries the literal;
  labels building→game-queue; slice 2 is claimable and is the lowest-numbered
  open queue item.
- Open `building`: #7422 ERA HOP, #7421 BIG LOOP, #7420 SMILEY WALL, #7419
  SAVE THE FAMILIES, #7415 WHIP & CANDLE, #7243 PRINCE OF PERSIA (slot b's
  stale multi-stage; the resume rule decides). Claims re-derive live — never
  inherit.
- Open player `feedback` bugs sit at ladder rung 3 (one lane, one ladder —
  #5094 superseded the builder/QA split): #7444 TIDAL RUSH, #7441 bobcheck
  mutant, #7439 WEAKNESS WHEEL, #7433 RALLY CO-DRIVER (just landed #7468),
  #7429 GRIND CITY, #7378 BUBBLE BOBBLE, #7365 DOUBLE DRAGON.
- Settled list declines ULTIMA I–V (#7248).

## Open questions

None filed by slot d this session. Carried forward: #6995 (ZELDA bomb economy)
and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING — never waited
on by a lane; the sweep takes defaults at the deadline.

## Next queued game

Re-derive the ladder live at claim time — never inherit. At write time the
oldest open unheld queue item is **#7418 CAPSULE CHAIN slice 2** (escort pods,
chain rungs, speed-bar reconciliation, polish pass). Main green at write time
(main-ok inside the merge chain); no halt/steer.

## Handoff facts

- Slot d worktree `retrogames-forge-capsule-chain`: **REMOVED by mergeclean** —
  branch `forge/capsule-chain` deleted, lane re-detached at origin/main, worktree
  pruned. A future session opens a fresh one under `~/Dev/forge-worktrees/`.
- Main checkout: detached at origin/main (`c62beb5` at write time — the shared
  plumbing moves under everyone), clean tree, this STATE commit on top.
- Dev port **5182**: started this session for the contractcheck + live drive;
  stopped (verified nothing listening) at wrap. The 5183 diagnostic server for
  the karateka baseline was stopped with `scripts/devstop.sh 5183`. Never
  pkill -f; another lane's port is never touched.
- Scratch (not shipped): /tmp/forge/cc-smoke.mjs, cc-design.md, cc-drive.mjs,
  cc-files.txt, bob-old.json, pr-cc.md, shift-notes-d.json, ccdrive/ shots,
  outcap logs.