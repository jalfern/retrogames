# LEAN MACHINE (#7424, slice 1)

A Super Hang-On (Sega, arcade 1985)-style lean-and-weave bike racer, rebuilt in
code to that bar — our own rider, our own road, our own gates. The verb is
**balance**: the lean IS the steering, and the clock is the only opponent.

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
- **The clock**: 30s at the start; the three checkpoint gates (segments
  300/650/1000) each buy +12s; crossing is detected on total distance, so it
  is lap-exact. The clock at zero ends the run. Contact with traffic costs
  speed down to the 600 u/s floor and grants 90 mercy ticks.
- `src/games/LeanMachine/art.js` — the look: a dusk-violet pseudo-3D ribbon
  (segment projection, painter's far→near), banded low sun, magenta rumble
  strips, dashed cyan lane light, boxy tourer traffic with tail-light glow,
  gate pylons, and the banked rider silhouette seen from behind. All generated
  in code; RETRO bar (docs/ART.md).
- `src/games/LeanMachine/index.jsx` — the shell: fixed timestep, attract demo
  (the autopilot's proof run, seed 1), `'?'` pause, VirtualControls (dpad:
  left/right lean, up/down throttle/brake), engine chug + gate chime + crash
  sweep, all synthesized via `audioController`.
- `scripts/leanmachinecheck.mjs` — 42 laws + 4 mutants, Node-only: frame and
  loop laws, road determinism (same seed verbatim, different seed diverges,
  curve cap, clean seam), the lean contract (early travel follows the ANGLE,
  full-lean travel, exact left/right mirror, settle), literal throttle/brake/
  coast rates, off-road drag, the pinned traffic schedule, the crash economy
  (floor, mercy, mercy expiry), the gate timer (+12s tick-exact), the
  winnability proof (the autopilot keeps the clock alive and reaches gates on
  eight seeds), score identity, and hash determinism.

## Verify

```bash
npm run leanmachinecheck          # 42 laws, Node-only
npm run leanmachinecheck -- --mutate   # the 4 mutants must die (clean tree first)
npm run lint:leanmachine          # scoped lint gate
CONTRACT_ONLY=lean-machine npm run contractcheck
```

## Honest gaps (the remaining laws — one playable slice each)

1. **Density ramps per stage** — the laws say traffic density ramps per stage;
   slice 1 is one stage at one fixed density (24 cars/lap). Stage 2+ needs its
   own schedule and a visible ramp.
2. **Stage progression** — one loop only; no stage change, no stage intro card,
   no second road personality (the laws imply a per-stage curve).
3. **The crash wipeout** — contact costs speed and grants mercy, but the rider
   never goes down: no tumble animation, no recovery beat (ART.md bar 5 wants
   a death/impact animation).
4. **The engine note** — the chug rises with speed, but the laws ask for a note
   that rises with the *revs*: no load layer (gear feel), no overrun crackle
   off throttle.
5. **Oncoming traffic** — the road is one-way; the original's two-way weave
   (cars coming AT you on the wrong side) is missing.
6. **Hills and crests** — the road is flat: curves only. Elevation changes
   (the jump-crest read, the compression in the dips) are not in the strip.
7. **Rider pose frames** — the bike banks, but the rider's body is one pose:
   no knee/elbow shift, no tuck at speed, no arm-load frames (ART.md bar 2).
8. **The speed-bar notch chime** — the laws ask for a chime at each speed-bar
   notch; the bar exists, the notch chime does not.