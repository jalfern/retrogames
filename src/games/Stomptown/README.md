# STOMPTOWN

Arcade city-breaker, promoted from Jon's prototype (`prototype/stomptown`, issue #3094)
into a full registered title — with its own cast and name: **GROG** the ape, **ZARRA**
the reptile, **FENRIS** the werewolf. No names, characters, credits or audio from any
1980s original ship here; `stompcheck` pins that law.

Art bar: **MODERN** (per the issue — the prototype *is* the look-spec): a dusk vector
city drawn at 1280×720 with `imageSmoothingEnabled = false`, gradient title, neon roof
edges, parallax skyline.

## Files

- `sim.js` — the pure simulation. Zero DOM, zero `Math.random`; every random comes from
  the seed, so seed + pads ⇒ identical `stateHash` (#494). Rules: walk/climb/punch/eat,
  the stomp (a landing boot crushes street traffic; tanks hold a 130 px stand-off, #6355),
  windows (`0.45 FOOD · 0.35 CASH · 0.12 BOMB · 0.08 STUN`), the military (tanks/cars/
  choppers, harder each dawn — and standing towers STOP their shells, #6326: a facade
  is cover, a razed lane is not), civilians panic-flee the monster — edge-clamped so
  corners get cornered, and eaten on the chomp cadence (#6336), revert-and-blimp-rescue
  (day score rewinds to dawn),
  3 lives (+1 per new city, cap 6), 12-city tour (`end: 'won' | 'over'`).
  `damagePlayer` is exported so the harness can deal an exact hit at a known tick.
- `planner.js` — `plan(gs)`: the autopilot. Attract demo and the harness win-proof are
  the *same* brain.
- `attract.js` — attract copy (lines ≤ 44 chars, `PRESS ANY KEY TO STOMP`).
- `art.js` — DOM-free renderer (sky, skyline rows, towers, rigs, monsters, HUD).
- `index.jsx` — the shell: fixed-timestep loop, input, events→sfx/particles,
  `exposeGame('stomptown')`, `__stomptownTest` DEV hook. `snapshot`/`restore` are
  omitted on purpose (#391): `gs.rng` is a closure JSON cannot copy.
- `../../utils/AudioController.js` carries the `stomptown` music bed (synthesized).

## Rules at a glance

PUNCH towers (300 each, combo-scaled) until they fall flat; facades are climbable —
UP grabs a side, UP/DOWN scale it, ←/→ pushes off, roofs pay down-punches. Smash
windows for loot; panic runs civilians AWAY from the giant (55 px/s within earshot,
cornered at the boulevard edges), so a meal is a chase and a catch (+16 HP, combo).
Standing towers stop
enemy shells — hugging a facade is cover, razing the lane is not (#6326). The giant
fights back on the ground (#6355): a boot that **lands** on the street crushes what
stands under it — cars flatten (+300), civilians go down (+100), tanks are armored and
take a literal 2 per landing (two stomps to kill, +400). **Walking over** traffic
crushes it too, but a tank is never ground underfoot — the giant steps over, and a
chasing tank holds a 130 px stand-off and keeps firing instead of driving through the
monster. A meal at point-blank always beats the boot, and stomps lift no combo —
meals are the combo engine.
Empty
HP bar → shrink to human; the news blimp enters ahead of you, intercepts where
you fell and hauls you back at full power (#6338 — no more 4 000 px walk home),
but the day's score unwinds to dawn. Clear all towers to bank +1000 and roll to
the next city. Twelve cities = the tour.

## Honest gaps

- **No anti-air for the giant.** Choppers fly at y 70–160 — 464–554 px above the
  street — while the jump apex is ~224 px. A stomp or straight punch can never reach
  one; only an up-punch from a tall roof or a BOMB-window splash (260 px) can.
  Closing this needs a rise mechanic or a reachable altitude band: a design decision,
  not a one-line fix.
- **The roster is cosmetic.** GROG / ZARRA / FENRIS share one rule set; the monster
  pick changes color and rig only. Per-monster abilities would be a big-build-sized
  change and belong in a question to Jon first.

## Verify

```bash
npm run stompcheck            # 97 Node checks: rules, the stomp + stand-off, cover, panic-flee, rescue locality,
                              # loot statistics, pilot tour win, determinism, attract-copy + ownership pins
node scripts/stompcheck.mjs --mutate   # 17 mutants, all must die
npm run dev -- --port 5173 --strictPort
# → /retrogames/stomptown
```

The autopilot razes day 1 in ~28 s of world time and wins the whole 12-city tour
(seed 11: score 176 785, 6 lives left) replay hash-for-hash.
