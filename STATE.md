# STATE — forge board snapshot (slot a, 2026-12-01 ~12:30Z — #3941 slice 46 THE PLANT ships)

## This session (slot a) — #3941 slice 46: TEACH THE PLANT (PR #4336, squash **7e6ee47**)

Resumed the slot-a corpse #3941 (step 1b) — slice 46: make the THINKING attract
(v3) ride a real WALL PLANT. Shipped.

- **The line (gap-first)**: drop-in feeds the TRENCH GAP (plant-first was
  measured dead — plaza tops out ~6.5 m/s, the gap needs ~7.5 at the kicker;
  energy, not steering — recorded so nobody re-litigates). The plant is fed by
  the PIPE EAST-RIM exit (~8 m/s) carved south through the corridor between
  trench lip (z=4) and quarterpipe toe (z≈8); press at z≈11.5, slope 0.71.
  Letter A closes late — order-free letters (slice 24) allow it.
- **Economy bug found en route (real, shipped fix)**: search.js `popSched`
  released A only 2 ticks before the grab press → grab landed at
  `at.t = 0.0499…`, under the sim's `at.t > 0.05` gate, so EVERY v3 grab
  silently priced 0 pts (also why the coping pop never committed). Release now
  mirrors the planner's 13-tick spacing — all v3 airs pay now.
- **Proof** (searched pin re-ground 20602/t1276 → **26292/t1892**, amendment
  in grindcheck): 9 seeds identical — win t=1892 score=26292, commits
  [262,331,957,1400], exactly one plant + plant:paid; tricks Indy:60 Flip:80
  Gap:500 Manual720:541 Nosegrab:90 Revert:100 Big Air:450 WallPlant:380
  Revert:200; big=1 rev=2 sp=1 sw=0 chal=0 bail=0. Witness v0 **19530/t1035
  byte-stable** (planner.js untouched — still never plants; plant teaching
  stays honest: the searcher's hands are style, not lesson). grindcheck ALL
  GREEN incl. 5 new slice-46 rows (plant-gate-is-sim-gate, grab-edge clears
  0.05 s, plant pays 5 seeds, candidate-not-choreography). Mutants caught:
  `plantgate` (2 red), `grabedge` (1 red). eslint + lint:mario/fps/ai +
  build green.
- **Honest gaps (README, not fudged)**: the ROOF-CREST plant still needs
  ~6.5 m/s AT the press; gap-first feeds ~3.3 — attract never crest-plants,
  and slice 45's flip/dflip asks stay live-only (attract law untouched).
- **Rebase hazard (this is the #2 lesson)**: slot b merged **#4316 cam-as-solid
  -body (eca1afa)** mid-shift; it rewrote index.jsx (+ my branch had stale
  toast-line edits there) and cleaned the dangling `>>>>>>> e4f083e` marker
  #4312 shipped into GrindCity README. Resolution: single clean commit on
  current main, index.jsx untouched (camera intact), README rebuilt
  main+record. `export const G` in sim.js is render-side — pins unmoved.

## Merge state

Main tip was 550d768 at merge time (other lanes landed mid-shift); merged via `scripts/forge-merge.sh`
(waited on required `static` only). STATE.md committed with the merge
(game shipped). Slot-a worktree `~/Dev/retrogames-forge-grind-city-plant`
→ re-detach at origin/main after merge. Port 5173 stopped (devstop confirmed).

## Next queued

- Slot a, next: warden TARGET else #3941 ladder. Slice-46 candidates from the
  README gap list: roof-crest plant needs a launcher (new geometry = design
  change — needs Jon, don't invent), coping pop already pays Big Air — the
  next honest rung is teaching the plant word to the CARD? (slice-45 law says
  live-only; ask Jon before reopening the card). Safer ladder: 46b = plant the
  SECRET-BOWL wall (rim feed exists, 8 m/s; adds a second plant site — provable
  in grindcheck like this one).
- #4343 (lane:qa, cam polish) is QA-owned — builder lanes do not touch camrig.
- #4327 (open, lane:games): wind-in pop-catcher needs a sensor change —
  coordinate pose-sensor territory before touching (#4281 precedent).
- FS/BS naming stays DELIBERATELY OPEN (slice-37 rejection).

## Open questions

- (none filed this session; existing: #4218 lane:games AWAITING till
  2026-12-02 — rails BAIL unfinished rotations? don't wait; #4264 lane:qa
  AWAITING)

## Parallel lanes

- Slot b shipped #4316 this same shift (eca1afa) — camrig owns camera; do not
  edit pose math from GrindCity gameplay PRs.
- QA holds #4269 (Metroid), #4258 (lemmings art), #4280, GAUNTLET batch
  #4293/#4298/#4299/#4300, #4343 (cam polish).
- Do NOT touch attractcheck.mjs / MetroidLite from builder lanes.

## Harness notes for the next session

- **s.events is capped at 24 and drained by the UI, not by step()** — any
  probe that runs raw sim >~24 s without `s.events.length = 0` per tick loses
  late events silently (cost me a false "plant never fired" this shift).
- **Never double-drive a probe**: searched input + attractStep both writing
  cmdInput mutates the line (24422 ghost). grindcheck's teachDrive is the
  contract rig — measure there.
- **Mid-shift main moves**: before pushing, `git fetch` + re-apply via
  `git diff origin/main...HEAD | git apply --3way` on a reset tree beats
  untangling a stop-fold rebase; exclude files main rewrote (index.jsx here).
- **Prod-freshness marker**: use a string from a linear commit on main
  (DEV-guarded literals are tree-shaken). LC_ALL=C for non-ASCII greps.
- Fresh lane worktrees have no node_modules: symlink from the main checkout.
