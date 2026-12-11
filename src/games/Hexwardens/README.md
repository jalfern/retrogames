# HEXWARDENS (#6167 — slices 1–3)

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

Honest gaps: self-play resolves fast but the mission mix is uneven — across
seeds 1000–1023 the squad wins 4/24 (ambush and ford take their wins; the
CPU-driven cart in shrine seeds dies early because the brain protects
nothing). Human play differs: the player can screen the cart, and the brain
has no adaptivity to a player's plan. Threat memory is per-side only.

## Checks

- `npm run contractcheck` — the spine contract (GAMES + PATTERNS wired).
- `npm run hexwardenscheck` — 78 rules pins: hex laws, movement, combat
  math, fog, turn flow, win/loss, **mission data integrity** (one mission
  per law, well-formed rosters, distinct armies, full terrain table),
  **marsh** (cost 2, chained pair out of mov-3 reach, no cover shave),
  **heal** (grove mend at turn start, plain mends nothing, cap, full-hp
  silence, both sides), **survive** (turn 12 still playing, turn 13 wins —
  the `>` is strict), **escort** (cart on exit wins through `moveUnit`,
  broken cart loses with the squad alive, no-cart fielded never insta-
  loses), strikeThreat sanity, hold-fire floor both directions, threat-avoid
  conformance, bodyguard intercept, general retreat, self-play termination
  + determinism + mission-in-hash. Can-fail proven by mutation: marsh
  cost→1 fails 2 checks, heal mechanism disabled fails 4, survive `>`→`>=`
  fails 1.
- Balance during slice 1: squad hp +3, warband hp +2; ~58% naive-bot win
  rate before slice 2.

## Controls

Arrows/d-pad walk the cursor · A confirms (select → move → strike → wait)
· B cancels an order, then ends the turn · `?` pauses.