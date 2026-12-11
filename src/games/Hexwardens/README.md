# HEXWARDENS (#6167 — slice 1)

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

## Checks

- `npm run contractcheck` — the spine contract (GAMES + PATTERNS wired).
- Deterministic self-play smoke: `node --experimental-strip-types` not
  needed — plain `node scripts/…` scratch verified win/loss distribution
  during balance (squad hp +3, warband hp +2; ~58% naive-bot win rate).
- A dedicated `hexwardenscheck` (rules pins + `--mutate`) is the planned
  fast-follow; slice 1 ships the game behind contractcheck + build gates.

## Controls

Arrows/d-pad walk the cursor · A confirms (select → move → strike → wait)
· B cancels an order, then ends the turn · `?` pauses.
