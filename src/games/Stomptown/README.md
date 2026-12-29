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
  choppers, harder each dawn — choppers hunt in sink runs to a reachable strafe band,
  #6362 — and standing towers STOP their shells, #6326: a facade
  is cover, a razed lane is not), civilians panic-flee the monster — edge-clamped so
  corners get cornered, and eaten on the chomp cadence (#6336), revert-and-blimp-rescue
  (day score rewinds to dawn),
  3 lives (+1 per new city, cap 6), 12-city tour (`end: 'won' | 'over'`), and the
  roster rules of #6376 in `MONSTER_RULES` — one signature rule per monster, keyed
  off `gs.monster`, no new rng draws.
  `damagePlayer` is exported so the harness can deal an exact hit at a known tick.
- `planner.js` — `plan(gs)`: the autopilot. Attract demo and the harness win-proof are
  the *same* brain.
- `attract.js` — attract copy (lines ≤ 44 chars, `PRESS ANY KEY TO STOMP`).
- `art.js` — DOM-free renderer (sky, skyline rows, towers, rigs, monsters, HUD).
- `index.jsx` — the shell: fixed-timestep loop, input, events→sfx/particles,
  `exposeGame('stomptown')`, `__stomptownTest` DEV hook, select screen with each
  monster's `power` rule line (#6376). `snapshot`/`restore` are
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

**The hunter sinks** (#6362): a reloaded chopper with the giant inside 640 px
dives off its loft (y 70–160) down to the strafe band **y = 320**, holds 90
ticks firing *only from there*, then climbs home. The dive is the telegraph —
no shell is ever fired from altitude. The jump up-punch owns the band: feet at
apex (y ≈ 400) put the fist at ≈ 290 against a hit-circle centre of 338, well
inside the 82 px punch budget. Three punches down a hunter (+500).

**The roster bites** (#6376): the monster pick changes the RULES, not just the rig.
**GROG, THE BREAKER** — a punch costs a tower 2 hp, demolition runs ~2× faster.
**ZARRA, THE RIPSAW** — a meal heals 24 instead of 16 (window FOOD stays 18 for all).
**FENRIS, THE MOONFANG** — at hp ≤ 40 it frenzies: walk and climb ×1.35. One
signature rule each, keyed in `MONSTER_RULES` off `gs.monster`; zero new rng draws,
so seed + pads stay hash-identical. The select screen prints each rule as a power
line; the planner brain is monster-agnostic and unchanged.

## Honest gaps

- ~~**The roster is cosmetic.** GROG / ZARRA / FENRIS share one rule set; the monster
  pick changes color and rig only.~~ #6376: shipped — one signature rule per monster
  (GROG punch 2 hp · ZARRA meal 24 · FENRIS frenzy at hp ≤ 40). Deeper per-monster
  kits (3+ mechanics each) remain big-build-sized and a question for Jon, not a gap.
- ~~**The giant had no hands for traffic.**~~ The signature move of the 1986
  city-breaker — rip a car out of the street and hurl it at the armor — was
  missing, and with no grab to teach, the attract copy stayed silent about it.
  #12024: shipped — **HURL** (T / Z, the third pad button) grips the nearest car
  within 96 px of the boots, hauls it overhead, and PUNCH or HURL again lofts it
  on a flat arc: the car in flight crushes civilians, tanks and helicopters, and
  its landing blasts traffic within 110 px. The haul rides in the giant's
  foreground plane — the facades that eat the military's shells (#6326) never
  eat the giant's haul. Attract now teaches the verb.
- ~~**The hurl flight is a still life.** The thrown car arcs as an upright,
  unrotated sprite with no debris trail — the "arc of stolen metal" reads as a
  sticker sliding across the dusk.~~ #12407: shipped — the release sets a
  tumble (spin WITH the throw, 0.24 rad/tick), the sim integrates it through
  the whole flight and marks the arc every third tick; the shell sheds chunks
  of body, glass and lamp off the stolen metal through the debris channel that
  already existed. The arc's rules are untouched: same vx/vy/gravity, same
  crush radii, same landing blast — the seven new stompcheck legs pin the spin
  and the trail.
- ~~**Nothing marks the grabbable car.** The grab is instant within 96 px and the
  only tell is the 6-particle burst after the press — invisible at
  phone-landscape scale, and portrait phones get the rotate gate anyway, so
  landscape is the phone surface. An in-range glow or ring is scout-round-2
  work (#12096).~~ #12411: shipped — **the in-range tell**: a thin pulsing
  ground ring in the grab burst's blue (#9fd4ff) under the nearest car inside
  the 96 px grip, plus a faint brighten on that car's outline. Both are drawn
  from `grabbableCar()` — sim's one reach-rule source, which `grabCar` itself
  takes — so the tell marks exactly the car HURL would take and hides in every
  state the press would not grip (stun, climb, airborne, hauling, mid-revert,
  ended). Look-only: the rule, the radii and the grab are untouched.

## Verify

```bash
npm run stompcheck            # 151 Node checks: rules, the stomp + stand-off, cover, panic-flee, rescue locality,
                              # loot statistics, the sky fight (dive → strafe band → up-punch kill → climb),
                              # the roster rules (punch-count per monster, meal 24, frenzy walk/climb at the
                              # hp-40 boundary), the hurl's tumble (spin with the throw, trail beats),
                              # the in-range tell (marked iff the press would grip, 96px strict),
                              # pilot tour win, determinism, attract-copy + ownership pins
node scripts/stompcheck.mjs --mutate   # 39 mutants, all must die
npm run dev -- --port 5173 --strictPort
# → /retrogames/stomptown
```

The autopilot razes day 1 in ~25 s of world time and wins the whole 12-city tour
(seed 11: score 176 940, 6 lives left) replay hash-for-hash.
