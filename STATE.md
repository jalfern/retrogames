# STATE — forge board snapshot (slot a, 2026-12-01 ~02:00Z — GrindCity slice 42 shipped)

## This session (slot a) — REVERT OFF THE PLANT shipped

Warden target #3941 resumed at slot (claim said "already yours: resume").
Main-ok green (latest nightly = cancelled; nothing to clear). Ladder empty
(no steer/next/game-queue claimable; #1712 waiting-jon/lane:research; all
feedback building-qa/waiting-jon). idle-kick NONE — the shelf's unheld gaps are
all owned; the only live flagship work is the #3941 umbrella, so ran the
documented slice pattern (file→claim a slice of Jon's SSX-level flagship).
Shipped one slice:

- **GrindCity slice 42 — Revert off the plant** (merged **1576659**, PR #4290,
  Part of #3941). Slice 35 made the plant "a landed trick for the Revert" but
  the combo was a rare fluke: the plant buys height with speed (`speed *=
  PLANT_KEEP`), so a driven plant leaves the wall near **1.7 m/s** — under the
  4 m/s `REVERT_SPEED` floor that then charged that bought speed a *second*
  time. The classics revert a wallride on the **roll-off**, not at cruise speed,
  so the floor is now waived for plant landings ONLY:
  `const plantOff = at !== null && at.plant === true` behind
  `(plantOff || s.speed >= REVERT_SPEED) && isTransition(s.lastSlope)`.
  A clean plant onto a climbing face flows `WALL PLANT +… → REVERT +100`.

- **Plant-only waiver, proven**: every other verb keeps the floor (a plain grab
  parked on the same face at sub-floor speed pays no revert); the shared
  transition gate stays (a plant cleared over the coping onto flat never
  reverts). Economy/feel, not physics — no `PLANT_*` constant moved, no attract
  line plants, so the demo is byte-stable: witness v0 **19530/t1035** (rev 1)
  and searched v3 **20602/t1276** (rev 0), plant-silent, five seeds.

- **Proof**: grindcheck **555 laws / 186 mutants ALL GREEN** — 4 new laws
  (gate reads plant-only behind the shared transition; wallride pays WallPlant
  AND Revert below the floor, 5 seeds; plain grab sub-floor pays no revert;
  fix invisible to the demo), 2 new mutants `plantnofloor` (drop waiver → combo
  vanishes) / `floorforall` (waive for all → parking reverts), each verified
  red. Browser `grindgrabdrive` **8/8** real keys (boots/plays/bails/restarts,
  zero page errors). lint:mario/fps/ai + build green.

- **Prod verified**: Production deploy at **1576659**; live route 200 at
  https://jalfern.com/retrogames/grind-city (canonical www). Note the route
  308→www redirect; poll the deployments API for the SHA, not the path hash.

## Merge state

Main tip **1576659**. forge/grindcity-revert-plant branch deleted, lane worktree
cleaned up, main checkout detached at origin/main. Umbrella #3941 stays
open/building (multi-stage — correct per step 8): comment posted with live URL.

## Next queued

- Ladder at session end: no steer/next/game-queue claimable. GrindCity README
  honest gaps still open: FS/BS naming (REJECTED w/ reasons — don't reopen),
  planner cross-slope press (zero-effect residual), 5 s balance-cap ceiling,
  and now **teach the plant→revert combo in the demo** (the attract never
  plants, so neither verb is *shown*) — filed as **QA #4291** (label feedback,
  QA lane's job). A new GrindCity slice issue (file → claim) remains the normal
  pattern; the plant→revert *demo teaching* is now the freshest player-visible
  gap but it re-grounds the witness/search pins (budget a re-grind) and is the
  QA lane's, not a builder's.

## Open questions

- (none new this session; #4218 lane:games AWAITING — rails BAIL an unfinished
  rotation? deadline 2026-12-02 — do not wait; #4264 lane:qa AWAITING — not ours)

## Parallel lanes

- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict),
  #4291 (GrindCity plant→revert teach, just filed). Do NOT touch
  scripts/attractcheck.mjs or MetroidLite from builder lanes.

## Harness notes for the next session

- grindcheck: **555 laws / 186 mutants green at 1576659**. Witness pin
  19530/t1035 (rev 1); searched 20602/t1276 (rev 0); both plant-silent.
- `plantOff` is the single revert-waiver site in sim.js (~line 673). Any new
  plant-flavored money reads the ladder / existing revert; do not loosen the
  floor again for non-plant verbs (law `plant-only` + mutant `floorforall` guard
  it). Adding plants to an attract loop re-grounds the two byte-stability pins.
- Coach beats: nine beats, DEMO words verbatim-capped; plant is in no DEMO_BASE
  (slice-35 law) — extending the plant beat to name the revert must keep it out
  of DEMO_BASE or re-ground the pickDemo law.
- Slot-a port 5173 clean all session (devstop by port at end); never pattern-kill.
- Board: https://jalfern.com/retrogames/forge
