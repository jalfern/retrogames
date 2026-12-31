# SIMCITY-MIN

## Look page (ART.md Rule 1, #7548 — written for the #10186 art pass)

- **What the player should remember seeing:** a ledger city from above — a
  grid of small lots where every road is a power conduit, the river is a
  creditor, and a lot that rises a level grows a readable building.
- **Technique:** flat pixel tiles at the original's cell scale; era rects
  only, no smoothing, no motion except smoke, fire and water spill. The map
  is the whole screen; the cabinet wood frames it.
- **Palette and light:** flat noon on a working field — deep turf green with
  seeded grain and 4x4-cell meadow patches (#10186), slate roads, river blue,
  brick and masonry for the lots. No time-of-day drama; the only lights are
  lit-zone glow, station flame and stack smoke.
- **The one thing that gets real care:** the grown lot — roof lip, dark right
  flank, seeded masonry grain, two lit windows, stack smoke on industry — so
  growth reads tile by tile without a legend.
- **What it must not look like:** not MINESWEEPER's flat cell grid (its cells
  are verdicts; these are land with grain and patches), and not TIDAL RUSH's
  3D sea (this river is tile-blocked ledger water, not a GPU surface).
- **Ours:** the maps, scenarios and city are our own; the 1989 original is the
  bar for rules and depth, never a model sheet.

The 1989 original in 24×16 cells: build a city, meet its population target
before the deadline year, and don't go bankrupt. Three scripted scenarios —
RIVERBEND, SMOKESTACK, EMBERFALL — each a hand-carved ASCII map (`scen.js`)
with a fixed tax rate, starting funds, population target and deadline.

## Rules (the original's, not ours)

- **Tools**: ROAD, PLANT, RES, COM, IND, PARK, FIRE, LEVEE, DOZE. A road must exist
  before any non-road tool can place on that cell — the corridor law.
