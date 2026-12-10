# SIMCITY-MIN

The 1989 original in 24×16 cells: build a city, meet its population target
before the deadline year, and don't go bankrupt. Three scripted scenarios —
RIVERBEND, SMOKESTACK, EMBERFALL — each a hand-carved ASCII map (`scen.js`)
with a fixed tax rate, starting funds, population target and deadline.

## Rules (the original's, not ours)

- **Tools**: ROAD, PLANT, RES, COM, IND, PARK, FIRE, DOZE. A road must exist
  before any non-road tool can place on that cell — the corridor law.
- **Power**: plants light their radius; unlit zones never grow (`lit` set).
- **Growth is block-by-block**: a lot rises a level only when RCI demand says
  up and its per-cell phase cooldown `(x*7 + y*13 + lvl*2) % 3` has elapsed.
  Demand is the original's jobs-vs-people balance: `jobF = J>P+6 ? 1.4 :
  (J≥P*0.65 ? 0.45 : -0.9)` — too many jobs drags, too few stalls, balance
  grows. The RCI demand bars (#6056) make the verdict visible.
- **Income per lot**: `lvl × max(0.2, 1 + lit + 0.5·parks + 0.5·water − 0.3·smog − 0.3·scar) × rate × tax/100`.
  Water adjacency is a real bonus — rivers pay, which is exactly why the
  floodplain is worth building in.
- **Endings**: pop ≥ target → win; funds < 0 → BANKRUPT; deadline year →
  MISSED. Score is cumulative income — the ledger remembers, grants don't.

## Disasters — scripted, never rolled

Every disaster is a named year and a named cell (`scen.js`); the sim has no
dice to roll and `citycheck` audits them like barrage patterns.

- **Fires** — a scripted year strikes the nearest developed cell (the city
  where the city is). A fire station douses within its radius; unguarded,
  the lot burns to ash (`scar`), which decays but taxes growth while it lasts.
- **Tornado** (EMBERFALL) — a scripted path; concrete plants stand, zones
  along the path burn.
- **Floods** (#6062) — the river's second signature disaster. At the
  scripted year, every DEVELOPED zone within the seed's Chebyshev radius
  that touches water (8-adjacency — water spreads diagonally) drowns: the
  lot resets to bare land with a scar. Roads, plants, parks and stations
  stand (the fire laws). **No station answers water** — the counter is
  placement, not infrastructure: competent cities never build in the
  floodplain, and `citycheck` pins that a proven run takes zero flood damage.
  A flood never follows a fire — water everywhere douses itself.

## Determinism & verification

No `Math.random` anywhere in the sim. `node scripts/citycheck.mjs` (195
checks) pins the laws: growth phases, the jobF branches, fire dousing,
tornado concrete, flood water-contact + one-strike-per-seed + the
fire→jobs→shrink chain, and three proven planner runs that win each scenario
(s0 y16 pop 432, s1 y13 pop 396, s2 y28 pop 450) with zero flood hits.

`planner.js` is the autopilot: `plan(scenIdx, opts)` emits a build script the
attract demo replays. The slack rule re-plans with fewer plants/stations when
the budget allows.

## Controls & harness

Cursor + tool + tap-to-place; `Space` taps the inbox; arrows pan/move the
cursor; `'?'` pauses. VirtualControls dispatch the standard arrow/Space set.
DEV hooks (`window.__scTest`): `probe`, `start`, `hash`, `setTool`,
`cursorTo`, `place(x,y,tool)`, `years(n)`, and `step(input)` — the last
drives the sim exactly the way `citycheck` does (tool + place per call).
Plus a PROGNOSIS panel and two sandbox cheats (BAIL OUT +500, IGNITE A
FIELD) — the honest decline is wired for every other key.

## Honest gaps

- Flood visuals are a toast + blue particle burst; drowned cells read as
  bare scarred land. No levees/dams (the original's flood walls) — placement
  is deliberately the only counter.
- The fire script strikes the *nearest developed cell*, so a city that
  sprawls early meets fires in unexpected places — faithful to "the fire
  strikes the city where the city is", but it makes fire placement less
  predictable than flood placement.
- No save/restore in the DEV hooks: the sim state holds functions JSON can't
  copy (#391), so replays are scripts, not snapshots.