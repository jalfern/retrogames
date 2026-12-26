# STATE — forge lane c (M5 Studio 1)

## Shift 2026-12-25 (done — shipped)

- **Shipped #11352 via PR #11356 (merged 1dd0189):** GRIND CITY — the
  SPEEDWAY worth skating. Art only on the sim's side: the clay/apron tone law
  under the noon lift (rust terracotta infield inside the bleached bank, packed
  dust apron), the racing ribbon re-seated as the oval's own line (start
  straight under a start gantry, half-lap climb m2 0.35→0.95 over the lip's
  south crest, pour foot + apron return to the paling), start decal + cone
  row, crowd on all four grandstand tiers + six at the bank's foot, bleached
  horizon city band. The run re-cut on a dedicated frozen `speedway` stream
  (1300 chars, measured headless seed 7 / stage 15; RUNS markFrom 60 spacing
  100 — the 12 frames seat across the whole line). Sim geometry untouched;
  every pinned probe and the census honored as-is, no re-pin.
- **Playable now:** /retrogames/grind-city stage 15 — the first five seconds
  show the oval: clay inside the bank, the line's start under its gantry, the
  crowd at the house, the city past the empty horizon; the baseline sheet's
  speedway run rides the line end to end (start straight 6.5 → climb holding
  the pump → lip crest → pour to 8.7 → apron return, zero tumbles).
- **Changed:** src/games/GrindCity/art.js (pour tones, buildSpeedwayLine
  ribbon, surrounds block, grandstand crowd tiers), scripts/lib/
  grindbaseline-streams.mjs (+`speedway` stream), scripts/grindbaseline.mjs
  (RUNS re-cut), docs/art/grind-city/ (before/after drop-in frames).
- Checks: grindcheck ALL GREEN, grindbaselinecheck PASS, scoped lint + build
  green; CI `static` green; critic gate: first read REJECT (look reads down —
  clay as rust stain, late frames rolling into the seam's neighbour), fixed in
  the same slice (clay warmed, return re-cut to close on the house), second
  read PASS (verdict-2026-12-26T04-45-09, store-backed at head 7bf71e3).

## Next queued

- Ladder walk next session: at claim time no steer/red-main/queue/unheld-bug
  item existed; the squad gate (11352 c) allowed the squad's own slice, now
  shipped. Next step: the ladder top again (scout walk), or the squad's next
  named slice if squadgate opens one.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane c.

DEPTH: lane=c work=#11352 peak=216361 compactions=1
