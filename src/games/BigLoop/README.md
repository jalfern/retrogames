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
- **The rider's pose set (#7564):** DART's body carries the state — cruise
  grips, bank tiers reach with the inner arm, fire braces with a two-frame
  muzzle flash, the hurt flinch throws the arms up, the loop dive tucks low,
  and death throws DART off the cycle to tumble away. Discrete frames, stepped
  not slid (PRINCE bar, #7548 rule 2); the cycle's fins step with the bank.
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
   every 240. Enrage at <40% hp (×0.62 cadence). Head hp 60/90/120 by ring.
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
loop included. The **zone-middle set pieces** (#7619) give each ring one
authored scene at its middle, built from the existing cast so the scene reads
through placement: RING ONE's **THE GATE** (two pylons flanking a seeded gap —
shoot them or thread them), RING TWO's **THE WALL** (a curtain of wisps at one
depth with one dark lane), RING THREE's **THE ESCORT** (two anvils flanking a
corridor, their parity shells over the approach). The scene announces itself
by name as it comes into view.

## The laws (all provable — `npm run bigloopcheck`, 91/91)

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
- **The scenes are seeded; the table is not.** `setPieceEvents(zone, seed)`
  salts each gap from the same `SEED_SALT` as the rail — same seed replays the
  scene exactly, a different seed flies a different gap — and the scenes merge
  into the run's table by `d` while `zoneEvents` stays byte-identical (the
  slice-1 pin reads it directly). The planner threads all three scenes: the win
  is re-proved headless on seeds 0/7/9 (#7619).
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

## Files

- `sim.js` — the pure sim. `makeRun(zoneIdx, seed)` / `tickBigLoop(st, input)`
  / `stateHash(st)`. Input `{x, y, shoot}` in −1..1.
- `planner.js` — the autopilot brain; also the attract demo. Pure, deterministic.
- `art.js` — palettes + all drawing (`drawWorld`, `drawTitle`).
- `sounds.js` — nine synthesized voices through `audioController`.
- `attract.js` — attract messages.
- `index.jsx` — the shell: accumulator loop, keys (arrows + Space/X/Z),
  VirtualControls, PauseOverlay, `exposeGame` (id `big-loop`, snapshot/restore),
  `__bigloopTest` DEV hooks, top score in `arcade.bigloop.top`.

## Controls

Arrows strafe · Space / X / Z fire · any key or tap starts · `?` pauses.
Pad: d-pad + FIRE.

## Honest gaps

- The hero's PRINCE bar (#7548 rule 2) is now a full pose set (#7564): cruise,
  bank tiers, fire recoil, hurt flinch, loop-dive tuck, death tumble — this
  game has no run/stop/turn, so those are its honest states; arms and helmet
  carry each frame. Per-ring ring structures (size/shape variants, not just
  palette) are a later slice.
- `bigloopcheck --mutate` needs a committed tree (mutateguard, #2047/#2049).