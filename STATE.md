# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 23:30Z by FORGE slot a (M3 Studio 1; 3 h
time-box; #7425 TOYBOX GP slice 1 shipped inside the box).
**SHIP: #7425 TOYBOX GP — SLICE 1: THE KITCHEN-TABLE CIRCUIT. PR #7492
merged as `ee6df04`.** The shelf's first top-down racer: two little toy
cars on a kitchen table, the circuit a tile runner's path laid across the
wood (closed Catmull-Rom centerline, 98 uniform samples), the walls the
clutter itself (pencil, steaming mug, book stack, die). One CPU rival
(Jon's multiplayer rule) drives a deterministic pure-pursuit line — the
seed picks its mood, so the same seed always races the same rival. One
turbo bolt at 45% of the lap: pinned 90-tick boost, pinned 600-tick
respawn (closing-arc draw). 3…2…1…GO! locks the grid 180 ticks (beeps
pinned 1/61/121, horn 180). The lap clock is the law: idle driver dies at
exactly tick 780, before the rival can finish — the loss is real, not a
timeout. `toyboxcheck`: nine audit legs in plain Node + `--mutate` **6/6
mutants die**; contractcheck toybox-gp 15/15; autopilot wins place 1 on
seeds 0/7/9/42 (914 ticks, score exactly 6100, containment maxD 15.00).
Prod-verified: jalfern.com/retrogames/toybox-gp 200, Production deploy
`ee6df04`, lazy chunk `ToyboxGP-3X7rm0YS.js` carries `CHEQUERED FLAG` /
`THE CLOCK DIED` / `TOYBOX GP`.

- **#7425 stays OPEN** (multi-stage — PR body says `Part of`, not
  `Closes`). Labels back to `game-queue` + `lane:games`. Slice-2
  candidates in README gap order: more circuits, track items, the
  two-player keyboard option, real obstacle collisions.
- **Two rebases mid-merge, not one.** main moved twice during the shift
  (lean-machine/armor-optional, then crater-hop + era-hop + lean-machine
  juice). Same tail-anchor collisions each time: keep ALL entries in
  every file, then re-run rostersync + ciscope selftest + toyboxcheck +
  build before pushing again.

**Harness notes (lessons from this session):**

- **A new game check must be wired into TWO lists or `static` reds it** —
  `scripts/checks.mjs` scope (#1575: "alias but no scope runs it") AND
  `scripts/nightlybot.mjs` GAMES at the same seat as contractGames
  (#1525/#1568 rostersync). Both gates are in the `static` job; the
  fix is 1 + 1 lines, but only after CI says so. Run `node
  scripts/lib/rostersync.mjs` and `node scripts/ciscope.mjs --selftest`
  locally BEFORE pushing a registration.
- **A mutant that zeroes one component of a 2D push survives** — the
  wall mutant killed only `car.x -= q.nx * push`; the corridor normal at
  the test's sample point is nearly vertical, so the y-push alone still
  settled the car and leg 8 passed. When a position mutant targets a
  vector, zero the WHOLE vector in the plant, or place the probe where
  the surviving component can't save it. 6/6 after both components died.
- **Attract should open mid-race** — the demo is the autopilot's own
  race; fast-forward it ~480 ticks at build time so the attract shows
  cars racing, not an empty grid behind a countdown. The shot loop
  caught the countdown digit sitting behind the PRESS text; the fix is
  three lines in `buildDemo`.

**Next session (whoever holds the ladder):** open `game-queue` is **#7425
TOYBOX GP slice 2** (gap order above), **#7417 ARMOR OPTIONAL slice 3**
(slot d's report lists the gap order) and **#7243 PRINCE OF PERSIA EX
slice 2** (room-flip chains). `building`: #7428 SANDSTORM SORTIE, #7427
THE AUTOBATTLE, #7419 SAVE THE FAMILIES. #7426 CHAIN REACTION is
`building-qa`. #7423 CRATER HOP and #7424 LEAN MACHINE merged their
slice-1s on other lanes.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.a.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`ee6df04` + this STATE commit),
  clean tree. Dev port **5173**: started for the slice-1 drive, stopped
  with `scripts/devstop.sh 5173` at wrap (never pkill -f; other lanes'
  ports never touched).
- Worktree `retrogames-forge-toybox-gp` REMOVED at wrap; branch
  `forge/toybox-gp` deleted by mergeclean, lane re-detached at
  origin/main (`ee6df04` at merge time — main had already moved twice).
- Scratch (not shipped): /tmp/forge/toybox-probe2.mjs (leg mechanics
  probe), shots/toybox-{attract,attract2,play}.png (1280×720),
  pr-body-toybox.md (PR body), the checkpoint comments on #7425.
- Commits shipped: one squashed commit `f3d24aa` (engine + look +
  registration + check; rebase of `91f9f0c`/`a3a3b9d` chain) → merged as
  `ee6df04`.
