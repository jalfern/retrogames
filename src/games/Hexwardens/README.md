# HEXWARDENS (#6167 — slices 1–4)

Turn-based hex tactics. A seeded 15×12 hex field (plains / grove / ruin /
marsh, elevation bands ≤ 2), fog of war with fading enemy memory. Three
missions rotate by seed (`seed % MISSIONS.length`): **ambush** (slay the
enemy general), **ford** (survive 12 turns against the general-less
marauders), **shrine** (escort the CART to a fixed exit). Lose the squad —
or the cart, on escort — or stall past 60 turns to lose.

## Engine notes

- **`sim.js` is pure** — zero DOM, zero `Math.random`. Board generation is
  seeded and regenerates (up to 48 attempts) until deployment ground is
  passable, the field connects, and (shrine) the exit sits on the same
  walkable field; the fallback flattens the world rather than ship a broken
  board. Seed + pads ⇒ identical `stateHash` (the mission id rides the hash).
- **Everything is DATA** (#6167 rung 3): `ARMIES` (warband / marauders /
  ironclad rosters), `TERRAIN` (`def`/`cost`/`heal` per terrain), `MISSIONS`
  (squad, army, objective law, win/lose lines). The CPU brain reads no roster
  names — only units — so a new army or mission needs no brain change.
- **Terrain effects beyond cover**: grove/ruin shave 1 damage (cover); marsh
  costs 2 movement (`reachable` is a weighted Dijkstra) and gives no cover;
  groves heal 1 hp at the START of the owner's turn (`healAtTurnStart`,
  evented, capped at maxHp).
- **Objective laws** (`checkEnd` → `objectivesWin`/`objectivesLost`,
  idempotent via an `if (gs.end) return` guard): slay keeps the original
  `gen &&` semantics (an army with no general can never insta-win); survive
  lands at the start of turn N+1 (`turn > turns`, strict); escort wins when
  a live cart stands on the exit and loses (chargeLost) when a fielded cart
  breaks — the fielded guard keeps hand-built scenes without a cart from
  insta-losing. `checkEnd` hooks: attack, cpuStrike, `moveUnit` (player
  escort), and after `cpuActUnit` in `autoStep` (self-play moves units
  directly, bypassing `moveUnit`).
- **Turn flow**: player phase → one activation per unit (move, then strike,
  or wait) → `endTurnNow` → CPU phase runs the brain in one flow
  (`autoStep` drives both sides; the attract screen is CPU-vs-CPU at
  `DEMO_BEAT = 26` ticks per action).
- **Combat**: `atk − def`, terrain and elevation feed the damage math;
  counterattacks are real and a striker attacking from where it stands wins
  ties. Skirmisher fights at range 2–3; everyone else melee. The CART
  (`rng:[0,0]`, atk 0) can never attack or counter — pure freight.
- **Fog**: `observed`/`vis` per side plus `lastSeen` memory — unseen hexes
  are dark, remembered positions fade by turn. The shrine beacon draws only
  once its tile is observed, so the fog stays honest.
- **`art.js`** paints at the field's own resolution (`VIEW_W×VIEW_H`,
  `imageSmoothingEnabled = false`); terrain is cached, fx drain `gs.events`
  through `consumeEvents` (heal = green burst + `+N` popup). Audio goes
  through `audioController` — nothing plays before the first gesture.
