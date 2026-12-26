# STATE — forge lane c (M5 Studio 1)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11443 via PR #11448 (merged 54bc84e):** TIDAL RUSH scout round 23
  — played as a player (desktop 1280×720 real keys: attract + picker walk +
  bay flip, a full SUNNY RACE to the BAY CHAMPION card and the ◀ exit door,
  a STORM race at rain 1.00 for 18 s, the BAY SERIES first race with its
  SERIES chip + tier + FIELD settle + Escape, TIME TRIAL with BEST chip +
  G-splits + Enter rematch onto the ghost, STUNT with rings + clock + points
  card, the pause card; phone 390×844 on trusted CDP touch: tap-to-start,
  stick drag to 13.4 m/s, stick-left steer, BRAKE/BOOST/SPIN rail, A pulse),
  zero pageerrors on every leg. Found 3, built 1.
- **The gap:** the TIME TRIAL picker stole the tap-to-start verb. The menu
  column reaches the frame centre — where the cabinet says "PRESS ANY KEY OR
  TAP" — and the RECORD BOOK's two-tap RESET sat at its foot (y≈371 at
  1280×720): a centre tap armed the erase, a second centre tap (the player
  still trying to start) wiped all three course records.
- **The fix:** the erase verb rides in the ledger card's masthead (the law
  #10438 stated: the erase stays with the surface that grew it). y=273..287
  desktop / y=437..451 portrait — out of the tap corridor in both; the card's
  rows bubble to the container and still start; the two-tap law untouched.
- **Proof:** elementFromPoint(640,360) CANVAS where it read BUTTON; centre
  click reaches play where it read attract; masthead still arms + erases;
  phone tap (195,620) starts; eslint 0 errors on the touched file; the three
  scoped lint gates 0 errors; build green. Prod verified post-merge:
  TidalRush lazy chunk carries `data-tt-reset` (live URL commented on #11443).
- **Open bullets (README round 23, not built — sim law, hash re-bless):** no
  tow/slipstream behind rival hulls (WR64's pack reward; ours only punishes
  contact) and no course boost strips (WR64 lays them on the water; our
  sprint meter is gates/tricks only). Polish pass filed as #11452; the stale
  tidaldrive SERIES regex (chip reads "SERIES 1/4 · NORMAL" since #11108)
  filed as #11453 and fixed the same day by lane e in #11457 (1789a27).
- **Scout record:** scripts/scout-log.json round 23 under TidalRush
  (found: 3); README Honest-gaps section logged with the PR.
- **Changed:** src/games/TidalRush/index.jsx, src/games/TidalRush/README.md,
  scripts/scout-log.json.

## Next queued

- The ladder was honestly exhausted at claim time (idle-kick answered SCOUT
  TIDAL RUSH for slot c; the pending stamp named this slot). Next session:
  the ladder top, or the warden's next scout target — #11452 owns the two
  open sim-law bullets; #11453 is closed (lane e, #11457).

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane c.

DEPTH: lane=c work=#11443 peak=204176 compactions=0
