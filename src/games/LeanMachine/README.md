# LEAN MACHINE (#7424)

A Super Hang-On (Sega, arcade 1985)-style lean-and-weave bike racer, rebuilt in
code to that bar — our own rider, our own road, our own gates. The verb is
**balance**: the lean IS the steering, and the clock is the only opponent.

## The look (ART.md Rule 1, written for the #11879 art pass)

- **Remember seeing:** a ribbon of dusk highway under one huge banded sun, the
  bike leaning as one piece with the road while a magenta scarf streams behind.
- **Technique:** flat vector shapes at screen resolution with a pseudo-3D
  segment projection — drawn, not low-res pixels.
- **Palette and light:** one dusk — violet darks (`#0d0517`→`#2a0f3d`), magenta
  heat (rumble, scarf, helmet stripe), cyan light (lane dashes, marks). The
  banded low sun is the light source: everything warm faces it, everything cool
  faces the camera. Dusk with a reason — the lean language needs a hard, high
  horizon to read bank against, and the heat/cool split marks the wrong-way lane.
- **The one thing that gets real care:** the banked rider — three tuck frames,
  an asymmetric load frame, and the trailing scarf that swings with the lean and
  settles after it ends (ART.md Rule 2's trail clause).
- **Must not look like:** BIG LOOP and THE ERA HOP, the two sunset-dusk
  neighbours on the shelf. No ring tunnel, no tower skyline, no gradient-wash
  sky: this is a wide tarmac ribbon with a checker rumble and one banded sun
  disc, and the rider is the biggest moving silhouette on screen.
- **Ours:** our own rider, road, gates and schedule. The named classic is the
  feel bar, never a model sheet.

## Engine notes

- `src/games/LeanMachine/sim.js` — the pure, audited simulation. Deterministic:
  every random comes from the seed; the state is JSON-copyable (snapshot/restore
  wired through the contract). The road is a seeded curve strip (1200 segments
  of 200 world units, eased curve runs, a forced-straight wrap seam) — the same
  road every run. Traffic is a pinned schedule: 24 cars per lap, fixed lanes
  and speeds, advancing `speed/60` per tick.
- **The lean contract**: input ramps `lean` toward ±1 (3.2/s in, 4.2/s out);
  lateral travel is `lean × TURN × grip` — a bike that is not moving does not
  turn, and the road's curve shoves you outward (`curve × CENTRIFUGAL × grip²`).
  The sprite banks with the lean (rotate + shoulder/helmet/bar offset).
- **The wrong-way lane** (#7486, oncoming traffic): the original's two-way
  weave — a slice of the pinned schedule rides the loop BACKWARDS, cars coming
  AT you on the wrong side. The slice is a law of the schedule, not a draw:
  every fifth car (index % 5 === 2) is wrong-way, so the rng stream — and the
  pinned cars — stay verbatim. The wrong-way band [1600, 2800] is slower than
  the with-flow band: the closing speed is already head-on (you + it). Contact
  costs exactly what a rear-end costs — the crash economy is symmetric. The
  autopilot reads wrong-way cars from 4600 units out and panics earlier; the
  eight-seed winnable proof arbitrates the knobs. Art: wrong-way cars carry
  head-light glow instead of tail-light glow — the same boxy tourer, facing
  the other way.
- **Rider pose frames** (#7486 gap 4, ART.md bar 2): `drawBike` quantizes
  speed into three tuck frames — upright, half-tuck, full-tuck — plus an
  asymmetric load frame under hard lean: inside shoulder drops, inside arm
  loads the grip, inside knee pins out. Legs flank the exhausts and cyan
  knee/elbow marks are the landmarks the frames turn on. Art-only; the sim
  laws are untouched.
- **The clock**: 30s at the start; the three checkpoint gates (segments
  300/650/1000) each buy +12s; crossing is detected on total distance, so it
  is lap-exact. The clock at zero ends the run. Contact with traffic costs
  speed down to the 600 u/s floor and grants 90 mercy ticks.
- **The stages**: every 600 segments ridden (120000 units) the stage hops —
  the traffic re-pins denser (+8 cars per stage, capped at 40) and faster
  (+200 u/s band shift per stage, capped), announced by a stage card and a
  chime. Stage 1 is the slice-1 schedule verbatim (the stage salt is 0);
  the stage is distance (`1 + floor(dist / STAGE_LEN)`), so it can never
  desync from the road.
- **The second road** (#7486 gap 1): the hop re-cuts the curve strip with the
  stage's own personality — `makeRoad(seed, stage)`. Stage 1 is the slice-1
  road VERBATIM (pinned by a literal hash in the check); later stages salt the
  rng per stage (the same salt `makeCars` uses) and ride a character cycled by
  stage — WEAVE (short alternating esses), SWEEPERS (long gentle arcs), THE
  LONG DARK (highway straights), CHICANE (tight 3–4 opposite pairs) — same
  eased-run vocabulary, same 4-unit cap, same forced-straight seam. The strip
  wrap always coincides with a hop (`pos ≡ dist mod LOOP`), so the seam is
  never ridden across mid-stage. The eight-seed winnable proof is the
  traversability arbiter for every character.
- **The hills** (#7486, hills and crests): the strip carries an elevation
  channel — `makeHills(seed, stage)`, flat runs broken by eased sin² humps
  (zero height AND zero slope at every end: no kinks, no drift), capped at
  900 units and a 150-units-per-segment grade, the seam zone forced flat, and
  the stage hop re-cuts it with the same character cycle as the road. The
  physics stays flat — this is the read, not a new economy: `crestScan` hides
  the bands a crest hides (the jump-crest read — the valley beyond a crest is
  unpainted, and its traffic and gates stay hidden until the far side climbs
  back above the crest line), cars ride their band's own grade, and a dip
  ahead compresses the rider (the suspension loads, more at speed).
- `src/games/LeanMachine/art.js` — the look: a dusk-violet pseudo-3D ribbon
  (segment projection, painter's far→near), banded low sun, magenta rumble
  strips, dashed cyan lane light, boxy tourer traffic — tail-light glow going
  with the flow, head-light glow for the wrong-way slice coming AT you —
  gate pylons, and the banked rider silhouette seen from behind — including
  the wipeout tumble (sparks, flail, hop) and its recovery ease-back. The
  strip rides its own height (#7486): crests paint over the sky and hide the
  road beyond them, cars sit on their band's grade, and a dip compresses the
  rider. All
  generated in code; RETRO bar (docs/ART.md).
- `src/games/LeanMachine/index.jsx` — the shell: fixed timestep, attract demo
  (the autopilot's proof run, seed 1), `'?'` pause, VirtualControls (dpad:
  left/right lean, up/down throttle/brake), engine chug + gear-shift blip +
  overrun crackle + gate chime + speed-bar notch tick + crash sweep + wipeout
  recovery beep, all synthesized via `audioController`.
- **The gearbox** (the engine note's load layer): four gear bands over
  `MAX_SPEED`; the revs are the position inside the current band, and the
  chug's note rides the REVS, not the speed. Upshifts need the throttle held,
  downshifts need it OFF — the two rules together kill oscillation (a
  downshift lands the revs near full, only throttle asks for the gear back).
  Coasting above 2100 u/s is an overrun: the cylinders pop on the edge, then
  tick sparsely; throttle or brake cancels it. Gear, revs and overrun ride in
  the state hash — the box is gameplay, not juice.
- **The speed-bar notches** (#7486 gap 4): the gearbox's band edges —
  1500/3000/4500 u/s, the 25/50/75% marks of the bar — are drawn as ticks on
  the speed bar, and every crossing of one, in either direction, ticks a
  counter once and sounds a crisp 1320 Hz tick. A notch is not a shift: the
  box changes gear inside a band, the bar ticks on the edge. The counter rides
  in the state hash like the rest of the box.
- `scripts/leanmachinecheck.mjs` — 93 laws + 13 mutants, Node-only: frame and
  loop laws, road determinism (same seed verbatim, different seed diverges,
  curve cap, clean seam), the per-stage re-cut (stage-1 pin, cap + seam on
  every stage, hop identity, distinct characters), the hills (elevation
  determinism, the 900-unit cap and the 150-unit grade, the forced-flat seam,
  the per-stage re-cut, and the crest scan: flat ground hides nothing, a
  crest hides the valley beyond it, the far side climbs back into view), the
  lean contract (early travel follows the ANGLE,
  full-lean travel, exact left/right mirror, settle), literal throttle/brake/
  coast rates, off-road drag, the pinned traffic schedule, the wrong-way lane
  (pinned slice, both directions, symmetric head-on crash, stage-2 re-pin),
  the crash economy
  (floor, mercy, mercy expiry), the wipeout (48-tick tumble, steering refused
  mid-tumble, recovery beat), the gate timer (+12s tick-exact), the gearbox
  (first-gear start, four-gear climb, band-position revs, three-gear fall,
  overrun on/off/brake/below-speed, hash membership), the winnability proof
  (the autopilot keeps the clock alive and reaches gates on eight seeds),
  score identity, and hash determinism.

## Verify

```bash
npm run leanmachinecheck          # 93 laws, Node-only
npm run leanmachinecheck -- --mutate   # the 13 mutants must die (clean tree first)
npm run lint:leanmachine          # scoped lint gate
CONTRACT_ONLY=lean-machine npm run contractcheck
```

## Honest gaps (the remaining laws — one playable slice each)

None open — the last one (hills and crests, #7486) shipped with the elevation
channel: crests hide the road beyond them, dips compress the rider. The
picker files the next round.