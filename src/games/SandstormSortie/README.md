# SANDSTORM SORTIE

A helicopter mission sim in the style of **Desert Strike (EA, 1992)** — rebuilt
mechanic-for-mechanic, but the content is ours: the Zeref Basin, HORIZON BASE,
SANDSTORM 1-1, our own cast and lines. Queue item **#7428**; this is
**slice 1 — fly, shoot, refuel**.

## The laws (slice 1)

1. **The helicopter has inertia and hover** — it accelerates, drifts and
   settles (accel 0.095, drag 0.958, cap 2.15 px/tick). The sprite faces its
   velocity; the cannon fires along the face. Every shot costs from the rack:
   18 shells, one per shot, 9-tick held cadence, an empty rack is a dry click.
2. **Fuel drains and depots refill it; run dry and you crash** — 0.15/tick
   while alive; DEPOT F1 refuels 0.75/tick inside a 38 px radius; fuel at zero
   starts the 96-tick spin-down, then MISSION FAILED. The start tank (54)
   deliberately CANNOT reach the mast direct — the depot is the mission.
3. **The objective** — the relay mast: 9 hits, scorch and flame as it fails,
   a shockwave when it drops. The kill pays 500 + a fuel-conservation bonus
   (×2 per whole fuel unit) — the fuel you bring home is score you keep.

The proof (the issue's harness law): `sandstormcheck` flies the DIRECT route
into a dry crash AND the planner's depot route to a kill with fuel to spare
(margin pinned 22..55), plus the flight/fuel/rack/mast laws and determinism.
The attract demo IS the planner's proof run (seed 1).

## Engine notes

- `sim.js` — the pure simulation: no React, no DOM, no `Math.random`. Slice 1's
  mission is an authored map with no sim-side randomness, so the sim is
  pad-deterministic by construction. The mission map (720×1600) is `MAP`:
  south insertion, west-middle depot, north-east mast.
- `planner.js` — the autopilot. The depot rule is a pure function of the tank
  (no memory): fuel below the direct-route estimate means DEPOT F1, a full sip
  flips it by itself. The mast leg is a radial ping-pong — the approach IS the
  aim (the face rides the velocity), break off radially to re-align.
- `art.js` — the Zeref Basin, drawn in code: block value-noise dune bands with
  grain, the wadi, the track from the LZ past the depot to the mast, the
  compound paints, our own 3×5 pixel face for the HUD. The terrain is
  pre-rendered once (720×1600 offscreen) and the camera blits its window.
  The ground shadow sits north-east of the ship (the sun is south-west) and
  travels with every meter flown; rotor-wash dust, tracers, shockwave rings.
- `sounds.js` / `attract.js` — synthesized voices (recipes are data) and the
  cycling copy + the HORIZON BASE chatter keyed by the sim's events.
- `index.jsx` — the shell: fixed timestep (1000/60), 320×224 pixel canvas,
  attract → play → over, `?` pause, VirtualControls (SPACE = FIRE), the
  contract (`exposeGame`, snapshot/restore — the sim is plain JSON), the DEV
  hook `window.__sandstormTest`, DebugKit (F1: dry tank, refill, warps,
  planner ×60).
- Corner clearance: the HUD lives in the bottom strip; the top corners stay
  clear for the ARCADE/PAUSE pins.

## Verify

```bash
npm run sandstormcheck          # the laws + the fuel-budget proof (Node-only)
npm run lint:sandstormsortie    # the scoped lint gate
CONTRACT_ONLY=sandstorm-sortie npm run contractcheck   # the contract drive
npm run dev -- --port 5183      # then /retrogames/sandstorm-sortie
```

## Honest gaps (the remaining laws — one playable slice each)

1. **SAM sites + radar warning** (law 3): ground-to-air sites with engagement
   envelopes and an RWR warning when the ship enters one; the envelopes get
   pinned by the check. Hover discipline becomes the game.
2. **The branching objective graph** (law 3): a mission map with several
   targets finishable in more than one order, secondary bonus objectives, and
   the solver proving EACH mission completable with its fuel budget — the
   slice-1 proof generalizes per mission.
3. **The weapon rack's variety** (law 1): rockets, bombs, guided stores —
   "weapons you ration" plural; each with its own economy and its own check.
4. **The mission-briefing intel screens**: the typed brief between missions,
   the task-force script behind the chatter (today the chatter is event-driven
   only), and the after-action report.
5. **Further missions**: the basin is one map; the sortie is plural — new
   theaters, escalating task forces, the campaign the title promises.
6. **Feel debt**: no engine-noise model yet (fuel burn is flat), no winch /
   rescue verb, no weather — the sandstorm of the title is still atmosphere.
