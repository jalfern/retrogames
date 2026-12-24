# forge lane c — 2026-12-24 session wrap (14:19 start, 3h box; slot c)

## What shipped

**SCOUT MYST rotation 29: the gear gallery the prose promises — found and
built in one session (#10777, PR #10801, main 5b1d01f)**

- Ladder was empty for slot c at step 0; the picker answered SCOUT MYST —
  round 29 (#10777, slot c; round 28 = #10702, slot b, the chanLid gear).
- Played as a player, real input only: desktop 1280×720 keys+mouse — the
  canonical 156-step seed-27 route plus the 12-step GEAR GALLERY beat no
  rotation had taken (lid insertion at the switch solve, observatory
  drive-gear, wall panel, four seatings through the panel's own seat buttons,
  niche, book) — 0 anomalies; phone 390×844 real touch — full route to the
  atrus ending, eight pages home, 27 nodes; landscape 844×390 — same ending,
  same route. 0 pageerrors on every leg.
- Found 2. **(1) Shipped:** the gear gallery had no physical answer —
  `gearWall`/`gearLid`/`nicheBook` were bare spots on #9859's invisible
  12-unit backfill planes while the game's voice promised the bronze wall,
  the riveted steel lid and the wax-seamed niche five times over. Built: the
  bronze wall at its own bearing (five sigil slots in the plaque's order,
  the island dial riding by law), seated gears swelling home on the chanGear
  glint law (#10698/#10727) with raised stamps, the top-hinged steel lid
  swinging past horizontal on the switch chain to offer the cog-stamped
  tower gear, and the wax-seamed niche opening at five seatings onto MYST's
  own Descriptive book; #10727's brass law throughout (metalness 0.3).
  **(2) Recorded, not shipped:** at phone scale the mechTop control-room
  doorway is a 6 px pick sliver behind the rescue-widened gantry controls
  (`mechDoorBtn` covers 114 of 160 grid cells at 390×844 while `enterRoom`
  is clear on 851 of 1180 at 1280×720) — tapping the visible doorway answers
  the button or the lever, never the door; rung 3 player-visible feel, one
  game change per session.
- Gates: eslint clean · mystcheck 1246/0 · mystviewcheck 113/113 (bearing law
  82/82, worst 8.2° ≤ 10°; dominant surface 37% < 80%) · mysttapcheck 31/31
  (new mechWalk gallery leg: wall 100×98 css px at 390×844, lid 41×42, seam
  31×31 under #10159's rescue law; centre taps hit; real tap on the lid
  answers its need prose) · mystplay 58/58 · scoutcheck 43/0 · build ok.
- Driver traps recorded for the next rotation, none of them game gaps:
  `pickAt` does not bounds-check and an oblique backfill plane projects a
  tapBox beyond the window (beach backPath 2277×1374 at turn 0) — scans must
  clip to the viewport; chrome buttons and the virtual pad ride above the
  canvas, so a pickAt hit under them gets its click eaten — a point counts
  only when `elementFromPoint` is `#myst-stage`; a swallowed click (node and
  message unchanged) cascades a route exactly like a missed one — verify each
  step's effect and retry once; a slim driver `state()` that omits the dial
  fields TypeErrors every dial step; the star dial's 0→1→2→3→4→1 cycle makes
  `(target−cur) mod 4` answer zero clicks for 0→4 — a full cycle.
- DEPTH: lane=c work=#10777 peak=217146 compactions=2

## Next queued

- The ladder is empty again; the picker's turn. Gap 2 (the phone-scale
  mechTop doorway sliver) is the first rung-3 player-visible-feel candidate
  for the next MYST rotation or a dedicated scene pass.

## Open questions

- (none filed — the gallery was a dressed-scene fix with its own evidence;
  the doorway sliver is measured and folded into this report, not a question.)
- Folded from lane d's wrap (parked 15:50:57Z, read at wrap): none filed
  there either — nothing evaporated between lanes.