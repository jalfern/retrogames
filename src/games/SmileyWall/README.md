# THE SMILEY WALL

A Berzerk (Stern, 1980)-style vector maze arcade, rebuilt in code at cabinet
scale — our own maze, our own cast, every pixel and voice synthesized at
runtime. Issue #7420, slice 1.

## The game

One screen, six neon rooms and the corridors between them. You are the white
runner; the walls are **destructible** — every shot can open a shortcut, or a
door for something else to walk through. Robots stream in on a cadence:

- **wanderers** (green, 30 pts) — they drift, they do not hunt;
- **chasers** (red, 60 pts) — they walk the maze gradient straight at you;
- **shooters** (orange, 90 pts) — they hunt, and they fire down an open row.

Any contact — robot, its bolt, anything — is **instant death**. One hit, one
life, three lives. Your gun holds **one shot at a time**: the bolt must die
before the next leaves.

And if you linger in one room for **eight seconds**, **THE GRIN** arrives:
the bouncing smiley comes *through* walls, cannot be shot, and is slower than
you but never stops — and if you stand still, it speeds up. Reach the gate at
the bottom-right (+250) and the next maze spawns faster, with a meaner mix.

## Engine notes

- `src/games/SmileyWall/sim.js` — the pure simulation: deterministic 60Hz
  ticks, every random derived from `s.rngState` (a plain integer, mulberry32
  stepped by hand), so the whole state is JSON-copyable (snapshot/restore
  safe) and hash-for-hash reproducible. The maze is one canonical 24×16-cell
  layout (the original's maze is fixed); difficulty scales per maze through
  the spawn cadence (`330 - 45/level`, floor 140), the robot cap (4→8) and
  the chaser pace.
- Movement is axis-separated circle-vs-grid; a requested move that goes
  nowhere (the circle clipped a wall corner at a doorway) counts as
  `player.stuck` — the autopilot uses it to square up on the lane or back
  out. Humans feel nothing; the bot cannot push a corner forever.
- `planner.js` — the autopilot: BFS gradient to the gate, bolt-down anything
  aligned on your row/column, step out of inbound bolts, and flee the Grin
  (or a close crowd) by *maze-step* distance, preferring open cells and steps
  that still make progress. It reads the same state a player does — a
  planner clear IS the winnability proof, and the attract demo flies it.
- `art.js` — the vector look: the maze drawn as merged neon edge segments
  (double-stroke glow, cached per `wallVersion`), a hand-built stroke font
  for every glyph (no system font), the cast as line-drawn figures with
  two-frame walk cycles. Vector title → it renders at screen resolution
  (640×480), no pixelation.
- `sounds.js` — SFX recipes and the "digitized voice" as a square-wave
  syllable synth (THE GRIN IS HERE / NOWHERE TO RUN / THE MAZE HUNGERS); one
  recipe shape drives both, through the shared
  `AudioController`. Nothing plays before the first gesture unlocks audio.
- Shell (`index.jsx`): fixed timestep with catch-up cap, attract first (any
  key or tap), `?` pause, `VirtualControls` (dpad + FIRE), `exposeGame`
  contract (`smiley-wall`), DEV hooks on `window.__smileywallTest`, high
  score in `localStorage` (`arcade.smileywall.top`).

Deviation from the original, on purpose: a 90-tick spawn grace after each
respawn (the runner blinks; no robot may spawn within 5 cells) — the
original's respawn-into-a-robot is a cheap death, and the grace keeps the
one-hit law honest without the coin-flip.

## Verify

```bash
npm run smileywallcheck        # Node, no browser: 55 laws + 4 mutants
npm run smileywallcheck -- --mutate   # prove the laws can fail
npm run lint:smileywall        # the scoped lint gate
```

The check pins the laws as literal numbers (the frame, the 480-tick linger,
the 30/60/90 point table, the spawn coordinates, the gate), the one-shot
gate, wall destructibility, instant death, the Grin's trigger/wall-pass/
immunity/approach law, the shooter lane, the gate and the level curve,
determinism (hash-for-hash, JSON snapshot round-trip), a 900-tick chaos
soak, and the planner's clear of maze 1 (winnability). Four mutants die:
the one-shot gate opens, walls stop breaking, lingering never summons the
Grin, robot contact stops killing.

## Honest gaps

- The maze is the one canonical layout, not a randomly generated maze with a
  connectivity proof per generation (the issue's first law) — the connectivity
  theorem is checked for the shipped layout, but generation is not built yet.
  The original also varied room shapes and had a deeper maze progression (and
  the later Frenzy mode); room themes and a boss room are not built.
- No two-player alternation, no difficulty select, no score-table extras
  (the original's bonus robot / extra-life thresholds are not modelled).
- The voice is a syllable synth, not sampled speech — it reads as the
  cabinet's voice but is not a transcription of it.
- Touch: the dpad + FIRE pad works, but there is no swipe-to-turn affordance;
  four-way touch steering is the honest genre shape and it is what shipped.