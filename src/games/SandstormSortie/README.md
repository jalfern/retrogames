# SANDSTORM SORTIE

A helicopter mission sim in the style of **Desert Strike (EA, 1992)** — rebuilt
mechanic-for-mechanic, but the content is ours: the Zeref Basin, HORIZON BASE,
SANDSTORM 1-1, our own cast and lines. Queue item **#7428**; this is
**slice 3 — the branching objective graph**.

## The laws (slice 3)

1. **The helicopter has inertia and hover** — it accelerates, drifts and
   settles (accel 0.095, drag 0.958, cap 2.15 px/tick). The sprite faces its
   velocity; the cannon fires along the face. Every shot costs from the rack:
   22 shells, one per shot, 9-tick held cadence, an empty rack is a dry click.
2. **Fuel drains and depots refill it; run dry and you crash** — 0.15/tick
   while alive; DEPOT F1 refuels 0.75/tick inside a 38 px radius; fuel at zero
   starts the 96-tick spin-down, then MISSION FAILED. The start tank (54)
   deliberately CANNOT reach the north basin direct — the depot is the mission.
3. **The SAM pickets** — two sites (PICKET-1 on the depot→corridor lane,
   PICKET-2 on the eastern approach) with a 100 px engagement envelope: inside
   it the site locks; 60 ticks of lock launches one missile. The missile flies
   2.0 px/tick (under the ship's 2.15 cap), turns at 0.05 rad/tick, burns 200
   ticks then coasts, 14 px fuse, 340-tick life — **a ship at full throttle
   out-runs one astern**; hovering inside the envelope is death. Sites are
   cannon targets: 5 hits, +150, and a dead site's envelope is dead.
4. **The objective graph** — the mission is not one target, it is a graph.
   Two **primaries**: the relay mast (9 hits, 500 + fuel-conservation bonus)
   and the **COMMAND BUNKER** north-west of it (3 hits, +400). One primary is
   a tickler, not a win: the first kill chatters `onemore`, the mission clears
   only when **BOTH** primaries are down (`kill`). Either order is affordable.
   One **bonus**: the AMMO DUMP on the depot→corridor line (2 hits, +250) —
   optional, and it answers to no completion law.

The map's dilemma is arithmetic: the rack holds 22 shells, the primaries cost
12 between them, a picket 5, the dump 2 — **17 kills the canonical route**
(picket + both primaries) with 5 to spare; **slip the picket and it's 12**;
**take the dump too and it's 19** — but the dump's corridor IS PICKET-1's
corridor (the depot→dump line passes 15 px from the site's center), so the
bonus route either negotiates the picket or walks a committed wide arc.

The planner's doctrine is *refuel first, negotiate later*, generalized to the
graph: the leg aims at the nearest ALIVE primary (or an order hint), the rack
decides what it can afford, and the dance fires only when the arithmetic says
a shell lands — the aim gate is the target's own hit cone, not a fixed window.

The proof: `sandstormcheck` (67 checks) flies the planner's four canonical
routes against the real sim — **mast-first, bunker-first, the slip (PICKET-1
alive at the end, zero launches), and the bonus (whole graph, 19 shells)** —
each finishing with fuel to spare, margins pinned as literals (8.80 / 15.85 /
33.55 / 10.15). It also pins the graph's law BY BEHAVIOR: the ninth mast hit
leaves the phase in `play` (`onemore`), the bunker's third hit clears it
(`kill`), bunker-first is no shortcut, and a dump kill tickles nobody. The
slice-2 laws stand: the envelope by behavior (RWR at 99 px, dark at 101),
the lock→launch cadence, the hover-discipline death, the break-away escape.
The attract demo IS the planner's proof run (seed 1).

## Engine notes

- `sim.js` — the pure simulation: no React, no DOM, no `Math.random`. Pad-
  deterministic by construction. The map (720×1600) is `MAP`: south insertion,
  west-middle depot, north-east mast, **north-west bunker + the dump on the
  corridor**, two pickets. `MAP.objectives` carries `{id, kind, x, y, hp, r,
  score}`; `stateHash` and `publicState` include every objective's hp/alive.
  `step()` order: lock → launch → rearm, missile guidance + fuse, shell hits
  (mast, sites, then the graph's targets), fuel, crash. `finishPrimary()` is
  the completion law: `primariesDown` = mast dead AND every primary objective
  dead — one kill chatters `onemore`, the last chatters `kill` and turns the
  phase. A bonus kill pushes `{t:'dumpkill'}` + chatter and touches no phase.
- `planner.js` — the autopilot, stateless, four rules: (0) a missile within
  300 px — break away hard down the away-vector, no firing; (1) a live picket
  covering **the leg the planner will actually fly** (the bonus orbit counts —
  testing the primary's leg while the orbit flies the dump's made the two
  disagree and the ship crawled on the seam of the disagreement); kill from the
  dance iff the rack can spare it, else bypass on the perpendicular side whose
  **approach leg clears the envelope** (the +90° side's approach can cut across
  the site — the gamble route flew 26 px from PICKET-1's center into the lock);
  (2) the depot rule — the tank must cover the straight line at VMAX to be
  worth a visit (an unreachable bail is a suicide); (3) the dance — axial
  ping-pong: close in outside 140, break off to the nearest ON-MAP POLE of the
  220 ring (a radial break-off re-approaches along the same 45° bang-bang
  diagonal forever; the off-map ring points pin the ship at the northern
  targets), far transits (>240) stage at the pole first, and a target at 1–2 hp
  inside 200 gets the **finisher** (no pole detour — the cone gates every shell
  to land, so hp ≤ 2 is one pass). Fire discipline, three gates: CLOSING
  (radial > 0.3 — step() re-aims the face from the NEW velocity before the
  shell spawns, so firing through a reversal leaves the shell 180° off),
  ABSORBABLE (in-flight shells < target hp — no overkill sailing past a
  corpse), CONE (|dA| < atan2(hitR, d) × 0.85 — the fixed window was wider
  than the hit cone at range and the rack died before the graph did).
- `art.js` — the Zeref Basin, drawn in code. The graph's sites: the BUNKER is
  a concrete dugout sandbagged on the basin side with a blinking comms whip;
  the DUMP is red drums under a sandbag revetment. Both carry the law — shadow
  north-east, damage writes itself on the compound (scorch → flame → ruin; the
  dump's ruin is a cook-off with embers still walking). HUD: the graph plate
  (M/B/D live hp, an X burning in fire color), the standing order names BOTH
  primaries, and the edge arrow marks the nearest ALIVE primary. Corner
  clearance: the HUD lives in the bottom strip; the top corners stay clear.
- `sounds.js` / `attract.js` — synthesized voices: `bunkerkill` (heavier than
  the mast's — reinforced concrete takes longer to lose), `dumpkill` (a crack,
  a fall, a secondary cook-off walking after it); chatter keyed by the sim's
  events (`onemore`, `kill`, `dumpkill`, plus the slice-2 set). Ticker lines
  stay under 59 characters — the ticker must not reach the RWR lamp.
- `index.jsx` — the shell: fixed timestep (1000/60), 320×224 pixel canvas,
  attract → play → over, `?` pause, VirtualControls (SPACE = FIRE), the
  contract (`exposeGame`, snapshot/restore — the sim is plain JSON), the DEV
  hook `window.__sandstormTest`, DebugKit (F1: dry tank, refill, warps,
  planner ×60). Kill popups name what fell (`MAST IS DUST` / `BUNKER IS DUST`
  / `DUMP COOKED OFF`).

## Verify

```bash
npm run sandstormcheck          # the laws + the graph + the four-route budget proof (Node-only)
npm run lint:sandstormsortie    # the scoped lint gate
CONTRACT_ONLY=sandstorm-sortie npm run contractcheck   # the contract drive
npm run dev -- --port 5183      # then /retrogames/sandstorm-sortie
```

## Honest gaps (the remaining laws — one playable slice each)

1. **The bonus-and-slip combination** — `{bonus, evade}` is not flown: the
   dump corridor IS PICKET-1's corridor, and a slip there is a committed wide
   arc the stateless planner cannot express (the ship→dump clearance straddles
   the block threshold while the orbit and the bypass fight over the seam —
   the route survives the site now, launches=0, and runs dry). The planner
   needs a committed-arc mode (or a pole choice that accounts for the site)
   before the gamble is honest. The slip proof is the slip route (PICKET-1
   alive at the end, zero launches); the bonus proof is the bonus route.
2. **The weapon rack's variety** (law 1): rockets, bombs, guided stores —
   "weapons you ration" plural; each with its own economy and its own check.
3. **The mission-briefing intel screens**: the typed brief between missions,
   the task-force script behind the chatter (today the chatter is event-driven
   only), and the after-action report.
4. **Further missions**: the basin is one map; the sortie is plural — new
   theaters, escalating task forces, the campaign the title promises.
5. **Feel debt**: no engine-noise model yet (fuel burn is flat), no winch /
   rescue verb, no weather — the sandstorm of the title is still atmosphere.
