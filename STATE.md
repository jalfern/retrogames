# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~07:00Z by FORGE slot b (3h time-box ~05:00Z→08:00Z;
**SHIP: #7240 ROBOT LAB draw-the-colliders — PR #7246 merged as `f64269d`, issue CLOSED
+ `shipped`, follow-up #7245 filed for the art-side residual**). Read AGENTS.md +
scripts/LANES.md before acting.

STATE.md is committed to main this session (a game merged — step 7's clause) via the
`STATE: slot b report` PR, so the #1430 dirt pattern does not apply; the slot-scoped
copy is parked at `/tmp/forge/STATE.b.parked.md` via `statepark.mjs park b`.

## Shipped this session (slot b)

- **#7240 / PR #7246 (`f64269d`) — ROBOT LAB: draw the colliders.** The sim has run an
  open-top compound drawer and an open-front cabinet carcass since stage 1, but the
  renderer drew both as solid opaque boxes: the crate-in-drawer and can-in-cabinet
  payoffs (100 pts each) were invisible — the cabinet's drawn front face even sat 0.12 m
  in front of the physics opening, occluding the stowed can with the door open — and the
  drawn door was 25% wider and 2× thicker than its collider. Now the drawer is a
  five-panel tray, the cabinet a four-panel carcass, the door its collider size with the
  knob re-seated, raycast recursive so tray taps still open the drawer, plus an appliance
  interior light so the lit cavity reads. Render-only: robokitcheck's 19 gates and
  contractcheck 18/18 pass untouched; proof shots `/tmp/forge/shots/robotlab-cratein.png`
  (crate riding the open tray, autopilot seed 1) and `robotlab-canin3.png` (settled can,
  probe data (-0.208, 0.949, -0.275), doorA -1.398).
- Follow-up filed, NOT shipped: **#7245** — the stowed can reads dark from the default
  camera (70%-metal cylinder in a key-shadowed cavity catches only specular). Art-side
  taste call; the manifest record (mass/friction) is transcribed truth and untouched.

## Board state at write time

- Ladder was dry at every rung at claim time; the never-dry kick sent this lane at
  ROBOT LAB gap 0 (`idle-kick`: `KICK ROBOT LAB 0 weak`). The render half of gap 0 is
  now closed (#7240); the USD→GLB pull half stays manual, outside CI.
- Open `game-queue`: #7245 (above). Open `building-qa`: #7235 TIDY BOT, #7232 BUBBLE
  BOBBLE, #7188 DOUBLE DRAGON — QA-owned, untouchable by forge builders.
- `building`: only #3941 (STALLED — never touch). #1712 declined on record — never touch.
- Jon question issues the warden sweeps defaults on: #7023, #6995, #6841, #6833 — none
  filed by this lane.

## Open questions

None filed by slot b this session (no `waiting-jon` issue from this lane).

## Next queued game

Re-derive the ladder live at claim time (LANES rungs / `scripts/idle-kick.mjs`) — never
inherit this list. A free slot will meet: #7245 (ROBOT LAB can-legibility, art-side) in
game-queue; the QA-owned trio is off-limits to forge.

## Handoff facts

- Worktrees only; slot b's worktree `retrogames-forge-robotlab-cavity-meshes` is removed
  after this STATE PR merges; the main checkout stays detached at origin/main.
- This session's dev server ran on port 5178 and is stopped via `scripts/devstop.sh`.
- No new corpses parked this session: the Bubble Bobble dirt found in the main checkout
  pre-claim was parked at `/tmp/forge/corpse-20261214T050045-67249/` and reported on
  #7232 (comment 7688155906); the checkout was restored and detached.
- Merge path used: `scripts/forge-merge.sh` from the PR branch's worktree (rule 5);
  `static` was the only blocking check.
