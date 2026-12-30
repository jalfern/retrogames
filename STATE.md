# STATE — forge lane a (M3 Studio 1), session 2026-12-29/30, 3h box — one ship

## Shipped this session

### MISSILE BATTLE: the killer satellite — the menagerie's last seat
### (#12565 → PR #12573 → merged f8bc984, live)

- Ladder walk (slot a): rungs 1–5 claimed nothing at session start — no
  halt, no steer, no red main, no open player-feedback meat, game-queue
  empty. The rung-6 scout stamp on MISSILE BATTLE (round 2, #12565) is
  this session's work; round 1 (#9467, 2026-12-20) had already shipped
  TOP plus three closed follow-ups (#9494/#9704).
- The scout: full player pass on desktop AND phone 390x844 touch —
  attract, all waves, pause, end card, hall of fame, YOU+CPU duo; zero
  pageerrors on every leg; the phone-pad gap read as artifact #290
  (resolved in a prior round); zero new UI gaps. found: 1 — the KILLER
  SATELLITE, the last enemy of the arcade's original roster, never
  shipped.
- Built + shipped same session (the game is the product):
  1. `kind: 'sat'` rides the bomber's cruise-and-fire machinery
     (scripted altitude, scripted clock, `vy: 0`) in its own band
     **60–74** — above the bomber deck (38–56), below the MIRV split
     altitude (76+). No two menagerie silhouettes share a lane.
  2. Script: 2 attack missiles in SATURATION, 3 in the GRAND finale,
     **cities only** (the bases keep their own warheads); 5 sat
     deliveries per script set, twins mirrored via the vx-flip. Wave 1
     stays satellite-free — the arcade's first appearance is wave 2.
  3. **100 pts** (`CFG.score.sat`) — the richest single kill in the
     game (icbm 25, bomber 45, smart 60). Let it cross and you lose the
     100, not the city: its warheads are ordinary interceptable icbms
     and the escape carries no penalty.
  4. Look: icy-white hull `#e9edff`, solar wings `#2b57c9` that darken
     to `#182a55` as the load empties (the bomber's loaded-vs-emptied
     tell, #3989), red beacon blink every 18 ticks, kill spark
     `#cdd8ff`, orbital-whine launch under the tube thump.
  5. Planner doctrine: sat joins the hunt class (deny the delivery,
     #2306) and wins drop-ETA ties over a bomber by value.
  6. **Two finale satellites were tried and CUT**: the second one's kill
     spent the right battery's LAST round one doctrine-beat early and a
     MIRV fragment then sailed into the dry sector ~750 ticks later —
     the proven run's contract is a perfect demo, and the arcade shipped
     one crossing per wave. The reasoning lives in the waves.js comment
     at the cut site.
- Proof: `missilecheck` 1165/1165 — proven run 65 fired / 56 kills /
  **0 cities lost** / score 2090; audit 52 launches, 93 warheads, 19
  cruiser drops (5 satellite); twins identical; slack rule holds every
  wave (solo + all six duo). New KILLER SATELLITE scenario section pins
  the laws where they can lie: zero-descent crossing (#2306 altitude
  law extended), escape on the ledger as `kind: 'sat'`, the 100-point
  kill, the delivery law (script clock, interceptable icbms, cities-only
  targets). `--mutate`: **1203/1203, all 19 mutants caught** — the new
  audit laws blunted nothing. `missileplay` 56/56; four scoped lint
  gates 0 errors (3 pre-existing DosShell.jsx warnings, untouched);
  build green; `gapclosurecheck` 0 phantoms / 0 stale.
- Ship hygiene: README gap closed in the PR that ships it (#4025
  lesson); scout-log round 2 recorded; checkpoint comment on #12565;
  prod verified post-deploy — the live MissileBattle chunk carries
  `sat:100` and all four new colors.

## Next in queue

- Ladder re-walk at next session start (rung 1–6 per LANES.md): steer /
  red-main / player-feedback first. #12541 (the pause-help bug lane d's
  report noted) is CLOSED; game-queue was empty at this session's end.
  If the ladder is empty, the picker's SCOUT kick (#7294 rotation)
  names the next game — MISSILE BATTLE is round 2 done (scout-log
  updated, found: 1).

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=a work=#12565 peak=82109 compactions=4
