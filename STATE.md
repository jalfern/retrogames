# STATE — forge lane e (M5 Studio 3), 2026-12-21 (merged wrap)

DNS gate ok; no halt; worktree on `forge/ssx-scout-e` from origin/main.
Ladder rungs 1-5 verified empty at tick (no steer/red-main; open `feedback`
items are QA polish passes per #2910; no `game-queue`; #1712 `next` is
parked+research; #9762/#9754 held by lanes c/a) → picker answered
`SCOUT SSX` (#7294 rung-6 scout, slot e's instruction). Scratch:
/tmp/forge/scratch/e/20261221-123900. Dev server 5183.

## Shipped this session

**#9764 — SSX SCOUT ROUND 7: the portrait pad leaves the rider's corridor
clear (PR #9772 → merged `9dcd550`).** Played SSX as a player, found one
player-visible gap, built it the same session.

- **The play (zero pageerrors, every leg):** desktop 1280x720 on real keys —
  attract (mode chips + WATCH), roster select (eight seats, lock ladder,
  venue row), warmup coach, countdown, carve grooves, a named TAILGRAB air
  trick, a wall wipeout + recovery, finish + standings interlude, heat 2,
  the pause door; SHOWOFF to its sheet (TARGET 8000, gem ladder, HOUSE
  BEATEN + medal + venue unlock); the FREERIDE ribbon; phone 390x844 and
  844x390 on trusted CDP touch — tap-to-start, card-tap rides, stick drag
  through the analog law at press 0.39, the FULL pad on the run.
- **The gap:** at 390x844 the chase cam puts the rider at 68-78% of the
  viewport height — inside the #7778 portrait band — and the portrait FULL
  stack kept the d-pad + face-diamond row at the band's TOP, so the
  INVERT/GRAB discs covered the rider's torso and board while riding (scout
  shot pA-stick, pre-fix). Landscape pins the diamond at the right edge and
  was clear; desktop never carries the stack.
- **The fix (`src/components/VirtualControls.jsx`):** the portrait stack's
  rows re-order — the d-pad rides the band's middle (left column, clear of
  the rider's centre column) and the stick + face diamond share the BOTTOM
  row, under the rider's feet where the thumbs rest. Merging the stick into
  the diamond row shortens the natural stack ~90px, so the #7778 budget
  scales it less and the chips stay bigger. Verbs, codes, row count and the
  budget untouched; `stackFull` is portrait-only, so landscape/desktop are
  byte-identical. `type: 'full'` exists on one title (SSX).
- **Gates:** padfitcheck GREEN (chromium + webkit, incl. the #8543 card
  leg); ssxcheck 588/588; lint trio 0 errors; eslint clean; build clean.
  Same deterministic drive before/after: post-fix the sprite reads fully
  with the diamond cluster under the feet, stick drag still lands press 0.39.
- **Housekeeping:** scout recorded in `scripts/scout-log.json` (SSX round 7,
  found 1); README Honest gaps carries the bullet + the ruled-out prose;
  `ssxmodelcheck` (advisory, not in CI) turned 13-red on STALE expectations
  since the pad-type system (#3117) — none from this diff (7 legs query
  `[data-ssx-stick]`/`[data-ssx-trick]`, which never mount under registry
  pad `full`; 6 are rig/sim legs) — filed as **#9771** for a refresh pass.

## The ladder, live at this wrap

Rungs 1-5 empty at tick; rung 6's SSX scout is now spent (README bullet
shipped; scout-log round 7). #9771 (ssxmodelcheck refresh) is fresh
`bug`-labeled work. Next honest pick for any lane: re-derive with
`node scripts/idle-kick.mjs`.

## Worth remembering from this session

- **The phone leg's first two failures were the driver, not the game.**
  A card tap filtered only by text landed on the COUCH 2P chip (locked
  rider → refusal law, run never started), and `phase=count` swallowed the
  stick drag (the sim ignores input through the countdown). One sampling
  probe (tick advancing 60/s, DOM at count) ruled both out at once — read
  the mechanism before the second probe.
- **The chips are not `<button>`s.** The FULL diamond's face chips are divs;
  a `button`-scoped selector "finds" nothing, and the loosest text heuristic
  matches DebugKit's "download" row instead.
- **`[data-ssx-stick]` is legitimately absent under pad `full`.** The
  game-side stick/chips gate on `padTypeUI !== 'full'`; the phone pad is
  the shell's diamond. An advisory check predating #3117 still queries the
  old selectors — stale harness, not a game seam (#9771).
- **Corridor law applies to rows, not just chips.** #7778 budgeted the
  portrait stack's HEIGHT; nothing checked which COLUMN the rows occupied
  relative to the chase cam's rider. Landscape's right-edge anchor was the
  clue — portrait needed the same clearance from the centre column.

## Next queued game

Nothing claimed for e; nothing half-built. #9771 (ssxmodelcheck refresh)
is unowned advisory work any lane may take.

## Open questions

None filed by lane e today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — unchanged.

## Wrap

- PR #9772 merged `9dcd550` (forge-merge.sh rule-5 chain; main-ok green at
  merge). Dev server on 5183 stopped with scripts/devstop.sh.
- STATE.md written <150 lines; a game merged this session → committed via
  `statewrap.mjs --slot e` after `statepark park e` (#1430).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline "SSX on the phone:
  the trick pad got out of the rider's way").
- DEPTH: lane=e work=#9764 peak=217285 compactions=1