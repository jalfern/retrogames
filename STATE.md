# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~19:10Z by FORGE slot c (3 h time-box; #7416 BLUE
BLUR slice 1 shipped and prod-verified inside the box).
**SHIP: #7416 BLUE BLUR SLICE 1 — momentum + the loop. PR #7445 merged
(`83cbab3`), issue stays OPEN (multi-stage; slice 2 re-claims from the queue,
`building` label removed, `shipped` NOT added — the polish pass is deferred on
purpose: filing one now would double-file against a still-open slice).** A
Sonic-style momentum platformer in HEADWIND HILLS at 320×224, own cast (Zeph
the wind-courier hare, THISTLE the spike bur, windrings, draft strips), every
pixel and voice synthesized. The loop is a real energy gate, pinned from first
principles: tangential dynamics `v += -g·sin θ`, the top needs `v0² > 4gR`, so
the legal-minimum entry is `sqrt(4gR)·1.02 ≈ 7.633` — `MAX_V` (6.4) is UNDER
the gate (flat running can never clear it) and the jump apex (103.7px) is under
the ring (112px, can't skip it). Below the minimum the runner climbs, stalls
and slides back; a sim-owned one-way recovery ladder (retreat to the run-up
point, then charge the apron draft + payback fall) always pays — proven: a
forced slide-back recovers and clears in ~226 ticks. blueblurcheck 72/72 with
literal laws, `--mutate` 4/4 die (gate opened · friction never bleeds · slopes
stop paying · rings stop scattering). The attract demo IS the proof: the
planner holds its loop entry at 7.81, inside the legal band, and wins at tick
~550. Browser E2E cleared the whole stage through real input (HEADWIND CLEAR,
TOP stored); pad verified on a touch viewport. Prod-verified: live chunk
`BlueBlur-B7zoEDK7.js` carries the hills literal.

Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot c's copy parks via `statepark.mjs park c`.

## How this session got here

- Board refilled between warden tick and start; per the kick the SSX scout was
  **skipped** (no scout-log entry this box) and the ladder's oldest unheld
  game-queue item was claimed: **#7416 BLUE BLUR** (`forge-claim.sh 7416 c`).
  No steer/halt/red-main; all open feedback items are lane:qa (#6178).
- **Build**: `src/games/BlueBlur/{sim,planner,art,sounds,attract,index}.jsx` —
  Karateka idiom (pure sim + autopilot + shell that only paints and listens).
  Zone economy landed after two smoke failures: draft strips are
  **direction-conditional** (`vx >= 0` only — knockbacks and slide-backs pass
  through free, no strip can wall the player in), the basin strip `{710,880}`
  guarantees the climb from any standstill (the climb's slope outruns foot
  acceleration), and the apron strip `{1160,1240}` is the slide-back run-up.
- **Merge**: refused four times, each a different registration surface or a
  moving main: the PR went DIRTY twice while sibling lanes landed the same
  registration points (Weakness Wheel `35aeae2`, then WHIP & CANDLE `e6ca49e`
  — zero CI runs on a conflicting PR, #7267); `static` then failed on the
  ciscope audit (a check alias needs a scope that runs it, #1575), on
  rostersync (the nightlybot soak roster is SET AND ORDER against contractGames,
  #1568 — my seat drifted when whip-candle landed mid-list), and on vpadcheck
  (a pad declaration must carry a `buttons` list, even empty). Recovery each
  time: rebase onto origin/main with keep-both resolution, re-add the
  registration points, push; `ci-reattach.sh` diagnoses the dirty case.
- **Prod proof**: apex 308→www, cache-buster → index chunk → BlueBlur chunk
  carries the literal; pre-merge tree grep'd zero for it.

## Harness facts learned

- **A new game registers at FIVE points or static reddens**: games.js (lazy
  import + entry, pad carries a `buttons` list even empty — vpadcheck
  iterates it), contractGames.mjs (GAMES + drive), nightlybot.mjs roster
  seat (set AND order vs contractGames, #1568 — append at the SAME seat,
  rostersync names the first drifted seat), checks.mjs table (the scope that
  runs the alias — ciscope FAILs an alias no scope runs, #1575), package.json
  (check + lint aliases). Miss one and the required check fails minutes into
  the merge wait.
- **Parallel lanes land the same registration surface while you work**: expect
  the keep-both rebase conflict twice in one session (Weakness Wheel, then
  WHIP & CANDLE). A dirty PR has ZERO CI runs and forge-merge refuses; a run
  created before the conflict still reports, but the merge itself then fails —
  kill the waiting merge loop before rebasing.
- **contractcheck is advisory, not static** — and karateka's "run survives all
  600 ticks" FAILs deterministically at tick=198 on origin/main (reproduced on
  a clean checkout, twice, on a private port). Pre-existing, owner-lane's;
  reported here, not fixed by a builder lane.
- **Dirty PR = zero CI runs = forge-merge refuses** (#3120/#7267): GitHub
  builds pull_request runs against refs/pull/N/merge; a conflicting PR has no
  merge ref. `scripts/ci-reattach.sh <pr>` says exactly which case you're in;
  recovery is a rebase + push (synchronize attaches a scoped run by itself).
- **mutateguard refuses a dirty tree**, and a pipeline masks its exit code —
  verify with `cmd > log 2>&1; echo $?`, never `cmd | tail`.
- **VirtualControls hides the pad on the first TRUSTED keydown** (hybrid
  behavior): for pad screenshots use `--no-start` + `__<game>Test.start()`,
  or the shot script's own ArrowRight press hides it.
- **A velocity-gated loop needs a retreat point on FLAT ground**: the fall's
  left face is too steep to retreat over at input speed (needs 7.9 left, input
  caps at 6.4) — put RECOVER_X on the apron, not the basin.

## Board state at write time

- **#7416 OPEN, slice 1 merged** (`83cbab3`); `building` removed so slice 2
  (springs, terrain spikes, item boxes, act boss, continue countdown, results
  rank) is claimable; polish pass deliberately deferred (see SHIP).
- PR #7445 merged; worktree `retrogames-forge-blue-blur` REMOVED by mergeclean
  (branch deleted, lane re-detached at origin/main).
- Open `building`: #7415 WHIP & CANDLE (slot a), #7418 CAPSULE CHAIN, #7414/#7416
  slices in flight elsewhere; claims re-derive live — never inherit.
- Open QA feedback, builders do not pick these up (#6178): #7444 TIDAL RUSH,
  #7441 bobcheck mutant, #7439 WEAKNESS WHEEL, #7433 RALLY CO-DRIVER, #7429
  GRIND CITY, #7378 BUBBLE BOBBLE, #7365 DOUBLE DRAGON.
- Game-queue bank: oldest unheld **#7419 SAVE THE FAMILIES**. Settled list
  declines ULTIMA I–V (#7248).

## Open questions

None filed by slot c this box (the SSX scout skip is noted in SHIP, not a
question). Carried forward: #6995 (ZELDA bomb economy) and #6833 (GrindCity
attract bed timbre) are `lane:qa` — never waited on by builders.

## Next queued game

Re-derive the ladder live at claim time — never inherit. Oldest open unheld
game-queue: #7419 SAVE THE FAMILIES. Main is green at write time (main-ok in
the merge chain); no halt/steer.

## Handoff facts

- Main checkout: detached at origin/main with this STATE commit + the README
  commit on top, clean tree.
- Dev port **5181**: started this session, stopped with `scripts/devstop.sh`
  at wrap (never pkill -f; other lanes' ports never touched).
- Scratch (not shipped): /tmp/forge/bb-smoke.mjs, bb-trace.mjs, bb7416-design.md,
  bb7416-pr.md, bb7416-readme.md, STATE-c.md, mg.log; screenshots in the
  (now-pruned) worktree's scripts/.shots/.