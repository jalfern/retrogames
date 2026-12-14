# WEAKNESS WHEEL — slice 1: *runner, not yet a hero*

The first slice of the weakness wheel: a run-and-gun body in the spirit of
Mega Man 2 (Capcom, NES, 1988) — **our own cast, our own line, our own look**.
The mechanics are rebuilt to the classic's bar; the characters, stages and
names are invented here (docs/ART.md: never copy the original's sprites or art).

## What slice 1 is

VOLT-9, a salvage runner in amber armor, runs **THE SCRAPYARD LINE** with a
bolt cannon that drinks **finite ammo** refilled from pickup cells.

- **The body**: run, jump (the press is the *edge* — holding never re-fires),
  and the **slide** (down + jump on the run: faster than a run, low profile,
  a spark trail — the feel the issue names).
- **The garrison**: three **RUSTER** walkers — rust-olive scrap bipeds with one
  red eye. Each takes **exactly three hits** and then bursts, dropping a cell.
- **The cannon**: one ammo a bolt, a ten-tick cooldown, a dry click when the
  barrel is empty. Cells refill +6, burst RUSTERS drop +4, the barrel caps 16.
- **The stage-death law**: fall in a hazard-striped pit (or lose all 16 hp)
  and the stage you died on **restarts** — fresh body, fresh ammo, fresh
  garrison. No lives, no continue.
- **The gate**: reach the end of the line and the stage is clear.

The autopilot (`planner.js`) that runs the attract demo is the **same brain**
`weaknesswheelcheck` graduates on: it clears the line in 1034 ticks with zero
deaths and pays 1600.

## Engine notes

- `sim.js` is **pure and deterministic**: no `Math.random`, no `Date`, no DOM.
  The same tick sequence in and out of a browser. Juice (particles, shake,
  flash, the spark trail) is render-side only and never reaches `state()`.
- One fixed timestep (`FIXED_DT = 1000/60`); the loop owns its clock.
- 256×240 at NES scale, `imageSmoothingEnabled = false`, `fitFill` scaling.
  The HUD (vertical health bar + ammo bar) sits **below the top chrome strip**
  — the corner-clearance law (#2899): no meaningful ink in the canvas's top
  corners.
- The stage is data: four ground segments, three 48px pits, five one-way
  girder platforms, four cells, three walker posts, the gate at x1856.
- Contract-wired (`exposeGame`, id `weakness-wheel`) + `snapshot`/`restore`
  (the sim state is plain JSON). DEV hooks: `window.__weaknesswheelTest`
  (probe/start/hash/gameTime/simSleep) and the DebugKit F1 panel
  (refill / warp-to-gate / kill-walkers).
- All art generated in code (`art.js`), all sound synthesized at runtime
  (`sounds.js` → `AudioController`). Headless-safe painters (no `measureText`).

## Verify

```bash
npm run weaknesswheelcheck        # Node, no browser — 46 literal pins + determinism
npm run weaknesswheelcheck -- --mutate   # plants 4 bugs; proves the check dies on each
CONTRACT_ONLY=weakness-wheel npm run contractcheck
npm run dev                       # then open /retrogames/weakness-wheel
```

`weaknesswheelcheck` proves the game boots, the core rules hold (run speed,
jump arc, slide speed, the cannon's ammo economy, the RUSTER wheel-of-three,
contact + mercy window, pit death, stage restart, the gate), it can be won
(the autopilot clears the line), and every run is hash-for-hash deterministic.
It is **fail-proven**: the `--mutate` mode plants four load-bearing bugs
(walker at 2 hp, slide at run speed, gate pays nothing, gravity doubled) and
each turns the check red.

## Honest gaps — the laws this slice has not built yet

These are the issue's remaining laws, written as player-visible gaps and to be
worked down one playable slice each (each slice changes something a player
sees or feels):

- **The stage-select map.** The wheel's map: pick your stage order from a grid
  of portals; the order of your fights is the game. (Slice 1 is one linear
  line with no map.)
- **The rival bosses.** Each stage ends in a boss room with a teleport-in;
  beat a boss and you **get their weapon**. (Slice 1 ends at a gate, not a
  master.)
- **The weakness-wheel damage table.** Every boss weapon is strong against one
  boss and weak against another, so the order you fight them in matters. The
  harness must pin that every boss is beatable with the starter cannon AND one
  full clear order through the wheel. (Slice 1 has the starter cannon only.)
- **The pickup classes.** Energy tanks and weapon refills beyond slice 1's
  single ammo-cell type.
- **More stages and more enemies.** Slice 1 is one line and one walker type
  (RUSTER); the classic is a roster of stages and a cast of machines.
- **The boss-defeat freeze + weapon-get fanfare.** The issue's feel list —
  the freeze and the fanfare land with the first boss (slice 2).
- **The death explosion's full scatter.** Slice 1 bursts fragments outward;
  with weapons in hand the "scatters your weapon" reading should cost the
  player something they can see lost.

## Deviations from the machine, noted (the issue's word is the spec)

- The real MM2 arm cannon had **infinite ammo** (only boss weapons drank
  energy); the issue specifies a **finite-ammo cannon refilled from pickups**,
  so that is what is built.
- The **slide** arrived in the series with Mega Man 4 (1991), not MM2; the
  issue names it, so it is in the spec and built as written.