# Q*BERT (`/qbert`)

The 1982 Gottlieb lance-less duel: a pyramid of cubes and a bird who only hops
on the diagonals. Every rule lives in `sim.js` — a pure `(state, input)` step
with zero DOM and zero `Math.random`, so `npm run qbertcheck` audits the round
the player actually gets, in plain Node.

## Look page (ART.md Rule 1)

- **Remember seeing:** an orange bird bouncing diagonals up a floating iso
  cube pyramid, flipping cube tops until the whole board matches one colour
  before Coily's spring reaches him.
- **Technique:** pixel sprites drawn in code at a fixed 256×224 canvas,
  nearest-neighbour upscaled — no 3D. True iso cubes: diamond top, two banded
  side faces, stipple and dither texture on every surface.
- **Palette and light:** night, lit by the cabinet's floor glow — an indigo
  `#101040` → oxblood `#481828` sky with a warm orange radial behind the
  pyramid base. Carriers: cube orange `#f88000` / blue `#2858c8`, goal green
  `#00d800`; the bird is orange with yellow feet `#f8d800`.
- **One thing that gets real care:** Q*BERT's hop — a real seven-pose leap
  (tuck, apex tuck-and-smile, stretch, two-frame splayed squash) with a crown
  feather tuft riding the same pure schedule: dragged on the rise, fluffed at
  the apex, pressed flat by the squash, breathing on idle.
- **Not this:** CENTIPEDE (stippled night sky too, but a scrolling field —
  this is one floating board) and DIG DUG (tunnelled levels, but nothing is
  dug and no terrain is carved — the board is rigid cubes).
