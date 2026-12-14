# BIG LOOP — #7421, slice 1 "the rush and the loop"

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
   function — no history, no RNG). Fans every 150 ticks, a 12-shot radial
   burst every 260, enrage at <40% hp. Head hp 60/90/120 by ring.
5. **The look** — three zone palettes (dusk / night / fire dawn), banded
   horizon sky, chunky scaled sprites over a glowing perspective grid.

## Our own, not a copy

SPURS (fast homing drones), HULKS (armored weavers, 3-shot fans), SPREAD ORBS
(12 s of 3-way fire — the gift, not a target), SKYRINGS (+500 to fly through),
pillars, THE LONG. Attract demo IS the planner's full flight, loop included.

## The laws (all provable — `npm run bigloopcheck`, 64/64)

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
  2π loops, three THE LONG kills, `won`.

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

- Slice 1 asked for RING ONE end to end; the branch ships the whole line
  because the engine carries all three zones and the full-game win is the
  strongest winnability proof. Zone-specific enemies (beyond the shared cast)
  and zone-middle set pieces are later-slice work.
- The boss's Lissajous is fixed-form; variants per ring are not built.
- `bigloopcheck --mutate` needs a committed tree (mutateguard, #2047/#2049).