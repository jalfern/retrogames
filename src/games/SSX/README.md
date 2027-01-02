# SSX — engine notes

EA Sports BIG's 2000 snowboard racer, rebuilt whole in code. Six seeded
mountains (#889 — three originals doubled, three new), a CPU field of five, and
a trick economy where clean landings fill the boost meter and a full meter at
takeoff throws OVER.

## Look (the #7548 page)

- **Remember seeing:** a lone board dropping into a white bowl under a
  gradient sky, the trick-name pop screaming across the top band mid-air.
- **Technique:** full 3D at screen resolution — flat Lambert shading, code-drawn
  vector busts on the cards, no pixels: a vector title. The snow is one painted
  surface that is also the ridden surface (painted == ridden).
- **Palette and light:** three themes, one law — the slope is the brightest
  thing on screen (day snow `#f4f8ff` under a `#8fc4f2` sky; night navy; dusk
  orange), so the rider silhouette and the pop row carry every contrast.
- **The one thing that gets real care:** the trick poses — spin, grab and flip
  frames read at chase-cam distance, and the landing spray is sized by impact
  (#791 slice 11). The board compresses into the deck on touchdown. Every deck
  carries a dark edge rim so the board reads as a line under the boots against
  the white snow, and the hero trails a scarf that settles at rest (#12191).
- **Must not look like:** GRIND CITY's grey city apron and TIDAL RUSH's water
  glass; SSX differs by white-slope contrast, the vector HUD band and the
  pop-row typography.
- **Ours:** the mountains, the eight seats and the trick ledger are our own
  builds in code; the 2000 classic is the bar for feel and depth, never a
  model sheet.

## Shape

- `course.js` — the mountains: downhill centerlines integrated segment-by-segment
  (#638: each spine opens on a summit traverse, then a drop-away; `openness(s)`
  blends open shoulders ↔ gully rock walls; `undulate` lays rollers/moguls and
  `bankTurn` banks the curves INTO terrainY — still the single painted==ridden
  surface; `sceneryPlan` scatters shelf props deterministically)
  (`DS = 4 m`), with kicker wedges, halfpipe walls, rails, and obstacles parked
  on fractions of the run. `terrainY(s, x)` / `slopePos` are the single surface
  every rider and the renderer share — the painted slope IS the ridden slope.
- `sim.js` — the whole game as `step(state, input)` at 60 Hz. Gravity off the
  drop, carve/powder drag, centrifugal push in curves, crouch-release ollies,
  auto-launch off lips and pipe walls, trick ledger (180-spins to 1080 with
  OVER, grabs, flips; chains to x4; a half-finished flip is a bail), boost
  economy (drain 26/s, ceiling 38 m/s, crash dumps half), rails with trickle
  points and pinned line, wall crash, three heats with standings points, and
  Showoff against the house bank. Zero `Math.random`, seeded state only.
- `planner.js` — the autopilot. It IS the CPU field (five seats, pace caps
  0.83–0.95 of the player top — #10216 rode the ladder up so the front seats
  reach the #7764 ride-out window; skill decides grabs/flips/rails), drives the
  attract demo, and is the witness `ssxcheck` grades. Constants mirror `CFG`;
  the harness pins they agree.
- `art.js` — vertex-coloured snow ribbon (#638: smooth analytic shading —
  hollows darken blue, crests catch light, wind grain, groomed trail line), a
  sky-following horizon of distant peaks + sun (#638; #8240: day-theme cirrus
  dome — seamless `cirrusMask(u, v)` export painted once into the 1024px dome
  canvas, night/dusk keep the flat column — and a sun disc with hot white core
  and darkened limb instead of a flat white oval), shelf scenery models
  (`attachShelf`, tree_pine/oak, rock, boulder, fence, flag — primitive
  fallback so nothing blocks; #975: the plan is the single source — the day
  glade and the crash-obstacle trees/rocks are plan entries, their primitives
  derive from the plan, and the swap removes exactly the primitives whose GLB
  landed), neon rails and city pylons, rigs
   that crouch/grab/spin/flip/tumble, spray sprites (#8935: the spray is a
  per-particle size/alpha points shader — mixed grain, sine-decayed alpha over
  life, landing rooster tails — not one uniform `PointsMaterial`). `index.jsx` is paint,
   sound, HUD and input only. #731: trees span all four shelf species
   (`tree_pine`, `tree_pine_snow`, `tree_pine_tall`, `tree_oak`) picked per
   instance, with continuous scale/rotation spread and a per-instance material
   tint so no two look alike.
- Real surfaces (#669): `surfaceInfo` blends snow over rock by NATURAL slope
  (`slopeAt` — featureLift excluded, the #638 lesson) and ridge height, with
  crag banding, bedding planes + fracture blocks in the rock colour, and
  snow-on-ledge relaxation; rock exists only beyond piste |x|>=1.5. Wind
  cords + lit lumps ride the vertex shade; a tiling canvas detail texture
  (cords, crust cracks, grit, `SURF_TILE` m) and an additive sparkle overlay
  (`buildSparkles`, masked by `sparkleMask` to flat lit snow) complete the
  look. Purely cosmetic: `terrainY` and physics untouched — pinned by
  `ssxterraincheck`.
- #685 surfaces round 3: coarse `rockStrata` slabs (~18 m) ride the rock
   colour so mip-washed cliffs keep their bands at chase-cam distance; two
   sparkle layers (`SPARKLE_PULSE`, independent seeds + decorrelated pulse
   rates) approximate the original's per-facet glitter; night rock is authored
   warm/dark so cliffs separate from moonlit blue snow; `cpuSprayCount` gives
   the rival field powder spray; carve grooves get a packed-snow albedo lip
   (`GROOVE.lipColor/lipAlpha`); `rimJagPlan` + `buildRimJags` stand
   non-physics shards on high rock rims to break the skyline; and
   `landingSound` splits icy crust snaps from powder thuffs. All cosmetic —
   `terrainY` and physics untouched; pinned by 15 new `ssxterraincheck` gates.
- Carved tracks: `sim.js` records `r.carves` samples (`{s, x, t}`) whenever the
  player carves hard on the snow (|steer| > 0.45 at v > 8), fading after
  `CARVE_FADE = 300` ticks (~5 s). `index.jsx` lays those as two dark groove
  quads on the slope, plus speed streaks past the camera edges over ~90 km/h
  and spray whose density scales with speed. Carve state lives in the sim so
  `ssxcheck` can pin it deterministically.
- #665 round 2 (items 1-4, 6): canyon walls shade two-tone — a `litFace` term
  (height drop toward +x = the disc side) lightens sun-facing rock and leaves
  clefts dark; rounded rims high above the piste wear snow caps (`capT`,
  killed on sheer faces so #669's rock-through rule holds, tinted per theme by
  `capSnow` so moonlit caps read at night). The constant blue shadow became
  hollow-weighted (open faces stay near-white). `peaksRing()` is exported pure
  data: varied cone counts/squashed footprints, hazed-rock bodies
  (`peakRock`), only ~70% of peaks capped. `sceneryPlan` parks a pair of
  shelf `grandstand` props straddling the finish, scanned back to open ground
  so no gully pierces them.

## Rules that are load-bearing (each pinned by ssxcheck)

1. Gravity feeds the hill; carving and powder take it back; the valley wall bails.
2. A trick banks only on a clean landing — spin is safe at any angle, a flip
   must finish near a multiple of 360° or it's a crash.
3. Consecutive clean tricks multiply to x4; any bail resets to x1.
4. OVER: meter ≥100 at takeoff doubles the whole pay and renames the trick.
5. Boost spends meter for speed; a crash dumps half the meter and the chain.
6. Race: three heats, standings 10/7/5/3/2/1; the mountain crowns the leader.
7. Showoff: 90 s, house target 8000.
8. Carved tracks: hard carving on the snow etches grooves that fade in ~5 s;
   straight riding and airborne boards leave nothing.
9. Rock bounce (#731): dropping onto a rock's top from above kicks you back
   off with `CFG.rockPts` and a meter bump (chain-neutral); a second contact
   with the same rock crashes, a rock met at ground level bails, and trees
   never bounce. Pinned by five ssxcheck gates.
10. Seeded wipeouts (#791): a CPU flagged at takeoff washes out on landing;
    the flag rides `g._rs`, so the same seed replays every fall exactly, and
    the player is exempt. Pinned by seven ssxcheck gates.
11. Landing impact (#791): descent speed at touchdown sets `r.stompPow` and a
    short `r.stomp` beat; the rig compresses toward the deck and the renderer
    throws a spray burst sized by the impact. Bails and takeoffs clear it.
    Cosmetic state — physics untouched — but it rides `stateHash`. Pinned by
    eight ssxcheck gates.
12. Revert (#791): a takeoff loaded with edge pressure (`|press| >=
    CFG.revertTake`) signs `r.takeSpin`; landing spun ≥ `CFG.revertSpin`°
    the *other* way banks `CFG.revertPts` (chain- and OVER-scaled) and
    renames the trick `REVERT …`. The bonus pays score but never the
    meter — the boost economy stays the trick economy. Bails eat it.
13. Manuals (#3901): a landing that PAID (`evalTrick pts > 0`) met with the
    edge still held (↓ — the #547 scrub verb, drag and all) rolls the rider
    into a nose-up manual. The hold itself scores nothing; releasing clean
    pays `CFG.manualPts × min(1, t/CFG.manualCap)` × the chain mult, with the
    meter fed at the trick-economy rate (rails precedent). Ollie, crest, lip
    and rail exits pay on the way out; a crash forfeits silently. The cap is
    what keeps Showoff farmable-proof. The planner is cold (it never emits ↓),
    so CPU/attract/WATCH lines are byte-identical — pinned by 15 ssxcheck gates.
14. The clock counts (#7580): `fmtTime` takes SECONDS — the HUD feeds it
    `g.heatT / 60` — and reads `m:ss.hh`: minutes roll at 60, hundredths stay
    0–99, negatives clamp to zero. The old body read the same input as ticks,
    which swept whole seconds through the hundredths field and never rolled a
    minute; a heat could not show `1:00`. Pinned by nine ssxcheck gates.
15. The places are shown (#7588): the player's place in each heat is banked
    the moment the line is crossed (`g.heatPlaces[g.heat] = r.place` in
    `finishCheck` — the old `g.heatResults` log only ever took one entry at
    tourney end, so an "each heat" row built from it mislabeled the last
    heat). The heat-end interlude renders the live standings overlay and the
    final screen the rule-6 10/7/5/3/2/1 table plus an EACH HEAT row —
    offline only; online keeps the #1039 FRIENDS PODIUM. Pinned by two
    ssxcheck gates.

16. The field is classified (#7764): when the ride-out window closes
    (`heatT === 241`) `classifyField` ranks the unfinished riders by progress —
    the way a race classifies DNFs — after the finishers, in `s`-descending
    order, and banks `PLACE_PTS` in that order. Without it the standings are a
    sweep with holes where the field did not arrive: the pace caps (`PACE`
    0.95–0.83 of the player's top, #10216) plus the seeded miss rolls keep the
    back of the field short of the line at the player's finish — seed 0's
    trailing seats cross 131–688 m back — and the window is only four seconds,
    so `finishCheck` — the only finish path — banks nobody else. A 90-tick
    classified pause lets the interlude overlay breathe with the real numbers,
    and `finishCheck` locks classified riders so a late crossing cannot
    double-book. Pinned by eight ssxcheck gates.

17. The pack is physical the whole race (#8455, extended #10232): `contactPass`
    runs after the per-rider step in BOTH the `run` phase and the `heatEnd`
    ride-out — overlapping boards with closing speed shove apart laterally and
    the trailing rider keeps `contactDrag` of its speed. The ride-out is the
    moment the field ARRIVES at the line, the tournament's most visible
    convergence; the old heatEnd stepped riders without the pass, so boards
    ghosted through each other exactly there (0 contact events against 10–15
    overlapping pairs per tournament, seeds 0/1/5). Deterministic — fixed pair
    order, no randomness — so the replay hashes stay byte-identical per seed.
    Pinned by the #10232 leg (≥3 ride-out contact events, seeds 0+1).

## The hero rider (#548)

The player rides a real rigged character: KayKit Adventurers "Rogue_Hooded"
(CC0 — full provenance in `public/models/characters/LICENSE.txt`), loaded with
GLTFLoader from `public/models/characters/rogue.glb` (trimmed: weapons/props
removed, kept the `Idle`, `Jump_Start`, `Jump_Idle`, `Sit_Chair_Pose` clips).

- `art.js` composes six poses from baked clip frames plus per-bone euler
  offsets (`STANCE` twists the character sideways onto the board; `OFFS`
  deepens tuck/crouch/grab/tumble) and blends every bone toward its target
  each frame, so pose changes read as motion. Boardside grab, aero tuck and
  the ollie crouch all read against the sky at chase-cam distance.
- The deck is sculpted procedurally (`makeBoard`): sidecut outline, nose/tail
  rocker, striped topsheet. No CC0 snowboard exists in the KayKit/Quaternius/
  Kenney packs, so the board is the one hand-built piece — the model itself
  is the CC0 rig.

## The CPU field (#620)

All five rivals ride real KayKit bodies too — `RIDER_MODELS` maps sim ids
to `public/models/characters/{knight,barbarian,mage,rogue_plain,rogue}.glb` (same
CC0 pack, same trimming recipe: weapons/shields dropped, hats kept, only
`Idle`/`Jump_Start`/`Jump_Idle` resampled — ~330 KB each, see LICENSE.txt).
The whole pack shares one skeleton, so `STANCE`/`OFFS`/pose-bases transfer
unchanged — rivals crouch, grab, tuck and tumble with the same pipeline as
the hero. Rider 5 reuses the hooded body (the pack ships exactly five).
Distinctness comes from body + `RIDER_COLORS` on outfit and board + six
`makeBoard(color, style)` graphics (stripes, solid, bands, gradient,
pinstripe, split).

Frame budget (headless software-GL harness, 900×640, `?lite=1`):
single-hero baseline ≈ 8–10 fps → six skinned riders ≈ 11–15 fps (no
regression; the box caps everything — real GPU runs are smooth). The
`ssxmodelcheck` pack checks gate: 6/6 rigs loaded, 48+ bones each, pose
override reaches all six, fps floor. Its capture loop waits-until-still
because six rigs converge over seconds on slow renderers (a fixed settle
was flaking the same-pose stability gate).
- A dark ellipse tracks the snow under the rider (fades with air height) so
  the pack reads when flying.
- The GLB is fetched lazily and the primitive box-rider stays on screen until
  it arrives, then swaps — the game (and `ssxcheck`) never block on it. CPU
  riders keep the primitive rigs until the polish pass gives the field models.

## The feel pass (#780) — summit start, soundtrack, physical mix

- **The countdown stands on top of the mountain.** `START_VISTA` (art.js, pure
  data pinned by ssxcheck) parks the camera high and far during `phase==='count'`
  with a slow tick-driven pan, looking down the whole face; at GO the chase goal
  takes over and the position/FOV lerps swoop you into the run. The camera is
  constructed at the vista FOV so attract opens wide too. A big 3-2-1-GO! readout
  rides the countdown.
- **One original big-beat bed per mountain** (`AudioController.MUSIC`:
  SIGNAL HILL / NEON ASCENT / LONG SHADOW — composed here, none from the
  soundtrack). The bed runs only during an actual run (attract/pause/results
  silent), switches per heat with the theme via `MUSIC_TRACKS`, and its grid
  lifts up to 14% with your speed through `setMusicStep` (`MUSIC_STEP` is the
  resting tempo, pinned equal to the track grid by ssxcheck).
- **Physical mix**: wind rising with speed (grounded), an edge swish on hard
  carves, an open-air hush on hangs, a sustained rising boost engine (#791, see
  below), lip-launch whoosh, a low
  thud on big-air landings, a filtered rumble on crashes — crashes and big hits
  `duckMusic` so the field of sound keeps the hit.
- `__ssxTest.cam()` exposes phase/fov/pos/dir + the music state; the headless
  drive (vista→swoop→bed→carve/ollie/boost/wall/heat-swap→iPhone tap) runs off
  it. ssxmodelcheck now waits for the run phase before pose capture (#780).

## Seeded CPU misses (#791)

The field is error-prone, not just pace-limited. At every CPU takeoff `sim.js`
asks `planner.cpuMiss(g, r)`; the roll rides the LCG seeded into `g._rs`
(`makeGame`), with `missChance(skill, pace) = MISS.base · (1−skill) ·
(1+MISS.paceK·(PACE₀−pace))` — seat 1 ≈ 4%, seat 5 ≈ 27% — and a flagged seat
washes out on the landing (`crash what='miss'`: chain and meter go, the field
drives past). The witness (player) is exempt, so `ssxcheck` still proves the
win; the new section-9 gates pin the exemption, the monotone seat ramp, ≥2
seeded `miss` falls, rival finish orders that actually differ, and hash-exact
replay of every fall. Mutant proof (done once, by hand): `cpuMiss → false` and
the wipeout gate goes red.

## Analog steer (#791)

Steer is edge pressure, not a switch. Every rider carries `press ∈ [-1,1]`;
`sim.js` ramps it toward the input target at `CFG.PRESS` units/s (full lock in
~0.1 s), and *press* — not the raw input — drives lateral carve, speed bleed,
air spin and the groove threshold. A tap nips, a hold carves, and the planner's
already-fractional CPU line now also spools in smoothly. Touch is the true
stick: dragging on the canvas maps horizontal offset (÷64 px) straight into the
steer target, so shallow drag = shallow carve; keyboard/d-pad feed ±1 through
the same ramp. Spray/swish read `press` too, so powder density scales with
depth. `press` rides `stateHash` (section 6 replays it) and the DEV probe;
ssxcheck section 9b pins ramp-in/out, the half-target hold, depth-vs-line-width,
tap-shallowness, saturation, and pressure-scaled spin. Mutant proof (done once,
by hand): `press = target` (no ramp) and three gates go red.

## Attract hotness + bed (#791)

The attract loop was silent and static-ish next to the original's soundtrack-
driven highlight reel. Two changes, neither touching the race economy:

- **The bed runs under attract** at 0.45 gain (`AudioController.setMusicLevel`)
  — same per-theme track, same speed-lifted grid; pause and results stay
  silent. Autoplay policy still gates the first gesture (App.jsx unlock), so a
  click-through into the arcade gets the bed on attract, a cold load does not.
- **The demo is hot**: `decide(g, r, hot)` — only the attract witness passes
  `hot`. A hot profile keeps its tank above `keep` instead of dumping at 45,
  stops boosting inside 40 m of a lip, and asks the sim for `inp.fuel`, a
  meter feed at `CFG.attractFuel` that `sim.js` honours **only** for a hot
  input on the player. The rider therefore arrives at lips with meter 100 →
  OVER (rule 4): doubled pay, over-the-top names, the OVER!! sweep + the
  attract pop callout (`[data-apop]`). Cold inputs (`ssxcheck`'s witness, the
  CPU field, real play) never see `fuel` and spend exactly as before —
  section 9c gates the cold-vs-hot split, the ≥4 OVERs per heat, clean rides
  and hot-replay hashes. Mutant proof (done once, by hand): `attractFuel: 0`
  → 3 gates red; leaking `inp.fuel` into every input → the cold-witness gate
  (plus two pre-existing ones) red; restore → 114 green.

## Landing impact — stomp pose + spray burst (#791)

Landing is an event the body feels. `sim.js` reads the descent speed at
touchdown as `impact = -vy` and sets `stompPow = min(1, impact/11)` plus a
short `stomp` beat (`8 + pow·10` ticks) that decays on the ground. The
`land` event carries `impact`; the renderer's existing spray pool throws a
burster `4 + impact·10` particles wide, and a mid-strength landing (impact
>0.25, not already a big-air thud) adds its own low tone. `art.js poseRider`
compresses the whole rig toward the deck by `5–24 %` (root + legs, for both
the rigged hero and primitive field), deeper the harder the hit; it only
applies on the ground, never during tumble/air, and `poseOverride` (the
`ssxmodelcheck` probe) skips it so pose captures stay clean.

Cosmetic by construction — physics, scoring and the meter are untouched — but
`stomp/stompPow` ride `stateHash`, so a replay stomps identically. Sub-60-pt
micro-touchdowns still push no `land` event (pre-existing: only banked tricks
report); the spray/pose still fire off the event, so a soft roller that banks
gets a small puff, a hard drop a full cloud.

Note: a `land` event only exists when the trick actually banks. A landing
below the 60-pt floor, and every crash/miss/bail, clear stomp without a burst
(the tumble owns those frames).

Mutant proof (done once, by hand): neuter the `stomp` set in `sim.js` and
two gates go red (the deeper-and-longer stomp, the relax-beat); restore →
green.

## Sustained boost engine (#791)

The original's boost is a sustained engine that climbs while you hold the
trigger, not a one-shot whistle. The mix used to fire a fixed `300→720` saw
burst every 8 frames — a constant whine no matter how long Shift stayed down.

- **The rev lives in the sim** so the harness can pin it and replays carry it:
  `rider.boostHum` ramps 0→1 at `CFG.boostRev` rev/s while `wantBoost` holds,
  saturating at 1 (the redline). It resets to 0 the instant boost drops, so a
  fresh hold re-kicks from the floor instead of resuming mid-pitch.
- **Audio** (`index.jsx`) reads `boostHum`: the boost-start edge is now a low
  ignition sweep (`80→190`), and the grounded bed sweeps `150+hum·300 →
  260+hum·520` at `0.026+hum·0.012` gain. The floor and ceiling both climb with
  the hold, so overlapping bursts read as one engine winding toward redline; the
  FOV/spray already keyed off `p.boost` sell the spend alongside it.
- ssxcheck pins the knob's sanity, the cold idle, the kick, frame-monotonic
  climb, the `~1/rev s` wind-up to the `1` ceiling, the release-to-idle, the
  fresh-hold re-kick, and that the rev rides `stateHash` (9 gates, 133 total).
  Mutant proof (done once, by hand): pin `boostHum` to a fixed `0.5` and three
  gates go red (wind-up, the `~1/rev` timing, the fresh-hold floor); restore →
  green. Browser (`__ssxTest`): holding ShiftKey drives `p.boostHum` `0 → ~0.89`
  with zero page errors.

## Carve voice reads the snow (#791 slice 7)

The edge swish used to be one voice everywhere — the same filter whether the
board was screaming down an icy shoulder or plowing fresh powder. `art.js`
exports `carveVoice(grad, v, s)` (pure, next to `landingSound`): a
`smooth01((grad − 0.18)·3.5)` crust blend lifts the cutoff up to +900 Hz,
shortens the burst and adds a touch of volume, so icy sections swish brighter
and thinner while powder stays the low wash. `index.jsx` samples the surface
under the board (`slopeAt(course, p.s, p.x)`) at each swish tick and plays
what `carveVoice` prescribes. Audio-only: physics, scoring and the mix
envelope are untouched. ssxterraincheck pins the crust-vs-powder split, slope
monotonicity, the speed/pressure scaling surviving on both surfaces, the
bounds, and that both surfaces actually occur carved on the mountain
(5 gates, 50 total). Mutant proof (done once, by hand): pin `icy = 0`
(surface-blind) → 3 gates red; restore → green.

## Revert bonus (#791 slice 9)

The original paid REVERT when you left a lip carved one way and landed spun
the other. Two new sim pieces make it real:

- **The takeoff keeps the carve.** Both launch paths (crouch-ollie release and
  lip auto-launch) sign `r.takeSpin` from the edge pressure at that instant
  (`|press| >= CFG.revertTake`, else the board owns no direction — a square
  launch can't revert). Landings and crashes clear it; it rides `stateHash`.
- **The landing collects it.** `evalTrick` pays `CFG.revertPts` when the
  accumulated spin is opposite `takeSpin` and at least `CFG.revertSpin`° deep,
  scaled by chain and doubled by OVER, and the name gains a `REVERT ` prefix
  (`OVER!! REVERT BACKFLIP 540`). The bonus goes to score, never the meter:
  `r.meter` still counts the pre-revert base, so the documented boost economy
  is untouched by the style bonus.
- **The hot attract demo wears it.** The hot planner carves through a lip's
  final stretch (never across an obstacle veto), presses `-takeSpin` in the
  air until the spin is committed (160°), then drops the steering so the
  revert can't unwind — REVERTs land visibly, cleanly. The cold race witness
  and the CPU field never *attempt* a revert; when their existing lines
  happen to carve a lip and spin against it, the sim pays them honestly (the
  rules are the same for the whole field — win gates re-run green on top).

ssxcheck section 9f (+14 gates, 173 total): carve-signs the takeoff
(left/right/straight), REVERT banks against the carve and only on top of the
same spin (`pts` delta `=== CFG.revertPts`), the bonus never feeds the meter,
a wiggle below depth doesn't revert, an unloaded launch can't, landing clears
it, a bail eats it, hash determinism, and the hot attract demo throws ≥2
REVERTs with zero crashes. Mutation proof (done once, by hand):
`revert = false` → 4 gates red; restore → green.

## Flags flutter, grandstands hop (#791 slice 11)

The face was frozen decor: slalom flags stood rigid and the finish grandstands
were empty boxes. All new motion is pure functions of `(tick, s, seed)` in
`art.js` — the sim is untouched, so nothing rides the sim hash; replays differ
only in pixels.

- **One wind field** `windAt(tick, s)` ∈ [0,1]: a slow gust (`sin(t·0.011 +
  s·0.019)`) plus a faster ripple, clamped — the breeze travels down the face,
  so flags at different heights disagree at the same tick.
- **`flagSway`** bends the pole (≤0.15 rad lean) and snaps the banner out
  along the breeze (stretch ±10%), both scaled by the local wind; a per-instance
  phase (from the plan's s/x) staggers neighbours so the line never claps.
- **`crowdPlan(seed)`** packs voxels on the three concrete tiers (7/6/5 seats,
  some empty, kit colors from eight) under the roof line; `crowdHop` bounces
  each block `|sin|` at its own rate/phase, and **`crowdHype(s, standS)`**
  gates it: seated beyond ~280 m, full inside ~60 m, symmetric, so the crowd
  is already up when the line comes into view and keeps roaring through it.
- `attachShelf` tags every flag + spectator into `world.userData.anim` (and
  records `standS`); `index.jsx` calls `animateDecor(world, g.tick, hype)` once
  per frame — 0 touched when the shelf never attached (degrades whole). The
  DEV probe `__ssxTest.decor()` reports tag counts + live y-samples.

ssxcheck section 9g (+14 gates, 204 total): wind band/variance/determinism/
travelling gust, lean bounds + wind-tracking + phase spread, seeded crowd size/
rows/colors/replay-stability, hype 0 = seated, bounded hop, distinct beats,
hype monotone/symmetric, animateDecor drives both lists and degrades whole.
Mutation proofs (done once, by hand): constant wind → 3 gates red; `crowdHop`
ignoring hype → the seated gate red; restore → green. Browser: 34 flags + 31
spectators tagged, crowd hops at the stands, zero page errors.

## Hard-won verify notes


- The far mesh SINKS past the ridge line (`bank` q>9) — outer columns must
  never stand above the near crest, or the silhouette reads as a black blade
  floating in the sky (the #638 screenshot hunt).
- `snowColor`'s hollow/crest laplacian reads the NATURAL surface only
  (`terrainY − featureLift`): kicker lips are built features, and comparing
  against them drew dark lines along every jump edge.
- The pipe `featureLift` wall term is clamped/faded past the piste; before
  that, halfpipe courses generated kilometre-high towers at the wide columns.
- The chase-cam SNAPS to the rider on the first frame after any course
  rebuild (`camFresh`) — lerping from world origin meant the first frames of
  every heat looked at the mountain from below it.
- GLTFLoader runs every node name through `sanitizeNodeName`, which strips
  dots ("foot.l" → "footl"): the dotted keys in `STANCE`/`OFFS` were silent
  no-ops until #615 — pose offsets composed onto nothing and the poses still
  looked "distinct" because the base clips differ. Bone-key tables must use
  the runtime (sanitised) names; `ssxmodelcheck` now pins zero dotted keys.

## Verify

```bash
npm run lint:ssx && npm run ssxcheck     # 617 checks, blocks merges (CI `static`)
npm run ssxmountaincheck                # 362 checks: mountain feel (#638, #665, #889, #1621)
npm run ssxterraincheck                 # 93 checks: snow/rock surfaces (#669, #685, #844, #889)
npm run ssxmodelcheck                    # browser: hero loads, 6 poses distinct,
                                          #   keys drive poses, race still winnable,
                                          #   #615 rider polish (grab reach, boot weld,
                                          #   Idle breath, liveries, per-theme shadow)
npm run ssxplay                          # browser: Chrome drives a real heat on real
                                          #   keys only — attract live, key start, #791
                                          #   analog press ramp, prognose WINNABLE,
                                          #   ollie+grab banks, KeyZ flip, '?' pause
                                          #   door, zero page errors (advisory smoke)
```

The check proves the autopilot wins RACE (30/30 standings, zero bails) and
SHOWOFF (≥8000), and re-proves both at the slack economy (`boostGain×0.75`,
chain cap x3) — the win is not a knife-edge. Determinism: identical scripts →
identical hashes; `Math.random` is banned in course/sim/planner and the check
greps for it. Mutant proof (done once, by hand): neuter the bail rule in
`sim.js` and "a half-done flip is a bail" goes red; neuter the carve push and
the five "carved tracks" checks go red.

The renderer treats vertex colours as LINEAR (SRGB output), so authored
palettes lift a stop — day rock is authored dark or cliffs wash to grey
(the #669 screenshot hunt). Vertex-colour `above`/laplacian/slope reads all
exclude `featureLift`: built features must not read as terrain.

Mutant proof for the terrain gate (done once, by hand): re-including
featureLift in `slopeAt` goes red on "kicker flank stays snow" + piste
continuity.

Live drive: `npm run dev`, open `/retrogames/ssx`, press any key.
`__ssxTest.seek(m)` / `.heat(n)` jump the rider/heat for screenshots and QA.

## The invert — hands on, board over (#791 slice 12)

Hold the grab (X) and shove the board past vertical with V: it rolls about its
long axis at `invertRate` (420°/s, one turn in ~0.86 s) and only advances while
held, exactly like the flip ledger. The steer sign at the first shove frame
picks the direction — NIKE nose-over (right) or SOLID tail-over (left); the
name reads `<GRAB> NIKE/SOLID INVERT` (DOUBLE past 720°). A full roll banks
`invertPts` × chain on landing; `invertCheck` bails anything left between 140°
and 305° — half an invert is no invert, the same law as flips. V without a
grab does nothing: hands on the board are what turn it. `r.invert` rides the
hash line (`iv…`), so replays roll identically; gates in `ssxcheck` pin the
name, direction, pay, the half-done bail, the grab requirement and determinism.

## Touch trick pad + real wipeouts (#844)

- #844 touch trick pad + real wipeouts: phones get GRAB/FLIP/INV buttons
  (`index.jsx`, shown with the pad) that feed the same held-key codes the
  desktop reads (KeyX/KeyZ/KeyV) — the grab latches mid-air the instant the
  pad button lands, and INV rolls the board after the finger lifts off GRAB
  (single-thumb invert = GRAB-tap-then-INV mid-air), so the whole trick
  economy works one-handed. `?touchpad=1` forces the pad on for the harness
  (headless Chrome has no coarse pointer). A crash is now a scene: every
  wipeout (player or field) throws a wide snow blast AND tears the board off
  — a loose deck flies, spins and drops through the cloud (~1.1 s, renderer
  cosmetic only, physics and the sim hash untouched). Probes:
  `__ssxTest.touchpad()` / `.wipeout()` (debris + live spray counts); gates
  in `ssxmodelcheck` (#844 section: pad mounts, three buttons, press reaches
  the key set, mid-air grab, invert roll, crash ledger, debris, blast).
- #9829 item 1: the GRAB chip is a **latch** now — a tap pulses a sim toggle
  (`inp.grabTap`, count-based: a sub-frame double tap toggles twice, never
  merges), so the grab holds through the air and banks at landing at ANY
  frame rate (the round-8 leg's 90 ms tap could fit inside one frame gap and
  pay a bare AIR), and a second tap lets go mid-air. The chip's lamp follows
  the SIM latch (the loop's `grabLatchShown` sync), not the finger; FLIP/INV
  stay held keys (#844/#894) and the desktop KeyX hold path is untouched.
  Gates: ssxcheck (pulse latch / bank / release + the #844 held laws) and
  ssxmodelcheck (the GRAB chip no longer touches the held-key set; a
  trusted-touch TAP banks at landing; a second tap releases in the air and
  the lamp follows).
## Rock faces + honest fence facing (#844 remainder)

- **Exposed rock stretches**: each spine authors `outcrops` — spans
  (`{f0, f1, side}`, 6 total across the three mountains, none touching a
  gully). Inside a span the authored shoulder runs out in a wide banded rock
  face: `surfaceInfo` lifts `rawRock` to an outcrop floor and kills most of
  the ledge `relax` (weighted by `outcropAt`, eased ±24 m), so crag bands,
  strata slabs and the rock palette carry the whole shoulder, sparkle dies
  with the rock, and the mirrored side keeps its open snow. `sceneryPlan`
  parks a matching run of `rock_angular` / `rock_snow` / `boulder_snow` on
  the same side (x 2.6–4.4, clear of the fence line). Colour + decor only:
  `terrainY` and physics untouched (painted==ridden gates stay green).
- **Fences face the piste**: the #808 facing law now covers `'along'` props
  via `propYaw` — a side-aware yaw (`th + sign(x)·π/2`, the panel's local x
  being its long axis) points every fence face at the racing line and lays
  its length along travel. The old `-th - π/2` baked in a side: every
  right-hand fence showed the piste its back and both rows skewed by 2θ on
  curves. (Mutant proof, done once, by hand: propYaw back to the old 'along'
  law → the facing + axis gates go red; restore → green. A second mutant,
  `ocBand = 0`, turns the three outcrop-exposure gates red.)

## Analogue touch stick (#894 — Jon's #873 answer: "use analogue")

Phones finally get the original's dual-stick feel as a physical control: the
trick pad carries an always-visible stick (base + knob, `data-ssx-stick`,
index.jsx). Its offset from the base centre is analog input on the same lines
the keyboard/drag/gamepad paths already ride:

- **x = carve depth.** Feeds the #791 press ahead of canvas-drag and padState
  (priority `tiltActive → dragSteer → padState → keys`), so a shallow tilt is
  a shallow carve and ±1 locks — saturating at 38 px of travel.
- **y = body tilt** (`sim.js` pure law `bodyFromTilt`, dead band ±0.4):
  forward tucks, back scrubs — steering stays live through both.
- **y picks the flip direction** (`flipDirFromTilt`, commit at ±0.5): FLIP
  alone throws the back flip (ledger +), FLIP held with a forward tilt commits
  the FRONT flip (ledger −). The discrete FRNT touch button retires;
  keyboard Z/C and gamepad L1/R1 keep both flips explicit.

The law lives in `sim.js` as pure exports (`STICK_TILT` / `flipDirFromTilt` /
`bodyFromTilt`) so the Node audit pins it; physics, scoring and `stateHash`
are untouched (the helpers only shape the input before `step`). Probe
`__ssxTest.stick()` reports live depth/tilt/verbs; `center()` parks the rider
on the centreline for flip drives. ssxcheck section #894 (+9 gates, 229): the
tilt law (signs, thresholds, symmetry, neutral band), the committed direction
reaching the flip ledger (front −, back +), and source gates (stick mounts,
FRNT gone, depth outranks drag, tilt feeds tuck/scrub). Browser
(`ssxmodelcheck`, 70): mount + rest knob, depth 0.53 → 1.0 saturating,
release-to-centre, right-carves-right with `press` ramped, fwd/back tilt verbs,
and FLIP+tilt mid-air landing a negative ledger where FLIP alone goes
positive. **Mutant proof (done once, by hand):** swap the two signs in
`flipDirFromTilt` → 3 node gates go red; restore → 229 green.

- **The trick meter bottom-anchors on the pad band (#13345).** The stick arm's
  `--vcpad-h` band top IS the ring's own top (VirtualControls' fixed-sibling
  scan counts the stick), so the portrait meter anchors `bottom:
  calc(var(--vcpad-h) + 0.25rem)` — 4px clear of the ring at every width. The
  shared top anchor parked the meter's top 4px BELOW the band line, so the
  ring painted over the meter's left half at 320–430px portrait (padfitcheck
  red on chrome + webkit at 390×844). Full/tilt keep the #7778 top anchor —
  their tall band lets the watch-pill term win, which is why this never
  surfaced before. Proof: padfitcheck's #13345 arm (390×844 + 375×667, both
  engines) + ssxcheck's two source pins.

## TILT pad (#3129 studio tail) — lean steers, the chrome yields

- `/ssx` offers `supports: ['stick', 'tilt', 'full']` (supports-only; the
  declared `type: 'full'` default is untouched, #3118 law). Lean writes the
  SAME pipeline the floating stick feeds — `setStick`→`padState` plus
  `dirsFrom` Arrow codes — and the steer priority (`tiltActive → dragSteer →
  padState → keys`) lets the lean through once the game stick yields.
- **The chrome audit (#3129):** the #894 stick is gated
  `padTypeUI !== 'full' && !== 'tilt'` — two visible drivers for one vector
  was the whole blocker. The trick row STAYS in tilt: the tilt pad draws only
  A/B + the enable/RE-CENTER pill (the Sony diamond is full-only), so
  GRAB/FLIP/INV would orphan without it. Lean forward/back arrive as
  ArrowUp/ArrowDown → tuck/scrub unchanged; FLIP without stick-Y commits
  FRONT, same as keyboard.
- Proof: `padtypecheck` pins grant + yield-proximity + trick-stays +
  padState-consumer; `padtypeplay` SSX-tilt leg runs the pill flow, asserts
  the stick yields while the trick row stays, and in a REAL race ramps the
  #791 edge `press` (≥0.35) under a held synthetic lean, then zeroes output
  via RE-CENTER on the leaned pose. Real-iPhone `ENABLE TILT` prompt is the
  owed check (#3054).

## The bigger mountain (#889) — six courses, route choices, rotating triple

- `course.js` carries SIX originals. The classic three doubled (~1.5-1.9 km
  each: the back halves continue each spine's character, so the drop, gullies
  and outcrops scale with the length). Three new ones, each a different place,
  not a recolor: **BACKCOUNTRY BOWL** (day, the long cruiser: wide open, giant
  rollers, one thundering canyon gap), **TIMBER LINE** (dusk, tight alternating
  turns through dense trees with a boardwalk high line), **PIPE WORKS** (night,
  the park: two pipes, rails at three tiers, walls after walls).
- **Route choices on every course** (`gaps`, `chutes`, high `rails`):
  - **Gaps** are crevasses: a launch lip (an auto-built kicker, `gap: true`)
    sits right before a span that sinks `GAP_DEPTH` below its rim. The sim
    launches off the crest deterministically when you cross `s0 − DS` above
    v>12 (the generic wedge auto-launch is suppressed for 26 m before a lip —
    it was a height lottery that left arc-short riders in the hole). Below the
    rim over the hole, or grounded inside the span, is `crash 'gap'` — you get
    washed out past the far side with the standard bail penalty. The hole spans
    only |x| < `GAP_X`: **the shoulder route exists** (slow — it's the powder
    band — but alive). Nothing stands in a hole: obstacles inside a span are
    filtered from the sim AND the prop plan (painted == ridden).
  - **Chutes** are sunk express troughs (`featureLift` carries the negative,
    so shade and physics read one surface). Grounded in the lane, s advances at
    `EXPRESS`× — the shortcut trades the trick line beside it for raw speed.
  - **High rails** park in the powder band at |x| ≈ 1.3 and pay **double
    trickle** — the point line costs speed to reach (BIG AIR BASIN stays
    rails-free by character; five of six carry one).
  - The planner: never ollies off a gap lip (early releases die over the hole —
    commit the crest launch), boosts into gap lips when the tank allows, and
    never starts a flip whose predicted landing reads the hole as ground.
- **The race is still three heats (rule 6)** — `tournament(seed)` picks WHICH
  three: even seeds ride the classic ALPINE→NEON→BASIN opening (seed 0
  unchanged), odd seeds rotate to BACKCOUNTRY→TIMBER→PIPE WORKS. Online rooms
  inherit the host seed, so the friends' tournament rotates as one.
- Look: crevasse rows darken with the sink (featureLift-aware tint in
  `surfaceInfo`); the kicker-lip highlight is now ramped (`1 + 0.15·smooth`)
  because longer faces put wedge edges under harder sun — the old binary 1.18
  pop drew a shade line over the groomed piste past the continuity guard.

## Live trick naming mid-air (#1497 — QA polish pass)

The original spells your trick WHILE you build it — "Method 540" grows as the
grab latches and the spins stack. This game only named tricks on landing
(`pop`), so the aerial screen showed a static `A I R` and the player flew
blind through their own input. `sim.js` exports `trickPreview(r)` — a pure
mirror of `evalTrick`'s naming block (same tables, same order: OVER!!, REVERT,
flip, grab, invert, spin, AIR fallback). It names a rotation only once LOCKED:
spins past the 175° bank threshold, flips/inverts once the count is complete or
inside the ±55° window the bail checks forgive — so the label never promises
what landing won't pay, and a half-done flip stays silently dangerous. No new
sim state, nothing rides `stateHash`; the physics, scoring and the landing pop
are untouched. `index.jsx` rides it on the air HUD line (wide-tracked `A I R`
until something locks, then the name at normal tracking) and `__ssxTest.probe()`
carries `liveTrick`. ssxcheck section #1497 (+12 gates, 346): ground silence,
the AIR floor, the spin threshold and 1080 cap, evalTrick order (grab before
spin), half-flip silence vs 330° lock, FRONT/DOUBLE naming, invert sign/count
after the grab, the OVER head, live REVERT commit (and its negatives), purity,
and the HUD/probe mount. Mutant proof (done once, by hand): narrow the lock
window `55→0` in `revolvedLocked` → the two flip-lock gates go red; restore →
346 green.

## The summit cloud sea (#1621)

The original opens every mountain above the cloud line — the countdown stands on
the summit and the whole face falls away into a sea of clouds, so the top reads
as the top of the range. The vista (#780) had the camera; this adds the sea.

- **Pure plan first.** `art.js` exports `CLOUD_LAYER` (band, gate hole, spread —
  pure data) and `cloudPlan(course)`: deterministic world-space puff entries
  (position, radius, opacity) from the course's start point + idx, the same law
  as `peaksRing`/`sceneryPlan`. The sea centres `ahead` m down the run, bands
  `below`–`above` m under the gate altitude, and keeps a hard clear hole at the
  gate so the board starts ABOVE the layer, never inside it.
- **The render.** `buildClouds(course)` lays theme-tinted soft sprite puffs
  (white day, pink-cream dusk, moonlit indigo night) wider than tall — a deck,
  not a ball. `index.jsx` adds the group to `world` in `setCourseVisuals` and
  resets the punch flag each heat.
- **The break-through.** Once the board's altitude drops under the layer, a
  one-shot mist burst off the existing spray pool + a low whoosh on the master
  chain sell the punch — `cloudPunched` latches it so it fires exactly once per
  heat. `__ssxTest.clouds()` reports the live mount (count, layer/gate altitude,
  `punched`) for the CI browser pass.
- **Decor by construction:** `terrainY`, physics, scoring and `stateHash` are
  untouched — the board flies through, never stands on. All six spines carry
  the sea, so every mountain opens above the clouds.

ssxmountaincheck section #1621 (+42 gates, 257 total): per course — count, the
whole sea in the band below the traverse, the gate hole (board starts above,
not inside), the vista-wide spread, puff size/opacity bounds, the break-through
window (the centreline crosses the layer top at 60–260 m, so the punch happens
in the drop, not at the gate), and plan determinism. Browser (`ssxmodelcheck`):
sea mounted at the gate, layer below the gate altitude, and the board actually
breaks through on the drive. Mutant proof (done once, by hand): disable the
gate-hole push-out in `cloudPlan` and exactly one gate ("the gate hole holds")
goes red; restore → 257 green.

## The rider select (#8002 item 4)

The original opened on a character select: riders across classes, each with its
own statistics. Here the six seats were only CPU pace caps. Now `ROSTER`
(sim.js) carries the eight original riders (#9024 — the cabinet wore eight)
in three classes — ALLAROUND, FREESTYLER, DOWNHILLER — each with three
modest multipliers the sim actually applies: `top` (the speed ceiling,
riding the existing pace law), `spin` (spin + flip rate) and `tuck` (the aero
push). The character select screen opens on
every start of the session (attract keys/taps first); desktop browses with
← → and rides with Space/Enter (Esc backs out), a phone taps a card once —
tap IS browse + ride. The pick rides the player seat through every heat
(`loadHeat` keeps it) and every mode (warmup and freeride included). Seat 0 is
the neutral all-rounder, so an unpicked `makeGame('race')` is byte-identical
play and the CPU seats keep the plain pace law. `ssxcheck`'s roster section
proves the table, the pick, the per-heat survival and the multiplier wiring
(tuck + spin dynamic, top/flip pinned at the source).

**Stage 2 — the unlock ladder (#8002 item 4).** The original did not hand out
its roster — riders were EARNED with World Circuit results. The ladder is the
same law on the six seats: one rider per class rides from the first boot
(JEFF / RIFF / TYRONE), the other three are won off the run's own books —
`WIN THE MOUNTAIN` opens MAC (the tournament win), `CLEAR THE HOUSE` opens
SIG (showoff cleared), `PODIUM IN THE CIRCUIT` opens KAELI (P1–P3 of the
final standings; the win stands on its podium). The laws live in
`progress.js` as pure functions of `{mode, end, place}` exactly as the sim
ends it; warmup and freeride bank nothing, so they open no gate. A locked
seat rides dim on the select card with its gate named and a low double-blip
refusal; grants persist per device in `localStorage` (`ssx.riders.v1`,
guarded — a corrupted book falls back to the starters and the ladder never
takes a rider back). The result sheet names the earned rider(s). `ssxcheck`'s
unlock section proves the table's shape, every law, and the persistence
round-trip (prove-red: the podium law's `<= 3` broken → one red, named).

**Stage 3 — the career book (#9002 scout, slot d).** The unlock ladder earns
riders; the career book is what the mountain keeps between runs. The original's
World Circuit paid a medal per set, XP that grew the rider, and a NEWBIE→MASTER
rank ladder; the reward loop is the same on our books: `medalFor` (race: the
final standing's place pays gold P1 / silver P2 / bronze P3, P4+ nothing;
showoff: the house bank pays x1/x5/x10 bronze/silver/gold — a cleared house
always pays at least bronze), `xpFor` (race place points x10, showoff
score/100), `rankFor` over ten names at the `RANK_XP` marks, `bankCareer`
(monotone — a repeat never takes a medal back). Warmup and freeride bank
nothing, so they win nothing — the unlock ladder's own law. The book persists
per device (`ssx.career.v1`, guarded — corrupted is a fresh career yet); the
result sheet speaks the pay (medal · +XP · RANK · tally) and the select wears
the standing (`data-career-line`). `ssxcheck` proves every law pure, the bank
monotone, the round-trip, and the two render pins. The rank is also the mechanical payoff
(#11477, round 31): `statGrowth(xp)` grows the human seats' top/spin/tuck
linearly to the MASTER mark (capped +8/+10/+5%), stacking on the board seam
via `grownStats` — identity at xp 0, so a fresh book rides byte-identical.

**Stage 4 — the last two seats (#9024, slot e).** The cabinet wore eight; the
select wore six. The ladder grew to the full roster with the two seats the
house's own medal tiers open: `SILVER IN THE HOUSE` (a showoff ride banking
5x the target — the silver the house already pays) opens NOVA (FREESTYLER,
the spin king at 1.07), `GOLD IN THE HOUSE` (10x — gold) opens VEX
(ALLAROUND, the balanced ace). The laws are still pure, now functions of
`{mode, end, place, score}` exactly as the sim ends it; seats are
APPEND-ONLY — the saved book (`ssx.riders.v1`) holds rider INDICES, so the
first six never move and a reordering would hand a player the wrong riders.
`RIDER_COLORS` grew with the roster (the select swatch indexes it — a hole
would crash the screen); the select is a 4+4 desktop ladder and a 3+3+2
phone grid. `ssxcheck` +5 gates (511/511): the eight-seat table, one color
per seat, the last two seats riding, both tier laws at the boundary (one
point below silver opens nothing new), and the medal-tier alignment
(#9002 ↔ #9024 — the gates are the medals the house pays).

## Secret venues (#9023)

The original hid two special courses behind play — Pipe Dream (Showoff-only)
and Untracked (freeride-only). This rebuild hides two too, earned the way the
rider ladder earns. `course.js` carries the spines in a separate
`SECRET_SPINES` shelf at the slots PAST the six rotation mountains (indices
6/7, exported as `ALL_COURSES`); `COURSE_COUNT` stays 6, so `tournament()`
never deals a venue to the race and the rotation audit stays a six-mountain
rotation. `buildCourse` takes the secret slots explicitly and keeps the RAW
idx on the course — the scenery seed and `rollPhase` derive from it, so a
venue's dressing never collides with a rotation mountain's.

**PIPE DREAM** (night, Showoff) is the halfpipe mountain: four pipe sections
(`{f, power, w}` — the lift keys on |x| against the wall factor, strongest at
the walls, fading past the lip) carry the rider up the transitions, five
kickers and a crevasse gap supply the air, and four crystals sit on MEASURED
flight corridors. The corridors are not eyeballed: the apexes were read off
the seed-stable player flight line (seeds 0–4 agree to the metre; only CPU
misses vary), so every ride brushes all four — the provisional placements
that sat past the landings and brushed nothing were rewritten against the
measurement. **UNTRACKED** (dusk, freeride) is the absence of a course: tree
density 0.62 (denser than TIMBER LINE), nothing built — no pipes, no rails,
no crystals; two gullies, two chutes, three small kickers, and a freeride
line that never brushes a hazard it does not have.

The laws are pure and live beside the rider ladder in `progress.js`:
`qualifiesVenues({mode, end})` — one Showoff WIN opens PIPE DREAM (`BEAT THE
HOUSE`), one FINISHED freeride opens UNTRACKED (`FINISH A FREERIDE`). A
showoff timeout, a race, a warmup, an empty book open nothing. The book
persists per device (`ssx.venues.v1`, guarded; a stale id drops against the
known venue ids, a corrupted book falls back to locked — all venues start
locked).

The select wears a venue row for the pending mode: locked it teasers
`??? SECRET VENUE · EARN: <gate>` (the locked cards' own tease), earned it
toggles the ride ON/OFF with ↑↓ on a keyboard or a tap on a phone (the 2P
chip's path); a locked venue refuses with the card's blip. The row hides on
race — no venue exists there — and a mode switch drops the toggle. `opts.venue`
rides into `makeGame` and the sim enforces ONLY the mode law: an unknown id
or a mode mismatch is ignored and the game is byte-identical to the
pre-venue build (the warmup chain and DebugKit passes no venue). `g.venue`
records the ride; the HUD names the venue's own mountain on it (`rotationName`
would lie about the spine under the rider's feet). `stateHash` carries the
venue conditionally, so every solo rotation hash stays byte-identical. The
result sheet names what opened (a banner beside the earned-rider one) and the
venue the ride wore. Showoff's finish loop teleports the rider back to s=60
without rebuilding, so a venue showoff loops in place like the rotation's.
`ssxcheck` +30 gates (571/571): the shelf, the mode law, hash determinism,
all five law cases, the persistence round-trip, and the two proof rides —
the autopilot beats the house on PIPE DREAM (4/4 crystals) and banks the
freeride on UNTRACKED. `ssxmountaincheck` audits all eight courses now:
both spines are mountains by every rule the audit imposes.

## Honest gaps (filed as the polish pass)

### Scout round 43 (forge slot b, 2027-01-02) — played as a player:
### desktop 1280×720 on real keys (ssxplay 15/15, 0 page errors — attract,
### select board rack, the warmup glade, carve/grab/flip inputs, pause card)
### plus a CDP play leg (three-heat RACE via the finishNow lever, interludes
### with the full 6-rider field) AND phone 390×844 + 844×390 on trusted CDP
### touch (attract dwell, select, the ride, stick-well steering, trick-chip
### taps, landscape) — zero page errors on every leg. Found: 1, built: 1.

- ~~**Bullet 1 (top gap, found AND built this session) — the round-42 residual
  re-measured live: on a portrait phone the FULL pad's registry-declared
  shoulder row (PUNCH · B-FLIP · F-FLIP · SWITCH) was the one row crossing the
  rider's centre column on every ride.** Round 43's rect probe (390×844,
  hands-off six seconds into a warmup ride) put the chips at y557..590
  spanning x12..283 — F-FLIP/SWITCH (x162..283) painting over the rider's
  torso and board (x178..213), frame proof round-43 shots s43-r43-idle /
  s43-p3 / s43-p4 — and the skin's idle-ghost law does NOT dim them (chip
  opacity still 1 after 6s hands-off; the ghost timer rides the bar/stick,
  not the stack's shoulder row). Built as a row reorder inside #9764's own
  band logic, one move: the shoulder row rides the BOTTOM of the portrait
  stack — the thumb band under the rider's feet — instead of its top, where
  the chase cam parks the hero (68-78% of the height). Same rows, same
  stack height (wrapper y460..836 at 390×844, the #7778 budget untouched),
  rider column clear: shoulders y803..836, d-pad left column y557..666
  (clear of x178..213), stick + face diamond y672..792 under the board —
  the rider reads head-to-board on every portrait ride (rect probe + frame
  s43-r43-broad). The fix lives in VirtualControls' stackRows, so every
  portrait full pad keeps its shoulders; landscape and the stick/tilt arms
  are untouched (stackFull is portrait-only). Proof: eslint 0, build green,
  padtypecheck 207/207 (it ran against this worktree's server), 0 page
  errors on both form factors; padfitcheck (the stack's own pin) was being
  re-run against this worktree at wrap — the first two runs silently read
  DEV_PORT 5173, which a parallel lane's worktree served, so their results
  prove nothing about this change and are not claimed.~~
  BUILT this session (slot b, round 43).

### Scout round 42 (#13346, forge slot e, 2027-01-02) — played as a player:
### desktop 1280×720 (a whole SHOWOFF session on real keys to the clock —
### 61217 pts banked through two OVER!! windows, the venue row and the COUCH
### 2P split ride, the pause card paged and resumed) AND phone 390×844 +
### 844×390 on trusted CDP touch (attract dwell with the demo tick advancing,
### the FREERIDE chip lit and tap-anywhere into the select, the rider card
### tapped into the ride, the stick well steering x −0.3 → −0.11 → −0.4, the
### SWITCH/BST/GRAB chips flipping stance and boosting, the pause pill and its
### resume, the rotation mid-ride) — zero page errors on every leg. The
### warden's tick had answered SCOUT EMBERWOOD; the board filled between the
### tick and this start (#13346 sat open after the bug rung took the claim),
### so the ladder ran first and this round is SSX's. Found: 2, built: 1.

- ~~**Bullet 1 (top gap, found AND built this session) — on a landscape phone
  the WATCH/TAKE pill parked in the rider's own lane.** The corridor strip is
  the one chrome-free band at 844×390 (footer below, meter above), but it is
  ALSO where the chase cam parks the hero: at the top-docked FULL arm's
  +4.5rem home the pill read x438..550 with its left edge 7px inside the
  rider's right edge (x445), so every landscape ride slid the rider under a
  112×44 emerald pill mid-run (frame proof: round-42 shot 48). Built as the
  corridor's own law, one number: the top-docked home moves 4.5 → 10.5rem
  into the rider↔GRAB gap — the pill now reads x534..646 y262..306, 89px
  clear of the rider and 10px of GRAB (rect probe, six ride samples, worst
  overlap 0 px; PUNCH 0, the meter bar 4px under, the footer/--sab lift law
  and the toast band untouched). The TILT arm keeps its +9 sub-band right of
  the bottom-docked chip (x510..622, rider-clear already) and below 321px of
  height the base 4.5 anchor stays — no lift room, no move. Portrait keeps
  its top-right home byte-identical (x266 y212 re-measured). The pin that
  read the old formula goes with it: watchpillcheck's SSX corridor check now
  reads the three-branch const (it rides the static job), check renamed to
  the rider-lane law. Proof: ssxcheck 714/714, watchpillcheck 263/263,
  watchphonecheck 515/515, eslint 0 errors, build green; rect probe above;
  0 page errors on both form factors.~~
  #13346: BUILT this session.
The residual rides with the fix and is NOT a bullet here — `neverbudry` pins
`parseGaps(SSX) === 0`, this list's spent state is the SCOUT rotation's
premise: on a portrait phone the trick-chip row (PUNCH · B-FLIP · F-FLIP ·
SWITCH at y557..590) crosses the rider's torso — the chase cam's hero lives at
screen centre and F-FLIP/SWITCH (x162..283) paint opaque over the rider's
board and hips (x178..213) on every portrait ride (frame proof: round-42 shot
45). It is not a one-game nudge: the row's home is VirtualControls' shared
chip-row law (#8775 two regimes, #10021 the actzone lane, #10774 the
hideActions duplicate), so moving it is a cross-game change against the
thumb-reach and padfit pins and wants its own round with the row law
redesigned (a centre-column gap or a ghost-at-rest row). It lives in the
scout-log note and here, with the measurements, for the next round to pick up.
Round 43 picked it up and built it (see the round-43 bullet above: the
shoulder row moves to the stack's bottom thumb band).

### Scout #13226 round 41 (forge slot a, 2027-01-01) — played as a player:
### desktop 1280×720 freeride + race + showoff on real keys (12071 pts ·
### 18 tricks · 3 bails; the race field live; showoff 17856 against the
### house bank) AND phone 390×844 + 844×390 real touch (13/13 [data-vc]
### controls in view while playing) — zero page errors on every leg. The
### gap the round found is a MECHANIC the original shipped and this build
### never had: riding the hill BACKWARDS. The original's board racks made
### stance a board law — English Wikipedia's SSX board list calls the
### ALPINE plate "not intended for reverse riding", which only reads if
### reverse riding exists on the other racks, and the series kept the law
### (SSX3's rider controller carries a switch-stance flag; its FAQ shows
### tricks banking with a SWITCH prefix). Found: 1, built: 1.

- ~~**Bullet 1 (top gap, found AND built this session) — no switch stance:
  every ride was forwards-only, and the ALPINE plate's one-law identity
  (the rack the original never meant for reverse riding) had nothing to
  bite on.** Built as the series' own law: one tap (KeyN / the pad's
  SWITCH chip) flips the rider's stance — the rig turns a half turn to
  face uphill, the steer inverts WITH the rider (a right carve leans the
  rider's way, not the screen's), spin/invert/grab-kind all read the
  inverted steer, and the bank names the stance: a backwards landing
  pays with a `SWITCH ` prefix (SSX3's FAQ law; the trick book lists base
  names, so no book break). The ALPINE rack keeps its one law — backwards
  on it the tail drags (`v *= 1 − 0.3·dt`, the quick plate sheds speed in
  switch); every other rack pays no stance tax, the stance being pure
  feel there. The sim law is one flag (`r.back`) toggled by a counted tap
  (`backTap`), CPU seats and the autopilot never switch (`back = 0`), and
  the replay hash carries the stance the #9022 way — CONDITIONALLY, so an
  unswitched ride's hash stays byte-identical and every existing replay
  check holds. Component: the key rides the grab latch's pulse law (the
  phone chip double-dispatches — touch pair + compat-mouse pair — and a
  stance toggled twice is a stance never taken; measured on the phone pad
  the compat pair landed 58 ms after touchend, past a 40 ms window, so
  the switch gate is 200 ms — still far under any human second-tap of a
  deliberate stance change), the rig yaw rides `+π` in placeRider, the
  probe reports `back`, a down/up-sweep sfx speaks the flip, the HUD
  tags SWITCH while lit (score card + compact strip), and the pad grows
  the chip on EVERY arm: the VC bar's thirdAction for stick/tilt, and the
  declared R2 shoulder slot for the FULL pad (the #10689 law one verb
  further out — full mode renders declared verbs only, the thirdAction
  prop never reaches it). Proof: ssxcheck 712/712 (+27 pins: toggle law,
  CPU seats untouched, inverted carve, ALPINE-only drag, SWITCH prefix,
  hash-apart-when-switched + hash-identical-replay, the key/chip/rig/
  probe/tag/registry pins); browser legs — desktop KeyN lights the tag
  (opacity 0→1→0), inverts the carve (dx −0.131), banks `SWITCH INDY
  AIR`; phone chip tap toggles back=1 and back=0 with the gate absorbing
  the compat pair; 0 page errors; eslint 0 errors, build green.~~
  #13226: BUILT this session.

### QA gpu3090 (#12989 residual 1, 2026-12-31) — BUILT: bar-only meter cluster
### below 700 px portrait. Round 40's residual 1: at 667 px tall (iPhone SE/8
### era) the FULL pad arm's 384 px band inverts the free window between the GO!
### banner (bottom 323) and the pad top (283) — the two-floor anchor keeps the
### centre cards clear but the 69 px full cluster sinks into the band. The fix
### is the shape round 40 wanted: a `tinyPortrait` gate (`(orientation:
### portrait) and (max-height: 700px)`, same listener pattern as `tallPhone`)
### retires the caption + OVER!! rows and keeps the bar, with the full-meter
### blink riding its own flash layer (`meterBar` key, the same 160 ms cadence
### as the old OVER!! writer; the callback refs null on unmount, so exactly one
### blink writer is alive at a time). Proof — touch-only rect probes (no
### keydown, so the pad's hide-on-key feel law never fires; coarse-pointer
### override pre-boot so the headless shell reads as a phone): 375×667 → 1 row,
### 12 px, no caption/OVER!!, flash layer present, bottom 339 clears the
### topmost interactive chip (`sh`, top 439) by 100 px, sitting in the band's
### dead top margin; 390×844 control leg → 3 rows [25,12,24] with caption +
### OVER!! intact; a regression leg forcing the gate OFF at 375×667 remounts
### the full cluster (the conditional branches both ways). Live blink: the
### flash layer reads `0` before the #9880 `meterFull` lever, then alternates
### `1`↔`0.3`. ssxcheck 689/689 (+4 pins: the gate, the conditional cluster,
### the blink on the flash layer, the P2 plate untouched), eslint 0, build
### green. HUD placement only — sim, trick economy and pad laws untouched.
### Residual 2 (landscape WATCH stacking) still rides.

### Scout #12969 round 40 (forge slot c, 2027-01-01) — played as a player:
### desktop 1280×720 at FULL quality (the attract with the lit mode chips;
### the select; a WHOLE freeride ride — INDY AIR +187 banked, a valley-wall
### wipeout, the sheet banked at 1729 m; race warmup and heat 1 with the five
### rig field; boost to 130 on a full meter with the streaks and spray live)
### AND phone 390×844 + 844×390 with real touch (the FREERIDE chip lit on
### attract, tap-into ride, all 13 [data-vc] controls in view while playing,
### the pause card; the landscape ride) — zero page errors on every leg.
### Found: 1, built: 1.

- ~~**Bullet 1 (top gap, found AND built this session) — on a portrait phone
  the trick meter painted across the centre card band.** The portrait anchor's
  fixed `16rem` top sat exactly where the GO! banner (top 34%, ~96 px tall) and
  the warmup instructor card (bandBottom+8, up to ~120 px on the 11 rem cap)
  reach down: measured at 390×844 in real play the meter box [67,256 256×69]
  overlapped the GO! banner by 173×38 and the bar painted across the
  instructor's middle line on every phone run (frame proof in lane scratch).
  #7778 lifted the meter out of the stick ring's band into that spot without
  re-checking the centre column. Built as a two-floor anchor: top = max(GO!
  bottom + 4 px, pad band top + 4 px), the pad side riding `--vcpad-h` so
  every pad arm is honoured and the cluster lands in the band's dead top
  margin on a tall phone. Proof: rect probe in real tap-entry play — meter
  [464,533] at 390×844 with 0 px overlap against both the GO! and coach rects
  (was 38 px), the frame clean above the pad chip row; ssxcheck 685/685,
  eslint 0, build green (DOM-only change — the sim hash is untouched). Two
  residuals ride with the fix and are NOT bullets here — `neverbudry` pins
  `parseGaps(SSX) === 0`, this list's spent state is the SCOUT rotation's
  premise: (1) the ≤667 px portrait, where the FULL pad arm's 384 px band
  inverts the free window and the cluster keeps the cards clear but sinks
  ~40 px into the band (no shipping phone is that short; a bar-only
  readout below 700 px is the shape a future round wants); (2) landscape
  WATCH mode, where the compact cluster stacks over the right column's
  WATCH pill, mode chip and clock while normal landscape play measures clean.
  Both live as filed bug notes and in the scout-log note.~~
  #12969: BUILT this session. #12989 residual 1: BUILT by QA gpu3090
  (2026-12-31, the entry above) — bar-only readout below 700 px portrait;
  residual 2 (landscape WATCH): BUILT by QA studio (2027-01-01, entry below).

### QA studio (#12989 residual 2, 2027-01-01) — BUILT: landscape WATCH moves
### the meter cluster to the left column, bar-only. The measured collision:
### while the prover rides the HEAT band yields under the WATCHING badge, and
### that yielded row (score · mode · rank/clock) lands on the right column's
### cluster slot — rect probe at 844×390 in real watch play: meter
### [576,124 256×69] × rank/clock [573,127 60×21], 57×21 px of overlap;
### normal landscape, 390×844 and 1280×720 all measure 0 overlaps, so the
### law is watch-mode-only. In watch at compact height the cluster now takes
### the left strip under the badge (top 7.25rem + --sat, left 0.75rem + --sal)
### in residual 1's bar-only readout — caption + OVER!! retire, the bar and
### its full-meter blink stay — narrowed to w-40 (x12–172) so the yielded
### band row's SCORE chip (measured left edge x211) clears it by 39 px. Two
### players keep the right column: the split-line anchor owns watch there.
### Proof: rect probe 844×390 watch ×2 runs, 0 overlaps in all five
### geometries (watch, normal, portrait, desktop, watch repeat); ssxcheck
### 692/692 (three new pins + the residual-1 conditional pin re-homed to
### `barOnly`), eslint 0 errors, build green (DOM-only change — sim hash
### untouched). Frame: watch ride at 844×390, left bar clear of the badge
### and the yielded row.

### Scout round 40 parallel leg (forge slot e, 2027-01-01, never-dry kick —
### no issue filed) — played as a player alongside the #12969 leg above: a
### whole freeride banked on real keys (56901 pts, 73 tricks, 2 bails — the
### pops and bail pose legible, the meter draining through an OVER window
### between samples), race heat 1/3 to P6/6, showoff 45 s at TARGET 8000,
### plus phone 390×844 + 844×390 touch — zero page errors on every leg.
### Found 0 beyond #12969; the written list stays spent. Ruled out by
### measurement, not filed: the race field "vanishing" for a blind
### low-speed rider (nearest rival 103 m at t=16 s, 262 m at t=48 s — the
### CPU pace caps are 0.83–0.95 of the player's top, so falling behind a
### competitive field is by design; rounds 37/38 rode the tournament to
### P5/P6 and the final-standings card); the boost meter "never lighting"
### (10 s sampling straddles the ~3.8 s OVER window — the meter's 100→35.7
### between samples IS the drain law, boostDrain 26/s); the chain "stuck at
### x3" (the climb law working: x1 the moment a bail reset it — x4 is the
### paid line's ceiling, #3901's manuals feed it); the wood-grain side rails
### (the arcade cabinet's frame, look-page law); and this leg's own phone
### taps missing the card tap (round 38 #12558 proved the FULL pad ride
### banks on this same glass).

### Scout #12685 round 39 (forge slot d, 2026-12-30) — played as a player:
### desktop 1280×720 at FULL quality (the attract reel riding itself — tick
### 156→526 with the message row cycling; the select's eight seats, board rack
### and lock ladder; a WHOLE freeride ride banked — 11461.5 pts, 14 tricks, 4
### bails, 1:15.46, NEW MOUNTAIN BEST and the secret venue UNTRACKED opened; a
### full race tournament on real keys — warmup chained, heats P2/P3/P1 with
### PIPE AIR +2132 on BIG AIR BASIN, the scoped interlude card live, the
### tournament lost 22/25 to a competitive field; showoff cleared 37177 vs the
### house 8000 earning SIG and the PIPE DREAM venue) AND phone 390×844 with
### real CDP touch (the FREERIDE chip lighting, tap-anywhere and card tap
### riding, all 13 [data-vc] controls in view while playing, the pause card
### opening and closing, the landscape ride live; the FULL pad's faces measured
### ON THEIR OWN DISCS by data-key — the GRAB face's 70 ms TAP and 250 ms hold
### each latching INDY at 61 fps, the B-FLIP and F-FLIP shoulders driving the
### flip ledger to 112° and 234° under a hold, the INVERT face rolling a
### latched grab on the full first flight; all three steer surfaces ramping
### the press while held — canvas drag 0.94, fixed stick 0.8, STICK-arm game
### stick 1.0; the PADS pill cycling mid-run to the STICK arm and its chips
### banking; the venue row, board rack, couch 2P and the WATCH seat with its
### real-key takeover) — zero page errors on every leg. Found: 0.

The written list stays spent. Ruled out by measurement or by shipped law, not
filed: the fixed stick "not steering" and the GRAB face "dead" on the FULL pad
(both probe artifacts — the steer checks read the tilt axis, which a touch
never drives, and the face taps matched the facediamond CONTAINER, whose
innerText slices to 14 chars and whose centre is the empty grid cell; on the
real discs the #10597 pulse law banks at any frame rate, and a face touch
reaches its disc by bubbling — the innermost element at the INVERT disc's
centre is the label SPAN, the handler rides the disc, and the roll proves
the hit); the flip faces "0→0" (a single
after-read straddles the landing — the ledger resets when the flip banks;
continuous sampling shows the ramp); the INVERT face "dead" (the ollie's first
flight ends at a one-tick touchdown and a crest/lip re-launch — the sim's
launch laws reset the trick ledger, #791/#9829 law — and the probe's tap +
poll consumed exactly that window; on the full first flight the face rolls,
42° on all three attempts, and the desktop trusted-key combo rolls 105–140°
three times); the venue row "missing" on RACE (#9023 — race has no row by
design, and the row is a tappable data-venue button on the modes that have
one, phone-reachable); the showoff clock at 0 (the countdown is live —
ceil(showoffLeft) — the note caught the end moment); the locked-seat confirm
refusal ("the lock is the tease"); MANUAL unreachable on phone (the d-pad's
down and the stick's back tilt are the scrub #3901's manual law reads); the
PUNCH face dead (the whiff is unobservable solo — punchPass needs a rival in
range — and the face shares GRAB's exBind→pulse mechanism); and leg C's
"stick well absent" (the fresh-phone pad is the FULL PAD by registry
declaration, #3108 — the well rides as data-vc=fixedstick). Round 40 rotates.

### Scout #12558 round 38 (forge slot e, 2026-12-30) — played as a player:
### desktop 1280×720 at FULL quality (the attract reel with the demo riding
### itself — tick 0→509 and the message row cycling; the select with the eight
### seats, the board rack and the lock ladder; a WHOLE freeride ride banked —
### 47742 pts, 62 tricks, 3 bails, 1:31.45, NEW MOUNTAIN BEST and the secret
### venue UNTRACKED opened; and a full race tournament ridden to OUT OF THE
### CIRCUIT — P5 in the semi-final — with the final-standings card, the EACH
### HEAT row and the HEAT TIMES read as a player; heat 1's line crossed and the
### scoped interlude card) AND phone 390×844 + 844×390 with real CDP touch (the
### FREERIDE chip tapped on the attract and lit, card tap into the ride, 75 s on
### the FULL pad with a box-audit of all 13 [data-vc] controls WHILE
### screen==='play' — 0 out of view, the stick well present — stick drags
### steering and JUMP-hold + GRAB-face taps banking INDY AIR to 23091 pts, the
### pause card opening on RESUME GAME and closing, the landscape grid riding) —
### zero page errors on every leg. Found: 0.

The written list stays spent and every surface reads and answers at play
distance. Ruled out by measurement or by shipped law, not filed: the air-HUD
row "missing" mid-air (the row is a fixed node whose opacity rides the frame
loop — the witness frame landed after touchdown, and #1497's twelve gates pin
the row); stale trick pops on a fresh countdown (the DOM keeps the faded nodes
at opacity 0 — nothing is painted); the WATCH pill parked mid-corridor at
844×390 (the #11187 measured corridor anchor, between the pad arms, not over
the rider's line); the select's rank row "clipping" at 390 wide (measured:
right edge 374 of 390, scrollWidth == clientWidth, overflow visible); mode keys
dead on the select (Digit2/3 are attract-gated by design, #8002 — the player
face is the attract chip row, which taps on phone and keys on desktop); the
[data-ssx-trick] chip row absent on the FULL pad (GRAB/INVERT ride the VC
faces and PUNCH/B-FLIP/F-FLIP the shoulders — the chip row is the STICK arm's,
#10021/#3108); and leg 1's phone ride banking nothing (the probe's GRAB
selector sat on the STICK arm's row — with the face tap the economy banks).
Round 39 rotates to the next unheld flagship.

### Scout #12528 round 37 (forge slot c, 2026-12-29) — played as a player:
### desktop 1280×720 at FULL quality (attract reel with the side-crane field
### spread and the cycling message row; the select; a WHOLE freeride ride banked
### — 16132 pts, 49 tricks, 22 bails, 2:50.43, NEW MOUNTAIN BEST and the secret
### venue UNTRACKED opened; RACE heat 1 ridden to the line and CUT at P6 with
### the standings card read as a player) AND phone 390×844 with real CDP touch
### (the FREERIDE chip lit, card tap into the ride, 75 s on the FULL pad with a
### box-audit of all 13 [data-vc] controls WHILE screen==='play' and JUMP/GRAB
### chip taps banking) — zero page errors on every leg. Found: 1, built: 1.

- ~~**Bullet 1 (top gap, found AND built this session) — the heat-end
  interlude put three places on one card with no scope labels.** The card's
  yellow line is THIS HEAT's place (`heatEndUi.place`), its rows are the
  cumulative tourney book (`g.standings` + provisionals for the DNFs) and its
  footer is the cut law's verdict — three quantities in three scopes with
  nothing marking which is which. Round 32 logged the diagnosis; this session
  reproduced it on a live heat-1 card and read the source: in heat 1 the three
  agree by accident (one heat banked, so provisional points equal the book),
  but from heat 2 the yellow line and the rows' order diverge and one card
  reads as a contradiction — a player cannot tell which number answers "how
  did I do?". Built as labels, not numbers (#7893's spirit — round 32's own
  fix proposal): the yellow line opens `THIS HEAT ·`, a `TOURNEY · CUMULATIVE
  POINTS` label sits over the rows, and the cut verdict opens `CUT ·`. Proof:
  a new ssxmodelcheck leg books heat 1 with the finishNow lever, reads the live
  `[data-heatend="1"]` DOM and pins both labels plus the numbers staying put
  (the YOU row still banks the heat's 10 pts, the footer still reads NEXT HEAT
  LOADING); hand mutation (drop the `THIS HEAT ·` prefix) turns the leg red,
  restore turns it green.~~ #12528: BUILT this session.

### Scout #11976 round 36 (forge slot a, 2026-12-27) — played as a player:
### desktop 1280×720 at FULL quality (a RACE run ridden to the SEMI-FINAL and
### CUT — OUT OF THE CIRCUIT, P4, the top three go through; a WHOLE freeride
### ride banked — 6357 pts, 6 tricks, 0 bails, first air s=244 on the #11945
### opening) AND phone 390×844 with the pad (tap-into-play, JEFF card, pad
### audit on-canvas), plus spray-count probes on landing and carve including a
### keys-released isolation leg — zero page errors on every leg. Found: 1,
### built: 1.

**Bullet 1 (found AND built this session) — the landing spray burst threw a
screen-wide bokeh field instead of a cloud at the board.** The look page asks
for it sized by impact — "a soft roller that banks gets a small puff, a hard
drop a full cloud" — and the probe counts said the renderer was throwing the
opposite: a landing lit 151–200 live spray grains at +250 ms (the 220-grain
field near-full), and with every key released and `near: 0` riders the
landing STILL showed 173 — the burst emitter is the sole source, not carve,
CPU sheets or ambient. Root cause is a units mismatch between sim and
renderer: `sim.js` pushes the land event's `impact` as raw touchdown descent
speed in m/s (a 1.2–1.5 s hang off a kicker touches down at 13–17) and only
`stompPow` normalizes it (`/11`), while the burst formulas are written for a
0..1 scale. Fed raw m/s, `nb = 4 + impact·10` throws ~164 grains instead of
≤14, the rooster-tail fan spreads ±20 m across the whole corridor instead of
±1.95 m shoulder-wide, and the lift term hits ~60 m/s instead of ≤7.9 — with
−6 m/s² gravity and a 0.625 s life the grains travel ~37 m and render as
bokeh from the bottom edge to mid-slope. Carve/crash/bobble/contact use fixed
small scales, which is why carve (36 grains) already reads as a tight cloud
at the board. The fix is one normalization in the land block —
`landImp = min(1, e.impact / 11)`, stompPow's own law (#791) — feeding all
five burst formulas (count, fan, lateral jitter ×2, lift) and the 74 Hz thud
volume, whose `min(0.12, 0.04 + impact·0.1)` had every landing pinned at the
full cap. The fire gates (`impact > 0.25`) stay raw — WHEN a burst fires is
unchanged — and `sizeMul = 1.35` stays (#8935's bigger softer grain is
deliberate). Renderer-only: `sim.js` untouched, so the #791 impact pins,
which assert the sim event, never see it. Measured after: 173 → 14 live
grains at landing +250 ms (= nb at a hard drop), the fan ±2 m, a dense
powder cloud sitting at the board with the rooster tail riding out, carve
unchanged at 36; `ssxcheck` 681/681 with NO pin rebaseline, `ssxplay` 15/15,
build and lint clean.

Struck: the end sheet is mode-aware and reads correctly (an earlier misread);
the trick-name "AIR" logs were a bot artifact — holding a grab
takeoff→touchdown names the trick for real (INDY AIR, MUTE AIR verified on
this session's legs); round 35's exclusions stand without new evidence
(attract pile-up fixed, phone pad functional, heat-2 FAIL is the legitimate
cut path #11423, count-phase cluster is START_VISTA by design), and the
opening-band launch gap is CLOSED by #11945.

### Scout #11860 round 35 (forge slot b, 2026-12-27) — played as a player:
### desktop 1280×720 at FULL quality (attract reel with the rig-NDC field probe
### sampling every 1.4 s; the select; the warmup slope; race heat 1 ridden to the
### line and CUT after the preliminary — six crashes, the OVER sheet read as a
### player; a WHOLE freeride ride banked — 17 tricks, 8992 pts, four crashes, the
### RUN BANKED sheet) AND phone 390×844 with real CDP touch (tap-anywhere into
### select, card tap rides, the warmup on the FULL pad with a box-audit of all
### 13 [data-vc] controls WHILE screen==='play', the stick sign learned by probe —
### left drag dx=−0.46 / right +0.69 against the key baseline — plus JUMP and GRAB
### chip taps) — zero page errors on every leg. Found: 2, built: 1.

**Bullet 1 (top gap) — ~~the three pure-snow mountains' opening band still
puts its first hit-able launch off the fall line or past a quarter of the run.
Reproduced this session exactly as round 34 described it (empty-ribbon frames
at the open; first air +30.3 s, first trick +24.1 s on the witness leg). The
round-34 diagnosis stands: the certified line already launches off the f=0.12
kicker at x=−0.25, s=241, v=30 and `ssxcheck`'s winnability pins are
margin-sensitive to ANY opening-band launch change — three prior build attempts
all flipped pins and were reverted. A fourth blind attempt against
margin-sensitive pins is not a build, it is gambling; the gap stays open with
its diagnosis for the owner who rebaselines the pins with the slack rule in
view.~~ #11945: CLOSED by the gap owner (forge slot a, 2026-12-27) — the
three opening kickers keep their lip and center and their full-lift core is
widened until x=0 sits at full lift (ALPINE GLADE w 0.22→0.42; BACKCOUNTRY
BOWL 0.24→0.52; TIMBER LINE 0.20→0.52), so the fall line itself is the
launch: the hit band at the ALPINE lip is now x∈[−0.61,+0.11] and a
center-holding rider crests at s=242/283/283 on the three mountains. Attempt
3's geometry (moving the centers to −0.12/−0.15) was the wrong lever — the
planner aims at `k.x`, so a moved center moves the certified line's launch and
flips the margin-sensitive pins; a kept center leaves the certified line
byte-identical (first launch still s=241 x=−0.25 v=30, scores and places
unchanged) and `ssxcheck` stays 681/681 with NO pin rebaseline. Player legs,
same day: desktop 1280×720 on real keys, closed-loop fall-line hold — first
air s=242, x=−0.04, v=30 at +17.1 s, first trick banked s=275; phone
390×844 with real touch and the analog stick — first air s=243, x=−0.00,
v=31 at +17.2 s; both legs zero page errors. The opening is no longer a
treadmill: the wedge meets the rider at the fall line inside the opening band.

**Bullet 2 (found AND built this session) — the attract reel's field pile-up,
measured, root-caused differently than round 34 guessed, and fixed with an
attract-only pass.** Round 34's bullet said the pace caps equalize and the
clump closes; the measurement says otherwise. The clump IS the grid stagger:
`makeGame` seats the field at 7 m depth steps inside a 3.5 m ribbon (x within
±0.82), and on the fall-line axis the chase camera sees that stagger as one
column of beads — five rigs inside one 0.22-NDC window at 13.9 s (minPair
0.01), persisting ~7 s, while the PACE ordering (0.95…0.83) stretches the tail
to 30–90 m behind the witness, which reads as a bead-string from any camera.
Velocity-only pacing cannot fix a perspective column on a 3.5 m ribbon: five
riders inside a 60 m frustum always fit one small NDC box. The fix is
therefore presentational plus a backstop, all gated on `screen==='attract'`
in `index.jsx` — race, couch and online frames are byte-identical:
**(1) side-crane camera** — 19 m lateral / 15 m up, looking at the PACK center
(not the witness), with a 60-of-480-tick chase cut so the rider's own line
stays in the cut. The depth ladder now spreads ACROSS the frame.
**(2) spawn lattice** — `seatLattice()` re-seats the CPU sheets at attract-game
creation (9 m depth steps × wide lane stagger); play/warmup/online build
their own sheets on the grid law and never call it.
**(3) pacing backstop** — after `step()`, consecutive s-gaps past 30 m shave the
leader's velocity proportionally (the top clamp makes follower boosts
impossible, so shave is the only lever), gaps under 6 m shave the trailer so
it hovers instead of tail-gating; tumbling riders are skipped.
Measured after: worst cluster 5 @ minPair 0.01 → 4 @ 0.06 with the reel
timeline now mostly c1/c2 (the one remaining 4-window is seat 1 passing near
the crane lens — foreground, cinematic, not a pile-up), and the frames show a
field spread across the hill instead of a thin line up the fall line.
`ssxcheck` 681/681, `ssxplay` 15/15, zero page errors.

Struck: the phone pad is fully functional — stick, JUMP and GRAB all verified
with correct steering signs against the keyboard baseline (earlier STICK_FAIL /
wobble readings were driver artifacts: a second touchStart the stick does not
want, and a drag during `phase=count` where the rider is pinned at the gate);
the play driver's "heat 2 opens" FAIL is the cut path firing legitimately
(#11423) — the rider crashed six times in heat 1 and was cut after the
preliminary, and the OVER sheet read correctly; the count-phase "cluster"
readings are the START_VISTA compressing everyone by design.

### Scout #11793 round 34 (forge slot e, 2026-12-26) — played as a player:
### desktop 1280×720 at FULL quality (attract reel; the select; the warmup
### slope; race heat 1 ridden to the line with the interlude card read as a
### player; heat 2 opened and the pause door's six-page book read; a WHOLE
### FREERIDE ride banked — 10378 pts, 13 tricks, the RUN BANKED sheet and its
### secret-venue reward) AND phone 390×844 (tap-anywhere into select, card tap,
### the warmup ridden on the FULL pad with real CDP touch — the stick sign
### learned by probe, JUMP/GRAB/BST chip taps, stick nudges to steer, a box-audit
### of every [data-vc] control taken WHILE screen==='play') plus a field-watch
### leg tracking rig visibility over time — zero page errors on every leg.
### Found: 2, built: 0 (the top gap's three build attempts all met `ssxcheck`;
### the diagnosis is written in bullet 1 for the next hand).

**Bullet 1 (top gap, found — three build attempts this session all met the
gates, so the gap stays open with its diagnosis written) — the three
pure-snow mountains'
opening band put its first hit-able launch off the fall line or past a quarter
of the run.** Measured on ALPINE GLADE (two full legs): frames at 0.6 s /
11.4 s / 19.8 s show a wide smooth ribbon — no launch in view, the props
(fences, flags, a water tower) tiny and 30 m+ out, the undulation too subtle
to read at speed — and the band's only kickers sit at x=−0.25 / +0.30, off the
line a straight rider holds; the first on-line feature is the crevasse lip at
f=0.265, ~40 s in. BACKCOUNTRY BOWL (kicker f=0.14 off-line, gap lip 0.36) and
TIMBER LINE (f=0.16 off-line, gap lip 0.50) carry the same authored shape, so
the gap is the snow mountains' class — the park mountains open with a pipe at
f=0.10–0.12 and NEON HEIGHTS with an on-line kicker at f=0.11. The original's
runs opened with furniture you could hit from the gate; ours opened with a
treadmill until the gully walls arrived. Attempts this session, all reverted
against `ssxcheck`: (1) an added on-line opening pillow at f=0.069 (just past
the drop-away) — the witness's auto-launch fired at v=26 mid-acceleration and
heat 2's photo-finish flipped ([1,1,1] → [1,2,1]); (2) the pillow moved to
f=0.10 (NEON's on-line zone) — heat 2 flipped worse ([1,3,1]) plus contact
shoves in the heatEnd window; (3) the opening kicker widened onto the fall
line (same lip, full-lift core covering −0.25..0; ALPINE x −0.25→−0.12 w
0.22→0.36, BACKCOUNTRY x −0.30→−0.15 w 0.24→0.38, TIMBER x −0.30→−0.15 w
0.20→0.34) — the normal tournament stayed exact ([1,1,1], 30 pts) but the
0.75×-economy SLACK wins and the hot-demo pins flipped. The diagnosis for the
next attempt: the certified line already launches off the f=0.12 kicker at
**x=−0.25, s=241, v=30** (measured), and `ssxcheck`'s winnability pins are
margin-sensitive to ANY opening-band launch change — a build that ships needs
the pins rebaselined with the slack rule in view, which is a decision for the
gap's owner, not a side effect of a feel fix.

**Bullet 2 (found, not built) — the attract reel's field bunches into a
standing pile mid-slope.** Seven and a half seconds into the attract: four CPU
rigs inside one board-length of each other on the open slope, riding as a
clump instead of a field — the first thing a player sees reads as a pile-up,
not a race. The planner's pace caps (0.83–0.95 of the player top) equalize
over the reel's length and the clump closes. Left for a pacing pass — the
attract is the shop window.

Struck: the heat-end card's provisional places for riders still on the
mountain — round 33's bullet 3 family (scope labels), still owned by that
bullet, not re-filed; the WATCH pill in the play HUD is the #1624 prover
toggle by design; the phone pad's five clusters are #3108's declared full pad
under the #7778 stack budget; the freeride sheet (RUN BANKED / mountain best /
secret venue opened) read clean and mode-honest; the decor crowd is the #665
grandstand bank at the line, by design.

### Scout #11673 round 33 (forge slot a, 2026-12-26) — played as a player:
### desktop 1280×720 at FULL quality (attract reel; the select; the warmup
### slope; TWO race heats ridden to the line — the second's end sheet read as
### a player; the pause door) AND phone 390×844 (the RACE chip picked and lit,
### tap-anywhere into select, card tap, warmup + the preliminary ridden on the
### FULL pad with real CDP touch — 33 tricks banked — cut at P4, a box-audit of
### every control taken WHILE screen==='play', and a landscape 844×390 pad shot
### taken during play) — zero page errors on every leg. Found: 3, built: 2.

**Bullet 1 (top gap), built this session — the attract mode chips picked AND
started on one tap, and nothing showed the pick.** Found while wiring the
phone leg: the probe's first taps, one tap on the SHOWOFF chip and the player
was in character select with SHOWOFF pending — the chip dispatched a synthetic
keydown and the window's any-key-start law took the dispatch as a start, so the
chip both chose the mode and left attract in one tap, the opposite of #8002's
own comment on this row ("the row's stopPropagation keeps a chip's tap from
also firing the window's tap-to-start"), and nothing on the card showed which
mode a tap-anywhere was about to start. Built: the chip writes the pick itself
and lights on it (the lit chip IS the pending mode; desktop keeps its number
billing on the same chip); the pick survives tap-anywhere; a fresh attract
entry clears a carried pick, so the standing law — any-key-or-tap on a clean
attract starts RACE — is unchanged. Proven both ways with the same probe:
pre-fix, tap the SHOWOFF chip → select + SHOWOFF in one tap; post-fix, tap →
stays on attract with SHOWOFF lit, tap-anywhere → select wearing the pick.

**Bullet 2 (built this session) — the cut path skipped the tournament books,
so the summary lied about the ride that just happened.** The phone leg rode
the preliminary to the line with 33 tricks banked (INDY AIR +948 callouts all
the way), was cut at P4 — and the OVER sheet printed `tricks banked: 0 ·
bails: 0` under that ride. #7989 taught the summary to read the tournament
books, but the cut branch (#11423) ends the circuit with neither a loadHeat
rebuild nor an endHeatEnd — the one path that never banks — so the sheet read
the pre-heat totals. Built: `bankHeatBooks` lifted out of `endHeatEnd` and
called on the cut branch too (seat 2's column by the same law); `ssxcheck`
pins it on the dragged-rider cut scenario — 681/681 with the bank, 680/681
with the bank call removed (the can-fail proof).

**Bullet 3 (found, not built) — the heat-end sheet puts three places on one
card with no scope labels.** The desktop leg's second-heat end sheet: the
header says `YOU FINISHED P5` (this heat's place), the row table banks the
cumulative tour standings (`P4 YOU`), and the footer says `P5 DOES NOT
ADVANCE` (the #11423 cut law's verdict). Each number is true in its own scope
and the sheet is internally consistent — but a player reading one card gets
three different places with nothing marking which heat, which book or which
law each belongs to. Left for a dedicated pass: the fix is a scope label per
quantity (THIS HEAT / TOURNEY / CUT), not a number change.

Struck: the first phone run's zero-trick ride was a driver bug (the FULL pad's
flip chip is `sh:KeyZ`, not `fx:KeyZ` — the driver never flipped); the fixed
driver banked 33. The landscape 844×390 pad shot taken during play shows the
instructor card + WATCH chip in the rider's band while the trick meter is
full — a transient tutorial overlay that fades; the pad band and rider
corridor are clear once it fades (#8002's corridor law holds), not a standing
seam. The box-audit (taken WHILE screen==='play') found 13 `[data-vc]`
controls: the only one above the pad band is the HUD's pad-type chip at y=12
(by design), and the 33px shoulder chips are round 32's declared floor
rendering under the #7778 stack budget — not re-filed.

### Scout #11631 round 32 (forge slot a, 2026-12-26) — played as a player:
### desktop 1280×720 at FULL quality (attract reel; the 8-card select; the
### warmup slope; heat 1 ridden to the line — P2/6, 37,585 pts, 52 tricks; the
### pause door) AND phone 390×844 (tap-to-start, the RACE chip, card tap, warmup
### and heat 1 ridden on the FULL pad with real CDP touch, plus a box-audit of
### every control at that viewport) AND a landscape 844×390 pad shot — zero page
### errors on every leg. Found: 1, built: 1.

**Bullet 1 (top gap), built this session — the shoulder trick chips were the
pad's smallest targets by half.** Measured at 390×844: PUNCH 62×28, B-FLIP
53×28, F-FLIP 52×28, against 46–47px face buttons on the same device — and
three of SSX's five trick verbs ride that shoulder row (registry pad slots
4/5/6, #3108), so the thumb tapping a trick mid-air got the smallest target on
the pad by a wide margin. The shelf's own trick-band law (#3960) puts 44px
under the chips a thumb taps mid-air; `shChip` carried `sz.btn * 0.44` with no
floor. Built: a 44px natural-size floor on the shoulder chip. Measured after:
33px rendered in portrait, 42px in landscape 844×390, pads ride clean on both
(tricks banked, zero crashes, zero page errors). **Honest measurement:** the
portrait stack is ONE scaling block under a bottom-third height budget (#7778),
so the natural floor renders at ~0.75× — the outlier narrows by a third
(28→33), not to 44; a rendered 44px would exempt the shoulder row from the
stack scale, a #7778 law change deliberately not taken here. The taller row
also costs the face cluster ~2% (47→46px rendered). Only three titles declare
shoulder slots (SSX and two others), and the floor bites only where the scale
had shrunk the chip under 44 — the ratio stands everywhere else.

**Struck by play, nothing built on them.** The first phone ride scored 0
tricks — a driver bug, not a game gap: the driver tapped the stick-arm's
`data-ssx-trick` GRAB chip, which the FULL pad hides by design; the FULL pad's
trick chips are VirtualControls extras (`data-vc="fx"`). A receiver audit
(every `[data-vc]` box owning its own touch zone; the dark stick well sits
UNDER the stick zone, not over it) plus a fixed driver rode heat 1 clean. The
"two steering surfaces" scare — white d-pad and dark stick well both driving
press — is the declared FULL pad: 8-way digital plus analog press, one vector
each, by design (#3129). The trick-chip scatter scare also struck: at 390×844
every chip sits inside the bottom pad band (y ≥ 460), clear of the playfield;
F-FLIP's mid-right box is a stretch for the right thumb but inside reach, and
the landscape shot puts it above the diamond where it reads.

### Scout #11477 round 31 (forge slot a, 2026-12-26) — played as a player:
### desktop 1280×720 at FULL quality (attract reel; the 8-card select; the
### warmup slope; a ridden three-heat tournament to the champion sheet — P1,
### 11073 pts; the pause door) AND the phone at 390×844 (tap-to-start, the
### RACE chip, card tap, warmup and heat 1 ridden to the line on the FULL pad
### with real CDP touch) — zero page errors on every leg, 57–60 fps throughout.
### Found: 1, built: 1.

**Bullet 1 (top gap), built this session — the career book paid a rank but
never grew the rider.** The original's World Circuit "unlocks new courses,
characters, and boards, as well as improved the boarder's abilities" (English
Wikipedia, SSX (2000), Gameplay) — and our own #9002 note says the same: the
medal "granted EXPERIENCE, which increased the rider's stats". Ours banked the
XP, walked the NEWBIE→MASTER ladder and showed both on the card and the sheet
— but nothing ever moved a stat: a MASTER rode on NEWBIE's numbers, and the
select card's bars never grew. Built: the growth curve. `statGrowth(xp)` is
linear to the MASTER mark (RANK_XP's last step, pinned equal), capped there at
+8% top / +10% spin / +5% tuck — a reward for the books, not a second game.
It stacks on the one seam the sim already had (`seatStats`: board mod first,
growth on top), so the select card's bars now read exactly what the seat drops
with. A fresh book is the exact identity — `xp: 0` returns the pre-growth
object by reference, so every harness run and every unpicked game stays
byte-identical. Online never grows (two clients with different books would
desync the seats — the rack's own law). Proven in Chrome on two profiles: a
seeded MASTER book (xp 3200) rides JEFF×FREESTYLE = {0.96, 1.08, 1.00} grown
by exactly {1.08, 1.10, 1.05}; the fresh book rides the rack stack untouched.
Pinned by thirteen ssxcheck gates (identity at zero, monotone-and-capped, the
cap-is-a-reward bounds, the seat law — human seats grow, the AI field never
does, couch 2P grows both on one shared book, board+growth stack in card
order, the two render seams) and proved red by hand twice: a no-op growth
curve reddens the monotone gate, and dropping `xp` from startPlay reddens the
render-seam gate.

**Struck by play, nothing built on them.** The two phone-leg scares from the
first pass were script artifacts, not gaps: the centre-tap that entered
SHOWOFF hit the attract screen's mode-chip row (which rides every screen by
design, #8002 — tapping the RACE chip first gives mode:race), and the
"missing" stick/trick chips were the wrong control surface — a real phone
gets the VirtualControls FULL pad (d-pad + diamond), which rode heat 1 to the
line clean. The grind/rail mechanics verified sound by read and by the new
probe fields (`grind`, `stats`): the ±0.32 snap, the 90/s trickle, the exit
pop and its audio all land; the audio-only HUD feedback is a design choice
with no source, so it is not a bullet. Wall-ride, board rack, 2P, trick book,
WATCH and the pause door all answered on every leg (rounds 26–30 stand).

### Scout #11423 round 30 (forge slot d, 2026-12-26) — played as a player:
### desktop 1280×720 at FULL quality (attract reel; the 8-card select; the
### warmup slope; a ridden heat 1 with an ollie+grab bank, tuck+boost stretch,
### the three-heat tournament to the champion sheet; the pause door; a SHOWOFF
### ride; a FREERIDE ride) AND the phone at 390×844 (tap-to-start, card tap, a
### trusted CDP stick drag carving both ways, a chip tap) and 844×390 on the
### FULL pad — zero page errors on every leg. Found: 2, built: 1.

**Bullet 1 (top gap), built this session — the World Circuit never cut anyone.**
The original's circuit runs preliminary, semi-final and final heats and "you
need a top-three finish to go through" (English Wikipedia citing the PS2
manual; tickle.io's SSX guide, checked 2026-11-11). Ours rode the heats left
whatever the line finished: a P5 preliminary still banked points across three
heats — seed 7's certified line does exactly that, and won the tourney off it.
Built: the cut law. A human seat outside the top three signs `g.cut` at the
line; the ride-out closes the run with `end='cut'`, the interlude names it
while the standings breathe (`OUT OF THE CIRCUIT — P5 DOES NOT ADVANCE`), and
the sheet headlines OUT OF THE CIRCUIT with the heat that cut it. The final
heat never cuts — there is no next heat to advance to. Pinned by nine
ssxcheck gates (the dragged-rider flow, P3-go-through, the semi-final naming,
final-never-cuts, the ledger event, the per-heat book) and proved red by hand
twice: the threshold at `>2` reddens #791's seed-13 P3 line, and a disabled
close-branch reddens four #11423 gates. The #791 loop was reconciled, not
weakened: its witness-clean read took the FINAL heat's crash count, and seed
7's witness now ends in heat 0's cut after two organic terrain crashes — the
clean-witness guard reads the seeds where the line goes through, and the
miss-EXEMPTION proof is the missChance unit, which never rode that read.

**Bullet 2 — the soundtrack's bass floor (#11433, shipped).** The original's
mix "drops elements out, keeping the bass line" when you crash or fall behind,
and builds back up when you recover (GameSpot's 2000 Best Sound, via the
tickle.io guide; Wikipedia). Ours now does the same: `AudioController` grew a
`setMusicFloor(k)` gate — at floor 0 the scheduler skips lead/mid/lift/perc
notes and keeps the bass line alone (the grid stays byte-identical; notes are
skipped, not ramped, because an exponential ramp from 0 is illegal). The game
side eases the floor down in ~400 ms and back up in ~2500 ms; your own bail
holds it at 0 for ~3.5 s, and so does a place outside the top-3 qualify line.
Proven in Chrome (clean ride floor 1 → bail eases to 0 → holds → builds back)
and pinned in ssxcheck. The sim never sees it — stateHash is untouched.

**Struck by play, nothing built on them.** The landscape FULL pad's second
circle beside the D-pad is the analogue stick well, not a dead duplicate —
measured boxes at 844×390: dpad (24,245,137×137) and fixedstick (185,206,
176×176) side by side, both live; portrait stacks them at (12,590) and
(12,700) with a 4 px gap. The interlude's board-less rider is the rear-facing
angle — the board rides the rig roll (art.js:1902) and reads edge-on from
directly behind. The 2P chip, board rack, venue row, trick book, WATCH and the
pause door all answered on every leg.

### Scout #11187 round 29 (forge slot b, 2026-12-25) — played as a player:
### desktop 1280×720 at FULL quality (attract reel; the 8-card select; the
### warmup slope; a ridden three-heat chain to the loss sheet — THE FIELD TOOK
### IT, 11/30; a 90 s SHOWOFF bank; the sheet) AND the phone at 390×844
### (tap-to-start, card tap, CDP stick drag reading press 0.69, a 60 s thumb
### ride) and 844×390 on BOTH pad arms (select cure, ride, chip-row geometry,
### KeyY watch, ArrowLeft take-back) — zero page errors on every leg.
### Found: 1, built: 1.

**Bullet 1 (round 28's logged gap, built this session) — the WATCH pill sat on
the shell footer line in compact landscape.** Re-measured live on both 844×390
pad arms before touching a line: the bottom-centred corridor pill (#3960's
compact placement, whose base was the footer's own 2rem anchor) painted
38×44px over the JALFERN.COM / SSX footer text — chrome over chrome, on the
FULL and TILT legs alike, visible in both landscape screenshots. Built: with
lift room (h ≥ 321px — the strip between the footer text's top and the compact
meter's bottom, measured at 844×390 as 6px above the footer text and 4px
below the TILT trick row, inside the pad-free corridor) the pill docks at
5.25rem instead; below 321px (the Safari-toolbar 283px worst case) no bottom
clears both and the base anchor stays, unchanged. The lift alone traded the
footer overlap for the pad-type chip: the cycler ("PAD · TILT ▸")
bottom-docks into the corridor on the TILT arm — measured x361..482,
y269..291, exactly where the lifted pill lands — while the FULL arm
top-docks it into the chrome band and it never comes near. So the corridor
follows the chip's home through the #8898 `chipDocked` store (TidalRush's
#8898 precedent): centred while the chip top-docks, 9rem right of centre
while it bottom-docks, into the clear sub-band between chip and A/B cluster
(27px / 24px gaps at 844×390). Proof: a new `ssxmodelcheck` page6 leg
(844×390 hasTouch, FULL + TILT arms — footer, trick-row and pad-leaf overlap
all 0 post-fix, red pre-fix on the exact 38×44 footer overlap) plus a
re-anchored `watchpillcheck` pin that reads the corridor object itself and
both anchor consts, so a silent revert to the flat 2rem goes red;
`padfitcheck` green across its four arms.

**Struck by play, nothing built on it.** The 283px Safari-toolbar landscape
was probed as a second lift target and struck: there the compact meter's
bottom (y193) and the footer text's top (y205) leave a 12px gap for a 44px
pill — no vertical placement clears, so the base anchor there is by design,
not by omission. The ollie hold-law, the ArrowLeft take-back and the pad-type
cycle all answered on every leg as the sim promises (hold Space 550 ms →
airborne, score 0→182, tricks 0→1); no new verb gap surfaced, and the round
28 strikes (ghost-pop, scenery primitives, slalom) were not re-litigated.

### Scout #11129 round 28 (forge slot d, 2026-12-25) — played as a player:
### desktop 1280×720 at FULL quality (attract cycle; the 8-card select with the
### board rack; the warmup slope with its instructor; a ridden warmup→heat
### chain; the standings interlude; the champion sheet; a SHOWOFF bank ride;
### FREERIDE to its sheet) AND the phone at 390×844 and 844×390 with trusted
### CDP touch (tap-to-start, card tap, the analogue fixedstick drag reading
### press 0.47, the landscape compact HUD) — zero page errors on every leg.
### Found: 2, built: 1.

**Bullet 1 (top gap), built this session — the phone steer anchor vanished on
the snow.** The FULL pad's floating stick is the verb the thumb carves with,
and its well is the skin's white glass (#885) dimmed by the idle-ghost law
(#7239, refined #7444 item 1: "a dim disc a thumb can find"). On SSX — whose
own look law makes the snow the brightest surface on the shelf — white/55 on
`#f4f8ff` is not a dim disc, it is no disc: measured in both phone orientations
(portrait ride and landscape compact), the anchor the steering rides on was
the lowest-contrast chrome on screen exactly where the eye lands. SSX's own
TILT/STICK-mode stick already solves this with an always-visible dark radial
well (#894, Jon's #873 answer). Built: `VirtualControls` grew an opt-in
`stickWell` that floors the stick zone with that same dark radial — the ring
and knob keep the family glass — and SSX passes it; the default is off, so
every other game on the shelf is byte-identical. Proof: a new `ssxmodelcheck`
phone leg (the well exists inside the fixed-stick zone and is painted, on the
phone-default FULL pad) plus the hand mutation (drop the prop → the leg goes
red on the absent node; restore → green).

**Bullet 2 (logged, not built) — the WATCH pill sits on the shell footer in
compact landscape.** At 844×390 the bottom-centred WATCH pill (#3960's
compact placement) paints over the JALFERN.COM / SSX footer line: chrome over
chrome, both harder to read at a glance than either needs to be. Left for the
next lane — one ship per session; the fix is placement, SSX-local.

**Struck by play and source, nothing built on them.** The ghost-pop hypothesis
died mid-session: the trick row over the warmup's opening seconds is the live
mid-air naming (#1497) of an unbanked trick at score 0, and `startPlay`
already clears the callout strip per ride (#9288) — no cross-transition leak
exists, so no fix was filed for one. The scenery cones read as placeholders
until `shelf()` was probed: models=428 attached, ph=0 — the chunky trees are
the authored model art, not the primitive fallback. The source check confirms
the port's mode set is the original's documented set (warmup, race, showoff,
freeride — Giant Bomb's SSX1 review; Wikipedia's eight riders and medal-earned
seats), and the slalom line in EA's history-of-ssx cannot be attributed to
SSX (2000) with confidence, so per the zero-invention bar nothing was built on
it. The phone bank leg was driver-limited (a 40 ms tap cannot crouch-ollie);
the phone bank path is already proven end to end by round 26's tapcheck and
was not re-litigated here.

### QA #11090 round 27 (node mini, 2026-12-25) — the polish pass's two
### verification legs: wall-ride STRUCK with proof, adaptive music VERIFIED
### and BUILT. Zero-invention rule held on both legs.

**Wall-ride — struck, with proof.** Round 26 killed it unverified; this pass
verified the opposite. Wall-ride is the SEQUEL's feature: Official U.S.
PlayStation Magazine Issue 47 (August 2001) lists SSX: Tricky's "over 1,300
tricks, including the new Wall Ride" — *new* in the sequel, and the same
page notes "its SSX sequel will now go by the name of SSX: Tricky" — so it
was not in SSX1 (EA Sports BIG, 2000). Every wall-ride mention the searches
returned belongs to another game or to Tricky (a Tricky walkthrough's
"sorta wall-ride" off a wall is a Tricky trick; round 26's Tony Hawk answer
was another game's law). SSX1's documented move set — the IGN guide and the
Wikipedia article — is lean-forward/back for speed, rails, jumps, terrain
features, tricks and the boost meter; no wall-ride anywhere. Our wall crash
stays deliberate sim law. Nothing built, candidate struck.

**Adaptive music — verified present, built.** Wikipedia's SSX (2000) article:
the game's "dynamic soundtrack … adjusts the intensity of the background
music based on the player's current performance." GameZero's review of the
time: the game "subtly altered not only the volume of the music, but the
layers of instruments/vocals in the songs." GameSpot: "when you leap from a
mountain to catch big air, the music" changes with it. Our bed already had
the TEMPO dimension (#780: the grid lifts with speed via `setMusicStep`) but
was static on INTENSITY — round 26's "static by authorship" was half right.
Built, the #3336 `mid` pattern (opt-in: a track without the voice schedules
byte-identically): a `lift` array on all three SSX beds — SIGNAL HILL's
octave sparkle on the downbeats, NEON ASCENT's high shine, LONG SHADOW's low
warm fifth (lead's downbeats an octave down), all original to this build —
and a `setMusicLift(level)` seam on the bus. SSX raises the lift on a
landing (scaled by the trick chain), to full on a big air, and decays it over
~3 s in the bed block; the layer rides the bed's own grid pulse (#9829 pulse
law: a cue fires ON the grid, never off it). LITE-safe by construction:
audio-only, no render cost, and the per-frame call is a plain assignment on
the music object — no scheduled ramps, no node spam. Verified: 651/651
`ssxcheck`, clean eslint on both files, green build; the three scoped lint
gates warning-only as before.

**Fresh-eyes leg — NOT done in the 60-minute box.** Leg 3 of #11090 (the
full-quality desktop + phone compare against `docs/ART.md`, refilling this
list) is left for the next session; this ship is the two verification legs.

### Scout #11045 round 26 (forge slot a, 2026-12-25) — played: the desktop
### cabinet at FULL quality (1280×720: attract; the 8-card select with its
### earn-locks; the warmup slope; a ridden HEAT 1 with ollies, grabs, spins,
### flips, tuck, boost and punch; a wall test; the standings and champion
### sheets) AND the phone at 390×844 with real CDP touch (tap-to-start, the
### rack's tap path, card tap, a ridden SHOWOFF run), plus board-rack
### verification legs — found: 1, built: 1. Zero page errors on every leg.

**New gap, closed this session — the board rack.** The original strapped a
board on before the drop and the board's type moved the ride: IGN's guide
counts two starter boards and nine unlockable per character up the rank
ladder, and Prima's official guide splits them three ways — Freestyle for
routes with sudden turns and trick lines, Alpine for the quick downhill, BX
between the two. Our roster carried class stats, but nothing between the
select screen and the hill ever moved the ride beyond the rider's own card.
Built: `BOARDS` in sim.js — three racks whose mods MULTIPLY onto the picked
seat's class stats, so rider identity and board choice stack instead of
replacing each other (the venue law's shape: the sim applies the id it is
handed, the component owns the gate). The select screen wears the rack in its
own tile language: the pick in yellow, the locked board in `???` with the
rank that opens it (ALPINE at ROOKIE — the original's rank ladder opened
boards), `B` cycling and a tap picking on the phone, a locked tile refusing
with the blip. The pick persists per device (`ssx.board.v1`, guarded like the
other books), the picked card's stat bars read the board-stacked stats so the
rack's promise is visible before the drop, and the board rides warmup, heats,
showoff and freeride through `makeGame` opts — never online, where a room's
field is one sim. Verified: 651/651 `ssxcheck`, a clean build, and live legs
on both devices — cycle FREESTYLE→BX, locked ALPINE refuses, the ride's probe
wears `board=BX`, the pick survives a reload, and the phone's tap path picks
and rides.

Two candidates died before the build, on the scout bar. **Wall-ride** is
unverified for SSX (2000): the searches answered with Tony Hawk's wall-ride —
another game's law — and our wall crash is deliberate sim law, so nothing was
built on it. **Adaptive music** is a Tricky feature and uncertain in SSX1;
our bed is static by authorship and stays so.

### Scout #10983 round 25 (forge slot c, 2026-12-25) — played: the desktop
### cabinet at FULL quality (1280×720: the attract cycle — six distinct
### messages, one at a time; the 8-card select with its earn-locks; the
### warmup slope with the instructor; a ridden HEAT 1 with ollies, grabs,
### flips and boost; both standings interludes; the champion sheet with its
### earned-rider row; SHOWOFF against the house; FREERIDE to its sheet) AND
### the phone at 390×844 with real CDP touch (tap-to-start, card tap, the
### FULL PAD stick and JUMP/GRAB chips, a ridden race), plus an 844×390
### landscape taste leg — found: 0. Zero page errors on every leg.

The round hunted fresh ground per #7294 (mechanics, feel, readability against
the 2000 original) and measured rather than guessed where a frame raised a
question. Three candidates were raised and all three died. **The race looked
rider-less**: one frame of HEAT 1 showed P6/6 with an empty slope ahead, so
the field was measured, not eyeballed — a 30 s screenList probe over a clean
ridden heat reads a mean of 1.9 rivals on screen and 3.4 within 60 m; the
pack is there and visible, and the empty frame was a post-crash artifact of
a driver that bailed ten times, the same way the original reads when you wash
out and the field rides away. **The phone GRAB chip looked dead**: a first
probe tapped the actzone's centre (the gap between chips) and banked nothing;
re-probed on the exact `[data-vc="fx"][data-key="KeyX"]` chip the round-21
tapcheck uses, the latch holds on the full pad — 2 of 3 air attempts latched
INDY and banked (score 368 → 790 → 1387, zero crashes); the #10597 pulse law
survives the #3108 pad swap. **A black pyramid sat in the day sky at the
finish**: read against the art law, not eyeballed — the peak is a `peakRock`
body in hemi shadow under the #6916 facet rule (the lit minority catches the
sun), and the day palette's shadowed rock is dark slate by authorship; a
mountain in shadow, not a hole in the horizon.

What stayed is law, not gap: the champion sheet's repeated headline is
wording (round 22 logged it, the scout bar excludes wording); the landscape
footer over the playfield is shell law (round 24 logged it, App.jsx's to
carry); the sparse mid-slope furniture is the course's own density, placed by
fraction and pinned by the terrain checks. The written gap list stays spent
and the picker rotates.

### Scout #10774 round 24 (forge slot b, 2026-12-24) — played: the desktop
### cabinet at FULL quality (1280×720: attract, select, the 2P toggle, the
### warmup verbs on real keys, a ridden HEAT 1 with tricks and bails, the
### standings interlude, the champion sheet) AND both phone legs again
### (390×844 portrait; 844×390 landscape) driven by tapping the FULL PAD's
### registry chips — found: 2, built: 1. Zero page errors on every leg.

**New gap, closed this session — couch seat 2 had no swing.** Round 23 shipped
the punch for seat 1's hand and logged seat 2 as an honest follow-up; the
follow-up is this session's build. Couch 2P seats two humans on one keyboard
(#9022), and the left half carried every verb but the swing — a P2 who got
shoved had no way to answer. Built: `R` on the left half rides seat 1's `P`
tap-count law exactly (one counter per seat, one swing per tap), and
`inp2.punchTap` resolves through the same `punchPass` on the same tick seat
1's does — so reach, commitment, the crash, the spray, the meter dump and the
recovery are all existing law, and the jolt is two-way (each seat can knock
the other over). The P2 key-law strip under seat 2's HUD and the select's P2
teach line both quote `R PUNCH`, and the registry control line does too.
Solo has no inp2 channel at all, and the cold planner stays cold on both
seats: two blind 2P tournaments, zero punch events. Pinned by five ssxcheck
gates (seat 2's clean swing, per-seat commitment, the two-way jolt, solo
ignoring inp2, blind 2P staying clean), proven red-then-green.

**New gap, logged not built — landscape phone: the shell footer sits on the
playfield.** At 844×390 the App shell's pad-band gate (`max-width: 480px` +
coarse pointer, #885) does not fire, so the fixed JALFERN.COM/SSX mark stays
bottom-center — over the snow between the d-pad and the chip diamond, behind
the WATCH pill (shots `l2-03-run`, `l-03-run`). Portrait is clean: the mark
moves to the top band there. This is shell-wide law, not SSX's — the fix
lives in App.jsx/GameChrome (move the mark on short viewports, or a per-game
`footer: 'none'` opt-out like TidalRush and PrinceOfPersia carry), outside a
game lane's session; filed here as the observation it is. The phone legs
otherwise re-confirm round 23's verdict: the chips answer (landscape's JUMP
chip banked an AIR +71 into P1; the pause door works on phone) and the
portrait ride rode rough on this driver's drag-burst steering — round 23's
driver lesson, re-confirmed, not a gap.

**Closed 2026-12-26 (QA lane #11499, `qa/ssx-polish-11499`)** — the
shell-wide law now reads from one export: `PAD_BAND_QUERY` in
`src/components/padFit.js` adds the clause `(pointer: coarse) and
(orientation: landscape) and (max-height: 480px)` — landscape phones (≤430
tall, tablets excluded) get the pad band the same way portrait does. The
mark yields to the top band wherever the band is live (#7040's
`footerYields` already owned that law; the gate simply never saw landscape
phones as banded). Proof pair `docs/shots/ssx/footer-landscape-{before,
after}.png` at 844×390: before, footer box `{x:0, y:312}` opacity 0.4
overlapping both the d-pad and the chip diamond; after, footer top band
`{x:0, y:6}` opacity 0 (chip top-docked, mark faded per `footerYields`),
pill/d-pad/diamond all clear, zero page errors. `vpadcheck` #885 re-pointed
to read the law from `padFit.js`; `padfitcheck` grew a fine-pointer control
arm so the two orientations are pinned separately.

### Scout #10689 round 23 (forge slot d, 2026-12-24) — played: the desktop
### cabinet at FULL quality (1280×720: attract, select, the warmup verbs on
### real keys, a complete HEAT 1 won P1 — 19 tricks, chain x3, the OVER
### economy cycling through boost, places 3→2→1, the standings interlude)
### AND the owed phone run legs (390×844 portrait: tap-to-start → card tap →
### the full pad → stick-burst steering into a ridden heat; 844×390 landscape
### taste leg) — found: 1, built this session. Zero page errors on every leg.

**New gap, closed this session — the pack was physical but passive: no swing.**
The original SSX (EA Canada, 2000) is sold on slamming opponents out of the
race — MobyGames' own line — and its riders swing: a well-timed right-stick
punch knocks a rival off their board (Edge's interview; Eurogamer's "Road
Rash-style jolts"). Our field rode the original's contact law (boards shove,
#8455/#10232) but nothing let a player strike back: no key, no pad chip, no
control line, no event — a player racing the field could only watch rivals
pass. Built: `punchPass` (sim.js) — `inp.punchTap` (the #9829 tap-count law),
one committed swing per tap (100-tick cooldown; a whiff costs the same as a
hit), and the nearest grounded rival inside the arm's reach (1.8 m
longitudinal / 1.3 m lateral — wider than the board overlap, because an arm
outswings a board) goes over the bars through the very `crash()` a bail uses,
so the tumble, the spray, the meter dump and the recovery ride existing law.
Reads: KeyP on the keyboard, PUNCH on the full pad's empty L2 shoulder and on
the stick/tilt chip rows; a thud + spray burst + camera kick + `PUNCH · <name>
DOWN` pop. The planner is cold (it never emits punchTap — the #3901 manual
law): the CPU line, the attract demo and every WATCH replay stay
byte-identical — pinned by six ssxcheck gates (clean swing, reach inside /
outside, whiff commits, airborne and down cannot swing, two blind tournaments
with zero punch events), mutation-proven (punchS 0.1 turns two legs red).

Noted, not shipped: the couch seat-2 keyboard carries no punch key yet (the
swing rides seat 1's hand; a P2 key on the left half is the follow-up); the
phone run leg rode rough (four crashes, P6 by the heat's end) on this
driver's stick-burst steering — the pad answers touch (tricks bank, places
move, zero errors on both orientations) but a thumb-held stick, not a 320 ms
burst, is the line a phone player actually has. Logged as a driver lesson,
not a gap.

### Scout #10660 round 22 (forge slot c, 2026-12-24) — played: the whole
### tournament on desktop (1280×720), and attract + select on phone
### (390×844) — the phone run leg was driver-void this session — attract,
### select, the solo warmup, all three heat guns and rides, the interludes,
### the final champion sheet, the freeride sheet and its ceremony — found: 1,
### closed this session. Zero page errors on every leg.

**New gap, closed this session — one CPU rider rode the whole mountain at
half size, sunk between the bindings.** At every race-heat gun the
mage-bodied seat 3 read as a seated prop: hat and cape low on a full-size
board, the figure sliding down the mountain in one pose while the field
stood and carved. (The warmup gun looked clean only because the warmup is
solo — seat 3 does not exist there.) Measured with a new `rigdiag` DEV
probe: that rig's model group scaled to 0.58 while the field rode
0.71-0.80, head 0.68 m above the rig root against 0.91-0.98 m for the
others — a half-size rider on the fixed-size board. Cause: the rig fit in
makeHeroRider took `Box3.setFromObject` over the whole "Rig", and the mage
is the one body in the pack that ships unskinned hat + cape meshes; their
bind bounds stretched the fit box past the other bodies, so the uniform
scale shrank the rider. The pose blend was never at fault (pose targets and
bone resolution measured clean on all six rigs). Fixed by fitting the BODY —
the skinned meshes — in a new exported `fitHeroBox`, gated in ssxcheck
("#10660 the rig fit measures skinned bodies, not unskinned props"). After:
all six rigs 0.75-0.80, heads 0.91-0.98 m, the mage standing at field
height on every gun and ride.

Noted, not shipped: the final champion sheet repeats its headline and
why-line twice (a wording pass, not a mechanics gap); the phone select card
tap confirms fine — a blind centre tap landing on a locked card is driver
error, not a gap. Owed to the next session: the phone run leg (the void one
this session never left select), and a re-shot of the gun line on phone now
that the mage rides at field height.

### Scout #10597 round 21 (forge slot c, 2026-12-24) — played: the full pad on
### desktop AND phone, the trick economy on real keys, a 45 s WATCH ride, the
### manual, the warmup→race handoff — found: 1, closed this session.
### Played: attract cycle and select at 1280×720 and 390×844 (8 cards,
### earn-locks, couch-2P toggle), the warmup slope, HEAT 1 on real keys
### (crouch-release ollie, INDY AIR chain to x3, meter to 100, **OVER!! INDY
### AIR +1480** at score 6525), a boost to 137 km/h at FULL quality (the
### >90 streaks and spray rooster tail read — round 20's fix is live, and
### `?lite=1` zeroes the streak field, so the cue cannot be graded on a lite
### URL), the wall crash with its WALL! callout, finishNow → interlude →
### HEAT 2/3 NEON HEIGHTS in the night theme, a 45 s WATCH ride (the planner
### banks 8 tricks, 0 crashes, 9290), the manual via hold-through-landing
### (manualT 0.45), and the phone pad (twelve `[data-vc]` nodes, stick drag to
### press 0.68, JUMP hold into the air). Zero page errors on every leg.

**New gap, closed this session — the phone FULL pad's GRAB tap never latched.**
The default phone pad's trick chips ride VirtualControls' `exBind` (synthetic
keydown/keyup on touchstart/touchend), and a finger TAP is touchstart+touchend
inside one frame gap, so the held-key path never sampled it: the #9829 pulse
law ("a tap that fits inside a single frame gap still registers") was wired
only to the game's own stick/compact row chips. Measured: the native
touchstart reaches the chip, the chip's `onTouchStart` prop fires the keydown
when invoked directly, yet a pure tap left the sim latch at 0 on 3/3 attempts
while a trusted keyboard hold banked INDY AIR. A second measured fact shaped
the fix: one tap arrives as TWO down/up pairs (the touch pair plus a
compat-mouse pair ~4 ms after touchend), so a naive pulse-on-down toggles the
latch on and straight off — the sim's law toggles twice per two pulses. Fix in
this PR: `onDown` pulses the sim latch on the KeyX down edge, trusted key or
synthetic, debounced to one pulse per 40 ms tap; the up edge is a no-op (the
latch law). Proof: the phone tapcheck (race, ollie, tap on
`[data-vc="fx"][data-key="KeyX"]`) was RED 3/3 pre-fix and GREEN post-fix with
INDY AIR +187/+386/+570 banking and the chain climbing; breaking the debounce
(`> 40` → `> 0`) reddens it again, restored green. `ssxcheck` 638/638, the
three scoped lint gates and the build green.

Recorded, not built: round 20's carried candidate — the WARMUP COMPLETE sheet
"photographed ~13 s into a live HEAT 1/3" — did NOT reproduce on the dedicated
leg: the card appeared exactly once at `mode=warmup phase=warmEnd` (the
designed beat) and cleared at `mode=race phase=count`, and the code law is
airtight (warmUi seats only in warmup mode; `startPlay` clears it per ride).
Buried. Also recorded: the manual's trigger is the landing tick (the edge must
already be held — sim.js `inp.scrub`), so a driver that presses after
touchdown sees nothing; hold-through-landing enters it, as #3901 and
`ssxcheck` 9g pin.

### Scout #10545 round 20 (forge slot c, 2026-12-24) — played: the attract
### cycle on desktop AND phone, the character select, the warmup slope with
### the instructor, a full heat-1 leg on real keys (INDY AIR +187 under the
### x2 chain off a crouch-release ollie), WATCH at speed, and the top-speed
### tuck — found: 1, closed this session.
### Played: attract 1280x720 and 390x844 tap-only (title, pop row, mode row,
### WATCH all read at phone size), character select (8 riders, earn-locks,
### couch-2P toggle), the warmup slope (instructor lines fire on the verbs),
### heat 1 with the field live (P3/6, pack contact at speed), the trick leg
### (INDY AIR +187, chain x2, meter filling), WATCH with the takeover banner,
### and a 16-second tuck to 102 km/h. Zero page errors on every leg.

**New gap, closed this session — at race-top-speed tuck the speed cue never
arrived.** The frames: a tuck at 80 km/h and the same tuck at 102 — the
dominant heat state — differ by a number, not a screen. The >90 law
(`speedStreakK`) rode the old `/35` ramp with no floor (K 0.34 at 102 →
target opacity 0.29), and the ribbon half-width was a world-unit constant
(`ink.size * 0.09`), so apparent thickness fell with distance: the far field
was a 1px hairline and the only ribbons that read were the near ones crossing
the open sky, where the day's dark steel ink shows as scratches. The cue only
ever arrived under boost (+0.55) or a chute (+0.85) — the economy inverted:
the exception read fast, the race read slow. The original (SSX, EA Sports
BIG, 2000) made plain speed thunderous — edge motion blur and FOV; here the
peripheral cue the law promised never arrived at race speed. Fix in this PR:
the law opens at 0.45 above the 90 threshold and ramps `/40` (a plain tuck at
95 reads at target 0.49, at 102 at 0.64; under 90 stays dead exactly as #911
seated it; the boost and chute terms ride on top unchanged); `streakHalfWidth`
— a pure table beside the ink it dresses — rides the half-width with `|z|` so
every ribbon keeps ONE apparent screen thickness (~6 px at 720p, the day cue
heavier than the night glow per #9860); the spawn bands bias to the side walls
and the snow ahead (55/25/20) and drop the dedicated top band, so the open sky
keeps the occasional ribbon instead of a standing queue of scratches.
`ssxcheck` pins the law (readable floor at 95/102, dead under 90, boost/chute
unchanged, monotone lift), the width law (one apparent band z=-6..-40, night
thinner than day, never below the old near-field weight) and the source pin
(the ribbon loop rides `streakHalfWidth`); the #10430 width pin re-seats on
the new law. Proven red by hand: the old ramp fails the two readability gates
(636/638), restored green (638/638). After frame: the 102 km/h tuck streams
the warp field on the snow and horizon. Recorded, not built: the WARMUP
COMPLETE sheet was photographed still on screen ~13 s into a live HEAT 1/3 —
the card's law seats it on the `warmEnd` beat, so the overlap needs a
dedicated leg to confirm before it is filed.

### Scout #10414 round 19 (forge slot e, 2026-12-23) — played: the run legs
### and the couch-2P split at speed — found: 2, both closed (the second by
### #10430 item 1, below).
### Played: the attract cycle on desktop (one message at a time, the demo heat
### riding behind), a full desktop run on real keys (the analog carve press law
### ramps to -1/+1 and relaxes, an ollie+grab banks INDY AIR +189 under an x2
### chain, a 52-degree flip, tuck carries 11.7 -> 27.6 m/s, the wind+carve beds
### live under the run, the pause card opens and closes on '?', the heats chain),
### phone 390x844 AND 844x390 tap-only on real CDP touch (twelve `[data-vc]`
### nodes in each orientation, the stick drag moves the rider 0.34 / 0.43 of a
### lane, the JUMP tap throws air; the landscape select needed an unlocked-card
### tap — the centre tap landed on the locked MAC card, round 18's driver
### artifact re-confirmed, not a game gap), and couch 2P at 108-110 km/h. Zero
### page errors on every leg.

**New gap, closed this session — seat 2 drew no speed streaks.** Reproduced
live: at 108 km/h the left viewport streams the >90 km/h streak field while
the right viewport, at 110 km/h, is bare — the round-18 carried-open bullet
(#10366), this round's dedicated pass. The field rode `camera.add` on camera 1
alone and `camera2` was never in the scene graph, so the split screen's right
half lost the speed cue entirely in 2P. Fix in this PR: one streak field per
human seat. `streakFor(i)` mounts seat 0 on `camera` and seat 1 on `camera2`
(added to the scene at seat 1's first field, so a camera-attached Points paints
inside its own lens); each seat's field is driven by its own rider
(`g.riders[seat]`, seat 1 only while `g.twoP`), re-inked per theme in
`setCourseVisuals` as before, and each split render pass shows only its own
seat's field — a `frustumCulled = false` camera-attached field paints in
whichever lens renders the scene, so without per-pass visibility the sibling
field smears across the half at the wrong projection. Solo allocates and draws
seat 0 only: the solo frame is untouched (hook: one field, opacity 0 at 50 km/h,
under the #911 law). Proof: the `streaks:` DEV hook reports per-seat
opacity/mount/visibility — 2P at 94-110 km/h reads seat 2 at op 0.49 on cam 2
(was: no field at all), solo reads one field on cam 1; ssxcheck's #9860 pin
re-baselined to the per-seat loop plus four new #10414 pins, proved red by
renaming `streakFor` (620/621) and green restored (621/621). Proof frames:
the bare right half at 110 km/h pre-fix, speckles on both halves post-fix.

**New gap, closed by the dedicated pass (#10430 item 1, QA gpu3090) — in couch
2P the trick meter read seat 1 only.** The meter plate (and its FULL ARMS OVER
teaching caption) is DOM HUD fed by `syncHud`, which samples `g.riders[0]`:
shots of the split at speed show the plate under the left half and nothing
under the right, so seat 2's player rides the whole OVER economy — the trick
ledger's payoff — with no readout of their own arm. Seat 2 does have its own
score/speed/place chip and (since #10366) its own trail ribbon; the meter was
the one plate that never got a second seat. Fix in this PR: the second plate
node the gap predicted — gated on `twoP`, anchored at the right half's centre
(`left-3/4 -translate-x-1/2 bottom-24`; no compact lift, because that lift is
P1's own quirk to clear the pad band and the 2P toggle is a desktop-keyboard
law, so touch never grows the plate a pad row to dodge); a `syncHud` 2P branch
writes seat 2's fill and OVER blink from `g.riders[1]` under its own keys
(`meterFill2`/`meterFull2`); and seat 2 gets its own teach latch
(`meterTeach2Ref`) so each seat's thrown OVER retires only its own caption —
#9880's fade law, per seat. P1's plate bytes are untouched (ssxcheck pins both
plates) and the `meterFull()` DEV lever fills both seats in 2P. Proof: the
split shot — P1's bar empties and its caption retires on a thrown ollie OVER
while seat 2's bar stays full, OVER!! blinking, caption intact; ssxcheck
624/624 with the #10430 pins.

### Scout #10365 round 18 (forge slot a, 2026-12-23) — played: the chute
entry at race pace, centered — found: 1. The #10341 gate pair re-grade
(the round-17 crash tally was a driver artifact — a steer-into-it drive
banks its crashes on the right-side terrain, not the trough): centered,
the pair is real and fires, but it frames the mouth at 14 m, which is
0.47 s at race pace — under the ~1 s a lane change takes — and the 0.14 m
amber tips at 30–45 m read as scenery-lamp dots, not a gate; the sunken
lane still reads as texture until committed. The desktop leg (1280×720,
real keys) ran attract → select → warmup → night heat with centered shots
at 45/30/20/12 m into both chutes, the night gap wands, grab+flip tricks
and the finishNow sheet; the phone leg ran tap-only in portrait (twelve
`[data-vc]` nodes, JUMP tapped) — the landscape leg that showed no pad was
a driver artifact (the tap landed on the locked MAC card), not a game gap.
Zero page errors.

**New gap — the chute-entry cue arrives too late and too small to steer
on.** A gate pair at 14 m gives a lane change less than half a second, and
its tips are lamp dots at distance. Fix in this PR: `CHUTE_LINE` /
`chuteLinePlan` / `buildChuteLines` in art.js — four snow darts on the
chute centreline, 34→16 m before every mouth: ground paint cannot be
mistaken for a post lamp, cannot be banked out of view, and answers #911's
"reads as texture, not destination" by painting the destination itself.
The proof shots graded two failures of a first cut: amber ink vanishes on
the bright dusk/day snow (the #7846 rail lesson again), and a dart lying
flat on the snow is an edge-on sliver at the chase camera's grazing angle
— so the ink is theme-aware (night keeps the gate amber; the pale themes
wear deep rust) and the dart tilts ~35° off the snow, face toward the
camera, base planted on the lane. The #10341 gate pair stays as the close
framing cue; same skip laws (nothing before s=40, nothing inside a
crevasse span ±2), wired un-LITE-gated per #8544 and pinned by five new
ssxterraincheck gates. Proof frames: the darts read as a line of arrows at
34 m on night and dusk and are unmistakable at 18 m. The day-theme ink is
unproven in live play — the day course only runs as a 40% warmup and its
chute sits past the warmup cut — but rust-on-pale is the contrast law dusk
just proved. Resolves #10328 item 1; item 2 (the round-16 carry list)
stands, so the issue stays open.

### Scout #10366 round 18 (forge slot b, 2026-12-23) — played: the 2P
split-screen seam — found: 2. The couch-2P seam hunt ran as a player: the
select screen's COUCH 2P chip seats two, and the split shows two chase
viewports. An aerial trick in seat 2 paints a flat pale sheet with a
straight top edge across the bottom of the right viewport for ~1.8 s and
then it is gone — reproduced on a fixed input pattern (ollie, then a flip
in each seat) and root-caused through a hide/bisect chain that ruled out
clouds, shadows, lights and terrain by toggling each: the #7846 air-trick
trail ribbon. One shared ribbon mesh sampled rider 0 only, so seat 2's
tricks wrote nothing at all (a P2 flip measured 0 trail points against a
P1 flip's 16), and the single geometry was built against camera 1's basis
with the lens cull tuned for camera 1 alone — so seat 2's viewport saw
P1's airborne quads as near-lens sheets, the band. Zero page errors on
every leg; the phone legs ride the same single-viewport path.

**New gap — seat 2 draws no trail ribbon, and P1's ribbon smears across
its viewport.** Fix in this PR: one ribbon per player seat. `trailFor(i)`
hands each human seat its own sim state (its own points, fade,
prev-spin/flip/invert and a tick `epoch` so a heat restart never ages
stale points); each seat's ribbon is sampled from its own rider
(`g.riders[i]`, `isP` seats only — CPU seats still leave nothing), given
its width basis and behind-the-lens cull from its own chase camera (seat
2 reads `camera2`), and culled against every live camera: a point inside
`TRAIL_SAFE_M` of any lens draws at zero alpha, and so does its
neighbour, whose quad would otherwise bridge the cull straight across the
lens. Seat 2 now draws its own ribbon (race and freeride both proven, was
0), seat 0 and the 1P path are unchanged, and the band is gone. The
`trail:` DEV hook now reports both seats (`pts`/`pts2`, `fade`/`fade2`,
`draw`/`draw2`).

**Closed in place — round 19 (#10414) shipped the per-seat fix; this
bullet had stayed open in the ledger.** The ~90 km/h streak field rides
`camera.add` and is mounted on camera 1 alone, so seat 2 loses the speed
streaks in 2P. It is the same family as the trail (a per-seat decorative
FX the split screen drops) but a separate mount with its own instancing,
left for a dedicated pass rather than widened into this fix — scope
discipline: the trail ribbon is the ship, the streaks are the next rung.
Round 19 (the entry above) took the rung: `streakFor(i)` gives each human
seat its own field (seat 1 mounting `camera2`), the `streaks:` DEV hook
reports per-seat opacity/mount/visibility, four ssxcheck pins hold the
law, and the live proof read seat 2 at op 0.49 on cam 2 at 94–110 km/h.
Marked here on the #11499 pass so a scan of the open bullets stops
re-filing a fix that shipped on 2026-12-23.

### Scout #10311 round 17 (forge slot b, 2026-12-23) — played: the career
arc past GOLD 1 and the race-speed surfaces — found: 1. Full tournament
chain on desktop: attract → select → warmup instructor → three heats (DEV
finish lever) → interludes → champion card → ceremony → the ROOKIE rank-up
swell riding the real result sheet (a first win pays exactly RANK_XP[1] =
100 XP). The career book and roster book read clean ([0,1,2,4,5] = MAC +
KAELI joined), night showoff on PIPE DREAM and powder freeride on UNTRACKED
both ride, and the phone legs ran tap-only in both orientations — twelve
`[data-vc]` nodes on each, the pad-hide law holding (any trusted keydown
hides the pad, touch revives it). Zero page errors across six browser
sessions. The crevasse/chute corridor got its own speed drive with
fraction-based windows read off course.js.

**New gap — the crevasse mouth gives no cue until you are over it.** The
#911 ice walls and crest line live inside the 9 m sink, and from the chase
camera the near rim occludes them while the far rim never breaks the
skyline: at 40 m the slope reads continuous and the only surface feature is
the launch-lip mound — an ambiguous snow hump that also hides the shoulder
route. Over the mouth the trench reads clearly, so the one read that costs
a run (the sim's answer to a misread is the gap bail) is the one that
arrives last. Fix in this PR: `gapCuePlan`/`buildGapCues` in art.js — five
ice wands, deep-blue bodies in the hole's own palette with lit cyan tips,
standing across the approach 16 m before every mouth on the #685 pure-data
pattern (visual only, no physics, nothing standing in the hole per #889),
wired into world un-LITE-gated and pinned by a new ssxterraincheck gate
(8/8 mouths). Proof frames: the line reads as dots at 56 m and is
unmistakable at 25 m, against the pre-fix frame where the same window was
blank snow.

Driver-side notes for future scouts (not game bugs): the express chute wears
its packed lane and reads up close, but a steer-into-it drive banks its
crashes on the right-side terrain, not the trough — drive chutes centered
before grading them. The landscape 844×390 pad audit retracted both visual
flags from the round-16 pad review: the JUMP button fits the fold, and the
instructor card and the trick-meter plate do not overlap (their rects sit
99 px apart).

### Scout #10259 round 16 (forge slot a, 2026-12-23) — played: the air
moments at play distance — found: 1. Fresh-hunt angle after round 15 closed
every surface: feel + readability of the dynamic action frames (air framing,
trick callouts, the OVER arm, wipeout, HUD under motion), on desktop AND on
phone (390×844 + 844×390, real `[data-vc]` pad taps). Chain verified end to
end on both orientations: attract → card tap → warmup → GO → race heat →
finish card (JEFF 1st, 1729 m, 11973, "knocked the whole field off the
mountain") → next heat. Zero page errors across three browser sessions.
Everything else re-confirmed as shipped: the wipeout callout + detached-board
tumble read at distance, the standings card is the cleanest frame on the
build, the FULL-pad action diamond (JUMP/GRAB + B/LAUNCH + face cluster) is
fully legible in portrait, and the `PAD · STICK ▸` cycler swaps the whole arm
on both orientations (#894/#10021/#10135 hold).

**New gap — the OVER!! arm label sits on raw snow with no backing.**
`index.jsx` draws the blink label (`text-yellow-300`, `#9880` pop) as a bare
text line under the meter bar; every other HUD chip on the build carries a
`bg-black/60` plate. On the white warmup snow the yellow-on-white reads at
~1.2:1 — the one HUD element a player must catch mid-run is the one that
disappears into the slope. Fix: give the pop the same dark plate as the rest
of the HUD (plus keep the blink), one-line change territory.

Two driver-side notes for future scouts (not game bugs): the JUMP `<button>`
selector is wrong — the pad is `[data-vc="a"]` divs, and a tap during
`phase=count` is swallowed by design (jump lands after GO, ollie confirmed).
The landscape select grid overflows below the fold on a 844×390 viewport, so
blind coordinate taps miss; tap the `[data-rider]` card by its box instead.

### Scout #10241 round 15 (forge slot c, 2026-12-23) — played: every surface
on the build players actually see — found: 0. Desktop 1280×720 seed 0 ran the
whole classic side twice: once on real keys with the DEV finish lever (attract,
select, WARMUP instructor, three heats, SHOWOFF to its 90 s clock — "THE CLOCK
KEEPS IT — 0/8000" — FREERIDE to the line) and once as the full WATCH run
(#9170 proven route): warmup plus all three heats at real speed, the field
arriving at the line for real — 31 tricks banked, all five CPUs scoring in
every heat, "PIPE AIR · INDY AIR +1924" firing in the basin, the champion card
earned (MOUNTAIN CHAMPION · 30 standings points), career persisting (RANK
ROOKIE · GOLD 1 · MAC + KAELI joined). Phone 390×844 on the FULL pad: all
twelve elements, every verb tappable, the PAD·FULL→STICK cycler, the interlude
legible at phone size. Zero page errors on every leg.

**The round's discovery is a harness law, not a gap: every look leg up to
round 14 was shot on `?lite=1`, and `index.jsx` gates the sparkle layer, the
speed streaks and the rim jags behind LITE (`sparkles = LITE ? null : …`).**
The "snow reads as flat paper at play distance" reading #10232 item 2 hinted
at IS the lite build. Re-shot the same deterministic frame (tick 1241,
s = 260, v = 30) with and without the param: on the build players see, the
glitter floor reads as sun glints across the open face, the carve trails read
as two groove lines plus spray after hard carves (260 carve points buffered),
the channel band and the rollows read. The terrain was never flat — the
harness was painting it lite.

Ruled out by play this round: the heat-1 "field dissolution" (a
snapshot-timing artifact — standings lock in the ride-out window; the
interlude table is stable across polls and every heat books all five CPUs);
the "missing" mid-air trick name (#1497's air line is gated at airT > 0.25 by
design — the frame caught the gate shut); the flat-snow look (lite artifact,
above); the carve trail (present and readable). Two look terms were tried and
reverted before shipping anything: a wide-curvature shade and a day-snow
palette lift — both measured under a luma delta of ~1 at play distance, and
the palette lift would have contradicted the #7548 look page's `#f4f8ff`.
Found: 0 — the honest-gaps list stays spent; the session ships this record
and nothing else. **Forge law from this round: a look verdict needs a
non-lite shot; the LITE gate list is index.jsx's LITE const (sparkles,
streaks, rimJags, spray density, shadow map).**

### Scout #10190 round 14 (forge slot d, 2026-12-22) — played: every mountain
on the shelf as a catalog and a player — found: 2 (one shipped, one queued).
Desktop 1280×720 seed 0 ran the whole classic side as a player would:
attract, select, the WARMUP instructor slope, the three-heat tournament on
real keys to the champion card — the trick ledger banking under pressure
(180s, grabs, OVER!! chains to 39k, wipeout callouts firing) — then SHOWOFF
and FREERIDE each ridden to the end. Node legs walked the pure sim: all six
mountains cataloged (lengths 1224–1856 m, rails 0–5, pipes 0–2, glades only
on 0 and 3 — the mountains genuinely differ), the CPU field as competition,
and the trick grammar's reach read off the ledger laws. Phone leg 390×844 on
the FULL pad: all twelve pad elements visible (B-FLIP/F-FLIP shoulders,
d-pad, stick, the ✕JUMP/○BST/□GRAB/△INVERT diamond, the PAD·FULL cycler) and
every verb tappable — a JUMP tap ollies, an air GRAB tap banks (AIR, 684 pts,
meter 9, chain ×2): round 13's burial fix holds on the full arm. Zero page
errors on every leg. Ruled out by play: a blind bang-bang bot's repeated
crash points are course content, not template defects — the s≈192 wipeout
was ALPINE GLADE's first tree (s=176, x=−0.32), a line to carve around.

**Shipped — the trick economy's apex was a refund loop: OVER never spent
the bank.** The meter is the whole economy (`boostGain: 0.02` per trick
point — the sim's own comment): tricks fill it, a full meter arms OVER at
the lip (double pay), boost drains it. But the throw never **spent** —
`r.over = r.meter >= 100` is a threshold read at takeoff, and the meter only
ever left via boost drain or a crash halving. One fill bought double pay off
every lip until the heat ended: this round's SHOWOFF leg scored **39,330
against a house target of 8,000 in 40 s** with the meter pinned at 100 the
whole ride (every lip logged OVER!!), and a race rider who filled mid-heat
kept boost at the 38 m/s ceiling forever — the CPU field, already a
crash-prone 1/6 finisher, had no answer. The apex was a state you reach once
and keep, not a decision you make. Fix (#10190): `armOver(r, keepFuel)` —
the throw spends at commitment (meter → 0 at the lip), so the top of the
economy is earn → throw → earn again. All four arm sites obey (ollie, gap
crest, lip, the DEV launch lever). The scripted attract witness (`inp.fuel` —
"a real input never carries fuel", CFG.attractFuel's own words) is exempt,
the way it is exempt from every other earned-meter law: #791's highlight
reel ("the hot demo arrives OVER at almost every lip") rides on
byte-identical, and the live attract world (`decide(g, p, true)`) is
unchanged. A bail mid-OVER never refunds the arm — crash still eats half of
whatever is left unspent, and the spend happens at the throw. Proven:
ssxcheck +5 through the real ollie path (compress → release, not a set
flag), mutation-proven failable (spend stripped → 3 red; restored →
614/614).

- **CLOSED by #10216 — the CPU field dissolves at the line: 5 of 6 riders
  DNF every heat.** Node leg, seed 0, heat 1: the player on the autopilot
  finishes 1st in 67.6 s; all five CPUs are still mid-mountain when the
  #7764 ride-out window closes (240 ticks past the player's line) — they
  finish at s=1099–1471 of 1744 m with 9–12 crashes per heat, and the
  interlude classifies them by progress. Mid-course the field is real
  competition (the desktop leg's place oscillated 3→6 during the ride), but
  at the line it is scenery: a competent player wins in a procession and the
  standings read DNF across the board. The spend law left the field unchanged
  (same 1/6 finishers) — the DNFs are crash-and-pace, not meter economics —
  so the fix is planner/pacing tuning with its own proof, not a one-liner.
  Shipped: the PACE ladder rides up [0.95..0.83] — same spread, same seat
  order, MISS untouched so the field stays error-prone — and ssxcheck's
  #10216 leg pins ≥ 2 CPU finishers per tournament. Measured: seed 0 went
  0→5 finishers, seed 1 1→2, seed 0 heat 2 packs four riders through the
  #7764 window; the autopilot still wins every heat on seed 0 and both
  rotations at the 0.75x slack economy.

### Scout #10101 round 13 (forge slot c, 2026-12-22) — played: the whole
shelf as a player would — found: 2 (one shipped, one queued). Desktop
1280×720 ran the full arc: attract, select, warmup, the three-heat
tournament to the MOUNTAIN CHAMPION card, SHOWOFF cleared against the house
(10256 vs 8000, bronze + XP, PIPE DREAM opened), FREERIDE to the line
(UNTRACKED opened); phone legs on 390×844 (FULL pad and STICK arm) and
844×390 (both arms), plus the pause trick book. Zero page errors on every
leg. Ruled out by play, same families rounds 9–12 already retired: the
driver's flip/wipeout/boost misses are probe artifacts (lip timing, no wall
in reach, low meter); the rider stats are real (per-rider top/spin/tuck
multipliers plus career XP that grows them); the select's "JEFF" twice is
header + card, not a collision; the venue row hiding in RACE is #9023's
design (race has no venue).

**Shipped — the STICK arm's trick verbs were unreachable by touch.** The
chip row carried five chips, but three of them were dead: GRAB/FLIP/INV sat
UNDER the VirtualControls actzone, and a tap on GRAB landed as BST, FLIP as
BST, INV as an ollie (portrait: 3 of 5 buried; landscape: 4 of 5 — BST
too). The trick economy — the game's whole point — was keyboard-only on the
STICK arm, in both orientations, on the pad type the registry itself
documents ("the on-screen row carries JUMP · BST · GRAB · FLIP · INV").
Root cause: #10021 (round 12, same day) moved the row from the 9.5rem band
into the bottom-right lane to clear the stick base — its two NEW chips
(JUMP/BST) sit left of the actzone and were tested and passed, while the
three pre-existing chips slid underneath it. Nothing caught it: padfitcheck's
overlap sweep skips the actzone and its tap arm runs on full pads only, and
ssxmodelcheck's existence leg checked that the chips were present, not that
they were on top. The actzone on the stick arm is a pure duplicate — its
a/b are Space/ShiftLeft, the same codes chips 1–2 carry (#3108 code
identity), and no face or shoulder buttons render on that arm at all.
Fixed: VirtualControls grows a `hideActions` prop (default false — every
other game's pad renders byte-for-byte as before); SSX passes it on the
stick arm only, honoring #8803's own law ("stick mode swaps the VC bar for
the game's own pad"). Verified by hit-test matrix: 5/5 chips win their own
center on the stick arm in both orientations with the actzone/a/b retired
there, while FULL keeps its face-diamond a/b and TILT keeps its actzone +
three-chip row; end to end, a real tap on GRAB mid-air banks INDY AIR (the
pre-fix driver: three attempts, zero tricks). ssxmodelcheck grew a TAPPABLE
leg — on its own TOUCH page, because VirtualControls self-hides on a
trusted keydown (the desktop law) and the keyboard-entered page2 can never
show the actzone; the leg enters by tap, the environment where the law
bites. Proven failable both ways: prop off → the leg goes red with the exact
burial (`KeyX:vc=b KeyZ:vc=a KeyV:vc=a`); prop on → 89/89.

**CLOSED by #10135 — the landscape select clips itself (844×390).** The select column
is 430px of content in a 390px box with `overflow: visible` +
`justify-center`: the CHARACTER SELECT header sits at −40px (off-screen, cut
mid-glyph), the second card row's gates end at 404 (sliced), and the 2P chip
+ hint row sit below the fold — unreachable in both directions, because
overflow visible cannot scroll. Measured by rect probe, not guessed. The
result sheet already wears the cure (#9034: outer `overflow-y-auto` + inner
`min-h-full flex … justify-center` — "centers when it fits, scrolls on a
short phone instead of clipping the headline"); the select never got it. The
cards stay tappable (row 2 is 91% visible), so this is readability on the
pick screen, not reachability — but on the orientation a phone actually
plays in, the screen eats its own header. One wrapper div, one precedent.
**STRUCK — shipped this session (#10135, branch `forge/ssx-landscapeselect`)**:
the #9034 wrapper shape on the select column — outer `overflow-y-auto`, inner
`min-h-full flex flex-col items-center justify-center gap-2` — centers when it
fits and scrolls on a short phone. The rect probe re-measured at ship time:
the column had grown to 511px since this bullet was written (header −60..−45,
2P chip 396..425, hint 437..450 — the climb since round 13 is the career,
venue and seat-teaching lines), and after the cure the header sits at 0..15
at scroll 0 while chip + hint come into view at max scroll (121px); desktop
1280×720 and portrait 390×844 stay centered/fits with no scroll. ssxmodelcheck
grew a page4 leg pinning the law on a 844×390 fine-pointer page, proven
failable both ways (outer back to `justify-center` → the leg red on the exact
burial; restored → 90/90).

### Scout #10021 round 12 (forge slot a, 2026-12-22) — played: the whole
slope again on desktop and both phone arms — found: 1 (the stick arm's
missing verbs). The gap: the STICK pad's chip row carried GRAB/FLIP/INV
only — a stick-mode phone player had no JUMP and no BST: the FULL pad
wears the JUMP/BST/GRAB/INVERT diamond, TILT wears A/B on the VC bar, and
the registry's stick controls row named three verbs while the slope teaches
five. Fixed: the stick row is five chips now — `JUMP · BST · GRAB · FLIP ·
INV`, the registry's codes identical across pad types per the #3108 law —
the row moved to the portrait bottom lane, the registry's STICK controls
row tells the law, and ssxmodelcheck grew proof legs (a 500 ms hold on the
JUMP chip leaves the ground; BST drains the meter into boost). The fix
dragged one chrome collision into daylight: at 734×283 the 5-chip row's
left edge (470) reached the WATCH pill's corridor dock (383–495) —
padfitcheck's `watch: over trick:Space`. Raising the row is blocked by the
trick meter and sub-44 px chips violate the touch-target law, so the pill
docks under the stick column in stick mode only — the same 24 px gap the
base keeps over the lane, left-aligned on --sal like the base — and the
footer's centred mark stays readable between the columns. Played alongside:
the desktop driver banked the rails at +228 (−0.55 line) and +1248/+630
(high line), OVER!! with the name callout doubled 858→3438, boost drained
with the hum, and the tournament ran to heatEnd 1st; zero pageerrors on
every leg of every drive. Ruled out by play, not filed: the driver's
360/540-spin, manual and revert misses were lip-timing artifacts (the
organic AIR/OVER banks prove the trick economy alive), and the rail grind's
tone-only feedback is polish, not a rule gap.

### Scout #9986 round 11 (forge slot a, 2026-12-22) — played: the couch 2P
match as a PLAYED match (round 9 saw the toggle, not the race) — found: 1
(chip OFF→ON on T, seat 2 riding and banking while P1 tucked — the P2 strip
read 198 pts · P2/6 · 65 km/h live, a wall wipeout at 30 km/h → tumble 67 →
clean recovery at the 6 km/h floor with the crash booked, the beds leg live
under the run and both nodes null on pause, the venue row's locked teaser →
earn → ↑↓ ON → the pipe ride in SHOWOFF, and the full solo tournament banked
to MOUNTAIN CHAMPION · GOLD · +100 XP · RANK ROOKIE with MAC/KAELI on the
sheet; zero pageerrors on every leg). The gap: seat 2's key law — W tuck,
A/D steer, S scrub, F jump, G boost, H grab, B invert, Q/E flips — existed
only in the `inp2` comment. The chip names the toggle, the strip names the
seat, the coach card is warmup-only and 2P skips warmup, and the pause
overlay is P1's registry controls: a player who seats P2 and presses Space
has no way to know what seat 2 does. Fixed both moments: the select wears
the left-half law the instant 2P is ON, and P2's half carries a compact key
glass (`data-hud="p2keys"`) under the strip for the whole match — anchored
left+right inside the half so a narrow desktop wraps it to two lines instead
of bleeding past the seam. Solo never meets either surface.

### Scout #7294 round 10 (forge slot e, 2026-12-21, #9896) — played: the whole
tournament shelf again, the basin by wheel, and both phones — found: 0
(attract cold load with the mode chips and the WATCH pill, the eight-seat
select with its stat bars, lock ladder and career row, an organic warmup on
real keys — tuck to 84 km/h, a named INDY banked for +213 at x2, a 286°
flip attempt, a deliberate wall wipeout and its recovery — then the prover's
line booking warmup and heats 1-2 through the standings interludes to the
MOUNTAIN CHAMPION card with the gold medal, the +100 XP and MAC/KAELI
joining the circuit, SHOWOFF to 1851 pts at x4 against TARGET 8000, the
FREERIDE solo ribbon, heat 3 BIG AIR BASIN ridden by wheel for ten airs and
seven banked tricks at zero crashes, and both phone legs on trusted touch:
the FULL pad whole in portrait mid-run (B-FLIP/F-FLIP shoulders, d-pad,
stick, the INVERT/GRAB/BST/JUMP diamond) and in landscape after one trusted
tap — the #7760 touch-mount law; zero pageerrors on every leg of every
drive.)

Found 0 player-visible bullets this round; nothing filed, nothing invented.
Ruled out by play or probe, not filed (prose, not bullets): the white shard
under the rider in the grab frame is the board's own base tipped to the
chase cam in the INDY pose — gone the tick it lands; the landscape pad
reading empty is the #7760 family again — the pad band mounts on touch
landing, one trusted tap in landscape puts every node back, and the empty
probe was taken on the select screen; the keyboard-only portrait start
carries no pad by the same law; the select's ArrowUp/Down venue toggle is a
no-op while the secret spines are locked (#9023's lock law, not a dead key);
the FREERIDE chip's counting-up timer is the declared "no clock against you"
elapsed sheet, not a countdown; the JALFERN.COM watermark crossing two
select cards in landscape is the chrome-over-chrome family round 9 ruled
out; the day glade's sparse shelf dressing is the declared Look page's dial
and rung 7's art-pass turf, not a missing rule. The trick economy, the
standings book, the career bank, the venue rotation and both phone pads all
read whole at pace. Prior round stands: 2026-12-22T02:45Z (#9860, slot d)
found 1.

### Scout #7294 round 9 (forge slot d, 2026-12-22, #9860) — played: the whole
shelf of a tournament and both phones
(attract + mode chips, the eight-seat select with the lock ladder and the
couch-2P toggle, an organic warmup on real keys with a named INDY grab and a
flip attempt, a deliberate wall wipeout and its recovery, a tuck leg to 101
km/h, then the prover's certified line through warmup and all three heats —
day ALPINE GLADE, night NEON HEIGHTS, dusk BIG AIR BASIN — to the MOUNTAIN
CHAMPION card, plus both phone legs ridden on trusted touch (390x844 and
844x390: tap-to-start, the DOM-rect card tap, the stick drag, the FULL pad's
d-pad + stick + INVERT/GRAB/BST/JUMP diamond and the B-FLIP/F-FLIP shoulders);
zero pageerrors on every leg. One player-visible bullet; built and shipped the
same session.

- **CLOSED (#9860, forge slot d 2026-12-22): on the day theme the speed
  streaks were mathematically invisible.** The streak field (#911) is additive
  pale-blue points riding the camera, and `speedStreakK` computes their opacity
  at 0.24-0.44 across normal race speeds (86-115 km/h) and 0.8 at the ceiling —
  but additive light ink over the day theme's near-white slope (`#f4f8ff`) and
  bright sky clamps to white at EVERY opacity the law ever computes, so the
  peripheral speed cue the Shape section promises streamed past nothing on the
  brightest mountain set: the scout's 101 km/h frame shows empty frame edges,
  and the arithmetic says every day ride looks the same. Night and dusk read
  because their skies are dark/mid. Fix = `streakInk(theme)` in art.js — the
  trickPreview precedent, a pure table beside the intensity law it dresses:
  day rides a dark steel ink under NormalBlending with a bigger sprite (the
  contrast over white at the law's own opacities); night and dusk keep white
  ink so the sprite's pale glow passes through byte-identical.
  `setCourseVisuals` re-inks the camera-attached material on every theme swap
  (the field rides the camera, never the world, so a heat change is the only
  moment it can go stale). Proof: four new ssxcheck gates (day ink dark +
  non-additive + bigger sprite; night/dusk additive + white; the paint path
  seats the ink inside setCourseVisuals), proven failable by hand (day ink
  flipped to additive → 603/604 red, restored → 604/604); and a browser A/B on
  one ride: day at 108 km/h streams steel specks past the edges where the
  pre-fix frame at 101 km/h showed nothing, the same ride swapped to night
  keeps its additive glow, zero pageerrors.

Ruled out by play, not filed (prose, not a bullet): the airline (#1497) is
alive on the live path — the DOM probe reads "INDY AIR" at y=115 through a
named air, and the scout's first mid-air frame simply caught the 150 ms
opacity ramp before it lit; the landing pop ("INDY AIR +191") and the WALL!
wipeout callout both paint on real keys; the portrait/landscape trick-meter
placements differ by the declared stack laws, and the landscape meter bar's
left end under the transient 4.2 s instructor card is chrome-over-chrome for
four seconds, not a lost read (#9820 family); the portrait WATCH pill over the
instructor card's right edge is the same family; the phone pad chips are not
`<button>` nodes (the scout's first DOM probe shape was wrong — rounds 7/8
pin the pad, and this round's ridden legs show it whole); the warmup's long
solo slope is the declared coach law (#8002 item 5); the interlude clock
counting up from zero while the standings card carries the real heat time is
the round-8 ruling, standing. Prior round stands:
2026-12-22T01:25Z (#9820, slot d) found 1.

### Scout #7294 round 8 (forge slot d, 2026-12-22, #9820) — played: attract
(the mode chips + the WATCH pill), the roster select (eight seats, the lock
ladder, the career row), a desktop heat on real keys with a naive centerline
policy (eight bails over 1723 m of ALPINE GLADE — the wipeout tumbles, the
recovery and the standings interlude all held, zero pageerrors), the same
mountain on the prover's certified line (KeyY: P1, eight tricks chained to
x4, zero bails, 9541 pts — the trick economy and the x-chain score chip read
at pace), a mid-run TAKE over and a hand-back (the #1624 law rides both
directions), and both phone legs on trusted CDP touch (390x844 portrait and
844x390 landscape, FULL pad: tap-to-start, the card tap that rides, the
stick drag through the analog law, the GRAB chip in the air; zero pageerrors
on every leg). One player-visible bullet; built and shipped the same session.

- **CLOSED (#9820, forge slot d 2026-12-22): the wipeout callout named the
  crevasse and called everything else "BAIL!"** The crash event already
  carries the hazard (`what`: gap / rock / tree / wall / bail, plus `miss`
  for the seeded CPU washout the player never eats), and the pop strip names
  ROCK BOUNCE, MANUAL, PIPE AIR and every trick by name — but a tree hit, a
  rock hit and a wall hit all read `BAIL!`, so at 100 km/h a player learning
  the course learned nothing about WHAT bit. The naive desktop leg bailed
  eight times in one heat and never once learned why. Fix = `crashCallout(what)`
  in sim.js — the `trickPreview` precedent: the naming table lives beside the
  sim it mirrors, pure — CREVASS! / TREE! / ROCK! / WALL!, and `BAIL!` kept
  for what is actually a bail (a half-finished trick) or an unknown; the
  crash pop site reads it. Proof: seven new ssxcheck gates (the table against
  the literal set the crash() call sites emit, the bail/unknown fallbacks,
  and a LIVE steer-into-wall crash event naming itself through the table),
  proven failable by hand (tree row broken → 594/595 red, restored → green);
  and a real-keys browser leg: two bails paint WALL! and CREVASS! on the pop
  row at opacity ~1, zero pageerrors.

Ruled out by play, not filed (prose, not a bullet): the eight bails of the
naive desktop policy are the policy's own deadband crossing the obstacle band
(placeObst parks them alternating at |x| 0.28-0.83 — a weave, not a wall: the
prover's line rides the same mountain at zero bails); the phone legs banking
bare `AIR` tricks is the scout's 90 ms chip tap, not the pad — #844's touch
trick economy is pinned by held touches in ssxmodelcheck; the interlude HUD
clock counting up from zero while the standings overlay carries the real heat
time is cosmetic; the WATCHING badge sitting over the HEAT strip's text
during WATCH leaves the strip's sliver reading as the band's edge — chrome
over chrome, not a lost read; the trick-meter label's "FULL ARMS OVER"
suffix is static teaching copy, not a status. Prior round stands:
2026-12-21T14:45Z (#9764, slot e) found 1.

### Scout #7294 round 7 (forge slot e, 2026-12-21, #9764) — played: attract
(the mode chips + the WATCH pill), the roster select (eight seats, the lock
ladder, the secret-venue row), a desktop race on real keys (warmup coach,
countdown, carve grooves, a named TAILGRAB air trick, a wall wipeout and its
recovery, the finish + the standings interlude, heat 2, the pause door),
SHOWOFF to its sheet (TARGET 8000, the gem ladder, HOUSE BEATEN + the medal +
the venue unlock), the FREERIDE ribbon, and both phone legs on trusted CDP
touch (390x844 + 844x390: tap-to-start, the card tap that rides, the stick
drag through the analog law at press 0.39, the FULL pad on the run); zero
pageerrors on every leg. One player-visible bullet; built and shipped the
same session.

- **CLOSED (#9764, forge slot e 2026-12-21): on a portrait phone the FULL
  pad's face diamond sat on the rider.** At 390x844 the chase cam puts the
  rider at 68-78% of the viewport height — inside the #7778 portrait band —
  and the portrait stack kept the d-pad + face-diamond row at the band's TOP,
  so the INVERT/GRAB discs covered the rider's torso and board while riding:
  the pose and the board edge, this game's whole read, sat under the player's
  own trick chips (scout shot pA-stick, pre-fix). Landscape (844x390) pinned
  the diamond at the right edge and was clear; desktop never carried the stack
  at all. Fix = the portrait stack's rows re-order: the d-pad rides the band's
  middle (left column, clear of the rider's centre column) and the stick +
  face diamond share the band's BOTTOM row, under the rider's feet where the
  thumbs rest; merging the stick into the diamond row also shortens the
  natural stack by ~90 px, so the #7778 budget scales it less and the chips
  stay bigger. Verbs, codes, row count and the height budget are untouched;
  landscape and desktop are byte-identical (`stackFull` is portrait-only).
  Proof: the same deterministic drive before and after — the portrait leg on
  trusted touch at 390x844: before, the chip circles shared the rider sprite's
  coordinates; after, the sprite reads fully with the diamond cluster under
  the feet (scout shot pA-stick, post-fix), the stick drag still lands an
  analog press 0.39, and `padfitcheck`'s portraitStackFit plus
  `ssxmodelcheck`'s touch end-to-end stay green.

Ruled out by play, not filed (prose, not a bullet): the dusk SHOWOFF gems
reading as small dots among the ambient motes is the authored tier ladder —
facet, spin and halo in the tier colour (#8544), hue-separated from the
white/pink motes and gated by ssxcheck; the landscape WATCH pill sitting at
the bottom-centre of the corridor is the permanent affordance (#1624);
Escape not leaving a run is the shelf's pause-resume-only law (every
PauseOverlay on the shelf carries resume alone); the "AIR" suffix on a
grab-only trick is the naming law, not a missing name.

### Scout (forge slot b, 2026-12-20, #9364) — played: attract (the mode
picker — one tap from RACE to SHOWOFF), the roster select with its locked
ladder, a desktop race on real keys (warmup into heat 1: organic carve,
ollies, grabs, flips, boost on a full meter), and both phone legs on trusted
CDP touch (390x844 + 844x390: tap-to-start, stick drag through the analog
law, JUMP tap; the #290 touch re-shows the pad); zero pageerrors on every
leg, 22 shots. Two player-visible bullets; both built and shipped the
same session.

- **CLOSED (#9364, forge slot b 2026-12-20): the instructor spoke the
  keyboard's keys to a phone player.** The warmup coach (#8002 item 5) names
  `Z` / `C` / `X` / `SHIFT` and the arrow keys in four of its six lines; on a
  touch device those keys do not exist — the phone shows the stick, the
  GRAB/FLIP/INV chips and the BST button (#894: one FLIP button, the stick
  tilt picks its direction) — so the slope's only tutorial taught verbs the
  player cannot press. Caught live at 844x390 with the pad up: "IN THE AIR:
  … Z FRONT FLIP · C BACK FLIP · X GRAB" over a visible touch trick-pad.
  Fix = the coach's voice knows which hands it teaches: `makeGame` carries
  `opts.touch` (the component passes `TOUCH_PAD`, #844's `?touchpad=1` law
  included), `WARMUP_COACH` gains a `ptext` on every key-named line and
  `coachWarmup` speaks it when the game is touch — the sim keeps the clock
  and the fired book (#8002), the component still only renders the card.
  Proof: a two-leg coach check on trusted legs — the touch leg (390x844,
  `?touchpad=1`) heard "STICK ← → CARVE … STICK ↑ TUCKS FOR SPEED" and
  "METER FULL — BST BOOSTS IT INTO THE HILL …", zero keyboard-worded lines
  (the air line's `when` did not trip inside the check window; its variant
  rides the same one-expression selection as the three that did); the desktop
  leg still heard "← → CARVE … ↑ TUCK FOR SPEED" word for word. Gates:
  588/588 `ssxcheck`, lint trio 0 errors, build green.

- **CLOSED (#9364, forge slot b 2026-12-20): the trick-state chip — the one
  voice that tells a player they are in the air and which trick is
  previewing — was pale cyan with no scrim on the palest surfaces in the
  game.** At 1280x720 device scale 1 (scout shot 13) the "A I R" label at
  chase distance read barely against the horizon band, and the named
  previews (`trickPreview`, e.g. INDY AIR) shared the same ink on the same
  element (`text-cyan-200`, no plate — index.jsx's `h.air` line). Every
  other HUD voice carried a dark plate (SCORE, SPEED, the meter label);
  this one floated over sky and snow alike. Fix = the chip wears the same
  plate language as the rest of the band (`bg-black/60` + `border-cyan-300/30`
  + `rounded`, `inline-block` so the plate hugs the variable-length trick
  name); the ink stays `text-cyan-200` — the high-contrast pairing the other
  plates use. The plate darkens chrome only, so the dusk law (the slope
  brightest, #6911/#8928) is untouched. Proof: the same deterministic drive
  before and after — attract → select → run → charged ollie → mid-air grab —
  logged `INDY AIR` named at `air:true` on both passes; before, the label
  washed into the sky; after, it reads as crisply as the HEAT strip above
  it. Gates: 588/588 `ssxcheck`, lint trio 0 errors, `lint:ssx` 0 errors,
  build green.

Ruled out by play, not filed (prose, not a bullet): the portrait leg's tap
landing on SHOWOFF is the mode picker working as law (one tap, three modes,
the chips touch-operable by design); the 844x390 trick-meter chip sitting
close to the coach card is the #9156 measured-band law holding — the card
rides the band's bottom edge and both stay legible; the rider's smallness at
chase distance is the chase camera law, not a gap.

### Polish fix (forge slot a, 2026-12-20, #9337) — changed: the dusk sparkle
mask, the pad's touch handlers, and a full scout ride of the third rotation
mountain on all three legs. Two bullets shipped the same session, one ride
logged.

- **CLOSED (#9337 item 1, forge slot a 2026-12-20): dusk sparkle aliased into
  rows of white ticks across the piste at chase distance.** The 2026-12-18
  slot e note (scout shot C01): the binary patch gate — `smooth01((cell -
  0.55) / 0.3)` on the 1.7 m × 0.43 m hash cell — minifies into hard white
  dashes, and at dusk the additive white on bright pink snow reads as glyph
  noise against the look page's law, "the slope is the brightest thing on
  screen". Fix = a dusk-only tightening in `sparkleMask`: a wider ramp,
  `(cell - 0.4) / 0.55`, blends neighbouring cells into soft glitter patches
  instead of hard dashes, and the dusk theme coeff sinks 0.8 → 0.55 so what
  is left sits under the snow's own light. Day and night keep their gates
  untouched (#6911 glitter floor, #8928 distance mask); `ssxterraincheck`
  check 7 is day-only law and check 9's existence gate keeps the dusk max
  ≈ 0.55 over the 0.1 floor. Proof: strict same-section A/B (repro breaks at
  `s > 150`, theme swap at s ≈ 151–160; band crops of the same section
  before/after) — the tick rows are gone, the soft glints stay; the BASIN
  dusk venue shot (mid-slope, s ≈ 710) keeps the slope brightest. Gates:
  85/85 `ssxterraincheck`, 588/588 `ssxcheck`.

- **CLOSED (#9337 item 2, forge slot a 2026-12-20): every touch on the
  virtual pad earned a console echo — app-wide, not just SSX.** React
  registers touchstart/touchmove as PASSIVE at the root (the #8854 law,
  measured on the BOMB chip): the 18 `preventDefault` calls in the pad's
  touch handlers were dead calls that each earned an "Unable to
  preventDefault inside passive event listener invocation" echo per touch —
  7 per leg in the 390×844 repro. Fix = drop the dead calls; gesture
  suppression is `touch-action: none` on every surface and the compat-mouse
  dedupe is the #8854 stamp. The `onMouseDown` / `onTouchEnd` calls stay —
  those listeners are not passive and the calls there work. The #9321
  scout's "known passive-listener cosmetic" is silenced everywhere now.
  Proof: trusted CDP touch on both phone legs — 0 echoes (was 7), stick drag
  still analog (press 0.49/0.39 with the knob moving), JUMP hold still puts
  `Space` in keys.

**Scout ride (#9337 item 3): BIG AIR BASIN — the third rotation mountain,
dusk — ridden attract-to-finish on all three legs.** Desktop 1280×720
(Space → Space, then KeyY hands the hill to the prover, #1624), portrait
390×844 and landscape 844×390 (the #1656 one-tap start-and-watch). The DEV
heat lever (`__ssxTest.heat(2)`, the ssxplay precedent) seats BASIN
directly instead of grinding heats 1–2. All three legs: P1 at the line, 15
tricks banked (the #9260 economy lives on BASIN), 0 crashes, 0 prover
drops, 0 echoes, ~63 s a ride; the mid-slope dusk venue shot is the
item-1 evidence.

Ruled out by measurement, not filed (prose, not a bullet): the soft blob in
the first after-band crop was the rider's snow spray, not sparkle — the full
frame showed it riding with the rig; the sky dots in both crops are ambient
motes, present in every theme, before and after alike.

### Scout (forge slot e, 2026-12-20, #9321) — played: attract (live scene, the
mode chips, the WATCH button), the roster select, a manual desktop race on
real keys (warmup into heat 1, then heat 2 — organic line, ollies, grabs,
inverts, flips, the pause door mid-run), and both phone legs on trusted CDP
touch (390x844 + 844x390: tap-to-start, stick drag through the analog law at
press ±1.00, JUMP tap; the #290 touch re-shows the pad the keyboard confirm
hid); zero pageerrors on every leg. One player-visible bullet, built and
shipped the same session. The eight console echoes on the phone legs are the
known passive-listener cosmetic (the DoubleDragon family), not player-visible,
not filed.

- **CLOSED (#9321, forge slot e 2026-12-20): the select screen painted a
  half-cut hood in its corners.** The seam between two shipped laws: #9211
  hides demo rigs inside NEAR_RIDE_M (7 m) on select, #9302 extends the
  edge-clip hide to PLAY only — so a demo rig between 7 m and the frame edge
  whose feet project below the bottom edge painted its hood half-cut at the
  frame corner (shot-caught on the first select visit; probe-caught live at
  y=-1.07 d=13.87 and y=-1.13 d=8.72, tick 192). Fix = the select screen
  wears the same frame law: `menuHide` hides near rigs AND edge-clipped ones
  (`menuHide && (nearRide(m) || edgeClip(m, camera))`); mid-ground riders
  whose feet stay in frame are untouched, so the through-the-glass read
  stands; render-only, the sim and `stateHash` hear zero bytes. Proof: the
  law leg (`ssxplay` leg 2b, also run standalone) samples `screenList` on
  select for a 20-30 s window and fails on any PAINTED clip (feet below the
  edge, in front of the camera, horizontally in frame — behind-camera
  projection garbage paints nothing and is not a clip); proved red by
  reverting the line by hand (9 violations in 30 s, `y=-1.46 d=12.15 x=0.96`
  caught and screenshotted), green post-fix (violations=0, worstY=-0.99,
  mid-ground samples 755, 0 errors).

Ruled out by measurement, not filed (prose, not a bullet — a bullet here
scores as an open gap and phantom-kicks the never-dry stage): round 4's open
half — the player's own rig never clips at the bottom edge even in a tumble
(tumble samples y -0.18..-0.38 at d 13-15 m across two heats and six bails);
every bottom-edge sample in play is a CPU rig (y -0.82..-0.95, d 7.7-18.5),
the family #9302 already hides at y<-1, so the round-4 observation is fully
closed. The wood-grain side rails in every frame are the arcade cabinet's
GameChrome deck (#4463), app-level on every game — not scene geometry. The
2026-12-18 dusk sparkle-aliasing note stands unfiled (no dusk venue rode this
round). The phone JUMP tap read `air=false` at sample time — a landed ollie
and a dead button look identical at one sample; no fix ships on a guess.

### Scout (forge slot a, 2026-12-19, #9260) — played: attract, the ceremony
legs, roster select (the Space-confirm walk), a manual desktop run, Showoff
and Freeride rides, the 390x844 phone cards in both orientations, plus two
instrumented probes (race-start frames around GO, and a 90-second zero-input
Showoff measured to the tick); zero pageerrors on every leg. Two
player-visible bullets — the top one built and shipped the same session.
Also seen, not filed: one late-run frame showed a rig half-clipped at the
bottom edge (`shots` d-landscape-04-run-late) — a CPU at camera range or the
player's own tumble with the chase cam lagging; the #9211 clip is
select-only, and the `nearRiders` play probe settles which in one run.

- **CLOSED (#9260, forge slot a 2026-12-19): Showoff could be cleared with
  zero input.** An untouched rider auto-banked 18,626 pts against the 8,000
  house across a full 90 s — 10 tricks, every one a pure-air landing paid by
  airtime alone (measured twice: a scout-leg coast and a dedicated measure
  run). `evalTrick` pays the air line and the pipe-air bonus with no trick
  behind them, and the default showoff course is the pipes-only BIG AIR
  BASIN, so the mountain fed the house for free and the mode's challenge was
  decorative (rule 13 knew the farm shape and capped only the manual). Fix =
  the house pays for SHOW: in Showoff a pure-air landing — no spin, flip,
  grab, invert or revert behind it — banks nothing, and the gate sits before
  the chain climbs so an idle rider never builds the x4 chain either. Real
  tricks pay exactly as before in every mode; air keeps its full pay in
  race/freeride/warmup, where it is the economy — the #3901 boost law is
  untouched, the meter still eats paid tricks, so OVER is still earned.
  Proof: ssxcheck 579/579 with four new gates (pure-air banks nothing; a
  real trick still pays; air keeps its pay in race; an idle rider cannot
  farm the house), and the margins measured, not assumed — the autopilot
  clears the house at x6.43 (51,447 pts), the pipe venue at x5.82, the slack
  economy at x4.95; the passive line banks 0 on both venues; freeride's
  passive 9,789 is unchanged.
- ~~**OPEN: the gun drop-in misbehaves before the first turn.** In one of
  three zero-input measure runs the rider BAIL!ed at the gun (shot:
  measure-race-m0); a dedicated gun probe ran clean — and instead exposed a
  second anomaly: after the drop-in launch the rider pinned at x = -0.50
  (the left wall edge) at v = 29.3 for ~1.6 s (ticks ~154–249) before
  snapping back to centre.~~ #9288: CLOSED by named unit — instrumented the
  window before theorising (s/x/v/steer/seg.curve per tick, seeds 0–3, plus
  a frame-level pop trace). The BAIL! was the warmup's rock-crash callout
  (deterministic warmEnd crash, tick ~2252) riding across the warmup→race
  hand-off: `popT` counted render FRAMES, so a slow frame pace stretched the
  90-tick hold across the count into the run — the "1-in-3" was frame
  pacing, not the sim. Fixed: startPlay clears the strip, and the hold ticks
  inside doSim (sim ticks at any frame pacing). The "left wall pin" was
  never a pin: x = −0.50 is mid-course, WALL_X is ±1.75, the wall is a
  release valve (clamp, then crash — never sticky), and every freeze window
  sits on curve≈0 segments where zero-steer x-freeze is the correct lateral
  law — bounded, self-recovering, and zero input never reaches the wall.
  Gates: ssxcheck ×5 (source pins + zero-crash launch + wall-never-occupied),
  proven red by breaking both load-bearing lines.

### Scout (forge slot c, 2026-12-19, #9211) — played: attract (live scene, the
mode chips, the WATCH button), select (eight seats, the locked EARN lines, the
career row, COUCH 2P), a full ~95-world-second manual run on real keys (28
tricks landed, two OVER, four crashes), the prover's WATCH run, and the
390x844 phone legs (portrait run, the pad expanded through its own chip —
stick + TILT, FLIP/INV, BST/JUMP — and landscape mid-run); zero pageerrors on
every clean leg. One player-visible bullet, closed and shipped the same
session; the look page above joins with it (Rule 1, #7548):

- **CLOSED (#9211, forge slot c 2026-12-19): the demo riders painted across
  the select roster.** The demo heat keeps riding behind the select cards, and
  a rig crossing the camera's near plane painted its hood at point-blank
  across the locked cards (shot-verified `shots/ssx`-class pair-leg: a
  green-hooded rig spanning the KAEI/NOVA cards and a second rig's hat over
  the help line at 1280x720). Fix = a per-frame clip: on the select screen a
  rig within `NEAR_RIDE_M` (7 m) of the camera is hidden for that frame —
  render-only, the sim and `stateHash` hear zero bytes; attract keeps its
  riders by design (the scene is the showcase there). Proof: the probe's
  `nearRiders` hook counts rigs inside the radius at the sampled tick (it
  reads non-zero while the clip fires), and the post-fix sample at the caught
  tick (`nearRiders: 1`) shows no point-blank sprite in frame — the mid-ground
  riders still show through the translucent card glass by design, every EARN
  line legible; `ssxcheck` + `ssxplay` green. Pair-leg:
  `docs/shots/ssx/select-clip-before.png` → `select-clip-after.png`.

Ruled out by measurement, not filed (prose, not a bullet — a bullet here
scores as an open gap and phantom-kicks the never-dry stage): select's first
"12 fps" read was shared-box CPU contention — settled re-measures put no
screen apart (attract 32/15/25, select 22/29/24, run 28/19/17 at
+2/+6/+10 s); the phone leg's six console errors came from this scout's own
mis-tap path (a blind tap landing on the SHOWOFF chip, then a locked card) —
the clean tap path logs zero, and the refuse path logs zero with the refuse
sfx banking.

### Scout (forge slot a, 2026-12-19, #9156) — played: attract (live scene,
the 1 RACE / 2 SHOWOFF / 3 FREERIDE chips, the WATCH button), the character
select (eight cards, stat bars, the locked EARN lines, the career row, the
COUCH 2P chip; ←/→ rider · ↑/↓ venue · T 2P · Space confirm · Esc back), the
warmup slope on real keys (one mistimed jump, then a landed trick 189 ×2 with
the trick-name pop live), the watch path through the attract WATCH button, and
the 390×844 phone legs (tap-to-select rides; the full pad in run) — zero page
errors on every leg. Two player-visible bullets; the top one closed and
shipped the same session:

- **CLOSED (#9156, forge slot a 2026-12-19): the trick name painted through
  the instructor.** The pop row lives IN the top band (the band holds the
  chips, the pop and the AIR row), but the instructor card carried a painted
  slot — 15% on desktop and portrait, 11rem only in compact+roomy. Measured
  pre-fix: band bottom 126.5px at 1280×720 vs the card's 108px; 143px vs
  126.6px at 390×844 — the card sat ON the pop row on both, so the trick name
  painted through the INSTRUCTOR card exactly during the warmup the game
  teaches tricks with (shot-verified: "…AIR +189" through the card). The fix
  is measured, not painted: a ResizeObserver on the band carries its live
  bottom edge and the card rides 8px under it on every geometry (render-only,
  sim untouched; the #8543 compact law and the tallPhone cap stand).
  Post-fix measured: card top 134.5px @720p and 151px @844 — band bottom + 8
  on both, and the pop/`land`-coach pair fires on the same sim tick, so with
  the card under the band the two can never share pixels. ssxcheck's #8543
  pin rewritten to the measured law (571/571).
- **CLOSED (#9170, forge slot a 2026-12-19): the watch-exit gate mismatch —
  owner named, and the real defect on that path was elsewhere.** The shot-
  verified frame read as bleed, but re-examined it is a CONSISTENT attract
  screen: the OVER!! line is the attract card's own designed aPop echo (its
  gate is OVER!!-specific on purpose — the card carries the ride's headline
  trick in the pop row's type), the hint line lives only in MESSAGES (the
  play HUD has none), and no HUD tile is in the frame. The gates never
  desync: React `screen` owns the HUD wrapper's opacity AND the attract
  card's mount, and over → attract is held 900 ms on BOTH the key and
  pointer paths, so the 300 ms crossfade can never meet the chips — dense
  transition sampling shows zero frames with chips over a lit HUD. The real
  defect on the watch-exit path: the labeled WATCH affordance never reached
  watch — the #1656 tap (Space, then Y ~180 ms) assumes a single-screen
  boot, and SSX's Space lands on select, where the old branch dropped KeyY;
  and a watch armed on warmup died silently at the warmup → race chain
  (startPlay's unconditional reset). Fix: the select branch arms the prover
  on the watch key and confirms in the same beat, startPlay consumes the arm
  once (a session starts cold, a ride seats watched), and the warmup → race
  chain — this session's hand-off — keeps the prover seated. Proven:
  ssxcheck 575/575 with four #9170 pins each shown to FAIL when broken;
  browser leg 12/12 (tap seats the watcher on the warmup line, the chain
  keeps him, the fresh session after over → attract starts cold, zero
  chips-over-HUD frames).

### Scout (forge slot d, 2026-12-19) — played: attract (live scene, the
1 RACE / 2 SHOWOFF / 3 FREERIDE chips), the character select (six cards, the
locked EARN lines, Esc-back to attract), the warmup slope on real keys (92
tricks · 120,542 pts · 2 hazard crashes, meter pegged 100, chain cap 3, P1 —
then the WARMUP COMPLETE sheet and the instructor card), tournament heat 1
against the field (place P3→P6 as the pack passed; hazard crashes named rock /
tree / crevasse; the bail law proven — a mid-rotation landing is a bail), the
trick naming live ("OVER!! INDY AIR +1488"), the 390×844 phone leg (tap-to-
start, the card tap rides — mode=race phase=run — and the select's career
line), and the ONLINE lobby probe (?net=host: HOST A RACE, a room code to
copy, cap 4, the CPU seats and the share-code line — no title chip by design)
— zero page errors on every leg. Four player-visible
bullets; the top one closed and shipped the same session:

- **CLOSED (#9002, forge slot d 2026-12-19): the career had no reward loop.**
  The original's World Circuit was the mode players spent most of their time
  in (SSX (2000), EA Canada): a three-heat set paid a MEDAL (gold P1 / silver
  P2 / bronze P3), medals paid EXPERIENCE that grew the rider's stats, and the
  experience walked a rank ladder from NEWBIE to MASTER — Showoff medals scaled
  off the course targets. Here every run ended at zero but the three earned
  riders: no medal language on any sheet, nothing that grew between runs, no
  standing to read. The fix is the same loop on our books, pure and guarded
  like the rest of progress.js: `medalFor` (race: the tournament place pays
  gold/silver/bronze, P4+ pays nothing; showoff: the house bank pays x1 bronze
  / x5 silver / x10 gold — a cleared house always pays at least bronze),
  `xpFor` (race place points x10 — the 10/7/5/3/2/1 table rule 6 already pays;
  showoff score/100), `rankFor` over the original's ten names (NEWBIE→MASTER
  at the RANK_XP marks), `bankCareer` (a repeat never takes a medal back). The
  result sheet speaks the pay — "GOLD MEDAL · +100 XP · RANK SENSEI" plus the
  gold/silver/bronze tally and runs banked — and the select wears the standing
  (`data-career-line`). Warmup and freeride bank nothing, so they win nothing —
  the same law the unlock ladder lives by. The book persists per device
  (`ssx.career.v1`, guarded — a corrupted book is a fresh career yet). Proven
  in the browser the same session: a SHOWOFF ride banked 39,772 pts and the
  sheet paid BRONZE MEDAL · +398 XP · RANK SENSEI over the tally line; a seeded
  book reloaded as RANK VETERAN · GOLD 1 · SILVER 2 · BRONZE 3 on the select,
  and a corrupted book fell back to a fresh career.
  `ssxcheck` +18 gates (506/506): every law pure, the bank monotone, the
  persistence round-trip, and the two render pins (the sheet speaks the pay,
  the select wears the standing).
- **CLOSED (#9022, forge slot a 2026-12-19): the couch seat shipped.** SSX
  (2000) ran two players split-screen on one couch; this rebuild now does too —
  a COUCH 2P chip on the select (fine-pointer screens only; the select is
  offline by construction, so it never meets a lobby) plus the T hotkey. P1
  keeps the right keyboard half, P2 rides the left; the screen splits into two
  vertical halves with independent chase cameras. Per the lane's multiplayer
  law the chip is hidden on coarse pointers — a phone has no second driver —
  and the online lobby is untouched (2P never engages when `net.active`).
  ssxcheck +30 gates (541/541): seat 2 rides `inp2` and books in parallel
  columns while every solo pin stays byte-identical. See "Couch 2P" below.
- **CLOSED (#9023, forge slot a 2026-12-19): the secret venues shipped.** The
  original hid Pipe Dream (Showoff-only) and Untracked (freeride-only) behind
  play; this rebuild hides two earned spines past the rotation — PIPE DREAM
  (night; four halfpipe sections; crystals on measured flight corridors) opens
  on one Showoff win, UNTRACKED (dusk; dense trees, nothing built) on one
  finished freeride. The race never sees them (`tournament()` still wraps at
  six), the select wears a venue row (↑↓ on a keyboard, a tap on a phone, a
  `???` teaser while locked), and the book persists (`ssx.venues.v1`,
  guarded). Both spines pass the full mountain audit — `ssxmountaincheck` now
  covers all eight courses — and both laws are proven by autopilot rides (the
  house beaten on PIPE DREAM with 4/4 crystals brushed; the UNTRACKED freeride
  banked). `ssxcheck` +30 gates (571/571). See "Secret Venues" above.
- **CLOSED (#9024, forge slot e 2026-12-19): the roster was six where the
  cabinet wore eight.** The original's select offered eight riders (four at
  the start, four earned with World Circuit gold); this select earned six
  (JEFF/RIFF/TYRONE ride, MAC/SIG/KAELI by the books). The light build
  shipped exactly as the bullet scoped it — ROSTER +2 (NOVA, VEX),
  RIDER_COLORS +2, the unlock LAWS +2 — with the last two seats gated on the
  house's own medal tiers: a silver house (5x the target) opens NOVA, a gold
  house (10x) opens VEX, so the medals #9002 taught the house to pay now open
  riders too. Seats are append-only: the saved unlock book holds indices, so
  the first six never move. The select is a 4+4 desktop ladder / 3+3+2 phone
  grid. ssxcheck +5 gates (511/511). See "The rider select" Stage 4 above.

Ruled out by play, not filed: the heat-1 crash loop (12 crashes by s=184) was
the scout driver's own key-release bug — the flip key was never released, so
the bot bailed every airtime; a Node repro of the intended policy shows five
incidental hazard crashes in 100 sim-seconds (rock/tree/gap/bail) — the sim is
healthy. The wall-bail leg (an edge held 12 s at v=23.5) never bit — one leg
proves the wall law neither way, and the bail law is proven at the rotation
landing above. The phone leg's mid-run return to select was the session's own
HMR remount (the same remount reset the desktop heats to attract) — a
driver-side artifact; tap-to-start and the card tap rode clean before it. The
trick book's promise is kept in substance: pause shows the controls list that
names every trick the sim scores (inspected, not played — no gap written).

### Scout (forge slot e, 2026-12-19) — played: attract, the character select
(including a locked-card refusal), the warmup line and its WARMUP COMPLETE
sheet, a FULL three-heat tournament on real keys + WATCH to MOUNTAIN CHAMPION
(30 standings points · 15 tricks · 0 bails), SHOWOFF cleared (51445 against
the house 8000), a FREERIDE leg, the night and dusk themes mid-run, and the
390×844 + 844×390 phone legs on the real touch path (tap-to-start, the card
tap rides, pad + d-pad + stick live) — zero page errors on every leg. The
written list was spent and the picker answered SCOUT SSX; one player-visible
bullet, closed and shipped the same session:

- **CLOSED (#8922, forge slot e 2026-12-19): the play HUD's chrome read in
  one theme and vanished in the other.** The right-column chips (SPEED,
  place, clock) carried no text colour at all — they inherited the page
  default (black) over `bg-black/45` glass, which only read by accident:
  /45 composites to a mid-grey over day snow, but over the NIGHT mountain
  (PIPE WORKS is night; odd-seed tournaments ride it as heat 3) the same
  glass composites to near-black — a pinned crop of the chip column reads
  mean luma 13.9 with no pixel above ~60 but the dim border, so the racer
  rides night blind to speed, place and clock. The trick-meter caption was
  the mirror image: light cyan text with no glass over white day snow,
  ~2:1 (day crop min 157 / max 218 — no separation). The fix brings the
  play HUD into the house chrome language the select cards and result
  sheets already speak — `bg-black/60` glass with explicit light text on
  every chip and the caption. Proof: pinned night chip crops before/after
  (`docs/shots/ssx/hud-night-before/after.png`: bright text pixels 0 → 296,
  max luma 65 → 250) and day caption crops (`hud-day-caption-before/after.png`:
  separation 61 → 164 luma), plus three `ssxcheck` source gates (chip glass
  /60-or-darker, every chip sets its own light text colour, the caption
  rides glass) — prove-red by hand: one reverted text class → 487/488.

Ruled out by play, not filed: the phone pad showing no #894 stick is the
pad-type default (#3129 chrome audit — `full` hides the stick, the canvas
drag carries the analog steer and the PAD chip cycles types); the locked-card
refusal is the tease (#8002); the dusk sparkle aliasing stays the noted art
wrinkle of the 2026-12-18 slot e round; two FLIP pad buttons sharing one
label is a wording wrinkle, not a mechanic. Prior scouts stand:
2026-12-18T22:10Z (slot a) found 3 (2 shipped, 1 closed #8815);
2026-12-18T22:02Z (slot e) found 1 (#8785 shipped); 2026-12-18T11:54Z
(slot b) found 2 (#8650 shipped, #8647 gpu3090); 2026-12-18T10:47Z (slot a)
found 1 (#8639 shipped).

### Scout (forge slot a, 2026-12-18, second session) — played: a full desktop
FREERIDE run on real keys (24 tricks · 2 bails · 23975 pts to the line), the
phone portrait 390×844 + landscape 844×390 legs with a mid-run touch probe,
and a two-run browser proof of the memory book (a scoring run, then a
zero-point run on the same device). Three player-visible bullets — two closed
and shipped this session, one open:

- **CLOSED (#7294, forge slot a 2026-12-18): the freeride end sheet had no
  run time and no memory.** The sim books `r.finishT` at the line and the RUN
  BANKED card dropped it — `FREERIDE DONE — N pts · N tricks · N bails` — and
  nothing persisted, so the practice ride's whole purpose (beat yourself on the
  seed-0 mountain) reset every visit. The fix: the sheet names the ride time
  (`· M:SS.cc`, the #8650 law for the solo mode), a freeride book in
  `progress.js` keeps the best ride (pure `beatBest` law — only banked MORE
  points take the book, a tie keeps the incumbent, a zero ride never writes;
  guarded localStorage, a corrupted book is simply no best yet), and the card
  renders the standing best line plus a NEW MOUNTAIN BEST banner. `ssxcheck`
  proves the sheet time, the law, the round-trip and both renders.
- **CLOSED (#7294, forge slot a 2026-12-18): leaving a freeride run to the
  attract screen threw every frame.** The attract reset (`g = makeGame('race')`,
  from Oct 15) swapped the field from freeride's ONE rig to six with no visual
  rebuild, so after any freeride run the attract scene rendered a single rider
  and the console filled with `reading 'position'` errors — the two-run proof
  caught it (53 pageerrors before the fix, 0 after). The reset now rebuilds the
  visuals with the new field, mirroring the `toAttract` test hook; `ssxcheck`
  pins the rebuild.
- **CLOSED (#8815, forge slot a 2026-12-18): kicker lips were hard to spot at
  chase distance.** All six courses carry kickers (3.8–5.7 per km) but at the
  chase cam the lips read as flat terrain until the rider is on them. The fix
  is a lip tell: a hard-edged stroke painted on the five rows BEFORE each
  crest (gap lips are kickers, so crevasses get it free), in the #7846
  pipe-coping "edge = built launch feature" grammar — colour only, `featureLift`
  and `terrainY` never see it. Each theme's target was measured on a pinned
  chase shot, not guessed: the render curve is FLAT over day-snow albedo (node
  173 and node 250 both display ≈200 luma; a black-albedo control displays
  ≈126), so day mixes to a node-110 packed-shadow crease across a
  `LIP_FEATHER = 1.0`-wide fold (the width, not a tight skirt, is what keeps
  the #638 fences' 0.2 grid under 42 luma: worst step 37.9); night snow is
  dark so the bright coping reads at 0.45; dusk snow is bright pink and its
  coping cannot read there, so dusk takes the same packed-shadow grammar in
  its own purple at 0.85. Proven by pinned day/night/dusk chase shots (the
  band reads 24–40 luma on screen) plus `ssxterraincheck`, `ssxmountaincheck`
  and `ssxcheck`.

Ruled out by play, not filed: the pad invisible on the phone legs was the #290
law (the first keyboard input hides the pad) — a mid-run touch probe shows the
pad live on the real touch path; the dim trick-meter label and the faint
`OVER!!` echo over the footer are chrome wrinkles, not mechanics. Prior scouts
stand: 2026-12-18T22:02Z (slot e) found 1 (#8785 shipped); 2026-12-18T11:54Z
(slot b) found 2 (#8650 shipped, #8647 claimed by gpu3090); 2026-12-18T10:47Z
(slot a) found 1 (#8639 shipped).

### Scout (forge slot e, 2026-12-18) — played session: attract, the warmup, a
tournament run to the interludes, SHOWOFF + FREERIDE legs on real keys, the
390x844 + 844x390 phone legs, all six mountains photographed (both seed
trios); the written list was spent and the picker answered SCOUT SSX:

- **CLOSED (#8785, forge slot e 2026-12-18): SHOWOFF pins the GO! banner to
  mid-screen for the whole run.** The countdown/GO banner fades on
  `phase === 'run' && heatT < 45`, but `sim.js` never advances `heatT` in
  SHOWOFF (its clock is `showoffLeft`), so the fade branch never ran there:
  the 8xl GO! sat over the crystal lane — the mode's lure — for all 90
  seconds (scout shot at 35 s in, SCORE 20202, banner lit). The fade is now
  paint-local: the count->run tick is stamped and the banner fades on that
  delta, so every mode obeys the same law; `ssxplay` leg 8 reads the banner
  60 ticks past GO and was proved red by hand against the old heatT-keyed
  condition (opacity 1) before the fix landed.
Ruled out by play, not filed: the tricks counter this scout's probe read as
0 mid-run was the probe's own field name (the probe wrapper keys it
`tricks`), the end sheet's "10 tricks" was the truth; the phone pad IS
present at 390x844 (a `button`-only probe missed the div pad); and a
tournament leg that fell to the attract card mid-run was a vite HMR page
reset under a parallel checkout move — four clean repros, incl. a 100 ms
dense trace of the whole warmup->warmEnd->chain window, kept
play/warmup/run -> play/warmup/warmEnd -> play/race/count intact.

Noted, not filed: at dusk chase distance the snow-sparkle layers alias into
a row of white ticks across the piste mid-slope (scout shot C01) — reads as
glyph noise at 1x; a later art pass may want the sparkle mask tightened.

### Scout (forge slot b, 2026-12-18) — played session: a full 3-heat
TOURNAMENT end to end — warmup, three heats, three interludes, the end sheet,
the unlock grants — with the WATCH prover (Y) on the player seat, desktop
1280×720. The flow itself read clean: 60 fps, zero pageerrors, the end sheet's
each-heat row read back P1 · P1 · P1 against the final standings
[30,19,15,11,5,4], and the grants (MAC · KAELI) landed. The written list was
spent and the picker answered SCOUT SSX; one player-visible bullet closed,
one filed and yielded:

- **CLOSED (#8650, forge slot b 2026-12-18): no finish time anywhere.** The
  sim books `r.finishT` at the line for every rider (finishCheck) and no
  screen ever read it back — the interlude said `YOU FINISHED P1 · +10 PTS`
  and the end sheet carried places and points, while the race's own number sat
  in the book. The fix mirrors the `heatPlaces` book with a player-only
  `g.heatTimes` (same booking site, same `??=` backfill shape), names the
  time in the interlude (`YOU FINISHED P1 · +10 PTS · 0:41.2`) and adds a
  `HEAT TIMES` line under the end sheet's each-heat row, a dash per heat the
  player never crossed. No placement, point or classification law changes
  (#7764's book untouched); `ssxcheck` proves the book per heat, the
  player-only field and both renders.

The same session filed #8647 — the interlude table showed the field at zero
for its first four seconds: standings bank at the line or at `classifyField`'s
window close (tick 241, #7764), but the interlude re-renders on every
standings change, so after any win the field sat at `0` under a banked +10
until the snap, the one-rider sweep #7764's own comment forbids. The fix is
display-only (project the ride-out by distance, the classifyField order, so
the table reads as a race from tick 1 and locks to the same numbers at 241);
gpu3090 claimed it a minute after filing — newest claim wins, slot b stood
aside, and the diagnosis lives in the issue, not in this gap list: a claimed
bullet is owned work, and the picker must not see it.

### Scout (forge slot a, 2026-12-18) — played session: attract, a full desktop
FREERIDE run (84 s to the line, 15435 pts · 20 tricks · 7 bails) and phone
portrait 390×844 + landscape 844×390 legs with the pad live — the first scout
of FREERIDE (#7990), which no lane had played; the written list was spent and
the picker answered SCOUT SSX:

- **CLOSED (#8639, forge slot a 2026-12-18): the character select was a
  one-way door on a phone — no touch cancel.** Desktop browses with ← → and
  escapes with Esc, but a phone's card tap IS browse + ride (#8046), so the
  pick committed the run and the screen carried no other control: verified on
  a 390×844 touch leg, the select DOM held exactly the six rider cards and
  background taps did nothing — a player who tapped the wrong mode chip, or
  changed their mind about the rider, was committed to a ride they could not
  decline, the only exit finishing it. The fix is a BACK chip in the screen's
  own tile language (black glass, cyan border, mono), on every platform,
  wired to the same law as Esc (back to the title, sim untouched), and the
  hint line now teaches the tap law on touch instead of quoting keys the
  phone does not have. Proven on both legs — phone tap-back, desktop Esc and
  desktop click-back all land on the title; `ssxcheck` and `ssxplay` green.

### Scout #8607 (QA studio, 2026-12-18) — played session: attract, SHOWOFF
leg on the dusk basin driven through the crystal corridor, DOM probes of the
air tag, phone portrait/landscape legs with the pad forced on —
critique on #8607, top gap taken:

- **CLOSED (#8607, QA studio 2026-12-18): the crystal chain's halos did not
  read at race distance.** ~70–80 m out the gems were faint tinted dots
  indistinguishable from the snow-sparkle field, so the ×2/×3/×5 ladder
  (the whole Showoff lure, per SSX (2000): "whenever you see colored snow
  crystals floating in the air…") presented as bank decoration until the
  rider stood on the gem. Cause: an `AdditiveBlending` halo at opacity 0.55
  adds light to already-lit snow — no contrast, and the sparkle field
  out-weighed it. The fix blends the outer halo NORMAL at 0.7 (the tier hue
  now tints the snow behind the gem — colour contrast survives a bright
  backdrop) with a small additive core (0.9, tight scale) keeping the
  close-range "a crystal is light" punch. Spin, bob, the spent-pop fade and
  every sim law untouched; `ssxcheck` reads the gems headless (node gates
  never see the sprites) and stays green. Before/after of the same approach
  view: `docs/shots/ssx/before-approach.png`, `after-approach.png`. The
  mid-air `AIR ×N` tag and the landing pop's tier colour were probed live
  and read well — the lure in, not the pay out, is what this pass fixed.
  Scout notes (not fixed here, no player-visible evidence to fix against):
  `?touchpad=1` shows the trick pad but not `VirtualControls` (the move pad
  is gated on real `TOUCH`, so phones are fine; the harness view misreports
  the phone — one-word gate, own PR); `__ssxTest.heat()` keeps warmup's
  solo field, so the contact read is not photographable through the shipped
  hooks.

### Scout #7294 round 3 (forge slot c, 2026-12-17) — played session: attract,
desktop race leg (warmup + instructor lines + an air trick), SHOWOFF leg
(TARGET 8000 on the dusk basin), phone portrait 390×844 and landscape
844×390 legs with the pad live, against SSX (2000, EA Canada) and the
docs/ART.md bar

- **The race field ghosts — riders pass through each other, no contact at
  all.** The original is boardercross: the rider "must not only maintain a
  racing line on the course, you must also push, shove, and otherwise
  intimidate any racer that gets in your way", and "contact is part of the
  competition, so a well-timed shove can disrupt a rival's run" (SSX (2000)
  previews; the genre Rechtschaffner invented). `sim.js` steps every rider
  independently and nothing ever compares two riders — six phantoms on one
  mountain: at the start line and in every catch-up they overlap and slide
  through each other, so a race has no traffic, no bump, no shove. **CLOSED
  by #8455**: `contactPass(g)` runs after the per-rider step in `step()` —
  overlapping boards with closing speed over `contactClose` (both grounded,
  neither in the `hitT` cooldown) push apart laterally inside the piste
  walls, the catching-up rider keeps `contactDrag` of its speed into the
  bump, and a `contact` read sprays and thunks. The gun's stagger is grace
  (`contactGrace`): no bumps in the first 1.5 s of the run. Airborne riders
  pass over the pack; tumbled riders are cones; nobody ever crashes from a
  shove — contact is competition, not failure. Solo modes carry one rider,
  so the pass is a no-op there. `ssxcheck` gates it (11 gates,
  mutant-proved: the live-loop call commented → the two `step()` gates red,
  restored → 449/449), and the autopilot champion sweep (seeds 0–3) still
  wins every seed with the pack riding physical.
- **CLOSED (#8544, forge slot a 2026-12-17): SHOWOFF has its snowflake
  multipliers.** The original's Showoff put colored snow crystals in the air
  ("whenever you see colored snowflakes floating in the air, pull a trick
  before hitting them to times your score by 2, 3 or 5!" — SSX (2000)
  walkthrough), and that multiplier layer is what made a Showoff run a chain,
  not a grind. The dusk basin now carries eight authored gems on the three-tier
  ladder — x2 ice-cyan low, x3 dusk-violet mid, x5 house-gold high — as
  faceted spinning diamonds with a soft halo in the tier colour. Brush one
  airborne and the tier banks into the trick bank (`AIR ×2` rides the air
  label); the gem spends in a shard pop, the screen flashes the tier colour,
  and the landing pays tier × flat with a `×N` tag on the callout in the tier
  colour. A crash eats the banked gem — the multiplier rides a trick that
  must land. `ssxcheck` gates the bank, the pay, the crash rule, the preview
  tag, the autopilot's natural brush and the whole art pass (468/468).
- **CLOSED (#8543, scout round 3, forge slot c 2026-12-17; shipped
  f74c8b3 / PR #8585):** the instructor card covered the course banner and
  the SCORE + mode chips. At 844×390 the coach card is wider than the
  corridor between the HUD corners and paints over
  `WARMUP · CLASSIC SIDE · <COURSE>`, the SCORE chip and the mode chip at
  once — mid-run the player reads the lesson and loses the clock-side
  furniture (seen on the warmup leg, landscape). Portrait clears it (the
  card sits under the banner stack). The compact card now anchors under the
  whole top stack (11rem, roomy floor 340px so toolbar-short arms keep the
  old slot where the WATCH pill rides into the band); `padfitcheck`'s #8543
  leg polls the visible card and asserts it clears every chip.

### Scout #7294 round 2 (forge slot d, 2026-12-16) — played session: attract,
desktop legs (race, air trick, showoff, finish interlude), phone portrait
(stand, play, pad) + phone landscape leg, against SSX (2000, EA Canada) and
the docs/ART.md bar

- **There is no FREERIDE — no way to practise or explore a mountain.** The
  original offered three ways onto a course: race it, enter the trick
  competition, or "practising or exploring courses in freeride mode" (SSX
  (2000), manual p. 21). This ride offers two: RACE (the three-heat
  tournament) and SHOWOFF (90 s against the house bank). A player who wants
  to learn a line, try a trick chain or just ride has no mode that is not a
  scored event — every run is either the tournament or a clock. Top gap of
  this scout: filed #7990 (lane d's build yielded back mid-session; freeride
  re-derives from #7990's handoff comment). **CLOSED by #7990**: FREERIDE is
  the third title mode (key 3) — one rider, no field, no standings, no clock
  against you; tricks keep scoring and the finish line ends the run with the
  sheet (score · tricks · bails). The HUD ribbon reads FREERIDE, the end
  screen drops the standings table and the "best finish" place, and `ssxcheck`
  gates it (one rider, the line banks the sheet and zero standings points, no
  classified event, clock honest).
- **No rider select — the player is locked to one rider.** The original's
  character select offered eight riders (four at the start, four earned with
  World Circuit gold medals) across three classes (Freestyle / BX / Alpine),
  each with own statistics and boarding style. Here the six seats are CPU
  pace caps only and the player's rider is fixed: no choice, no statistics,
  no class, no unlocks. **CLOSED by #8002 item 4**: the character select
  ships — six riders, three classes, statistics that ride (#8155), and the
  unlock ladder earns riders by play (#8160); see "The rider select" above.
- **No warmup — the first run starts untaught.** The original opened on a
  Warmup stage where an instructor rider walked the controls before the
  circuit. Here a new player drops straight into heat 1/3; the trick book
  lives behind pause and the title's controls list is the only onboarding.
  **CLOSED by #8002 item 5**: the first race of a session now opens on the
  warmup slope — the heat-1 course cut short at a practice line — solo, no
  clock against you, nothing banked. The instructor's lines fire on the
  state they teach (carve → tuck, first air → spins/flips/grab, first
  landing → the clean-landing law, full meter → boost/OVER, manual, the
  practice line) on an INSTRUCTOR card, and the line itself closes with a
  WARMUP COMPLETE sheet (tricks · bails · score); heat 1 chains off the
  end. Later rides in the session go straight to the line, and online
  keeps the lobby's flow. `ssxcheck` gates it (solo boot, the slope is the
  race course cut short, the rank law reads WARMUP, the 150-tick beat,
  nothing banked, the race itself untouched).
- **Phone landscape: the trick meter bar runs across the rider's corridor.**
  At 844×390 the chase cam puts the rider low-centre, exactly where the
  DOM trick-meter bar and its `TRICK METER · FULL ARMS OVER` caption sit
  bottom-centre — the bar cuts through the rider and the field around them
  all run. Portrait clears it (#7778 moved the meter above the pad band);
  landscape keeps the meter at bottom-centre over the action. **CLOSED by
  #8002**: the trick meter leaves the rider's corridor in short landscape
  (#8031).

### Scout (forge slot a, 2026-12-16) — played session: attract, full desktop
tournament, showoff leg, phone portrait + landscape legs, against SSX (2000)
and the docs/ART.md bar

- **The tournament summary counts only the last heat.** The end screen's
  `tricks banked: N · bails: N · best finish PN` line reads as the tournament
  tally, but `loadHeat` rebuilds every rider per heat (`tricksLanded`/`crashes`
  reset to 0) and the summary reads the player's LAST-heat counters. Verified
  in play: bank INDY AIR +181 in heat 1, win the tournament — the summary still
  prints `tricks banked: 0 · bails: 0`. And `best finish` reads `p.place` at
  the end (the final heat's place), not the best place across the heats — the
  EACH HEAT row right below it (#7588) can show `P3 · P1` while the line above
  claims a different single number. The standings table is right; this one line
  contradicts it. **CLOSED by #7989**: the sim keeps tournament books (`totTricks`,
  `totCrashes`, `heatPlaces`) that `loadHeat` and `endHeatEnd` bank as each
  heat's riders are rebuilt (or the tournament ends), so the summary now reads
  the whole tournament's tricks and bails plus `best finish` = the best place
  across `heatPlaces` — the number the EACH HEAT row already showed. `ssxcheck`
  gates the banking (books survive the rebuild, every heat banks a place
  finished or DNF, showoff totals are the session books).
- **The rank chip reads `P0/6` during the countdown.** `place: 0` until the
  sim computes live places, and the rAF loop overwrites the static `P1/6`
  markup on the first frame — for the ~3 s countdown the HUD shows a place that
  does not exist (both desktop and phone legs). **CLOSED by #8002**: the rank
  chip never reads a place that does not exist (#8007).
- **SHOWOFF is barely advertised.** The pulsing attract prompt is `PRESS ANY
  KEY OR TAP`, which always starts RACE; `PRESS 2 FOR SHOWOFF` lives only as
  one rotating attract message, so most players never see mode 2 exist. The
  original SSX gave Tricky mode equal billing in its mode select. **CLOSED by
  #8002 item 2**: the mode-select chip row rides the attract card on every
  screen — desktop billing for SHOWOFF/FREERIDE (#8057) — and the title
  card's mode chips put both modes on a phone (#8046).

Verified working, dropped: the sparkle dots above the horizon are the #685
sun-glitter layer (art, not an artifact); `Digit2` on attract does start
showoff (discoverability, not function); grab latches on HOLD in air
(`INDY AIR` +179 confirmed — the earlier "grabs never latch" reading was a
10 ms tap driver artifact); the heat clock sweeps correctly in-run.

### Scout (forge slot a, 2026-12-15) — played session: attract, full desktop
tournament, showoff, phone portrait + landscape legs, against SSX (2000) and
the docs/ART.md bar

- **The field never finishes — rivals score zero for the whole tournament.** At
  the player's finish the nearest rival is 7–12 s short of the line (worst
  120 s) and the ride-out window is four seconds, so `finishCheck` — the only
  scoring path — banks nobody but the player (and MAC, once, in one heat of
  three): a full tournament ended `[30,7,0,0,0,0]` and the #7588 interlude
  rendered `P2 MAC 0 … P6 KAELI 0`. Five of six riders were decoration, the
  `THE FIELD TOOK IT` loss line unreachable, and the rule-6 10/7/5/3/2/1 table
  a sweep of one rider. **CLOSED by #7764**: at the window close
  `classifyField` ranks the unfinished by progress — the way a race classifies
  DNFs — after the finishers and banks `PLACE_PTS` in that order; a 90-tick
  classified pause lets the overlay breathe with the real numbers and
  `finishCheck` locks classified riders against a late double-book. The same
  tournament now ends `[30,21,13,9,6,5]`: every rider holds points, the orders
  differ heat to heat, and a clean player still champions (30/30). Eight
  ssxcheck gates.
- **Phone portrait: the pad cluster sat on the rider and the action corridor.**
  The generic `VirtualControls` (registry `padType 'full'` hides SSX's own
  stick/trick row by design) put the d-pad and the GRAB/JUMP/BST/INVERT column
  across the middle of the slope — the rider between them, the trick meter under
  the cluster — so a portrait phone played the run behind glass: at 390×844 the
  stack band was 379 px tall (45 % of the viewport). Landscape clears it.
  **CLOSED by #7778**: the portrait stack obeys a height budget
  (`VPAD_STACK_HEIGHT_BUDGET = 0.33` in `padFit.js`, the same `padFitScale`
  shape as the landscape leg in #3986, gated on `data-portrait="stack"`), the
  rows collapse toward the bar bottom inside one scaled wrapper, and on a tall
  touch phone SSX relocates the trick meter above the pad band. The same
  arrangement (#3939) is kept; at 390×844 the visible band is 279 px and the
  rider, the corridor and the meter stay clear. `padfitcheck`'s
  `portraitStackFit` arm proves the footprint and the meter-on-top in chromium
  and webkit.

### Scout #7294 (forge slot e, 2026-12-15) — played session: attract, desktop
run legs, phone-size legs, against SSX (2000) and the docs/ART.md bar

- **A heat ends in silence: no standings anywhere.** The four-second interlude
  between heats (`heatEnd`, "the rest of the field rides out while the
  standings breathe") renders no overlay at all, and the final screen collapses
  the tournament to one line (`MOUNTAIN CHAMPION — 10 standings points · best
  finish P1`); the 10/7/5/3/2/1 table rule 6 promises is shown per heat or at
  the end nowhere. A player finishes a race never seeing where the field
  placed. **CLOSED by #7588**: the interlude now renders a live standings
  overlay (per-rider colors, cumulative points, `NEXT HEAT LOADING…` /
  `THE FIELD RIDES OUT — TOURNEY DECIDES`), and the final screen carries the
  full FINAL STANDINGS table plus an EACH HEAT row of per-heat places. Places
  are banked at the line in `finishCheck` (`g.heatPlaces`), pinned by two
  ssxcheck gates; offline only — online keeps the #1039 FRIENDS PODIUM.
- **The boost meter is an unlabeled grey pill.** The bottom-centre bar is the
  only place the trick meter lives; at rest it is a bare grey pill with no
  label anywhere near it, and the only text (`OVER!!`) appears at 100. A new
  player cannot tell what fills or what it is for until the meter first fills.
  **CLOSED by #7588**: the bar carries a `TRICK METER · FULL ARMS OVER`
  caption as a flow child above it, and on compact landscape the caption
  clears the centered trick row (`bottom-20` vs `bottom-24`), so the label is
  never hidden behind the pad.
- **The race clock never timed the heat** — WRONG, not missing: `fmtTime` read
  its input as ticks while the HUD fed seconds, so the clock swept integer
  seconds through the hundredths field (`0:00.59 → 0:01.00`) and never rolled a
  minute on any heat. **CLOSED by #7580**: `fmtTime` now takes seconds and
  reads `m:ss.hh` (rule 14), nine ssxcheck gates, mutation-proved by hand.

- **DISCLAIMER** (design, #3901): manuals are a player verb by choice — the
  planner predates #547's scrub and never emits ↓, so the rival field and the
  attract reel never ride one. The original's demo shows buttered rollers;
  giving the hot attract line a manual is QA-lane polish when the field grows
  ground verbs, not a weakness this title scores on.

- **CLOSED by #980**: Board decals reach every rider and the boot weld is solved, not posed
  (#615/#620; #883: `weldBoots` in `art.js` pins each boot's underside to
  the deck-top surface every frame after the pose blend — roll-space corner
  scan, shallow press window, tumble exempt — and `ssxmodelcheck` gates the
  weld in all eleven non-tumble hero poses; mutant: disable `weldBoots` →
  11 FAIL). Named-grab hands are now solved too (#967: `solveGrabHand` +
  `REACH_ARM` in `art.js` — after the weld the reach arm FABRIK-solves onto
  the nose-edge band with a capped shoulder-drop, rebased from the posed
  shoulder each frame; grab/nose 0.18→0.04, Flat 0.44→0.14, Indy 0.45→0.18;
  `ssxmodelcheck` gates the band, mutant: disable `solveGrabHand` → 3 FAIL).
  Method now reaches too (#971: `flexBoneInRoll` in `art.js` adds a capped
  SPINE SIDE-FLEX — spine+chest swing toward the band before the drop, so the
  back-cross shoulder closes the last span and FABRIK lands Method 0.34→0.05;
  `ssxmodelcheck` gates it, mutant: disable the side-flex block → Method red
  ~0.34 while Indy/Flat stay green). Salis — the mirrored cross, last residual
  at ~0.41 — was never a reach problem: `solveGrabHand`'s final quaternion block
  fed roll-space points straight into the bone parent's `worldToLocal`, and 100+ m
  down the mountain those fold directions collapse to parallel, freezing any
  correction that lives in the elbow (which is the mirror cross's whole span).
  Converting roll→world before the parent transforms lands Salis 0.41→0.13 and
  tightens Indy/Method too; `ssxmodelcheck` gates the Salis band contact,
  mutant: pre-#980 conversion → Salis red ~0.41 while the others stay green.
- Crash obstacles + day glade are primitive placeholders, not shelf models
  — **CLOSED by #975**: `gladeDefs`/`sceneryPlan` are now the single source for
  the glade and the obstacle trees/rocks; `buildScenery` derives its `ph`
  primitives straight from the plan (id/position/scale parity, tagged by plan
  index), and `attachShelf`/`swapPlaceholders` walk *descendants* — the old
  children-only scan never matched the nested scenery group, so every primitive
  silently double-drew under its GLB. The swap is per-model: a placeholder
  survives exactly when its own shelf GLB failed to load. TIMBER's treeD rose
  0.52→0.58 so the forest stays ~1.9x denser than the glades (#911 law).
  `__ssxTest.shelf()` reports live ph/glade/model counts; `ssxcheck` +3 and
  `ssxmodelcheck` +3 prove ph→0 and the glade (18 big trees) lands as GLBs.
- The pack's contact shadow is a fake blob ellipse, not real shadow casting —
  **CLOSED by #986**: the `DirectionalLight` sun is now a real shadow caster —
  a 32 m ortho shadow box (1024 texels, 512 on `?lite`) that rides with the
  leader every frame, so one tight pass covers the pack wherever they are on the
  500 m mountain; riders, rails, scenery and shelf props cast, the snow and
  props receive, and the sky (`BackSide`) plus the terrain itself never cast.
  The dark `CircleGeometry` blob and its `shC`/`shO` theme fields are gone — the
  mid-air readability the blob faked (#548) is now cast geometry in every theme.
  `__ssxTest.shadowInfo()` reports the live rig (map enabled, caster/receiver
  counts, follow distance, per-theme sun/hemi tint) and `ssxmodelcheck` gates
  it; mutants: drop `shadowMap.enabled` (or `sun.castShadow`) → caster check red;
  pin `sun.target` at the origin → follow check red once the pack rides out.

The touch front-flip is NOT a gap — #894 shipped the tilt-committed FRONT flip
and one FLIP button, and `ssxmodelcheck` gates the button set, the tilt
directions and the stick+FLIP touch end-to-end (the stale bullet that used to
sit here re-kicked free lanes onto closed work, #945). The browser-drive gate is
closed too: `ssxplay` (this PR) drives a real heat on real keys only.

## Lateral sign and the tuck/scrub (#547)

`+x` in the sim is the rider's RIGHT, and `slopePos` is the one place that
turns that convention into world coordinates: the chase-cam looks along
`d = (sin θ, cos θ)`, so screen-right is `d × up = (−cos θ, sin θ)`. The
original basis used `(+cos θ, −sin θ)` — a mirror — which made ArrowRight
(and the gamepad stick, which correctly synthesises ArrowRight) carve to the
left on screen. The shared input layer is innocent: `gamepadMap.stickDirections`
maps stick-left → ArrowLeft faithfully; the bug lived at the render boundary.
ssxcheck now pins the basis ("+x is screen-right") and the end-to-end steer
sign (steer +1 pushes the world offset right), so any future mirror flips RED.

Tuck and scrub are the original SSX stick verbs: ↑ aero-tucks (lower stance,
`CFG.tuckAcc` m/s² extra downhill pull), ↓ edge-check scrubs (`CFG.scrubDrag`,
proportional speed bite). Steering stays live through both — and through the
crouch-charge (ssxcheck pins it). The rider pose drops to `legs.scale.y 0.66`
while tucked. `__ssxTest.probe().p` carries `tuck`/`scrub` for QA. A scrub
held into a *paid* landing is also the manual's entry — rule 13 (#3901); the
probe carries `manual`/`manualT` beside them.

## ONLINE (#845) — friends race a tournament over the internet

`?net=host` opens a room (4-letter code, up to 4 humans); friends join with
`?net=join&room=CODE`. CPU riders fill the rest of the six-rider field, the host
starts everyone on one seed, and the other racers ride as **live ghosts**. There is
**no lockstep** — riders don't collide, so each browser runs the mountain locally and
exchanges data instead of sharing a sim:

- **Transport** — the shared `src/utils/lobby.js` client (#1039) over the reusable
  `src/utils/room.js` room layer (#845, `relay/core.js` + `worker.js`/`server.mjs`,
  generalised from 2P to up to 4 via an explicit `?cap=` and a `roster` presence
  broadcast on every join/leave). The waiting-room UI is the shared
  `<Lobby>` (`src/components/Lobby.jsx`) — same code/QR/seats/hints everywhere.
- **Ghosts** — each racer broadcasts a quantised pose snapshot (`net.js`
  `encodeState`, ~150 B, far under the relay's 512 B cap) every other tick; peers
  apply it onto a stand-in rider id (`applyGhost`) so `poseRider` draws them on the
  shared course. `seatIds` maps live seats to rider ids (you = rider 0, other humans
  = ids 1..N, CPUs fill the field).
- **Standings + podium** — finish is reported per heat (`fin`) and the relay forwards
  it to EVERY member, so each box holds the same finish table and runs the same pure
  reducer `computeStandings(seats, heats, COURSE_COUNT)` → an identical friends'
  podium with no authority and no lockstep. Points are the original's `PLACE_PTS`.

URL params: `?net=host`, `?net=join&room=CODE`, `?relay=wss://host` (default
`wss://retrogames.jalfern.workers.dev` — until the 4-seat worker is redeployed,
online pairs against the local test relay). Single-player is untouched: the online
layer is additive and gated on `net.active` (ssxcheck still 213/213).

Verify: `npm run roomcheck` (Node — relay N-cap + roster, room.js roster deltas,
snapshot budget/round-trip, seat map, standings reducer; `--mutate` proves it can
fail), `npm run lobbycheck` (shared join flow across ssx/blob-battle/gauntlet),
`npm run ssxdrill` (two headless Chromes vs the local relay — needs
`npm run dev`: host code, guest join, host-start, same seed, live ghosts, finish
exchange lights standings on both).

## WATCH key (#1624)

Press **Y** mid-race (or tap ▶ WATCH): `planner.decide(g, rider0)` — the cold
witness line ssxcheck proves winnable — takes the human seat at real speed,
count lights through the flag of heat 3. Any steer key, stick push, canvas
drag or pad button takes over and your held keys keep working. The watcher is
the same autopilot as the CPU field and the attract, minus the attract's hot
tricks — ssxcheck's #1624 gate rides five seeded tournaments on it alone.
Browser leg in `npm run watchcheck` — needs `npm run dev`.

## Drift field + feathered piste edge (#6363 — art pass)

`surfaceInfo` layers a slow sine drift field over the lump noise: asymmetric
troughs (pulled toward the theme shadow, blue excess halved so the day
near-white guard keeps ~4 luma of headroom) and slight crests, so the piste
keeps low-frequency luma variation that survives light clipping instead of
clipping to a featureless white void at chase distance. The piste band no
longer ends in a hard 50/50 edge: past |x| = 0.86 a `sin²` feather blends
toward `T.edge`, peaking ~0.55 near |x| ≈ 1.10 and gone by 1.35 — the ramp
starts late on purpose, because course 2 is dusk and the express-trough lane
check (lane luma < side − 10 **and** lane blue ≥ red) needs the lane to stay
blue-pushed; a ramp reaching x = 0.90 flips lane b−r to −1.2 and fails
`ssxterraincheck`. Render-only: no `terrainY`, `SURF_TILE`, UV or `SASTRUGI`
change. Pinned by ssxterraincheck (85), ssxcheck (363), ssxmountaincheck (266).

## The crowd roars (#7825 — polish round 4)

The stands were visual-only: `crowdHype` drove the hops as the line came up,
but the grandstands were silent. Now the crowd is audible. A throttled murmur
bed (short lowpass bursts re-triggered every 10 ticks, the #780 idiom) swells
with `crowdHype(p.s, standS)` — the same smoothstep that drives the hops —
and past half hype a brighter voice partial joins. Event roars layer through
`crowdRoar(who, dur, vol, delay)`: big air and OVER tricks get a cheer scaled
by the trick's points, a bail gets a soft "ooh" (yours and rivals', gated by
that rider's distance to the stands), and the finish/win stacks a full roar
over the fanfare. All synthesis goes through `audioController.playFilteredNoise`
(repo law: no assets); the sim is untouched — render/audio only, so ssxcheck
and the whole scoring ladder are unaffected. Everything is gated out until
`attachShelf` records `standS` (and while `standS` is undefined the hype reads
zero anyway).

## Couch 2P (#9022) — two seats on one keyboard

The original's split-screen couch seat, rebuilt inside the existing solo sim
rather than as a second engine. Every 2P branch is gated on `g.twoP` (sim) or
the `twoP` state (shell), so the solo path stays byte-identical — ssxcheck's
solo pins are the proof, and they never moved.

**The sim.** `step(g, inp, inp2)` — seat 2 steps through `inp2`, the same
input-field shape as seat 1, only when `g.twoP && g.riders[1] && !finished`;
the CPU loop skips every `isP` seat, so P2 is never double-stepped by the
planner. `makeGame(mode, seed, riderId, { twoP, p2RiderId })` sets
`twoP = !!opts.twoP && mode !== 'warmup'` (2P practices via freeride — the
shell skips warmup in 2P, the sim refuses it anyway). P2's stats auto-pick the
next roster seat: `ROSTER[(riderId + 1) % ROSTER.length].stats` — the second
driver gets a different rider without a second select screen. The seat law
moved with the rider count: the name is `isP ? (i === 1 ? 'P2' : 'YOU') :
NAMES[i]`; a race heat ends only when ALL `isP` riders have finished (P1 can
cross the line while P2 is still riding — a finished seat coasts); freeride
banks by seat index; showoff wins if EITHER seat reaches the house target;
`stateHash` appends `|2P` and nothing else; `rankLabel(g, seat = 0)` reads any
seat's place. Crash/finish FX route by seat: `seat0 = e.who === 0 || e.who ===
undefined` (solo events keep their voice), `mine = seat0 || (g.twoP && e.who
=== 1)` gates sound + world FX, popups stay seat 0.

**The screen.** Vertical split (P1 left, P2 right): a second
`THREE.PerspectiveCamera` + `camera2` state, rendered through
`setScissorTest(true)` with per-half `setViewport`/`setScissor` (THREE's
viewport takes CSS pixels — the resize handler stores `viewW`/`viewH` and
keeps `camera2.aspect` at `(width/2)/height`). Each seat gets its own chase
cam (`camPos2`/`camFresh2`, reset on world rebuild); the sky dome centers on
the midpoint of both cam positions so the horizon is continuous across the
seam, and the sun meshes look at that midpoint. The HUD splits with it: the
shared top band (heat/pop/air), the trick meter and P1's speed column move
into P1's half (`left-1/4`/`left-3`), the countdown banner duplicates per half
(`count` + `count2`, the writer mirrors text + opacity), and seat 2 gets a
compact strip — score · rank · speed chips in the same black/60 glass, P2
labelled in fuchsia so the seat is named at a glance — written from
`g.riders[1]` only while `g.twoP`. The over-sheet speaks both seats per mode
(race: final place + each heat; freeride: tricks/bails/points; showoff: score
vs the house).

**Simplification, stated honestly:** seat 2 skips the decorative FX — no speed
streaks, no trick-name popups, no coach card. The sim books every one of those
for seat 2 (the over-sheet reads them); only the render layer drops them, so the
second driver's book is complete and the first driver's frame keeps its full
flourish. **The air-trick trail ribbon is the exception (#10366, scout round
18).** It used to be dropped for seat 2 too, but one shared ribbon sampled
rider 0 only and was built/culled against camera 1 alone, so seat 2's tricks
drew nothing AND camera 1's airborne ribbon smeared across seat 2's viewport as
a pale near-lens band. Seat 2 now owns a ribbon — its own sim state, its own
chase-cam width basis, and a proximity cull against every live camera — so each
seat draws its own trick line and neither viewport ever sees the other's.

**The toggle.** A COUCH 2P chip on the select screen (`data-toggle-2p`, fine
pointer only) and the T hotkey in the select branch. The chip owns Space/Enter
while focused — the game's key handler returns early for keys aimed at it, so
Tab-to-chip + Space toggles WITHOUT also firing the ride hotkey; scoped to the
chip alone, because on play the shell's chrome pills must never steal a jump
and the cards keep the screen's standing law (Space rides, focused or not).
Online is untouched by construction: select is unreachable when `net.active`,
`makeGame` passes `twoP: twoPRef.current && !net.active`, and the `exposeGame`
DEV hooks stay solo-shaped — ssxcheck (Node) is the 2P proof surface.

**Teaching the seat (#9986 scout round 11).** The left-half law lived only
in the `inp2` comment — the chip named the toggle, the strip named the seat,
and the coach card is warmup-only (2P skips warmup), so a seated P2 had no
way to learn W/A/S/D + F/G/H/B/Q/E. Two surfaces now teach it, both in the
screen's own idiom: the select wears a fuchsia line under the chip the
instant 2P is ON (`P2 RIDES THE LEFT KEY HALF · A/D STEER · W TUCK · S SCRUB
· F JUMP · G BST · H GRAB · B INVERT · Q/E FLIP`), and P2's half carries a
compact key glass (`data-hud="p2keys"`) under the strip for the whole match
— anchored left+right inside the right half, so a narrow desktop wraps it
to two lines instead of bleeding past the seam. Solo never meets either
surface: `twoP` is fine-pointer-gated by construction.

**Gates.** ssxcheck +30 (541/541): `inp2` actually moves seat 2 and nothing
in seat 0, the parallel books (score/rank/place per seat), the all-isP-finished
heat law, the per-seat bank/win laws, `rankLabel(g, 1)`, and the solo pins
byte-identical before and after.

**Art pass — result-sheet ceremony (#9034 fix #2).** The sheet was a text
block over a bare valley and the earned-rider card landed on the 3D rider's
head; the original's result moment was a podium presentation. Now the sheet
wears a ceremony stage: the crowned rider's bust (fix #1's portrait) on a
code-drawn plinth reading name + mode, the earned medal on its own stand
beside the plinth, the dimmed+blurred valley as backdrop. The sheet mounts
OUTSIDE the route root at `z-50`: the root is `fixed` (a stacking context),
so anything inside it painted under the shell's fixed JALFERN.COM footer at
any inner z — as a sibling it beats the footer, PauseOverlay's modal law.
`min-h-full` centers when it fits and scrolls on a short phone. DEV lever
`window.__ssxTest.resultPreview()` fabricates the sheet so the browser leg
can photograph the podium; shots: `career-sheet-showoff.png` (before) →
`career-sheet-ceremony-after.png` (after).

## Signal gates before the chute mouths (#10328 — polish pass)

The express chute mouth had no approach read of its own: the packed-snow
trough lane reads only once you are inside it, and from the chase camera the
mouth is a bare terrain cut — at speed the one decision a chute asks (commit
to the express line or hold the main line) arrived exactly when you commit.
The crevasse mouths got their wand line in the #10318 round; the chutes got
the same treatment this round. `CHUTE_CUE` / `chuteCuePlan` /
`buildChuteCues` in art.js stand a pair of signal-gate poles 14 m before
every chute mouth (`s = ch.i0 * DS - 14`) at `x = ch.x ± (ch.w + 0.45)` —
just outside the fast lane, so the cue is additive and nothing stands on the
race line. Dark-slate Lambert body (0x2a3550) with a self-lit amber tip
(MeshBasicMaterial 0xffc84a) so the pair pops against day snow and night
venues alike; h = 2.2 puts the tips above the rider's sightline at approach
distance. A pair is skipped when its stand point falls before s = 40 (run-in
too short to matter) or inside any crevasse span ± 2 (#889 — the same law
the gap wands obey). Render-only: no physics, no sim change, never
LITE-gated (#8544). Pinned by two new ssxterraincheck gates — "signal gates
stand before every chute mouth" (10/10, paired, symmetric about ch.x) and
"no chute gate stands in a crevasse span (#889)" — and mutation-proved:
bumping `CHUTE_CUE.ahead` to 15 flips the first gate to 0/10. Proof frames
(seed=2, ALPINE GLADE, non-lite): `docs/shots/ssx/chute-cue-approach.png`
(two amber tips flanking the line 44 m out) and
`docs/shots/ssx/chute-cue-entry.png` (the gates flanking the mouth at 4.5 m,
outside the carved line).

## The wide-scatter probe (#12189 item 4 — QA, 2026-12-28)

The mini-critique saw broad soft spray grains litter the whole slope ~2 s
after GO and after a DEV `place()` ground-snap, then vanish — "does a
genuine GO burst fan this wide? If yes, cap the fan; if no, leave it."

**Probe (lane gpu3090, 2026-12-28):** real-play captures through the window
(attract → pick → race → GO, shots at +0.3/+1/+2/+4/+7 s race time) plus a
`place(420, 16)` ground-snap leg, each frame with a spray-field readout from
the new `__ssxTest.spray()` DEV hook (alive grain count, world box, grains
within 3 m of the board).

**Result: the spray field is EMPTY (`alive: 0`) through the whole window and
the whole post-place run.** The one burst it caught was the crevasse crash
fan at s≈497 — 18 grains in a 5×4 m box around the board, exactly the
designed localized impact (#791 territory). There is no GO burst at all:
the `go` event only plays audio (index.jsx), the count phase freezes the
sim, and every putSpray site is localized. Verdict: **leave it** — the
scatter is not the spray system. What the critique likely saw is the
sun-gated snow-sparkle surface overlay (mask-gated per theme, sun factor
from the live sun vector, `SPARKLE_PULSE` two-layer twinkle) lighting up in
the sunlit flat bowl near the start — the same blobs are absent down-slope
where the surface is in shade. The sparkle-overlay "fix" already tried
under item 4's sibling probe was reverted; this probe says the base
behaviour is correct surface art, not a bug to cap.

`__ssxTest.spray()` stays as the standing proof hook: any future "is that
spray?" question is one readout away.
