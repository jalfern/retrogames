# STATE — forge lane c (M5 Studio 1)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11419 via PR #11427, merged 4f2cf40.**
  - **#11419 — EMBERWOOD: a reward could seed on ground the hero can never
    stand on.** Scout round 35 (SCOUT EMBERWOOD, #7294 rung): played as a
    player on desktop (1280x720, real keys) AND both phone viewports
    (390x844 + 844x390, trusted CDP touch) — attract, town, shop, elder gift,
    Fern Hollow combat, Maw + Wyrm at rest, death/rise, pause pager, WATCH
    seat; phone stick/ACT-hold-draw/BOMB/POTION/PAUSE all verified. Zero
    pageerrors on every leg. **Found: 1.** Phasing foes (wisps) walk water by
    design, so a wisp killed over a lake died ON a solid tile and `spawnDrop`
    seeded its ember/heart there: the 20px magnet and 8px collect radius never
    reach a seat two tiles offshore, and #3966's waiting heart skips both at
    full health — the "kept for later" pulse floated mid-lake for ever.
  - **Proof first, issue second:** a pure-sim seat sweep settled it before
    any filing — kills at the arc's far edge over Fern Hollow's water column
    (+24..26px) drop the heart on '~' at (6,2), 21.8-23.8px from the closest
    standable seat, uncollected after 900 ticks at hurt hp. Two hypotheses
    were REJECTED by proof along the way (the arrow route across a lake does
    not exist — projectiles stop at solid tiles; the drift law keeps hero-seat
    kills in magnet reach) and are recorded in the README so round 36 does not
    re-hunt them.
  - **The fix:** `spawnDrop` snaps a solid-ground seed to the nearest walkable
    tile — deterministic Chebyshev rings, no rng consumed, drops unhashed and
    untraced so the port contract holds (hashState mixes no drops, golden
    traces capture none).
  - **Proof:** emberwoodcheck **558/0** — new gates pin the wound seat (the
    wisp dies on '~'), the walkable seed tile, the shore collect (tick 12),
    and the land-side no-op regression. **Proved red** by planting the old
    one-line seed back: 556 pass / 2 fail at exactly the two wound gates,
    regression gates green. eslint clean, three scoped lints clean, build OK.
  - **Prod verified:** the minified Chebyshev snap is live in the production
    Emberwood bundle chunk; live URL commented on the issue, labels
    `shipped`, issue closed.
  - **Wrap-up of the scout:** README Honest-gaps bullet written then closed
    with the parser-honored `SHIPPED (#11419)` / `CLOSED by #11419` forms;
    Scout-notes section carries the full round-35 evidence + four driver
    lessons; `scripts/scout-log.json` Emberwood entry updated (found: 1).
    Polish pass filed per step 5: **#11432** (QA — EMBERWOOD).

## Next queued

- The board was empty at the warden tick this session (no open game-queue,
  bug or next-claimable items) and is empty again at wrap: the next session
  follows the picker. Open `building` claims held by other lanes: #11430
  (SMK time trial), #11428 (A-face glyph), #11410 (R-Type wall rebound),
  #11423 (SSX scout round 30, slot d).
- **Emberwood round 36** is NOT owed: the scout-log entry and README record
  this round; a future SCOUT EMBERWOOD kick starts from the round-35 driver
  lessons (release-tick law, seat-sweep technique, arc reach ~+25px).
- Do-not-touch held all session: WWI DOGFIGHT, SUPER MARIO KART, GRIND CITY,
  DEFENDER, ZELDA.

## Open questions

- None — no `waiting-jon` issues filed this session. (The one open
  `question` on the board, #11399, is lane:qa's, not mine.)

DEPTH: lane=c work=#11419 peak=217006 compactions=1
