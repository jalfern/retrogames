# TOYBOX GP — the toybox grand prix (#7425, slices 1–2)

## The look (Rule 1 page, #11633 round 2)

- **What the player should remember seeing:** toy cars racing across a real
  household table — the clutter *is* the circuit, and every object sits on the
  wood with a contact shadow.
- **Technique:** flat vector shapes at screen resolution, top-down diorama;
  one slow light sweep per room; no pixel grid, no 3D.
- **Palette and light:** warm oak wood with a green tile runner (kitchen) vs
  cool porcelain tile with a teal bath mat (bathroom); one key light per room
  from the upper left (kitchen lamp, bathroom window), so every object carries
  a lit upper-left edge and a soft shadow cast toward the lower right.
- **The one thing that gets real care:** the tabletop itself — the clutter
  walls, the steaming mug, the rippling tub, the duck that never races; each
  room's light sweep makes it read as a real table, not a level.
- **What it must not look like:** MARBLE RUSH (3D vector sunset-road racer)
  and SUPER MARIO KART (pixel racer under a dark HUD band) — TOYBOX GP is a
  flat top-down household diorama on a real-table palette, with no HUD band.
- **Ours:** the cast, circuits and names are all our own; Micro Machines is
  the feel-and-depth bar, never a model sheet.

Top-down toy racing in the spirit of Micro Machines (Codemasters, 1992) —
wholly our own cast and tracks: little cars on two household circuits, the
kitchen table (a tile runner across the wood, the clutter walling it in) and
the bathroom (a mat runner around the tub, slice 2). Pick the room on the
circuit select; the race is the same laws everywhere.

Run it: `npm run dev` → `jalfern.com/retrogames/toybox-gp` (dev:
`localhost:5173/retrogames/toybox-gp`). Verify: `npm run toyboxcheck`
(plain Node, no browser), `npm run lint:toybox`.

## The laws (the spec)

- **The circuit is data.** `TRACKS` is a roster: the kitchen-table circuit of
  slice 1 and the bathroom of slice 2, each a closed Catmull-Rom centerline
  resampled to ~6px uniform samples (98 and 103 samples) so one sample index
  == a fixed arc length: progress, laps and the AI's lookahead are all
  integer-index arithmetic **on the track the race was made on** — every law
  below reads `gs.track`, never a global, and every law is identical per
  circuit. The CPU rival is the default opponent (Jon's multiplayer rule);
  its racing line is a deterministic **pure-pursuit** drive — aim at the
  centerline `look` samples ahead, ease off when the aim swings wide, drift
  when it swings wider. The **seed picks the rival's mood** (lookahead /
  braking point / drift point), so the same seed always races the same rival
  and different seeds race different fields.
- **Provable walls.** The corridor is `HALF_W = 20` around the centerline (the
  car radius bites at 15). `trackDist` finds the nearest centerline point
  (windowed search + full-rescan safety net); the wall law pushes the car back
  inside, kills the outward velocity with a little bounce, and scrubs speed.
  A real hit (outward speed > 0.55) reports a `scrape`; sliding along counts
  for nothing. `scripts/toyboxcheck.mjs` audits containment every tick of the
  autopilot run on seeds 0/7/9/42 — max center distance 15.00, zero off-ticks.
- **Turbo bolt.** One bolt on each circuit at 45% of the lap (sample 44 of 98
  on the table, 46 of 103 in the bath), grab radius 9. The boost window is
  pinned: `TURBO_TICKS = 90` (1.5s). The bolt returns on a pinned clock:
  `TURBO_RESPAWN = 600` (10s), drawn as a closing arc on the socket. Both
  clocks are audited tick-exact on both circuits.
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

`npm run toyboxcheck` — ten audit legs against the same pure `sim.js` the tab
runs (deterministic replay, seed-divergent rival lines, the autopilot's
place-1 win with containment + ledger on four seeds **per circuit**, pinned
turbo clocks, pinned countdown, the idle-driver elimination, the farm-proof
lap law, the wall bite, the bump impulse, and the bathroom proving itself a
real circuit — its own geometry, its own place-1 proof, its own pinned
clocks), plus `--mutate` legs that plant seven real bugs in `sim.js` and
demand the check goes red (the seventh: the bathroom racing on the kitchen
geometry). Expectations are literal numbers.

`sim.js` is pure: no DOM, no randomness, no React. The shell (`index.jsx`)
only paints and listens. `planner.js` is the player-seat autopilot (the attract
demo races with it; the proof runs with it).

## Controls

- **Arrows** steer — UP the throttle, DOWN the brake/reverse.
- **SPACE / ✕** — DRIFT: hold through a corner and the tile lets go
  (lateral grip 0.80 → 0.945, turn rate ×1.45). Skid marks lay under the slide.
- **The circuit select** sits between the attract and the grid: arrows move
  the cards, ENTER / ✕ / tap confirms, ESC goes back to the attract. Each card
  draws its circuit's own centerline. `?track=bathroom` (or `?track=1`)
  pre-highlights the tub. Behind the cards the canvas is a live diorama of
  the highlighted room (#13290 gap 1): a mid-race preview state, warmed by
  the planner, keeps racing silently and dimmed under the menu — moving the
  cards swaps the room. Its HUD is not drawn; the menu owns the type.
- **?** pauses. Attract: any key or tap opens the select.
- VirtualControls: d-pad + one ✕ (labelled DRIFT from the registry `pad` config);
  no second face button — the game reads none.

## Slice 2 (shipped) — and the honest gaps left (queued on #7425)

Slice 2 added the second circuit — **the bathroom**: porcelain tile floor, a
mat runner, the tub in the infield with the duck that never races — and the
circuit select that picks the room before the grid. The sim is
track-parameterised; every law is identical per circuit and audited on both.

- **Two circuits, not a world.** The roster wants more rooms (under the
  table, the stair-carpet hill) — each one a new CTRL entry plus a LOOKS
  paint, and the select grows a card.
- **One rival.** More CPU fields and the **two-player desktop keyboard option**
  (Jon's rule: CPU is the default, two-player is the option) are the next
  slice.
- **One item.** The bolt is the only pickup; ice-patches, oil slicks and the
  turbo-multiplier are queued.
- **Clutter is scenery, not obstacle.** The pencil/mug/books/die and the
  tub/fixtures are drawn clear of the corridor; real obstacle collisions (a
  mug hit spills, a die knocks a car) are queued — today the corridor edge is
  the only wall on both circuits.
- **No race meta.** No qualifying, no championship, no per-circuit best-lap
  storage beyond the top score. Queued.

## Files

- `sim.js` — the pure simulation: track build, geometry, car physics, wall
  law, lap/progress law, bump, turbo, countdown, rival pursuit, state hash.
- `planner.js` — the player-seat autopilot (attract + proof).
- `art.js` — the look: own 3×5 pixel font, two rooms (the wood table with
  grain + light sweep / the porcelain tile with grout + cool sweep), a runner
  pattern per circuit, the kitchen clutter with animated steam, the tub with
  ripples + bubbles + duck + drip, cars with turbo flame + flash, countdown
  pop-scale, HUD.
- `sounds.js` — the sound table (beeps climbing into the horn, lap chimes,
  turbo arpeggio, scrape/thud/squeal, fanfare/dirge).
- `attract.js` — the attract copy.
- `index.jsx` — the arcade shell (screens, input, particles, skids, contract
  hooks, DEV probe `window.__toyboxTest`).