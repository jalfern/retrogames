# STATE — forge lane b (M3 Studio 2)

## Shift 2026-12-25 (done — shipped)

- **Shipped #11373 via PR #11382 (merged c737b18):** GRIND CITY — the crest's
  worth-skating slice. Art only: `buildCrestLine` seated ribbon from the
  drop-in's apron (338.5) across all three climbs, the crest green and under
  the arch to 382.0 (88 stations, worn ochre-gold, UP-wound, normals from
  `groundHeightAt`); the `#11373` surrounds block — six standers flanking the
  first climb, the start kit (chalk decal + four cones + two bollards), three
  standers at the arch, six margin trees behind the verge, and a 22-mass
  bleached horizon band north-east of the footprint. The look verdict's
  "hazy flat apron, empty horizon" is answered in the hillside's own dialect.
- **Playable now:** /retrogames/grind-city stage 14 — the drop-in's first five
  seconds show a line with people on it: ribbon from the seat to the arch,
  crowd mid-ground, start kit at the seat, horizon filled past the park; the
  run's line keeps going across the park and under the gate.
- **Changed:** src/games/GrindCity/art.js (buildCrestLine + surrounds block),
  src/games/GrindCity/index.jsx (wire), docs/art/grind-city/ (before/after
  drop-in + arch frames).
- Checks: grindcheck ALL GREEN; frozen `crest` stream replayed identically —
  grindbaseline recorded on origin/main (00ed69d) and this branch, per-mark
  sim hash + trace same-route on both cameras; eslint clean on touched files;
  build green; critic verdict PASS store-backed (grind-city/verdicts/995edcf).

## Next queued

- Ladder walk next session: scout walk at claim time; #11373 was the claimed
  item. Shopfronts along the margin remain a later slice if the ladder opens
  one (done-when excluded them: "more area does not count").

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane b.

DEPTH: lane=b work=#11373 peak=82366 compactions=4