- **No `snapshot`/`restore` in `exposeGame`** (#391): `gs.rng` is a closure
  JSON cannot copy. DEV hooks live on `window.__hexwardensTest`
  (`start`, `tap`, `endTurn`, `auto`, `hash`, `simSleep`; `state()` carries
  `mission`).
- **No `tapStart`** — the game owns pointer input (ArenaArchery pattern);
  the pad is dpad + CANCEL (`KeyB`).

### Slice 2 — the CPU hunts

The warband brain positions instead of marching (all in `sim.js`, still pure
+ deterministic): strike scoring (target value − counter-fire − landing
danger), a hold-fire floor (no trading a unit for a non-kill), general
retreat when badly threatened with no kill on hand, bodyguard intercept,
threat-aware stepping, and a post-move strike re-run. Slice 3 left the brain
untouched: `TARGET_VALUE` falls through `?? 0` for the cart, so the
ironclad hunt freight like any soft target — no new law, no roster reading.

### Rung 4 — the freight doctrine

The escort is winnable CPU-vs-CPU now, by two laws that read UNITS only —
never mission names (same discipline as rung 3):

- **Haul**: `makeGame` stamps the shrine's exit onto the cart as a unit
  property (`u.goal`) — the data layer wires mission→unit exactly as rung 3
  wired armies→units. In `cpuActUnit` the move-target chain puts a carried
  goal FIRST: the cart cannot fight, so its only job is to move the cargo.
- **Screen**: symmetry with the general's bodyguard. `freightIntruder` — a
  foe within 2 of OUR cart — is fog-honest (the cart's sight is 2, so
  anything that close is always seen by the cart's side), earns the same
  +20 guard bonus in `strikeScore` (`guard = intruder || fintruder`) and
  becomes the intercept move target. `screensFreight` adds `SCREEN_W` (6)
  to step scoring for tiles that stand between a SEEN foe and the cart —
  closer than the foe, on the lane — so the guard forms a lane before the
  foe reaches the freight. No new rng calls: determinism holds.

Measured (self-play, seeds 2000–2059, `seed % 3 === 2` = shrine, 20 games):
**1 win before → 11 wins after**, zero stalls; every win has the living cart
on the exit tile. The doctrine is a strict no-op outside shrine seeds — no
army or squad fields a cart elsewhere — and the batch confirms it: ambush
10/20 and ford 2/20 are identical before and after.

Honest gaps: the brain still has no adaptivity to a player's plan and no
pacing sense (the closed #6237 follow-ups 4–5) — ford stays 2/20 in
self-play because the CPU squad fights to the last man instead of kiting,
and shrine losses are still frequent (9/20): the screen law deters, it does
not guarantee. Threat memory is per-side only. A human player still plays
side 0 by hand; the doctrine only drives the attract loop and the harness.

## Checks

- `npm run contractcheck` — the spine contract (GAMES + PATTERNS wired).
- `npm run hexwardenscheck` — 91 rules pins: hex laws, movement, combat
  math, fog, turn flow, win/loss, **mission data integrity** (one mission
  per law, well-formed rosters, distinct armies, full terrain table),
  **marsh** (cost 2, chained pair out of mov-3 reach, no cover shave),
  **heal** (grove mend at turn start, plain mends nothing, cap, full-hp
  silence, both sides), **survive** (turn 12 still playing, turn 13 wins —
  the `>` is strict), **escort** (cart on exit wins through `moveUnit`,
  broken cart loses with the squad alive, no-cart fielded never insta-
  loses), strikeThreat sanity, hold-fire floor both directions, threat-avoid
  conformance, bodyguard intercept, general retreat, **freight doctrine**
  (goal stamping + haul A/B, freight-intruder strike A/B, screen move
  target, `screensFreight` lane geometry pinned directly, shrine
  winnability 11/20 floored at 7), self-play termination
  + determinism + mission-in-hash. Can-fail proven by mutation: marsh
  cost→1 fails 2 checks, heal mechanism disabled fails 4, survive `>`→`>=`
  fails 1, goal-stamp disabled fails 2 (stamping + winnability collapses
  to 2/20 — the haul A/B stays green because its scenes carry `goal` by
  hand, isolating the brain law from the data layer).
- Balance during slice 1: squad hp +3, warband hp +2; ~58% naive-bot win
  rate before slice 2.

## Controls

Arrows/d-pad walk the cursor · A confirms (select → move → strike → wait)
· B cancels an order, then ends the turn · `?` pauses.