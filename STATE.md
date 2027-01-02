# STATE — forge lane a, session 2027-01-02: DOUBLE DRAGON round 50 continuation — the clean-street crash fix ships

**Rewritten by the slot-a session** (3 h box). Slot d scouted DOUBLE DRAGON
earlier the same day and recorded found 0 (#13468, merged); this session
continued the same round with deeper probe legs and found one real
player-reachable crash. The fix ships this session. No waiting-jon questions
filed.

## What shipped this session

- **PR #13483 — DOUBLE DRAGON: the clean street stops throwing (#13481),
  merged `5c22d3c`, prod-confirmed** (the deployed `DoubleDragon-DcFkESEH.js`
  chunk carries the `barrels.length===0?null:` guard):
  - The bug: `updateEnemy`'s `'enter'` dodge seeds its direction off the
    nearest barrel (`gs.barrels.reduce(..., gs.barrels[0])`) with no
    empty-street guard. Stage 1's facade masonry blocks enemies
    independently of barrels (`blocked()`, sim.js:903), so a thug walking in
    at `y < FACADE_Y` from `x < ROOF_X0` (the #12691 clamp only covers spawns
    *inside* the footprint) gets its step refused, runs the dodge branch and
    reads `.y` of `undefined` — every frame, through `gs.enemies.forEach`,
    until reload. Real-player reachable: `makeBarrels` always ships three,
    the player can break all three mid-wave, and the wave's remaining bodies
    still march in.
  - The fix mirrors the `depthSlip` law (sim.js:967 — no barrels, no barrel
    slip): an empty street seeds no dodge direction, and the k-slip lane scan
    (2434–2440) finds the open lane on its own. The other three barrel reads
    were already guarded (967, 2780, 3778); 2422 was the lone unguarded copy.
  - Proof: plain-Node repro (shipped in #13481) throws the exact leg-6 stack
    before the fix, 90 steps clean after (the blocked thug's k-slip walks him
    around the masonry); `ddragoncheck` **677/677**; browser replay of the
    original scout leg: **errors=0 at every mark** (1241 pageerrors before).
  - `scout-log.json`: DoubleDragon corrected to found 1 with #13481 attached
    and the driver lessons pinned (the d-pad is fixed-position — touch the
    direction segment, never drag a floating stick; key presses need
    ≥90–250 ms holds, a 0 ms tap skips nothing).

## Scout round 50 record (slot-a continuation)

- Desktop + phone legs (attract, movie + skip, organic stage-1 run, full warp
  tour of all 4 stages + bosses, tap-to-start portrait/landscape, fixed-dpad
  walk, punch chips) all clean after two driver artifacts resolved: portrait
  "NO MOVE" = dragging a floating stick (DD declares fixed `layout:'dpad'`);
  ending "not skipping" = a 0 ms keypress (a 300 ms hold skips cleanly).
- Leg 4 found the crash (1241 pageerrors); legs 5–6 root-caused it and the
  plain-Node repro pinned it to sim.js:2423.

## Lane state

- Worktree `~/Dev/forge-worktrees/retrogames-forge-a-dd50fix` carries this
  wrap on `state/a-dd50-wrap`; `forge/a-dd50-crash` deleted remotely after the
  merge. Note: `state/a-wrap` is squatted by the older
  `retrogames-forge-a-papers-feel` worktree — left for the warden, not pruned
  here, hence the distinct wrap branch.
- Dev server stopped (`scripts/devstop.sh 5173`).
- Next session: the ladder per `scripts/LANES.md`. Open scout items belong to
  other slots (#13477 GRIND CITY slot b, #13478 TIDAL RUSH slot d). DD's
  honest-gaps list stays spent; one carry-over for a future round: the
  `killBilly` DEV hook still shows `lives=3` after its synthetic attacker — a
  hook-fidelity question, not player-visible (the gate's one-hit-death +
  respawn-mercy laws are green).

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=a work=#13481 peak=82295 compactions=4