- **Power**: plants light their radius; unlit zones never grow (`lit` set).
- **Smog** (#12812): industry poisons the land around it — every IND stack
  within 3 tiles drags a resident lot's growth value (−0.15 a stack) and
  every lot's tax income (−0.3 a stack). The map shows it: poisoned land
  wears a seeded sulfur haze, three densities by stack count, on the
  river's 24-tick breath. Derived state like the smolder (`smogSet(g)` —
  a read-only walk, no grid field, `stateHash` untouched), and
  `cellAt().smog` exposes the count. Parks read as the cleanser they are
  (+0.15 growth value and +0.5 income an adjacent park pays back).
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
- **The smolder** (#6099) — a year of lead time on every fire seed. One
  year before a seed strikes (`f.year - 1`), its cell smolders: a charred
  patch, embers breathing on the river's 24-tick clock, and a low filtered
  crackle with the toast `SOMETHING SMOLDERS AT x,y`. The smolder persists
  until the seed actually strikes; a dud year does NOT clear it — the seed
  stays armed (the fire law's own dud rule), and so does its warning. It is
  derived state (`smolderingSeeds(g)` — a read-only walk over the script,
  no grid field): the warning shows the plan, never changes it, and
  `stateHash` is untouched.
- **The forecast** (#6110) — the smolder's warning, pointed at the damage.
  During the smolder year the map also marks the cell the fire law will
  strike (corner brackets on the river's clock; the toast reads
  `SOMETHING SMOLDERS AT x,y — FIRE WAITS AT a,b`), computed through
  `strikeCellFor` — the strike loop's own helper — so warning and law
  cannot diverge about what the law is. The mark is the city as it stands;
  the strike is the city as the strike year's economy left it — one growth
  beat of honest uncertainty (the original never told you where the fire
  would break either), and a station inside the marked cell's douse ring
  answers it either way. Derived state like the smolder (`fireForecasts(g)`,
  `stateHash` untouched); a null mark (nothing developed anywhere) keeps
  the terse toast — the dud year stays a dud.
- **Tornado** (EMBERFALL) — a scripted path; concrete plants stand, zones
  along the path burn, and the wreck rule (`t >= ROAD`, plants excepted)
  tears levees down like any other plant.
- **Floods** (#6062) — the river's second signature disaster. At the
  scripted year, every DEVELOPED zone within the seed's Chebyshev radius
  that touches water (8-adjacency — water spreads diagonally) drowns: the
  lot resets to bare land with a scar. Roads, plants, parks and stations
  stand (the fire laws). **No station answers water.** A flood never
  follows a fire — water everywhere douses itself.
- **Levees** (#6071) — the original's flood walls, the river's answer.
  $40 a cell, $2/yr upkeep, grass-only and road-adjacent (the corridor
  law), doze-able. At surge time a developed lot within **Chebyshev ≤ 3**
  (`CFG.leveeRadius`) of ANY levee **stands** and reports a `floodheld`
  event — the shell toasts the hold and bursts earth, not water. The levee
  map is frozen at the surge: building mid-sweep cannot save a lot already
  drowned. Levees never drown (the sweep skips non-zones) and never burn
  (fires strike zones), but the tornado takes them — a levee is insurance,
  and the surge is spent by storm year. Radius protection over
  water-cell placement was deliberate: waling the frontage forfeits the
  +0.5 water-income bonus (N4 adjacency), so a wall that only saved the
  cells it touched would be a trap for bonus-seekers. Placement remains
  the free counter — `citycheck` pins that a proven run takes zero flood
  damage without ever building a levee.
- **Standing water** (#6081) — the flood's visible aftermath. A drowned
  cell carries `c.flood = CFG.floodYears` (2), counting down one per
  yearTick: a water overlay covers the lot while it drains, the waterline
  drops and a mud band shows in the final year, and the scar (3 years)
  outlives the water by one — a drained lake still reads as bare land.
  A levee built beside standing water (N4 — the corridor's own adjacency,
  not the flood's 8) wears an animated lap on its water-facing edge; the
  lap follows the water, never the hold rule. Building or dozing a cell
  displaces its water. `floodYears` is eye-tuned, not a rule: the flood
  laws above are untouched (#6071).
- **Earthquake** (#6213) — the original's fourth disaster, and the only one
  with NO counter: no station douses the ground, no levee holds it. At the
  scripted year, every DEVELOPED zone within the epicenter's Chebyshev
  radius (`q.r`) falls to bare land with a scar — **zones only**: roads,
  plants, stations, parks and levees stand (the grid is engineered, the
  lots are not). Burning lots are skipped — fire owns that cell's fate.
  **The aftermath** (#6272, the 1989 manual's "start fires… control the
  scattered fires"): each collapsed lot ignites when its scatter hash
  `(x·7 + y·13 + year) % quakeFireMod` lands — a deterministic scattered
  subset, never all of them and never none, in the fire law's own hash
  family. Lit rubble burns on the EXISTING fire lifecycle: the douse
  radius fights it, the spread hash carries it, burnout leaves scar — the
  aftermath is the fire law playing out, not a second disaster. The shell
  folds the count into the quake toast ("N LOTS COLLAPSED — M FIRES IN
  THE RUBBLE") with one crackle sweep per strike and a burst per lit lot.
  The year before, the ground stirs: a `quakewatch` event, a low filtered
  rumble, and a crack marker on the epicenter — a fissure plus corner
  brackets on the (2r+1) shake zone, breathing on the river's 24-tick
  clock, derived from `quakeWatch(g)` (the smolder's precedent: no grid
  field, `stateHash` untouched). The shake itself is shell-local: for 40
  ticks the world layer translates under a decaying, tk-seeded jitter —
  deterministic, HUD outside the wrap. Placement is the counter, as with
  floods: every epicenter is a field the competent city never builds on,
  and `citycheck` pins that the proven runs TAKE the quake (it strikes
  inside all three winning runs) and are touched by nothing.

## Determinism & verification

No `Math.random` anywhere in the sim. `node scripts/citycheck.mjs` (364
checks) pins the laws: growth phases, the jobF branches, fire dousing,
tornado concrete, flood water-contact + one-strike-per-seed + the
fire→jobs→shrink chain, the smolder's watch window + dud-persistence on
all seven seeds (prove-failed: removing the firewatch push reddens
exactly the two event pins; making a dud clear the smolder reddens
exactly the eight dud pins), the forecast's window + an independent
oracle of the strike law + real-stepping counterplay on the marked cell
(prove-failed: the shared watch-year line broken one year early reddens
every window pin — smolder and forecast read the same line), the levee's build laws + hold/reach/wreck/upkeep
pins (prove-failed: removing the `walled()` guard reddens 5 of them), the
standing-water countdown (prove-failed: skipping the yearTick decrement
reddens exactly the two drain pins), the quake's script sanity + the
foreshock's exactly-once window + the zones-only collapse on a fixture
city (prove-failed: dropping the `c.lvl <= 0` guard reddens the
stunted-lot pin and the law-match pin), the aftermath's scattered subset
in both directions (prove-failed: `quakeFireMod` 3→999 never lights and
3→1 turns the aftermath to lava), and three proven planner runs that
win each scenario (s0 y16 pop 432, s1 y13 pop 396, s2 y28 pop 450) with
zero flood hits — and each run TAKE its quake (struck, untouched).

`node scripts/simcityfloodcheck.mjs` grades the same lake in PIXELS, not
state: a paused world (real `Shift+/`) driven through the DEV hooks, so
the graded frame is the driven state with zero real-time drift. It pins
the three things a player sees — drowned lots read water-blue, a levee
raised after the surge wears the lap on its water face, and two years on
the lake is bare scar and dry berm (prove-failed: gating the overlay off
reddens exactly the two water pins). The fixture is citycheck's
`floodCity(true)` with the station at (13,8) instead of (15,9): same
dousing cover at fireRadius 5, and (15,9) stays the one grass cell
road-adjacent AND beside a drowned lot — the lap's stage.

`planner.js` is the autopilot: `plan(scenIdx, opts)` emits a build script the
attract demo replays. The slack rule re-plans with fewer plants/stations when
the budget allows.

## Controls & harness

Cursor + tool + tap-to-place; `Space` taps the inbox; arrows pan/move the
cursor; `'?'` pauses. VirtualControls dispatch the standard arrow/Space set —
and mount only on touch (#12706: on a pointer:fine desktop the pad sat on the
map corner and the tool strip, hiding the LEVEE/DOZE prices; desktop play is
keyboard-first and the map takes clicks, so the pad is withheld there, the
same `&& TOUCH` gate CometDriftHD uses; the harness phone driver still mounts
it).
DEV hooks (`window.__scTest`): `probe` (with `cellAt(x,y)` — tile, lvl,
burn, scar, flood — `smolder`, the live watch list of seeds, and `forecast`,
the marked cells: `[seedX, seedY, strikeX, strikeY]`, -1 for a null strike), `start`, `hash`, `setTool`,
`cursorTo`, `place(x,y,tool)`, `years(n)`, `step(input)` — the last
drives the sim exactly the way `citycheck` does (tool + place per call) —
and `snapshot()`/`restore(s)` (#6211: the city round-trips as pure data,
so replays can be state snapshots, not just scripts; `simcitysnapcheck`
grades the round-trip).
Plus a PROGNOSIS panel and two sandbox cheats (BAIL OUT +500, IGNITE A
FIELD) — the honest decline is wired for every other key.

## Honest gaps

- ~~Flood visuals are a toast + particle burst (blue for drowned lots, earth
  for held ones); no animated water leans on the berms, and a held or
  drowned cell still reads only as intact lot or bare scarred land.~~
  #6081: shipped — standing water, the drain countdown and the levee lap
  landed (see Standing water above), and `simcityfloodcheck` grades the
  lake in pixels.
- ~~The fire script strikes the *nearest developed cell*, so a city that
  sprawls early meets fires in unexpected places — faithful to "the fire
  strikes the city where the city is", but it makes fire placement less
  predictable than flood placement. The smolder (#6099) gives the seed a
  visible year of lead time, but the strike cell is wherever the city
  stood when the seed struck: the warning points at the seed, not the
  damage.~~
  #6110: shipped — the fire forecast marks the cell the law will strike
  during the smolder year (see The forecast above): `strikeCellFor` is one
  helper read by both the strike loop and the map, so warning and law are
  one code path. The strike law itself is unchanged — the mark carries the
  honest uncertainty of the year's growth, and a station inside the marked
  cell's douse ring answers it either way.
- ~~No save/restore in the DEV hooks: the sim state holds functions JSON can't
  copy (#391), so replays are scripts, not snapshots.~~
  #6211: upgraded — the premise never applied here: sim.js's city is pure
  data that round-trips through `structuredClone` (the contract sim.js
  itself states) and the engine carries zero Math.random. `snapshot()` /
  `restore()` now round-trip the city — tool, inbox (no events from after
  the snapshot) and the end screen included — and `simcitysnapcheck`
  grades the wire round-trip, the deterministic replay and the screen
  re-seat.
- ~~The quake does not start the scattered fires the 1989 manual promises~~
  — **CLOSED by #6272**: collapsed lots now ignite on a deterministic
  scatter hash and the existing fire law (douse rings, spread, burnout)
  owns the aftermath — the manual's "control the scattered fires", with
  no second mechanic bolted on.
- ~~The attract screen named no map and locked the pointer to scenario 0:
  the cycle said pick-a-map in spirit over a city that never said WHICH
  city, and a mouse or a thumb — every phone player — could only ever get
  RIVERBEND. SMOKESTACK and EMBERFALL (the tornado map) were keyboard-only,
  unreachable on touch.~~
  #9472: shipped — the attract carries the map door: three chips named from
  SCEN (name + the blurb the run-start toast already uses, so the copy
  cannot drift), each chip firing the same Digit keydown the keyboard fires,
  pointer and keyboard riding one path. A tap on empty space still starts
  the default map; the rule-6 census (one cycling message, one raw paragraph)
  is untouched — the chips are controls, not copy. `cityplay` pins all three
  chips on mouse AND on a thumb tap.
- ~~Tool costs are invisible: the legend strip under the canvas names the nine
  tools but never prices them (`TOOLTIPS` in the shell is dead code), so a
  $160 fire station reads as free until the ledger ticks. The 1989 palette
  carried the price of every tool.~~
  #9504: shipped — the strip now reads `NAME $cost` per tool (slots widened
  56→72px; name at 11px mono, price at 9px so `PLANT $150` stays inside its
  slot), and `TOOLTIPS` is wired to the `CFG.cost` table it was meant to
  display.
- ~~The win card never reads back `simcitymin.best`: the best year per map is
  written to localStorage and never shown, so a returning player gets no
  personal-best line on the CITY CHARTER card.~~
  #9504: shipped — `finish()` carries the best year into the card: a new
  record reads `new personal best on this map`, an older one reads
  `personal best on this map: year N`. `restore()` shows the same line from
  storage without rewriting it (a replay is not a new charter).
- ~~Smog is invisible: industry quietly poisons the land around it — every
  IND stack within 3 tiles drags a resident lot's growth value (−0.15 a
  stack) and every lot's tax income (−0.3 a stack) — and nothing on the map,
  the HUD or a toast ever said so. A player who zoned homes beside factories
  watched blocks stall and decay with no explanation on screen; the pollution
  pressure the 1989 original's zones live under was a thing you could see and
  plan around, and here it was a footnote in the income formula.~~
  #12812: shipped — the smog haze: every non-industrial cell with IND within
  3 tiles wears a seeded sulfur wash on the river's 24-tick breath, three
  densities by stack count, under fire and water (they own a cell's fate —
  the smolder's rule). Derived state like the smolder (`smogSet(g)` — a
  read-only walk, no grid field, `stateHash` untouched), and `cellAt().smog`
  exposes the count to the checks. Parks read as the cleanser they are.
- ~~**Taps carry no tool**: the inbox queues `[x, y]` and `place()` reads the
  tool at CONSUME time while the frame loop re-stamps `g.tool` every frame —
  so a tap queued ahead of a tool switch builds with the NEW tool. At human
  tap rates the queue drains within a tick and this never shows; on a slow
  device, or a fast double-tap into T, the wrong thing gets built or the tap
  dies on a deny (proven in the scout's scratch: four road taps queued, tool
  flipped to PLANT before drain → all four NOROAD-denied, nothing built; with
  a settle each becomes a road). The fix is to stamp the tool onto the tap at
  input time — but the inbox shape is snapshot-contract territory (#6211
  round-trips the inbox) and the checks read it, so it wants a deliberate
  pass, not a drive-by.~~
  #12850: shipped — the deliberate pass: every shell tap site (pointer,
  `Space`, the DEV `place` hook) stamps `TOOLVALS[toolIdx]` into the tap, so
  the inbox queues `[x, y, tool]` and `place()` builds the tool the player
  had in hand at press time. Script-driven taps stay legal: `tool ===
  undefined` queues `[x, y]` and the consume-time `g.tool` answers (the
  planner path stamps its tool in the same tick either way). The snapshot
  contract holds — `structuredClone` carries the stamp, and the fallback is
  nullish (`spot[2] ?? g.tool`) because a JSON wire drops `undefined` to
  `null`, so a restored city still digests a legacy unstamped tap.
  `citycheck` pins the scout's repro (four road taps queued ahead of a
  PLANT switch all build roads, charged at the road price) and the wire
  round-trip (the stamp survives, the legacy tap falls back).
