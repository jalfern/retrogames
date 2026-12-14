# TOYBOX GP — the kitchen-table grand prix (#7425, slice 1)

Top-down toy racing in the spirit of Micro Machines (Midway/Codon, 1995) —
wholly our own cast and track: two little cars on a kitchen table, the circuit
a tile runner's path laid across the wood, the walls the table's own clutter
(pencil, steaming mug, book stack, die).

Run it: `npm run dev` → `jalfern.com/retrogames/toybox-gp` (dev:
`localhost:5173/retrogames/toybox-gp`). Verify: `npm run toyboxcheck`
(plain Node, no browser), `npm run lint:toybox`.

## The laws (the spec)

- **One track, one rival.** The kitchen-table circuit is a closed Catmull-Rom
  centerline resampled to ~6px uniform samples (98 samples, ~590px): one sample
  index == a fixed arc length, so progress, laps and the AI's lookahead are all
  integer-index arithmetic. The CPU rival is the default opponent (Jon's
  multiplayer rule); its racing line is a deterministic **pure-pursuit** drive —
  aim at the centerline `look` samples ahead, ease off when the aim swings wide,
  drift when it swings wider. The **seed picks the rival's mood**
  (lookahead / braking point / drift point), so the same seed always races the
  same rival and different seeds race different fields.
- **Provable walls.** The corridor is `HALF_W = 20` around the centerline (the
  car radius bites at 15). `trackDist` finds the nearest centerline point
  (windowed search + full-rescan safety net); the wall law pushes the car back
  inside, kills the outward velocity with a little bounce, and scrubs speed.
  A real hit (outward speed > 0.55) reports a `scrape`; sliding along counts
  for nothing. `scripts/toyboxcheck.mjs` audits containment every tick of the
  autopilot run on seeds 0/7/9/42 — max center distance 15.00, zero off-ticks.
- **Turbo bolt.** One bolt on the circuit at 45% of the lap (sample 44 of 98),
  grab radius 9. The boost window is pinned: `TURBO_TICKS = 90` (1.5s). The
  bolt returns on a pinned clock: `TURBO_RESPAWN = 600` (10s), drawn as a
  closing arc on the socket. Both clocks are audited tick-exact.
- **The lap clock is the law.** 10s per lap (`LAP_TIME = 600` ticks); it runs
  only for the player and resets **only at the line**. Let it die and the race
  is over — an idle driver is eliminated by the clock at exactly tick 780,
  before the rival (~283 ticks/lap) can finish. Audited.
- **The line cannot be farmed.** Progress is an unwrapped sample-index delta:
  backing over the line **un-counts** the lap and banks nothing. Audited both
  directions.
- **Bumping.** Cars within 11px trade a normal impulse (e = 0.42), the overlap
  splits, and the walls settle whoever got shoved. The walls bite first.
- **3…2…1…GO!** The countdown locks the grid for `COUNT_TICKS = 180`; the
  beeps land on pinned ticks 1/61/121 and the horn on 180. Audited.
- **Score ledger.** Lap 1000, bolt 100, flag (place 1) 3000. The autopilot's
  proof run scores exactly **6100** on every audited seed.

## The proof

`npm run toyboxcheck` — nine audit legs against the same pure `sim.js` the tab
runs (deterministic replay, seed-divergent rival lines, the autopilot's
place-1 win with containment + ledger on four seeds, pinned turbo clocks,
pinned countdown, the idle-driver elimination, the farm-proof lap law, the
wall bite, the bump impulse), plus `--mutate` legs that plant six real bugs in
`sim.js` and demand the check goes red. Expectations are literal numbers.

`sim.js` is pure: no DOM, no randomness, no React. The shell (`index.jsx`)
only paints and listens. `planner.js` is the player-seat autopilot (the attract
demo races with it; the proof runs with it).

## Controls

- **Arrows** steer — UP the throttle, DOWN the brake/reverse.
- **SPACE / ✕** — DRIFT: hold through a corner and the tile lets go
  (lateral grip 0.80 → 0.945, turn rate ×1.45). Skid marks lay under the slide.
- **?** pauses. Attract: any key or tap takes the seat.
- VirtualControls: d-pad + one ✕ (labelled DRIFT from the registry `pad` config);
  no second face button — the game reads none.

## Slice 1 scope — the honest gaps (slice 2, queued on #7425)

- **One track.** More kitchen circuits (the bathtub, under the table, the
  stair-carpet hill) are slice 2.
- **One rival.** More CPU fields and the **two-player desktop keyboard option**
  (Jon's rule: CPU is the default, two-player is the option) are slice 2.
- **One item.** The bolt is the only pickup; ice-patches, oil slicks and the
  turbo-multiplier are slice 2.
- **Clutter is scenery, not obstacle.** The pencil/mug/books/die are drawn
  outside the corridor; real obstacle collisions (a mug hit spills, a die
  knocks a car) are slice 2 — today the corridor edge is the only wall.
- **No race meta.** No qualifying, no championship, no per-track best-lap
  storage beyond the top score. Slice 2.

## Files

- `sim.js` — the pure simulation: track build, geometry, car physics, wall
  law, lap/progress law, bump, turbo, countdown, rival pursuit, state hash.
- `planner.js` — the player-seat autopilot (attract + proof).
- `art.js` — the look: own 3×5 pixel font, wood table with grain + light
  sweep, tile-runner track pattern, checkered start band, clutter with
  animated steam, cars with turbo flame + flash, countdown pop-scale, HUD.
- `sounds.js` — the sound table (beeps climbing into the horn, lap chimes,
  turbo arpeggio, scrape/thud/squeal, fanfare/dirge).
- `attract.js` — the attract copy.
- `index.jsx` — the arcade shell (screens, input, particles, skids, contract
  hooks, DEV probe `window.__toyboxTest`).