# HEXWARDENS (#6167 — slices 1 + 2)

Turn-based hex tactics. A seeded 15×12 hex field (plains / grove / ruin,
elevation bands ≤ 2), four wardens vs a five-unit CPU warband, fog of war
with fading enemy memory. Kill the enemy GENERAL to win; lose the squad or
stall past 60 turns to lose.

## Engine notes

- **`sim.js` is pure** — zero DOM, zero `Math.random`. Board generation is
  seeded and regenerates (up to 48 attempts) until deployment ground is
  passable and the field connects; the fallback flattens the world rather
  than ship a broken board. Seed + pads ⇒ identical `stateHash`.
- **Turn flow**: player phase → one activation per unit (move, then strike,
  or wait) → `endTurnNow` → CPU phase runs the brain in one flow
  (`autoStep` drives both sides; the attract screen is CPU-vs-CPU at
  `DEMO_BEAT = 26` ticks per action).
- **Combat**: `atk − def`, terrain and elevation feed the damage math;
  counterattacks are real and a striker attacking from where it stands wins
  ties. Skirmisher fights at range 2–3; everyone else melee.
- **Fog**: `observed`/`vis` per side plus `lastSeen` memory — unseen hexes
  are dark, remembered positions fade by turn.
- **`art.js`** paints at the field's own resolution (`VIEW_W×VIEW_H`,
  `imageSmoothingEnabled = false`); terrain is cached, fx drain `gs.events`
  through `consumeEvents`. Audio goes through `audioController` — nothing
  plays before the first gesture.
- **No `snapshot`/`restore` in `exposeGame`** (#391): `gs.rng` is a closure
  JSON cannot copy. DEV hooks live on `window.__hexwardensTest`
  (`start`, `tap`, `endTurn`, `auto`, `hash`, `simSleep`).
- **No `tapStart`** — the game owns pointer input (ArenaArchery pattern);
  the pad is dpad + CANCEL (`KeyB`).

### Slice 2 — the CPU hunts

The warband brain now positions instead of marching (all in `sim.js`,
still pure + deterministic):

- **Strike scoring** (`strikeScore`): target value (general ≫ damage dealer ≫
  everything else) minus the counter-fire it invites (`COUNTER_W`), minus the
  danger of standing in that hex afterwards (`THREAT_W` × `strikeThreat`).
- **Hold-fire floor**: a strike is refused when the counter would kill the
  striker and the target survives — no trading a unit for a non-kill.
- **General retreat**: when it has no kill on hand and the danger at its feet
  is ≥ `hp − 4`, the general steps to the safest tile instead of fighting
  (`{moved:true, retreat:true}`; `art.js` already handles the flag).
- **Bodyguard intercept**: the brute defends — it steps to cut off whoever
  is closest to threatening the general.
- **Threat-aware stepping**: the walk score subtracts `THREAT_W` for danger
  in the landing hex, so units route around enemy reach; past
  `MAX_TURNS − 12` the urge to close in is ×0.25 (score it or stall out).
- **Post-move strike**: after walking, the unit re-runs strike selection from
  wherever it landed — hunt, don't just hover.

Honest gaps: self-play resolves fast (3–7 turns across 16 seeds; squad ~69%
win). Human play differs — the brain has no adaptivity to a player's plan,
and threat memory is per-side only.

## Checks

- `npm run contractcheck` — the spine contract (GAMES + PATTERNS wired).
- `npm run hexwardenscheck` — 57 rules pins: hex laws, movement, combat
  math, fog, turn flow, win/loss, strikeThreat sanity, hold-fire floor both
  directions, threat-avoid conformance (memory-marked scene: threat weight
  beats distance weight deterministically), bodyguard intercept, general
  retreat, self-play termination + determinism. Can-fail proven by mutation
  (THREAT_W→0 fails conformance; hold-fire guard removed fails two checks).
- Balance during slice 1: squad hp +3, warband hp +2; ~58% naive-bot win
  rate before slice 2.

## Controls

Arrows/d-pad walk the cursor · A confirms (select → move → strike → wait)
· B cancels an order, then ends the turn · `?` pauses.
