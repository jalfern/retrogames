# METROID-LITE (the cave with three upgrades)

One hand-carved cave, three upgrades, and the way back is the way forward:
the POWER BEAM melts cracked blocks, BOMBS drop through green bulkheads, and
the SPACE JUMP clears the two-jump shafts to the relic. Original engine —
the registry entry names the shape; every tile, sprite, star and sound is
synthesized at runtime (no assets).

## Look

A cave lit from above — the surface world's blue sky seeping down through the
ceiling, so every walkable surface reads lit on top and sinks into cool shadow
below. Light falls from above; depth answers with hue, not just value.

- **Rock mass:** one cool navy family (base `#1e2a42`, strata `#212d49` /
  `#19243c`, seams `#141d31`), with the depth dither drifting toward indigo
  (`#1a2540` → `#171f40` → `#151736` → solid `#101226`) so the cave bottom
  reads as a different air than the cave mouth instead of one flat navy field.
  Room-scale sedimentary beds (dark line + faint light under-line, jittered
  and with drop-outs every few rows) carry large-scale value structure, and
  mortar head joints stay a minority of tiles so the mass breaks instead of
  ruling like wallpaper (#8139).
- **Lit structure:** walkable caps carry a 1px sky rim `#6d84b4` over cap
  `#43567c` and shoulder `#2e3e60`; upper-left light chamfers the left face
  `#3a4c72` / right face `#263554`; ledges cast `#101828` shadow beneath.
- **Distance:** parallax stars over two-tone ridges (body `#0d1526`, crest
  `#1a2947`) and a dithered depth haze ramping in from row 88.
- **The one warm accent:** an active beacon spills an amber light pool
  `rgba(255,176,64,.13)` onto the floor; every other warm tone is gameplay
  (cracks, bombs, the hunter's suit).
- **Language:** hard axis-aligned rects and 2px stair-steps only — no
  anti-aliased vectors on the play plane; the hunter is pinned by a cool
  contact shadow `rgba(4,7,14,.4)` under the boots.
- **Creatures:** a crawler is a carapace, not a smear — 1px outline
  `#1a0b26`, a lit-from-above three-tone dome (undercarriage `#5b2478`,
  shell `#8e44ad`, crown `#b06fd6`), segment seams, shins that clear the
  shell hem across the two scuttle frames, and the hunter's contact
  shadow under the feet (#10588).

## Engine

- `sim.js` is the whole game as pure functions — physics, bullets, bomb fuse,
  crawlers, the beacon save-slot, `stateHash`. Zero `Math.random`, zero
  `Date.now`: `makeGame()` is byte-deterministic, so the same inputs at the
  same tick produce the same cave (`metroidcheck` relies on this to replay
  the proven script and re-derive parallax star pixels).
- `planRun(opts)` is the flow machine: it explores the cave with the ability
  gates paid in order (beam → bomb → sjump → relic) and records the WIN as a
  tick-indexed input SCRIPT — the attract demo self-drives exactly that
  script, tick for tick, behind three layers of parallax.
- `attract.js` holds the cycling attract copy (`<AttractMessage>` + the
  attractcheck audit).
- Events are the sim's only voice channel: `step()` clears `g.events` each
  tick and the component drain speaks them (`fire`, `bomb`, `boom`, …). The
  jump branches got an optional sink (#9616): `stepBody(b, inp, grid, ev)`
  pushes `{type:'jump'}` / `{type:'jump2'}` only when the caller passes a
  sink — the player call does, ghosts/crawlers/bombs never do, so the flow
  machine's planning stays pure and ART.md rule 4's "a sound on every
  action" finally holds.

## WATCH (#1637 batch 23) — Y replays the proven route, fresh roads only

The route here is a SCRIPT, not a reactive planner, so the seat is a
script-INDEX junction (the Paperboy law): `doSim` applies `script[gs.tick]`
while seated. That is only honest while the live road matches the witness —
the cave is deterministic, so a NEVER-STEERED road is the witness road, and
seating re-anchors it to the witness's tick 0 (`startPlay()` re-makes the
identical world; an unused road has no history to lose). The first real
steer closes the seat for the run (`droveRef`): mid-cave, Y answers the
shared NO_GUIDE toast — never a fake route. Any takeover key hands back from
exactly where the script stood; the relic win releases the seat.

Witness: metroidcheck replays `planRun`'s script through the real sim and
stamps the zero-hit win ("the recorded script no longer wins" goes red if the
route desyncs). The watchcheck pilot seats on an idled fresh road, advances
untouched, takes over, declines mid-route (silently — no blip for a guide
that never started), re-seats on a new road, and releases.

## Honest gaps

- ~~The attract demo's last toast leaks into the fresh run: press start within
  ~1.5 s of a demo pickup/save/relic and the run opens on "POWER BEAM
  ACQUIRED" (or "THE RELIC IS YOURS") while the BEAM chip stays dim and X
  fires nothing — the HUD asserts an event the run never had.~~
  #9461: `startPlay()` now clears `toast`/`toastMsg` the way `reset()` does;
  metroidplay gates the leak with real keys — start inside a live demo toast
  opens a silent run, and the run's own beacon toast still speaks.
- ~~On phone portrait the WATCH pill sits on the score readout: the HUD row
  (pips + three chips + score) and the pill share `top: 4.75rem`, and at
  390 px the row runs under the pill — the score prints "000" and stops.~~
  #9495/#9535 (`8d552a1`): the score keeps its own line — the WATCH dock
  column is reserved and the HUD cluster wraps. Reproduced healed
  2026-12-21 at 390x844: score rect x 12–72 on its own line, pill
  x 266–378, overlap area 0. The bullet rode a fix that already shipped;
  struck so no picker chases the phantom (#3672 law: shipped work is no gap).
- ~~Jump is the cave's only silent action — ART.md rule 4 names jump; every
  other action (fire, bomb, boom, crack, bulk, item, save, hit, death, kill,
  relic, start) has a synthesized voice, and the space jump's second press —
  the signature move — is silent too.~~
  #9616: the jump speaks — `stepBody`'s optional sink (the player call
  only) emits `jump` on the ground branch and `jump2` on the second press;
  the drain voices them as rising square chirps (240→720 Hz / 0.12 s and
  480→1440 Hz / 0.14 s — the signature move an octave up, the relic's
  opening register). metroidcheck pins both events, proven able to fail.
- ~~The cave has no music bed at all: SFX only, while every sibling title seats
  a bed (#2336 filed the same wound on GardenGuard) and the engine already
  carries an unused A-minor `underground` cave bed; the original Metroid's
  identity is half its soundtrack.~~
  #9620: the bed is seated — `underground` plays from the attract loop (0.45
  swell) and lifts to full at `startPlay`; pause/resume steps it 0.15↔1,
  `respawn` restarts it after `playDeath()` stops it, and `boom`/`bulk`/`hit`/
  `relic` duck the bus under their peaks. The win's relic sweep is the last
  note: `finish()` silences the cave and `over` → attract re-seats it.
- ~~The final third is empty: past room D there is no enemy and no hazard
  anywhere — room E, the shaft and the relic hall carry zero crawlers and zero
  spikes (the shaft's only cost is lost breath), so the climax a player saves
  for is a walk; the original swarms its late areas.~~
  #9620: the last third bites — five spike teeth (one under the ledge-drop
  arc, two under the beacon leap, two at the shaft base where a missed drift
  used to cost only breath) and a third crawler in the relic hall. The flow
  machine refuses spike landings, so the zero-hit win route is re-earned by
  construction around them — metroidcheck replays it, 54/54.
- ~~The cave has no survivability upgrade: energy is a flat 4 pips forever —
  the HUD never grows, and every beacon touch and every death recharges to the
  same 4, so the teeth and the shaft ahead cost the same breath as room A.
  Metroid's core answer to that is the Energy Tank: pick it up and the ceiling
  itself rises, permanently, for the run.~~
  #12531 (scout round 2): the ENERGY TANK is in — one canister on the room-C
  shelf the climb already walks; taking it lifts `maxEnergy` by 2 and refills
  to it, and every later beacon and respawn recharges to the new ceiling. It
  is a reward, not a door: it lives outside `world.items`, so the gate chain's
  "every upgrade collected" promise and the zero-hit win are untouched.
  metroidcheck's TANK section pins the growth, the beacon and death refills
  and the demo route taking it — proven able to fail (64/64).

## Verify

```bash
npm run metroidcheck      # 64 checks: sim purity, the script's zero-hit win,
                          # parallax factor law, gadget rules, beacon saves,
                          # the jump's voice (#9616), the late-game swarm (#9620),
                          # the energy tank's ceiling (#12531)
npm run metroidplay       # browser drive: real keys, predicted star pixels
npm run watchcheck -- --only metroid   # the WATCH pilot + batch-23 source pins
npm run lint:metroid
```
