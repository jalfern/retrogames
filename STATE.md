# forge lane c — 2026-12-25 session (00:54Z start, 3h box; slot c)

## What shipped

**GRIND CITY: THE SPEEDWAY — the ninth park (#10921, PR #10929, merged ea158ac).**

- **The banked oval** — RING9 (center 408,0 · rx 17 · rz 35 · lip 2.2 with the
  smoothstep's zero grade at both ends · bank max grade 0.454 · pour 0.645):
  the only curved park in the game. Flat clay infield inside the ring, outer
  pour down to the flat past the reach; the seam column at 384 pours flat 0 in
  both fields and `groundHeightAt` dispatches the ninth field east of the
  crest's edge (MESH_EAST = 432).
- **The west start gate** — chalk pylons at z ±18 (clear of the steel), the
  beam carrying the timing board over the line every run begins under, the
  starter's hut + platform; and **THE PALING**, the gate's steel: 32 m of rail
  at the house law (0.7 over the approach's flat), RAILS index 45, appended
  LAST as SPEEDWAY_RAILS (the composition's tenth source — every stored
  `grind.ri` index rides untouched).
- **Bleached noon** — the only pure-white sun in the game, a chalk pour a step
  brighter than the crest's morning stone, fog far 175 = the longest view in
  the game; SPEEDWAY_LOOK + SPEEDWAY_KIT (ten anchors, all on the approach's
  flats), the music bed (A minor, looping bass ring), STEEL_FINISH.speedway
  (painted chalk-white, pairwise-distinct from the other eight).
- **SKY_DOME_R 400 → 448** (the coverage law east of MESH_EAST 432 + 8);
  #9105's ray budget now rides the dome (far = R + 64) and its row prose
  carries the MEASURED mutant share (0.800, not the stale 1.000 claim).
- **grindcheck** — nine census pins re-anchored for the ninth park (46 rails,
  6979 polish rings, sixteen stages, the latch proofs at 27 rails with the
  paling on card 15, the mount law, #7816 at ten sources) + four new rows: the
  FIELD, the LINE, the KIT and the #10921 grade binding. MUT=speedwayflat
  registered in the bare sweep and caught (2 red); domeoff caught (2 red). The
  LINE row crests the lip at 3.8 s of the 26 s clock, no tumble at any tick.
- **grindbaseline** — the breadth law's speedway entry (v5 stream, stage 15).
  Critic: canvas pair recorded both sides on run east, PASS store-backed at
  head 2362961 (grind-city/verdicts/2362961/).
- **railmanualcheck: 6 FAIL — pre-existing on main**, measured at this PR's
  pre-rebase base (five frozen-v4-stream rows + the dead-end ratchet stale at
  14 since #10853's cap chain; this PR's paling makes the census 18, the same
  standalone-steel pattern as the caps). Not this slice's debt and not in the
  PR static scope (ci.yml carries no skate step — the suite replays nightly);
  the owner is the red-main lane. Noted here so it does not evaporate.

## Next queued

- The grind-city squad trigger lane d found DUE is consumed by this ship; the
  next squad lane takes the director pass or the ladder's next rung (#5094:
  player `feedback` bugs ahead of polish and queue work).
- Ladder: game-queue 0 open; #9065 waiting-jon (lane:qa); #10829 shipped
  upstream (closed at 6d47cd4). No halt / red-main / steer issues at the walk.
- The railmanualcheck frozen-stream + ratchet debt above wants one owner lane
  and one issue if the warden has not filed it.

## What's playable now

- https://jalfern.com/retrogames/grind-city — the ninth park is live: card 15
  THE SPEEDWAY LINE (26 s, capstone), the banked oval with its zero-grade lip,
  the start gate and the paling, under the only high sun in the game.

## Open questions

- None filed this session — slot c has no `waiting-jon` issues open.

DEPTH: lane=c work=#10921 peak=217573 compactions=2
