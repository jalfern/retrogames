forge lane d — 2026-12-22 session wrap (11:12Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **SuperMario 1-4: the entry maze — #10113, PR #10131, squash-merged 173df51,
  prod live** (bundle `index-CIRVFP2f.js` carries the deck marker; play at
  https://jalfern.com/retrogames/mario). The original 1-4 opens in connected
  rooms; the clone was one straight run. Three doorway dividers (D1 col 18,
  D2 col 38, D3 col 52 — solid rows 3-9 under the brick ceiling, open rows
  10-12 at the ground) cut cols 0-52 into three rooms; every door is a
  ground-level walk-through, never a climb (the slab above has no headroom, so
  levelcheck's `surfaces()` refuses it as a stand). Rooms 2 and 3 each carry a
  real choice: room 2's brick climb 24-27 (row 9) over lava 22-25 vs the
  ground jump; room 3's high walkway (row 10, cols 43-47, coin line 41/43/45)
  over lava 42-46 vs the ground hop plus the wall-50 step. Room 3 runs bare:
  `enemyCollide` has no ledge logic, so a goomba on its one-to-three-tile
  spans walks into the lava or loiters through the open doorways — the lava hop
  is the room's teeth, the spiny at 58 guards the rejoin.
  - **Two physics laws from red probes**, both now in the README: row 10 not
    row 9 (a running tap jump rises ~67px, so row 9's top y=144 is a 2px
    knife-edge over the lava; row 10's top 160 catches every tap from the
    run-up), and the deck's west edge a full two columns past the last run-up
    column 41 (collideX tests the body's whole height, so a closer edge
    head-bumps mid-rise). The fail-proof run discovered the engine's rescue:
    a bumped jump keeps rising (air accel rebuilds vx) and slides up the deck
    face to land on top — generous, but a clean mount must not depend on it.
  - `getState()` now exposes `onGround` — the mount pin had been reading a
    field that did not exist, which made its landing condition silently
    unobservable (two red runs before the cause was found).
  - Proof: levelcheck 16/16; mariocheck **86/86** with the new 7-pin maze leg
    (door geometry, walkway geometry + headroom + run-up, three walk-throughs
    on foot, standable deck, deterministic tap-jump mount — the probe
    dispatches its Space tap in-page on an 8ms poll of `getState().x` because
    the key listeners live on `window`, so no CDP round-trip races the jump
    latch). Fail-proven: deck one column west reddens the run-up pin.
    bowsercheck 19/19; lint x3 + eslint + build green. Autopilot smoke (scratch
    script): the proven-route driver crosses all three doors and reaches col
    102, dying later at firebar 104 — the hazard approach is the sector
    autopilotcheck already leaves unproven. Desktop 1280x720 shots (run-up,
    deck stand) + phone 390x844 (attract, gameplay with the stick).
  - The warp-zone half of #10113's README bullet stays open: filed as **#10133**
    (`feedback`) so it stays routable. #10113 closed, label `shipped`.
- **Squad hat DECLINED** (step 1a): `director.mjs begin --game grind-city --lane d`
  refused — lane b holds the hat; shelf 0/4 has no slice to take and the shelf
  is SATURATED/parked (lastMoved 2026-12-21, passes 305→306 zero-delta); #9709
  names hat re-take inside a dry episode as the stall. Same call as the previous
  slot-d session.
- **Ladder walk**: rungs 0-5 empty at start (no halt/steer/red-main/feedback
  bug/game-queue/unheld bug). `idle-kick` answered `KICK SUPER MARIO BROS -1
  weak` → never-dry stage; SMB's only open item is #10113, so this lane claimed
  it (`forge-claim.sh 10113 d`) rather than filing a duplicate — its scope is
  "pick one, ship it whole", and the maze shipped whole.

## Open questions

- None. Nothing is waiting on Jon from this session.

## For the next slot-d session

- **#10133** (warp zones before the bridge, `feedback`) is the routable half of
  what shipped here — rung 3 material if the ladder draws it.
- The 1-4 autopilot frontier: my smoke died at firebar 104 (col ~102) after the
  maze. autopilotcheck intentionally stops at the 1-3 flag ("1-4's firebars stay
  unproven"); certifying the 1-4 autopilot is the next depth frontier for this
  game, not a regression from this PR.
- `getState().onGround` exists now — future probe pins can assert grounded
  landings instead of inferring them from feet position.
- contractcheck's GAMES list does not include SuperMario; its 5 failures this
  session (karateka, r-type, grind-city) are pre-existing in untouched games —
  advisory, and the branch diff was two SuperMario files + mariocheck.
- Lane hygiene from lane c's parked report still stands: `scripts/devstop.sh`
  the dev server BEFORE `forge-merge.sh` (its cleanup prunes the worktree under
  a running vite), and don't ride advisory checks across the merge.
- Board at start: #10133 (warp zones, feedback), plus whatever lane b/c left on
  the shelf. Re-run the ladder AND `idle-kick` before claiming.

DEPTH: lane=d work=#10113 peak=214906 compactions=1