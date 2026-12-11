# SKYHOOK SALVAGE

`/skyhook-salvage` — a cargo airship over a storm sea. The verb is **salvage**: survey each
wreck's ring, then winch it aboard one hull at a time. Clear the field and the weather turns
(a bigger, rougher sea seeds); fly low enough and the sea takes pieces of you. Hull zero is a
splashdown.

three.js, lazy-loaded (`lazy()` in `config/games.js`) so a 3D engine never ships to the titles
that don't need it. **Every mesh, texture and sound is generated at runtime.** No assets.

## The file split, and why each boundary exists

| File | Knows about | Never touches |
|---|---|---|
| `sea.js` | the analytic swell table: component waves, height, crest envelope | three, DOM, rules |
| `sim.js` | the simulation: flight, survey, the winch, the storm, scoring | geometry, shaders |
| `art.js` | meshes, rigs, the sea shader, the sky, the winch cable | rules |
| `index.jsx` | renderer, camera, input, HUD, run flow, event juice | rules |

`sea.js` and `sim.js` import cleanly into **plain Node**. That is not tidiness — it is what
lets `npm run skyhookcheck` audit the whole salvage cycle (52 assertions, 8 mutants, a
five-seed win proof) in about a second, with no browser, before a pixel is drawn. The sim is
pure and seeded: one seed + one pad ⇒ one hash stream, tick for tick.

## One sea, three consumers

The swell is a sum of component waves evaluated analytically (`seaHeight`). The same function
drives the sea shader's vertex displacement, the hull's ride and bite, and the wreck bob — so
the water you see is the water you fly in, at every storm rung. Foam is normalized by the
crest envelope this storm can raise (`stormAmp × Σ amps`), so whitecaps read consistently as
the weather steps up.

## Flight is momentum, not a switch

The stick yaws and the ship banks into it; climb and dive carry speed; the field is also a
brake — inside an *unsurveyed* ring the ship pulls itself down to a work speed, so holding
station is something the field does with you. Turn radius is `speed / YAW_MAX`: ~38.7 m at
cruise, ~9.7 m at loiter. That number matters to the winch (below).

## The winch (slice 2)

The hook slung under the gondola goes to work on a **surveyed** wreck. States, in order:

```
stowed → lowering → hooked → hauling → stow   (plus: retracting, the empty hook coming home)
```

- **Motor** is the pad's `a` button (lowercase, like every other field): held = lower/haul,
  released = hold the load. Keyboard `Space` and VirtualControls' A-button both drive it;
  `exposeGame` reports `buttons:['a']`.
- **Engage**: nearest surveyed wreck inside `WINCH_RANGE` (15 m), under `WINCH_ALT` (40 m).
- **Submerged grab**: the hook catches the hull at `WRECK_GRAB_DEPTH` (3 m) *below* the deck,
  so the load starts under water and the haul is wet (`HAUL_WET`) until it breaches the
  surface — breach has hysteresis so a chop can't flicker the load wet/dry on a crest.
- **Pendulum**: the hook swings on a rope; stiffness and damping drop with length and with
  load (`PEND_K`/`PEND_K_LOAD`, `PEND_C`/`PEND_C_LOAD`, ∝ 1/L), so an empty hook settles fast
  and a loaded one swings long. **Dynamic positioning** holds station while the motor turns.
- **Stow**: pay `SALVAGE_PAY + (area−1)×100`, the wreck leaves the field, the hook comes home.

### The two flight seams the winch exposed

Both are why the winch band and the survey ring are the values they are:

1. **Surveyed wrecks keep the `SURVEY_R` ring.** Shrinking the ring to `WINCH_RANGE` at the
   flip made cruising ships spool between rings and never settle to winch.
2. **The autopilot's survey band sits at 26–36 m, entirely under `WINCH_ALT`.** A cruise turn
   circle (38.7 m) is wider than the 24 m ring, so flipping to winch above 40 m put the ship
   on an unrecoverable pursuit limit cycle (radius oscillating 25↔52 m at matched angular
   rates; the winch never engaged in 360 s). Keeping the band under the winch ceiling removes
   the cycle.

The render mirrors the sim: the live cable is a world-space rig anchored at the same ship-local
point the parked tease hangs from, a hooked wreck rides the hook (origin at
`hook + WRECK_GRAB_DEPTH − WRECK_DECK`), and the work cam eases its look toward the hook while
the winch works. `stow` rebuilds the wreck field so the stowed wreck's mesh clears.

## Attract mode is the win proof

The title screen flies `autopilotPad` — the same autopilot `skyhookcheck` graduates on. A done
attract sim re-seeds. If the attract ship can clear an area, the rules are sound.
