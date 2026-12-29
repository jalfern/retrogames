# BIG LOOP — #7421, slice 1 "the rush and the loop"

## Look page (#7548 Rule 1 — written before the art code, followed by it)

- **What the player should remember seeing:** a giant trussed ring — the Big
  Loop — hanging over a ribbon of track that rushes at you, and the moment it
  fills the sky, the world rolls over your head.
- **Technique:** 320×224 pixel canvas, RETRO bar. Megastructure, not poster:
  chunky strokes (≥2 px) for the ring, banded sky with high haze. The ring is
  drawn as structure — rims, truss spokes, cable stays, running lights — never
  a gradient blob.
- **Palette and light:** Ring One is high dusk — indigo zenith to burnt-orange
  horizon over an umber-violet void. The light source is the RING itself: its
  cyan-white inner rim and chasing lights are the only neon in the frame.
  Carriers: tie amber (`accent`), hull silver, scarf crimson. Not "night,
  navy, stars" — seven games already have that; this game's light comes from
  its structure, not its sky.
- **The one thing that gets real care:** THE RING — truss spokes, cable stays
  down to the ribbon, running lights chasing the inner rim, growing until it
  fills the sky as you enter the loop.
- **The ribbon carries you (#12363):** the track is the whole strafe field and
  then some — at any strafe the bike rides the bed, its edge lights beyond the
  x limit, the void only beside it. A rider never reads as fallen off the
  track, because he never is.
- **The rider's pose set (#7564):** DART's body carries the state — cruise
  grips, bank tiers reach with the inner arm, fire braces with a two-frame
  muzzle flash, the hurt flinch throws the arms up, the loop dive tucks low,
  and death throws DART off the cycle to tumble away. Discrete frames, stepped
  not slid (PRINCE bar, #7548 rule 2); the cycle's fins step with the bank.
- **THE LONG's enrage (#7711):** the phase change is announced, never silent.
  At the crossing below 40% hp: the `THE LONG ENRAGES` banner, a hot halo
  bursts from the head — two stepped rings, serpent-red `#ff2d2d` outside horn
  gold `#ffe066`, expanding and fading across 18 ticks — over the persistent
  recolor (crimson head, red eyes, red health bar), and the cabinet's voice is
  the boss horn torn downward (sawtooth dive 220→55 Hz under a noise growl)
  with a rumble to match. Space Harrier's bosses break phase with a hard
  audiovisual beat; this is that beat.
- **What it must not look like:** LEAN MACHINE — its striped sunset over a
  neon grid is that game's backdrop; BIG LOOP has no slit sun and no floor
  grid, the ribbon is a track, not a plane. CRATER HOP — dark navy ground with
  small pixel figures; BIG LOOP's frame is dominated by one giant structure,
  not open ground.
- **Ours:** DART, the Big Loop line, RING ONE "THE RUSH", THE LONG — invented
  here. Space Harrier (Sega, 1985) is the feel-and-depth bar, never a model
  sheet.

Space Harrier (Sega, 1985) rebuilt to the RETRO bar: a pseudo-3D rail rush at
320×224, everything drawn and voiced in code. Rider **DART** rides the Big Loop
line through **RING ONE "THE RUSH"** — and the engine already carries RING
TWO and RING THREE, so the shipped game is the whole line, win proven.

## The five signatures

1. **The pseudo-3D rush** — the camera is carried forward automatically along
   the rail (`scale = FOCAL/depth`); the world rushes at you. No turning, no
   jumping — only strafe and shoot.
2. **8-way strafe, shoot where you face** — the rider banks into the input;
   lateral/vertical intent tilts the shot. `STEER = { ax: 11, ay: 8, damp: 0.82 }`
   gives a full-field sweep in ~29 ticks (~0.5 s): arcade-fast, dodgeable.
3. **The big loop-the-loop** — mid-zone the rail enters a giant vertical loop:
   the camera rolls a FULL 2π (eased at the apex for the weightless beat), the
   ground sweeps over your head, controls stay track-relative.
4. **THE LONG closes every ring** — a ring-serpent whose body is literally a
   train of loops, each segment the head's position at an earlier tick (a pure
   function — no history, no RNG). Each ring flies its own path and cadence
   (#7599): ONE wanders a Lissajous with a 5-shot fan every 150 and a 12-shot
   radial burst every 260; TWO sweeps wide and flat, fans thin 3-shot volleys
   every 110 over 10-shot bursts every 240; THREE dives deep with slow lateral
   drift, dropping 2-shot pincer fans every 190 and the widest 16-shot burst
   every 240. Enrage at <40% hp (×0.62 cadence), announced at the crossing —
   banner, halo burst, torn-horn roar (#7711). Head hp 60/90/120 by ring.
5. **The look** — the look page above: three zone palettes (dusk / night /
   fire dawn), banded sky with haze, THE RING ahead on the rail, the track
   ribbon over the void, chunky scaled sprites.

## Our own, not a copy

SPURS (fast homing drones), HULKS (armored weavers, 3-shot fans), SPREAD ORBS
(12 s of 3-way fire — the gift, not a target), SKYRINGS (+500 to fly through),
pillars, THE LONG — and the **zone foes** (#7593): **WISPs** (RING TWO: lights
that hold their lane and bob on the global tick, one fast aimed shot every 120
ticks in range) and **ANVILs** (RING THREE: anchored bombardment platforms, hp
6, dropping slow spd-15 shells that alternate a ±2.2 pincer pair and a single
centre shot by global-tick parity). Attract demo IS the planner's full flight,
loop included.

## The laws (all provable — `npm run bigloopcheck`, 145/145)

- **Committed fire.** Every enemy shot is a straight line committed at launch
  (`fireAimed`) — the check watches each bullet's velocity tick after tick:
  it may never change. Movement is always the dodge.
- **Pure attacks.** Every attack is a function of (tick, position). No
  `Math.random`, no clock in `sim.js`/`planner.js` — the check scans the source.
- **Seeded layout.** The spawn table salts from the seed (`SEED_SALT = 7919`,
  BlueBlur precedent): `reset(seed)` + the same pads replays exactly, a
  different seed flies a different rail. Layout is seeded; attacks never are.
- **The zone hop keeps your run.** Score, lives, the seed and the global tick
  (`st.t`, which drives the weave phases) survive into the next ring.
- **The damage law.** A static rider dies to committed fire (seed 0's first
  spur lands at tick 387); respawn is clean: origin, 96 ticks invulnerable,
  world cleared — and death strips any spread still burning.
- **The orb's gift.** Fly through a spread orb: 720 ticks (12 s) of 3-way fire
  — wings at exactly ±2.2 u/s, the 14-shot cap holds, the volley still leaves
  from one point — and the gun closes back to a single shot at expiry. The orb
  gives no score, bullets pass through it, and the zone hop carries the gift
  across. (`SPREAD_TICKS`/`SPREAD_VX`, #7474 item 3.)
- **Winnability.** The planner (`planner.js` — glide-sim lane search, boss
  predictive aim) wins the whole game headless on seeds 0/7/9: three full
  2π loops, three THE LONG kills, `won` — with the zone foes in the rail
  (#7593 re-proved it).
- **Zone-specific cast (#7593).** RING ONE's event table is slice-1 history,
  pinned event for event (`spur@160 spur@319 orb@418 …`); each ring past ONE
  fields its own foe — RING TWO WISPs (bob `y0 + sin(t·0.06 + phase)·2.6`,
  pure, one committed aimed shot every 120 ticks in range, x held at x0),
  RING THREE ANVILs (anchored high, hp 6, slow spd-15 committed shells
  alternating pincer / centre). Kind presence per zone is pinned across
  seeds 0/7/9/42; both mutants (`the wisp holds still`, `the anvil's shells
  run hot`) die.
- **The bed law (#12340 gap 1).** `bedFor` is pure: attract rides the title
  bed, each ring has its own (three distinct melodies, zone clamped), THE LONG
  gets the boss bed, and the fall / the continue ask / the over screen drop to
  silence — the bed answering on respawn is the promise the run goes on. All
  six beds are pinned well-formed in the MUSIC table (equal-length voices,
  MIDI notes, kick/hat only); three mutants die.
- **The ribbon carries the rider (#12363).** The ribbon is drawn wider than the
  strafe field (`RIBBON_HW` 14.5 against ±12), because DART's screen-space
  offset out-runs the world's parallax at a committed strafe; the check
  re-derives the containment from the sim's own constants and pins it at every
  (x, y) of the field, the ribbon stays wider than the field, and the mutant
  that narrows it back dies. The strafe bounds are byte-identical — the draw
  changed, not the rule.

## Files

- `sim.js` — the pure sim. `makeRun(zoneIdx, seed)` / `tickBigLoop(st, input)`
  / `stateHash(st)`. Input `{x, y, shoot}` in −1..1.
- `planner.js` — the autopilot brain; also the attract demo. Pure, deterministic.
- `art.js` — palettes + all drawing (`drawWorld`, `drawTitle`).
- `sounds.js` — twelve synthesized voices through `audioController`.
- `music.js` — the bed seam: `bedFor({screen, phase, zone})` picks the track
  (#12340 gap 1); the beds themselves live in `AudioController`'s MUSIC table.
- `attract.js` — attract messages.
- `index.jsx` — the shell: accumulator loop, keys (arrows + Space/X/Z),
  VirtualControls, PauseOverlay, `exposeGame` (id `big-loop`, snapshot/restore),
  `__bigloopTest` DEV hooks, top score in `arcade.bigloop.top`.

## Controls

Arrows strafe · Space / X / Z fire · any key or tap starts · `?` pauses.
Pad: d-pad + FIRE.

## Honest gaps

- **CLOSED (#7599)** Zone-middle set pieces shipped (#7599 gap 1): each ring past ONE carries two
  landmark formations at its middle — RING TWO's GATE (a five-spur wall with
  one two-slot lane gap, the gap salting with the seed) and WISP CHEVRON (a V
  of five wisps, tips low at the lane's heart); RING THREE's IRON WALL (a spur
  wall with one anvil anchored over its gap) and ANVIL ESCORT (two anvils
  flanking a SKYRING prize). Built only from each ring's own cast — no new
  kinds, no new physics — with the shared cast suppressed near each scene so
  it reads clean; RING ONE's slice-1 table stays byte-identical and the
  three-seed win re-proved (the planner now pays a life on seed 0's gate).
  Per-ring ring structures shipped (#7599 gap 3): `RING_SHAPES` in art.js
  builds THE RING three ways — RING ONE keeps the slice-1 truss circle
  byte-identical (plain circle, scale 1), RING TWO is a wide, shallow ellipse
  of light (sixteen lamp-nodes, a {16/6} chord web, light beams instead of
  cable stays), RING THREE a heavy hexagon of riveted plate (I-beam spokes,
  pale-gold inner rim, vertex lamps, four stays). Shape is pure art data, so
  bigloopcheck pins the three ways apart. The attract names the zone foes
  (#7599 gap 5, the last): two announcer lines — RING TWO's WISPs (hold the
  lane, bob, one fast aimed shot) and RING THREE's ANVILS (anchored on high,
  slow shells, pincer then centre) — with the attract-surface check pinning
  both names in the copy. #7599's gaps are all shipped.
- **CLOSED (#7564)** The hero's PRINCE bar (#7548 rule 2) is now a full pose set (#7564): cruise,
  bank tiers, fire recoil, hurt flinch, loop-dive tuck, death tumble — this
  game has no run/stop/turn, so those are its honest states; arms and helmet
  carry each frame.
- **CLOSED (#7670)** the continue rule, the scout's top gap: the run ended the
  moment lives reached zero — a full restart from RING ONE with score and ring
  progress erased, where Space Harrier books the fall and the shelf's other
  continue-carrying titles keep the run alive. `CONTINUES` (2) rides per run:
  after the last life falls a `CONT_WINDOW` (300 ticks) opens; FIRE inside it
  rides the ring you fell on again with the score, seed, global tick and any
  spread still burning kept, three fresh lives and 96 ticks invulnerable;
  outside the window or spent, the run ends exactly as before. Zone hops carry
  `contLeft` so the owed rides are per run, not per ring; the over screen waits
  for the window to close and the held frame asks with a countdown. Pinned by
  seven `bigloopcheck` pins and three mutants (score forgotten / window never
  expires / continues unbounded).
- **CLOSED (#7682)** Ring One's sky read as a black zenith — the look page
  promises "indigo zenith to burnt-orange horizon" over a banded high haze,
  but `drawSky` sized its bands by `(HORIZON_Y + 40)/6` while placing them at
  `y = -H + i*bh - 20`, so with H=224 every band landed at y ≈ -244…-112,
  entirely above the visible frame: bare black canvas with stray haze streaks
  (RING TWO/THREE read as star fields over the same black). The bands now tile
  the visible sky — darkest at the top edge down to the brightest landing on
  HORIZON_Y — and the zenith band alone extends past the top edge so the loop
  roll never exposes void. Pinned by two `bigloopcheck` pins (band geometry +
  zenith/horizon colors via a stub ctx). The look page is the contract (#7548
  rule 1).
- **CLOSED (#7711)** THE LONG's enrage had no tell — below 40% hp the cadence
  tightened ×0.62 but nothing on the frame or in the voices announced it; the
  player learned the serpent changed only by dying differently. The crossing
  now latches once (`B.enraged` — hp only descends, so the latch fires on
  exactly the tick the derived threshold first crossed; cadence math, planner
  seeds and `stateHash` untouched) and announces: `THE LONG ENRAGES` banner,
  an 18-tick halo burst from the head, and `sfxEnrage` — the boss horn torn
  downward — with a rumble on the shell's sfx edge. Pinned by five
  `bigloopcheck` pins (quiet above threshold, announce on the crossing, one-shot,
  killing blow skips it, ×0.62 cadence) and two mutants that must die.

### Scout round 2 — 2026-12-29, lane b, #12340

Played as a player end to end (attract, desktop run, landscape phone run, loop
apex and boss via the contract): the ring, the roll, the boss and the sky all
read; three player-visible gaps are new ground.

- **CLOSED (#12340 gap 1, built same session)** The cabinet is no longer
  silent but its blips: BIG LOOP shipped twelve sfx voices and **no music bed
  at all** — and Space Harrier's signature is its soundtrack, the bed is what
  drives the rush. Six ORIGINAL beds now live in `AudioController`'s MUSIC
  table (header law: composed for this build, no transcription): a title bed,
  three distinct ring beds (G-minor drive → C-minor chase → E-minor surge, so
  RING THREE does not sound like RING ONE at a higher score) and a heavier
  half-time boss bed for THE LONG. The seam is `music.js` (`bedFor` — pure,
  pinnable): the attract rides the title bed, each ring re-voices per zone,
  and silence is a beat — the death tumble, the continue ask and the over
  screen drop the bed, and it answers on respawn. `index.jsx` re-voices within
  one frame (`watchMusic`), stops the bed on unmount (Joust precedent), and
  ten pins + three mutants prove the law (`bigloopcheck` 132/132).
- **CLOSED (#12351)** Kills throw their fragments (#12340 gap 2): every foe that
  dies bursts in its own palette — a white flash core on the kill tick (the job
  `drawSpur`'s dead `flash` parameter always promised; the parameter is gone,
  its job is the burst core, one shared path for all five kinds), shards hurled
  outward that drift toward the camera and fall for the heavy kinds, and a
  cabinet-scale shake that decays to zero twelve ticks after the last kill.
  Pure art-state: `st.kills` never touches the `stateHash`, so the three-seed
  win replay is untouched by construction, and `bigloopcheck` pins the palette
  per kind, the flash window, the 36-tick life and the shake's decay to zero.
  ART.md rule 5 met on the game's most frequent impact — no new kinds, no new
  physics, no gameplay change.
  Re-watched at live speed in #12357 (QA, studio): five kinds dying in sequence
  on a real 60 fps cabinet frame — three natural, wisp and anvil as real bullet
  kills on a cleared field — with the 16-burst cap holding as distinct colored
  pops under an 18-way injection, flash cores reading as bright pops rather than
  grey blobs, and a mid-loop kill during the ring roll rotating with the world
  while the HUD stays upright. The watch list (one blob, grey core,
  shake-vs-roll) all reads clean: no new gap.
- **CLOSED (#12363)** At a committed strafe the rider left the ribbon: DART is
  drawn in screen space (5.2 px per world unit over the frame centre) while the
  ribbon was projected in world space at a half-width of 2.4 against a ±12
  strafe field — so at the x limit the track swung off one side of the frame
  and the bike flew the void beside it, reading as a fall the sim never dealt.
  The ribbon is now the surface the bike rides on everywhere: `RIBBON_HW = 14.5`
  (wider than the field, its edge lights sitting beyond the x limit), ties
  every 4 units reaching the lights, and the draw constants exported
  (`RIBBON_HW`, `CAM_X_FOLLOW`, `RIDER_PX`) so `bigloopcheck` re-derives the
  law from the sim's own constants: the rider's screen x is between the
  ribbon's projected edges at every (x, y) of the field (worst margin 6.6 px at
  the climb corner), the ribbon is wider than the field, and a mutant that
  narrows it back dies. The sim's strafe bounds are byte-identical — this is
  the draw, not the rule.

## Harness notes

- `bigloopcheck --mutate` needs a committed tree (mutateguard, #2047/#2049).
- A draw law pins through the contract's frozen world: `window.__game.reset(0)`
  holds the loop (#7780) while rAF keeps drawing, so `shot.mjs` photographs a
  committed strafe exactly. The ribbon law (#12363) was reproduced and
  re-shot that way, before and after — the gap was worse on camera than on
  paper: at x=12 the whole track swung off one side of the frame.