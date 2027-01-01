# OUTPOST — three depths of dwarf-style colony sim

Route `/outpost`. You are the **foreman**: you never touch a dwarf. You
designate jobs (DIG / FARM / RALLY / FORGE) and the colony runs itself —
idle colonists claim work off a priority queue and A-star to it.

## The look — RETRO

- **Remember:** a candle-lit ASCII burrow — one carved network of warm dirt
  rooms glowing out of a dark slate rock field, tiny gold `@` dwarves moving
  through it.
- **Technique:** monospace glyph grid. Every tile, worker and marker is one
  character on a solid tile body; screen-resolution canvas, no sprite sheets.
- **Palette and light:** night underground, one light source — the colony's own
  dig halo. Cool slate rock (blue > red) banded by Chebyshev rings from open
  ground: dig faces lit, deep field the darkest slates. Warm brown floor is
  the base warm hue; gold carries workers, ore and the beacon, and a hungry
  `@` is the colony's one readable famine signal — it warms amber → orange →
  red as hunger climbs and flickers inside the starve countdown (#12770).
  The anvil (#12786) is the one cool structure: a steel-blue `H` with an
  ember wash that stays inside its own tile — the glow never bleeds onto
  neighbouring rock, so the cool-rock / warm-zero pixel pins hold.
- **The one thing that gets real care:** the carved edge. Every dug tile that
  touches rock carries a warm lit rim sliver, so the colony reads as one
  carved mass instead of scattered pockets.
- **Must not look like:** BRITANNIA (pixel terrain map — ours is a glyph grid
  with solid bodies, no sprite tiles) and FOURHALLS (wireframe maze on black —
  ours is lit mass, not lines).
- **Ours:** the foreman, the dwarves and the beacon are our own colony-sim
  cast; the 1994 classic named in the brief is the bar for feel, never a model
  sheet.

## File boundaries (the honest seams)

| file | owns | never touches |
|---|---|---|
| `cave.js` | seeded generation (mulberry32), rooms, the SEALED beacon room, bush/ore placement | sim state, input, the DOM |
| `sim.js` | `step(gs, input)`: job queue, claims, A*, dwarves, hunger, ledger, descent | dice (`Math.random` is banned below cave.js), rendering |
| `planner.js` | the greedy autopilot: `decide(gs)` -> one designation; `plan(seed)` -> the proven run | the canvas, the player's keyboard (it uses only the input vocabulary) |
| `index.jsx` | canvas ASCII, input, attract replay, DEV hook | any sim logic — it only calls `step` |

## Load-bearing rules (each one earned)

- **The beacon room is sealed BY CONSTRUCTION**, and layouts whose beacon is
  already walkable are *retired by the generator*. A "win" with `dug==0` is
  a stroll, not a dig — and `outpostcheck` fails it per-depth on every seed.
- **A dig job targets rock; nobody stands on stone.** The digger paths to
  the nearest ADJACENT open cell (`digX/digY` is the swing, `tX/tY` the
  stance). Re-planning around the job cell is the bug `outpostplay` pins.
- **A death returns its claim.** `die()` sets `job.claim = null` — the job
  re-enters the queue and someone else finishes it. The mutation harness
  puts the leak back every run and the live integrity scan must see it.
- **A resolved job leaves the queue** (`release`). The first version leaked
  claims on every resolve; the run still WON — which is why the probe is
  the live per-tick scan, not the win.
- **The foreman can take a designation back** (#12770 bullet 3): re-tapping
  a tile its own tool already marked cancels it — pending OR claimed (a
  cancel frees the claimant: `jobId` null, idle, the work stops where it
  stands) — and RALLY re-taps the beacon stairs to call the order off.
  World-posted pick jobs stay: they are the colony's foraging, not the
  foreman's orders, and the pick tool is not in the player's vocabulary. The
  autopilot never re-designates a marked tile (it skips queued tiles), so
  the proven runs and the attract replay stay byte-identical — `outpostcheck`
  pins that invariant.
- **The food ledger balances to the unit every tick**:
  `depot + carried + eaten + rotten == start + harvested`. Ore mirrors it
  (`mined == ore + carried + spent`) — `spent` is the anvil currency.
- **The anvil is a currency, not a score** (#12786): FORGE spends 4 depot
  ore on a dug floor tile; while an anvil stands on a depth every pick is
  sharpened — dig dwell 20 → 13. A forge claim gated on ore ≥ 4 waits in
  the queue (no wasted trips), and a same-tick drain is answered by a SEEN
  `NOORE` refusal with the designation back in the queue. The autopilot
  never posts forge — the proven runs and the attract replay stay
  byte-identical; the anvil is the PLAYER's spine.
- **Rally resolves from STATE**: `gs.rally && every living dwarf ON the
  stairs` — the only state that descends. Rally is absolute: a dwarf on
  the stairs waits there and pick jobs may not pull it off (#10510 — once
  farms actually ripened, their priority-2 pick jobs stole dwarves off
  the stairs and the run timed out with a full larder). Starvation still
  pulls dwarves off the stairs and back; the chain can't fake it.
- **Hunger is a clock, and the clock kills**: 8 ticks/unit, 100 to peak,
  40 ticks at peak with an empty depot and a dwarf dies.
- **A refusal must be SEEN.** Every deny event carries `why,x,y`; the shell
  flashes the tile red with the reason; dwarves sharing a tile paint a cyan
  count-digit; and play keeps a one-line glyph legend. `outpostcheck` pins
  the event, `outpostplay` pins the pixels.
- **The legend carries the play-scale tints** (#10494 gap 2): white `@`
   is a dwarf at rest, gold `@` is hauling, red `@` is hungry, green `o` is
   a ripe crop — a stranger maps every worker without the footer row. A
   gold `o` inside a dug room read as ore (the look page puts gold on
   workers, ore and the beacon ONLY), so crops live in the farm's green
   family, from seedling `,` to ripe `o`.

## The run the harness proves

`plan(seed)` is the autopilot: farms first (2+depth plots), then the
tunnel — ONE path, prettiest-first (#12770 bullet 7): the 0-1-BFS says how
far the front is and the stroke count IS the score — once a bore exists it
is extended (never paralleled) and always grows from the point nearest the
beacon, grazing the ore seams it passes; then the
hunger-gated rally — the foreman holds it while any living dwarf runs hunger
>= 90 (the breach is done; the colony forages and eats first) so the colony
never assembles hungry and starves the round trip. Its proven run IS the
attract demo, tick for tick, and the SLACK RULE re-runs every seed with
`dwarfCut: 1, foodCut: 1` (one fewer dwarf, one fewer ration): still wins,
every seed, or the build fails.

## Verify

```bash
npm run outpostcheck              # ~20 s, Node only
npm run outpostcheck -- --mutate  # +10 mutants, each MUST die
npm run dev                       # another terminal
npm run outpostplay               # Chrome, real keys, pixels vs state
```

## Honest gaps

- **CLOSED (#12770 bullet 4): bush density was generous — the food economy
  never bit.** The scatter ran 8+2·depth percent and a bush paid 3 rations:
  supply ran 4.5–11× demand, the larder ended at 73–94 food and famine was
  unreachable — starvation only ever showed via losses, the DebugKit or the
  harness, never at the player's elbow. **Built:** the scatter thinned to
  4+depth percent (topped up deterministically to the audit floor of three
  bushes, so no depth starves by generator accident) and a bush now pays
  1 ration. Supply fell to 18–24 against demand of 4–15 (surplus 1.3–4.8×):
  the larder ends lean (5–16 food; seed 4 dips to 2 mid-run — famine is
  reachable), the FOOD chip stays a managed number, and the hunger ramp
  (#12770 bullet 1) climbs into amber and orange for real. Every proven run
  still wins 4/4 and the slack rule holds; `outpostcheck`'s FAMINE ECONOMY
  section pins the lean larder and the reachable famine on all eight seeds.
- **CLOSED (#12770): dwarves shared tiles — corridors filled up visually
  and a crowd read as one mass.** Body blocking now: a dwarf never steps
  onto a tile another dwarf holds; blocked, it waits, then re-routes around
  the crowd (A* with the crowd as walls), and a dead-end squeeze finally
  pushes through — onto a tile held by exactly one — so nothing can
  deadlock. Rooms stay open: the beacon, the depot and the entrance are
  where the colony gathers. Measured over every proven run, open-ground
  sharing fell from ~20% of ticks (valve defused) to ~1.9%, and no open
  tile ever holds three dwarves; `outpostcheck` asserts both.
- **CLOSED (#12786): ore was score only — the mined currency bought nothing.**
  The issue named the job queue + A* as the muscles and asked for one craft
  use: the FORGE tool spends 4 depot ore on an anvil on dug ground, and while
  an anvil stands on a depth every pick is sharpened (dig dwell 20 → 13) —
  the mined ore feeds the dig itself. The anvil rides the same priority
  queue (kind `forge`, between pick and dig) with an ore gate in the claim
  and a SEEN `NOORE` refusal on a same-tick drain; the ore ledger grew a
  `spent` term (`mined == ore + carried + spent`), the HUD chip reads
  `ORE 6 · 8 FORGED`, and `outpostcheck` proves the gate, the spend and the
  sharpness. Autopilot never forges — the proven runs are untouched. A tech
  tree stays its own issue.
- **FIXED (#13187): one hand-dug pocket froze the autopilot's tunnel.**
  The frontier rule (#12907) demanded every new front BEAT the bore's
  frontier — but the rock around ANY bore sits exactly one stroke deeper
  than the bore itself (the only way in is through it), so a bore dug by
  hand off the optimal wall could never be extended: every candidate was
  rejected, the colony foraged in place forever, and `outpostplay`'s driven
  run livelocked at depth 1 (the harness digs one rock near spawn before
  it drives; the proven runs, which dig no hand pockets, were untouched).
  The stroke-count score was already the real anti-wander — a dead-end
  front loses it every time — so the frontier rule is gone: the tunnel
  still extends ONE connected path and still grazes the seams, and the
  score is stroke-dominated, so a legal front always beats a deeper one
  (the proven runs pick identical cells, tick for tick). 8/8 seeds win
  proven + slack; the driven run wins after the manual dig.
- **CLOSED (#12770 bullet 7): the autopilot's tunnel was shortest-first, not
  prettiest-first.** It drilled scattered warrens (seed 3: a 16-cell race
  along row 0, the map edge), parallel bores with the stone between them
  never touched (seed 1: rows 7 AND 9), and cut perpendicular through ore
  seams without ever mining one (`minedOre=0` on every proven seed). The
  tunnel is now one intentional path: a bore is extended, never paralleled;
  the stroke count is the score, so the tunnel always grows toward the
  beacon; among equals it grazes the seams.
  The fast bore also exposed what the old slow dig accidentally hid: a
  colony that rallied hungry ate the larder dry off the stairs and starved
  the round trip (seed 5). The rally is now hunger-gated — held while any
  living dwarf runs hunger >= 90, so the colony forages and eats before it
  assembles. 8/8 seeds win proven + slack, zero casualties; the famine pin
  recalibrated with the hold (the leanest proven dip is now <=5, below
  FOOD0 — fail-once re-proved with BUSH_FOOD=3).
- **CLOSED (#11003): phone portrait — the ledger row and the glyph legend sat
  under the cabinet's own chrome.** At 390x844 the HUD chip row (DEPTH / @ / FOOD /
  ORE / JOBS) is one un-wrapping line that runs out under the WATCH pill —
  JOBS is the chip that gets clipped — and the bottom legend (`bottom-2`)
  lands inside the 212px pad band, so the D-pad and the T / FIRE chips cover
  "beacon" and "bush". A phone player cannot read the job queue or the whole
  legend mid-run. **Built in this PR:** the row wraps instead of clipping and
  the legend lifts above `--vcpad-h` (#8920's published pad band) on portrait;
  desktop is byte-identical.
- **CLOSED (#12766): the phone's only action verb was mislabelled.** The pad's
  A face read FIRE, but its verb is "post the selected job on the cursor" —
  nothing ever fires: a phone player pressed FIRE expecting a shot and
  designated instead, and the T (tool-cycle) face was the only correctly-
  worded button on the pad. The registry pad now declares `aLabel: 'POST'`
  (the #11970/#12060 face-label family) and outpostplay pins the face on a
  real touch page.
- **A designation cannot be taken back — CLOSED (#12770 bullet 3).** dig /
  farm / pick / rally are permanent once posted: a mis-tapped RALLY walks the
  whole colony toward the beacon with no cancel, and a mis-dug tile stays
  claimed on the queue until it resolves. The colony sims this one is modelled
  on let the foreman remove a designation; here the first tap was the last
  word. **Built in this PR:** the same-tool re-tap cancels a designation —
  pending or claimed (a claimed job frees its dwarf: the work stops where it
  stands, the claim was never the dwarf's private property) — and RALLY
  re-taps the beacon stairs to call the order off (`RALLY CALLED OFF`). The
  cancel answers with a `DESIGNATION CLEARED` toast and a falling sweep; the
  mark lifts off the map because the render reads `gs.jobs`. World-posted
  pick jobs stay — the colony's foraging, not the foreman's orders. The
  autopilot never re-designates a marked tile, so the proven runs and the
  attract replay are byte-identical; `outpostcheck`'s UN-BUILD section proves
  the cancel on both queue states, the freed claimant, the rally toggle and
  the autopilot invariant.
- **CLOSED (#12766): landscape hid half the glyph legend.** At 844x390 the
  one-line legend ran under the d-pad's right arm and the T / A buttons —
  "@ dwarf" at the head and "x dig" at the tail were the glyphs a landscape
  player could not read, and the legend is the only map from tints to
  meaning. Below `lg` the legend is now a centered column narrow enough to
  sit in the free middle band between the pad clusters; portrait (legend
  above the pad) and desktop (no pad) are untouched. outpostplay's landscape
  leg pins it clear of the d-pad, T and A.
- **CLOSED (#12770 bullet 1): hunger had no readable ramp.** The legend sold
  a red `@` ("hungry"), but the tint fired only at hunger 100 — the exact
  tick a dwarf either eats or starts its 40-tick (~0.7 s) starvation
  countdown. For the whole 800-tick climb the dwarf was white `@`: a player
  could not see famine coming, only the cliff at the end of it.
  **Built in this PR:** the `@` warms amber from hunger 40 and hot orange
  from 70, keeps the peak red, and flickers alarm-red while the starve
  countdown runs — render-side only, the sim's clock is untouched; the
  legend gained a `warming` entry.
- **Designations left no mark on the map — CLOSED (#12770 bullet 2, both
  halves).** DIG posts an `x` on the rock while it waits in the queue; FARM
  posted nothing on the soil until a dwarf plants it — a thin `"` at 53%
  alpha vanished at play scale, and the JOBS count chip was the only
  evidence a farm plot exists. **Built:** a designated plot now paints a
  tilled-soil wash (the seedling green at 40%) under a full-alpha `"` on
  the paint layer, so the plot square reads before a dwarf plants it.
  RALLY was toast-only — one line, then gone while the order stood and
  the colony walked. **Built:** while the order is up the beacon stairs
  breathe gold (the beacon's own hue, a tile-local wash on the anvil-ember
  law — the glow never leaves its cell) under a full-alpha `!` drawn small
  above the `>`, so the assembly call reads on the map for exactly as long
  as it stands, and the re-tap that calls it off removes it with the toast.
  The legend gained a `! rally` entry. Render-side only, the sim untouched —
  the proven runs stay byte-identical, and the autopilot's own rally pass
  means the attract demo shows the marker too.
