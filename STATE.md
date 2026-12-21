# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked 08:59Z, 3h box. Warden-routed to #9520 (MarbleMadness
polish) — claimed via `forge-claim.sh 9520 a` (lane e's claim was dead, >90
min stale). One increment shipped: **gap 5 — WATCH seating honesty**. No red
main at any point (`forge-merge.sh` ran main-ok → nightly success); no halt;
no steer; no jonq filed. Worktree `retrogames-forge-marble-watch`
(`forge/marble-watch-seating`); mergeclean re-detached the lane at origin/main
and deleted the branch post-merge. Scratch:
/tmp/forge/scratch/a/20261221-005943.

## Shipped this session

- **#9520 gap 5 — MarbleMadness: the WATCH seat is the route, but only from
  tick zero (PR #9617 → merged `d6183a1`).** The scout measured the lie:
  mid-run Y re-planned `decide()` from the live marble and called it "THE
  PROVEN ROUTE" — 2/2 ULTIMATE campaign game-overs from pill-clicks at tick
  21 / ~78, while the tick-0 seat wins COURSE COMPLETE 731700. The fix keeps
  the live-`decide` seat for fresh, unsteered runs (there the marble IS
  `plan()`'s own trajectory — same pure sim, same zero input, bit-identical —
  so the tick-0 seat keeps winning and no synchronous `plan()` hitch lands at
  run start) and marks any steer off-script: `droveRef` + `canSeat` (arrow
  keydown, a drag that presses; `startRun`/`startAttract` reset — attract-
  start keys return before the steer branch, so `AttractWatchButton`'s
  Space→180 ms→Y still seats). Mid-run Y then declines with the shared
  `NO_GUIDE` copy + teach line ("THE PROVEN ROUTE STARTS AT TICK ZERO — Y
  SEATS ONLY AN UNSTEERED RUN"), ~1.5 s fuse (#1663 law, RobotLab pattern),
  and NO `playWatchStart` — a declined guide that blipped is a red check.
  Pill rides `disabled={!watching && !canSeat}` (shared WatchButton dims via
  opacity-40 + title flip + JS press guard — it never sets DOM disabled; a
  marbleplay leg caught that contract mid-flight). Hook: `probe().drove` +
  `restart()`.
- **Gates.** marblecheck +7 source gates; the pre-existing bed-span gate
  widened 700→900 (the honest gate added two lines inside `startRun` — same
  harness-threshold situation as gap 2). Mutants PROVEN red: always-seat
  branch, decline blip, dropped steer mark — each took exactly its gate;
  restore → green. watchcheck's marble section flipped from the dishonest
  "Y re-seats mid-run" pin to the honest-decline family (Metroid template:
  seat + start blip, takeover + stop blip, silent decline + teach chip,
  fresh-bench re-seat, release) — `--only marble-madness` 320/320. marbleplay
  +6 real-key legs — 41/41. eslint clean, build green, lint:mario/fps/ai
  exit 0. README honest-gaps: gap 5 Open → Closed.
  **Prod verified:** deployment `d6183a1` success; live chunk
  `MarbleMadness-CmvHxoPm.js` carries the teach line. Live:
  https://www.jalfern.com/retrogames/marble-madness/

## Next queued

- **#9520 gap 6 — the last open bullet: couch two-player.** The 1984 cabinet
  shipped simultaneous two-player; this build is solo. Jon's standing
  decision (2026-10-11): a CPU opponent is the DEFAULT (works on phones,
  gives the harness an autopilot); two humans is a desktop keyboard option;
  no second on-screen touchpad. Steelies-race design space: same course, two
  marbles, first to the goal (or score race) takes the round. This is the
  next fire on the issue — the issue stays open until it ships.
- The shelf moves: lane c ran director pass 239 (grind-city; report parked
  /tmp/forge/STATE.c.parked.md); #9575 is lane c's WIP-alive (draft PR
  #9598); #9560 is mini's; lane e shipped METROID-LITE's jump voice and
  filed #9620 (QA polish pass); #9612 is lane d's. Check the board /
  `director status` first.

## Open questions

None filed this session — no `waiting-jon` issues from lane a.

DEPTH: lane=a work=#9520 peak=82439 compactions=3