- **Ours:** Q*BERT is the named classic and the feel bar, never a model
  sheet; every pixel is original code-drawn art — our pyramid, plinths,
  tunnel mouths and the `?style=reimagined` obsidian-scout skin. No cabinet
  sprite data anywhere. The mouths seat on stone foot columns that run slab
  sill → floor line in the plinth's own value ladder, with the plinth's warm
  contact pool, so the portals sit INTO the cabinet's floor structure instead
  of floating as panels (#12445); `tunnelFootRect` is the pure geometry,
  pinned in qbertcheck.

## File boundaries

- `sim.js` — the pyramid, hops, flips, hazards, scoring, rounds, `stateHash`.
- `planner.js` — the autopilot (BFS to the nearest cube that still needs a
  flip; freezes rather than hopping at a snake). The attract demo replays this
  exact pilot, tick for tick.
- `art.js` — every sprite: iso cubes (cached per colour), Q*BERT poses, Coily,
  the disc, balls, runners, the slick, the font (with `@ # *` for the balloon).
- `index.jsx` — the shell: fixed 256x224, fixed timestep, attract/over screens,
  single-arrow diagonal input (`padDiagonals`: UP=up-left, RIGHT=up-right,
  LEFT=down-left, DOWN=down-right; pairs still name the exact diagonal; #1196),
  `__qbertTest` DEV hook, DebugKit panel.
- `scripts/qbertcheck.mjs` — the Node gate (static CI). `scripts/qbertdive.mjs`
  — the real-keys browser drive (advisory verify tier).

## Load-bearing rules

1. **Diagonal-only, and the skirt is honest.** Rows are `[1,2,3,4,5,6,4,3]`;
   adjacency is exact-symmetric, and a hop that leaves the board at the skirt
   corners is a fall — while the apex up-hop is *not* a fall, it boards a
   passing disc. Both directions are pinned (`qbertcheck`: symmetry, reachability,
   the fall, and the blocked apex).
2. **The flip is a state machine, not prose.** Round 1: land → green, all 28
   match = clear (the apex counts at start, so 27 flips). Round 2+: every cube
   cycles 0..4 per hop, clear when all match. A green cube re-landed does not
   re-count.
3. **Coily hops toward you, one cube per drop.** Distance strictly closes;
   contact kills; the disc lure removes a snake within two edges (+500) and
   leaves distant ones. The chase, the lure radius and the drop-count-from-flip
   spawn are each pinned against literal numbers.
4. **The harness walker is not the pilot.** The full-round clear is scripted by
   qbertcheck's own BFS, and the pilot is graded separately across 8 seeds:
   clears round 1, ledger event-by-event, hash-for-hash, with lives-1 slack.
5. **Every press is answered (#3145).** A press = the pad naming a NEW diagonal
   (`player.lastDir` edge-tracking — holding is one press, not a stream). If the
   world gives it no hop/ride/fall this tick — blocked at the apex, ignored
   mid-hop — the sim pushes a juice-only `nope` event: muted honk + foot puff,
   never hashed, never scored. The pad's A (Space) never reaches the stick-only
   sim, so the shell gives it the same `nope`. `juiceaudit --only=qbert` is 100%.

## Honest deviations / known gaps (the QA lane's starting list)

- Chain scoring honours 25/50/100 and the original's *timing window*: an up-hop
   landing more than ~1s (CHAIN_WINDOW) after the last resets the up-chain, so a
  slow climb scores singles instead of the heli-jump 100.
- Q*BERT faces the direction he travels on screen: `facing` lives in `sim.js` as
  the sign of each hop's horizontal displacement (not the key pressed). The old
  render rule (`tc >= fc`) pointed him right on every down-left hop and on a
  skirt up-right hop. `qbertcheck` pins all four hop directions, including the
  skirt cases where the row below/above is narrower.
- Coily is a coiled spring, not a stack of bars: `art.js` models the body as
   five oval coils whose stack wiggles by a pure travelling sinusoid
   (`coilX`/`coilY`, pinned in `qbertcheck` — a static stack of bars goes red),
   with a flicking head tongue.
- Coily arrives the way the cabinet does — as a ball, not a snake: he spawns at
   the apex with `ball: true`, bounces one row per bounce at the red ball's own
   20-tick pace (`COILY_BALL_TICKS`), and hatches into the chasing snake at the
   bottom row of the triangle (`COILY_HATCH_ROW = 5`; the pedestal skirt is never
   entered as a ball). The ball is lethal on contact and a disc ride lures him off
   the pyramid in EITHER phase ("Coily will jump off of the pyramid"). It reads
   plainly larger than the red ball (`COILY_BALL_R` 6 vs `BALL_R` 4.5, 26px vs
   22px wide) so the player knows it is Coily before it hatches. `qbertcheck`
   pins the spawn-as-ball, the row-per-bounce descent, the literal hatch tick
   (113 after spawn), ball-phase lethality and both lure paths. (scout #11525 —
   built this session)
- The flying disc is a real spinning disc, not a bar of dashes: `art.js` models
   its projected half-width as a pure function of the spin frame (`discHalfW`,
   broadside -> edge-on -> broadside, pinned in `qbertcheck` — a static-width
   bar goes red), drawn larger (28px across) as a rimmed, lit, hubbed ellipse.
   The rim's height squeezes with the width (`discRy`, pinned the same way —
   height never exceeds width per frame): the edge-on frames read as a small
   rimmed pill instead of collapsing to a vertical bar (#9063 gap 2), so the
   whole cycle reads as one spinning disc. The red ball's per-cube bounce-squash
    is modelled the same way: `ballScale` is a pure damped boing (impact
    flatten -> spring past round -> settle) and the painter anchors it to the
    cube surface line (pinned in `qbertcheck` — a static ball goes red).
- The hop is a real leap, not a static figure: `art.js` schedules it with the
  pure `bertFrame(phase, k)` + literal `BERT_GEO` per-frame geometry — the
  up-hop tucks (feet up, body compact) and holds the tuck with a smile at the
  apex, the down-hop stretches, and a down-landing (the sim records
  `lastLandDown`, kept out of `stateHash`) plays the two-frame splayed squash
  for `BERT_LAND_TICKS` before idle. `qbertcheck` pins the schedule and every
   pose's literal bounds — a flat pose set (no tuck, no stretch, no squash)
   goes red.
- The pyramid stands on its own base, not in mid-air: the cube-bottom zigzag
   (valley y+24, side vertices y+16) seats a violet-stone plinth — `pyramidBase`
   with the pure seat `baseSeatY`, pinned in `qbertcheck` — lit crown along the
   zigzag, seam grooves at the cube columns, and a dithered contact-shadow pool
   dissolving the sill into the cabinet's floor glow (#9075 gap 3). The
   Obsidian skin's vault floor (`VAULT_FLOOR_Y`) already seats the row on its
   lit edge, so that painter's base hook is a no-op.
- Score floats keep their edge: every popup draws a 1px sky-dark shadow copy
  (`chrome.popShadow`) offset +1/+1 under the glyphs, then the face in
  `popBright` (white) or `popFade` (Gottlieb lemon — it was grey-on-purple,
  the lowest-contrast text in the frame, #9075 gap 4). The shadow is the
  arcade outlined-text trick, so the float reads against the sky and the cube
  field alike; the Obsidian skin sets no `popShadow` and keeps its own
  pale-mint float untouched.
- The cube tops tile contiguously, the way the 1982 cabinet does: each iso
   cube's side faces run `CUBE_SIDE` (16) below the top diamond — deep enough
   to reach the front neighbour's top edge, which sits one row-pitch (15)
   below at the same x. `sideMargin` in `art.js` is the pure coverage test
   (the minimum of our side-bottom edge over the front top edge, across the
   face); `qbertcheck` pins it >= 1px (an anti-aliasing overlap) and pins the
   old 10px depth red — the shallow face left the background gradient showing
   through as a seam at every cube's bottom corners.
 - The cube faces carry texture, not decals: past the three-band side ramp
    (#5479), every face gets sparse stipple grain on a fixed lattice — the top
    diamond 1-in-11 px plus 1px edge-wear dashes just inside its two front
    edges (row-based, so the wear never lands on the side faces), and both side
    faces per-band 1-in-13 px (#9075 gap 5). The lattice is deterministic: the
    sprite is cached per look, so randomness would not be per-cube anyway, and
    the era's texture language is a dither, not noise.
- Levels escalate snake count/speed and switch the flip mode, but there is no
  original point-value table match beyond the documented singles/roundtrip/heli.
  (1-UP every 10,000 is now in: a life per 10k boundary crossed, capped at 9.
  The disc drop destination is now in: a random row across the whole pyramid,
  then a random cube in that row — the original's wider row list, not the old
  apex-or-row-0/1 bias. `qbertcheck` pins both ends: a high RNG roll reaches
   the bottom skirt, a low roll the apex.)
- Hot-seat 2P (alternating turns) is in: each player keeps their own score,
  10,000-point 1-up ledger and lives; only the active player's bird is on the
  board (one keyboard, no second touchpad). When the active player runs out of
  lives the OTHER takes a fresh pyramid keeping their own score and lives, and
  only when BOTH are out does the game end. The HUD brightens the active
  player's score line and shows the active player's lives; `qbertcheck` pins
  the handoff, the per-player 1-up and the both-out game over (a shared life
  pool or a missing handoff goes red).
- The bonus-stage green-field is in: every 3rd cleared round opens a flat 4x7
  field instead of a fresh pyramid — nine creatures (100..900, sum 4500)
  seeded onto the parity cells reachable from the entry (0,3), diagonal-only
  10-tick hops, collect-on-land, no hazards at all, and an off-field press is
  a juice-only honk on the press edge (never a fall). Clearing the field
  rolls the pyramid on (level++, fresh board). The cadence is an homage —
  the arcade's exact bonus table is not in the repo materials, and this line
  is where that disclaimer lives. `qbertcheck` pins the cadence, the field
  geometry/parity/values, the collect ledger (exactly 4500 walked by the
  shipped planner), the roll-on, the hot-seat payout and seed determinism.
- Music is an original bouncy riff, not the Gottlieb melody. Its step grid is
  locked to the sim's 60Hz hop cadence (`MUSIC.qbert.step = 0.1` = exactly 2
  steps per 12-tick hop; the 32-step loop = exactly 16 hops), so the bed and
  the hops stay in phase — the old 0.12s grid drifted (5/3 steps per hop) and
  read stiff against the 60Hz clock. `qbertcheck` pins both integers.
- Ugg & Wrongway hop the row on their own gravity, in the cabinet purple: the
  arcade oddballs travel with "their floors are Q*bert's walls" (Atari magazine,
  Antic vol.1 no.2), so instead of the old flat sliding capsule both now bounce
  the row — Ugg short and fast (g 0.2, v0 1.6, ~16-tick cycle), Wrongway slow
  high arcs (g 0.05, v0 1.0, ~40-tick cycle), pinned by `qbertcheck` literal
  numbers. Art is 16x16 foot-line round characters in the critter vocabulary
  (`PAL.ugg`/`wrongway` = `#a828c8`): Ugg the snouted one, Wrongway the
  big-eyed one that travels upside down with teeth on top. The round kill rule
  is untouched (same row, no ride, x-distance) — the bounce is the feel the
  cabinet has. (scout #11525 / #13097; scout #11525 called the cabinet pair
  green — the arcade-museum/history/Wikipedia sources say purple, green is
  Slick & Sam)
- The BONUS ROUND banner is low-contrast and hard to read: the toast draws in
  `PA.chrome.clear` (green #58f878) straight over the green bonus field and its
  creatures, so the middle of the banner blends into the field at the exact
  moment it announces the round. It needs a bright face (or a shadow edge like
  the score floats) and a draw treatment that keeps it legible over the field.
  (scout #11525)
- Riding a disc collides with the ROUND n HUD text: the disc carries the player
  across the top of the screen, right through the level readout painted at the
  top-centre (`PA.chrome.round`, y=2), so both are hard to read mid-flight. A
  readability gap — the ride path and the HUD text need to stop overlapping.
  (scout #11525)
- `qbertdive` rides the advisory tier (like `joustdive`/`tetrisplay`), not the
  PR gate.

## Q*BERT

**Q*BERT** (`/qbert`) is the 1982 Gottlieb cube-hop: a 28-cube isometric
pyramid (rows 1-6 + skirt 4,3), diagonal-only hops, every landing flips the
cube top — round 1 is all-green (apex counts, 27 to go), round 2+ is the
5-colour cycle (clear when all match). Coily drops at flip 9 and strictly
closes on you; the apex up-hop boards a disc and a snake within two edges
follows it off (+500); red balls ricochet the edges, Ugg/Wrongway run rows
(round 2+), Sam & Slick wipe green back (round 3+); the "@!#?@!" balloon
rides every death. `sim.js` is pure and `planner.js`'s proven pilot drives the
attract demo; `npm run qbertcheck` grades the pilot with its OWN walker as
referee (71 checks: geometry literals, chase/lure radius, chain ledger 25/50/100,
pilot clears round 1 with lives-1 slack on 8 seeds, hash-for-hash). Verify with
`npm run qbertcheck` (`static` gate) and `npm run qbertdive` (Chrome, real
arrow keys — singles and pairs; advisory tier). Note: at the apex, up-diagonals are the disc
attempt — the way off the top is down-diagonal (the harness learned this the
honest way).
