# PAPERBOY — the route is a proof, not a level file

## Look page (ART.md Rule 1)

- **Remember seeing:** a paper round at speed — a sunlit suburban street
  scrolling at pedal cadence, every leaned-into doorstep paying a streak.
- **Technique:** 256×224 pixels, smoothing off; the street is a pseudo-3D
  band-strip projection (sim, planner and painter share one geometry); the
  ground plane paints in rects and quads only, flat by the #186 law. The
  field's depth is planted, never banded: verge tufts/daisies/shrubs at the
  kerb, a white picket fence line at the outer property line (|x|=142,
  posts every 8u, rails stair-stepped between them), and sparser tuft and
  daisy rows beyond it out to the treeline (#11878) — every planted key
  >24 RGB from the grass green so the flat base stays flat under the gate.
- **Palette and light:** day suburban light — one grass green carries the
  field, warm wall tones carry the houses, the sun rides high-right as a
  Bayer-dithered halo; dusk and night themes take the later stages.
- **Night street lamps (#12827 gap 5):** IRON HILL's dark stretch carries
  slim posts (30k) on alternating kerbs at 150-unit pitch slots (offset 45,
  so they never share a slot with the 90m kerb trees or the 260+190i
  house/mailbox lines), the arm reaching toward the road, the head a warm
  Bayer-dithered halo in the same grammar as the moon, a low-alpha light
  pool on the asphalt. Only palettes carrying `lampPost` paint them — the
  day street never sees a post.
- **The route map (#12807):** the day's sheet is the banner's paper voice
  widened to a full page — newsprint stock, ink rules and fold ticks, a
  monospace masthead — with the street flattened into the theme's light:
  walk/kerb/road bands, rect houses with yard signs on the want doors,
  bundles, wrecks, crossing carts and dog lines at their own `s`. Every
  glyph a rect (#186 law); every number read from the ride's own data, so
  the sheet cannot lie about the route.
- **The one thing that gets real care:** the doorstep moment — the lean, the
  tumbling paper, the mailbox flag rising, the burst — the signature beat.
- **Must not look like:** FROGGER (top-down lane-crossing puzzle) and RALLY
  CO-DRIVER (night vector road). The difference is the camera: a behind-view
  chase down a lived-in street, in daylight.
- **Ours:** the boy, street, houses, mailboxes and carts are original
  drawings; the named classic (Accolade, 1989) is the feel bar, never a sheet.

The NES-style paper round: a projected band-strip road (256×224, all art and
audio at runtime), 77 doors across three routes, carts that sweep crossings,
dogs that lunge from the kerb, and a solver whose proven ride IS the attract
demo, tick for tick.

The game lives or dies on one contract: **the planner and the sim share one
geometry, and the sim is the law.** `planner.js` is a grid DP over
(tick, x-slot) that reuses `sweepBlock`/`cartAt`/the dog lunge from `sim.js`
verbatim; `papercheck` replays every solved route through `step()` and refuses
to believe a DP the sim doesn't honour.

## The rules that are load-bearing (each has a mutant that dies for it)

- **The door window is THE consumable.** A paper only lands if it crosses the
  door's `s` within `±16` AND you are leaned that way (`x ≤ −6` / `≥ +6`).
  Miss = a wasted paper and a dead streak. The slack rule re-proves every
  route with the windows **2px tighter per side, at full throttle AND at a
  crawl, with zero spare papers** — every one of those solves wins.
- **The first two minutes teach the window out loud (#10841).** Door 1 of
  stage 1 carries a coach beat — kerb-side chevron + "LEAN LEFT · THROW" on
  the door's own projection — retired by the first throw that resolves AT
  that door (a panic throw from far back does not erase the lesson). The
  `miss` event names its cause from the door geometry at the throw
  (`early`/`late`/`done`, plus that door's `s`) and the render layer says it
  in the existing toast; the lean flail says "HOLD THE LEAN, THEN THROW".
  **Fidelity note:** the plan's cause list was `lean`/`early`/`late`, but
  the lean gate burns an unleaned throw as a `lean` flail before a paper
  flies, so `lean` can never be a miss cause — the lesson rides the event
  that fires. `done` (in-window, already delivered) is the fourth honest
  case. The coach is render + event text only: geometry, the slack rule and
  the proven run do not move, and `papercheck`'s COACH section pins door 1's
  window (edge-land, causes, flail) with it on.
- **A cart closes the road behind its nose** (`carAhead` px of swept span).
  A cart (3 px/t) outruns the handlebars (2.4), so "beat it across" is only
  true AHEAD of the nose; the DP's blocked set encodes exactly that, and
  `carSweep=false` has a mutant that dies on it. (First version of this rule
  silently dropped the CFG guard in a rewrite — the probe caught a stale
  event, not the rule. That is in `papercheck` as a lesson.)
- **The dog lunge lands INSIDE its `s`-band** and crosses from its own kerb
  past centre: the doomed lane is between the dog's body and the middle, and
  the safe answer is the kerb it came from. `dogR=30` exists so the crossing
  overlaps the band — an early lunge is a decoration.
- **The DP must disagree when physics lies.** A `steer` mutant (0.3 px/t,
  grid inconsistent) must NOT produce a verified win — the replay witness,
  not the DP, gets the final word.
- **Subscribers are a route, not a score garnish.** `levels.js` carries a
  `wants` string index-aligned with `houses` ('w' = this door ordered the
  paper; the import audit throws on a length mismatch or a 'w' under a blank
  slot). Delivering to a want-house converts it: +`subBonus`, the yard sign
  comes down, and a bill is thrown onto the road — landing at a slot-index-
  derived spot (`x = side*(30+(i*13)%18)`, `s = door+70+(i*29)%50`, amount
  `[25,50,75][i%3]`) after `billDelay` ticks of beat and a `billFly`-tick arc.
  Riding over a landed bill pays `tip`; riding past it costs nothing but the
  money. Everything is derived from `i`, so the same route always throws the
  same money and the proven run catches `tips` on its witness. **Fidelity
  note:** the 1989 original re-visited towns, so subscribers threw on the
  return lap; these routes are one-pass, so the throw happens the moment the
  boy rides past after signing the house up. `subEcon=false` is the mutant
  that dies when the economy stops paying.
- **The breakage layer pays for anger (#12718).** A house that never ordered
  the paper is not a delivery — it is a target. A leaned paper that lands in
  a non-want door's window smashes it: a flat `breakPts` (75), no streak, and
  the window stays broken for the rest of the route — a second paper misses
  SMASHED, the way a delivered door misses DONE. The original's Breakage
  Bonus scored exactly this rage at non-subscribers' windows, lamps and
  statues (arcade-history.com; MobyGames lists "damaged non-subscriber
  property" among the scored actions). Both economies drink from one paper
  stack — every door takes a paper either way — so the slack rule's zero-spare
  ladder still fits, the proven run reads 43 subscriptions + 34 smashed of 77
  doors, and a route's PERFECT is now all its subscriptions served (the
  non-want doors were never deliveries to begin with). `breakPts=0` is the
  mutant that dies when the smash stops paying.
- **The mailbox is the EARLY route (#12827 gap 2).** On a house that ordered
  the paper a second target exists strictly BEFORE the door: the box window
  `[s−44, s−20]` (centre `mbOff=32` ahead, half-window `mbWin=12`) against
  the door's `[s−16, s+16]`, and the pin `mbOff − mbWin > wwin` keeps the two
  from ever touching — the window law EXTENDS, it never replaces. A box throw
  pays `mbPts` (100) over the streak ladder where the door pays 50 — the
  original's rule (MobyGames: "delivering to a mailbox is worth more than
  landing a paper on a porch") — and the house converts exactly like a door
  drop (subscriber, bill, sign down). Box and door are ONE consumable: after
  the box, the door misses DONE. The box only exists where the paper was
  ordered — a throw at a non-want house's phantom-box region misses `early`
  and smashes nothing, so the breakage layer stays pure. The planner never
  aims at a box (the DP is untouched; the proven run and the slack rule stay
  byte-identical): the mailbox is the gamble — lean early for the box, or
  lean late for the porch. The visible box sits at its own s-offset on want
  houses only, the toast says MAILBOX, and `mbOff=0` is the mutant that dies
  when the box steals the door's throw.

## The route's bed (#10840)

The ride was silent; the original's driving music carries the route. Three
ORIGINAL themes live in the shared `MUSIC` table (`AudioController.js`):
`paperboyDay` (Maple Street — C major, step 0.14, no perc; the morning is
clean), `paperboyDusk` (Radish Downtown — A minor, step 0.15, driving
eighths + a dum-tek chug) and `paperboyNight` (Iron Hill — D minor with an
E7 harmonic pull, step 0.12, off-beat teks; the fastest bed on the route).

A shell-state director in `index.jsx` (the DoubleDragon #8324 shape) runs
every frame: attract rides the day theme at **half gain** (the original's
attract had its soundtrack on), play rides the current stage's theme at full,
a stage change switches the theme, **pause steps the bed back to 0.15**
(#3047/#8324's law — the bed stays alive underneath, so resume does not
restart the loop from bar one), over goes silent under the dead/win sweeps,
and unmount stops it (#2336 — the bed belongs to the mount, not the tab).
The pedal lifts the tempo through the `setMusicStep` seam (crawl ×1.12,
cruise ×1.0, mash ×0.86) — the tempo carries the route. The crash ducks the
bus (Emberwood's law); door blips and tip cha-chings stay readable through
the bus contract itself (`MUSIC_BUS` 0.16 under the SFX bus), so no per-cue
duck spam. **The bed never enters `gs`** — `stateHash` stays byte-stable
(#2863's law) and `papercheck`'s sim purity is untouched.

`paperplay` proves it through the `_musicState`/`_peak` hooks (the
SuperMario precedent): half-gain attract bed, full-level play with the
sequencer advancing, an audible engine (peak > 0 on the analyser tap), the
pause step-back and its restore, and silence on the over screen.

## The win is a close (#10856 gap 2)

The route's end was one sweep — an ending, not a close. On the player's
screen the win now opens a ~550ms carry window (33 frames, shell-local
`winClose`, never in `gs`): `music()` holds the bed, `close()` opens the
wind bed to its own max (gain 0.05, cutoff 900 — `setLoopWind`'s law: the
speed bus is the only swell lever with headroom, since `setMusicLevel`
clamps at 1 and play is already there), and at the window's end
`playFanfare()` takes the over screen — Marble Madness's carry-bank law.
The attract demo's win keeps its sweep: that ending belongs to the witness.
`paperplay` proves the swell through the `_loopState` hook — a held bed
under a swelling wind inside the window, silence after the fanfare.

## The junction is a reveal (#10856 gap 4)

`stageclear` used to be a sweep + a toast while the street cut from day to
dusk underneath it. Now a newspaper-headline banner (`NEW PAPER` + the new
street's name, the retired street + bonus as foot lines) rides across the
road for the swap: 88 ticks, shell-local `banner` state (never in `gs`,
holds on pause), drawn last in `paint()` so it rides over everything,
including the attract demo. The final stageclear is the win's close above —
it gets no banner.

## Honest gaps

Scout round 2 (#12718, slot d, 2026-12-30): played as a player — attract dwell
on desktop 1280x720, a naive first-timer run on real keys (mash + sloppy
steer: 13 lean flails, 21 misses, 13 `empty` events, died on stage 2), a
skilled probe-driven full-series run (17 deliveries, 11 tips, died on stage 2
to the dog/cart roster), and phone 390x844 + 844x390 on CDP touch (tap-to-
start, stick drag, A/B taps, landscape); zero pageerrors on every leg. Held
against the 1989 Accolade/Atari original (Wikipedia's Paperboy article,
MobyGames, the GameFAQs Amiga manual, arcade-history.com). Ranked by what a
player would miss in the first two minutes:

- ~~The breakage layer: a paper thrown at a house that never ordered is pure
  waste~~ SHIPPED (#12718) — the original pays a Breakage Bonus for smashing
  non-subscribers' windows, lamps and statues (arcade-history.com; MobyGames
  scores "damaged non-subscriber property"). Built same session: a non-want
  door takes a smash (+75 flat, no streak), the window stays broken for the
  route, a second paper misses SMASHED; the HUD trades the redundant SUBS chip
  for SMASHED, the end card counts the wreckage, the attract copy teaches the
  smash, and papercheck's BREAKAGE section pins smash/pay/never-rebuild with
  the `breakPts=0` mutant dying for it.
- The end-of-day training course exists (#12724, slices 1–3): after any route
  clear in play mode the boy is handed to a 45-second BMX bonus course — four
  ramps that launch him over the full-width hurdles, six barriers that end the
  day with no life lost, fifteen bull's-eye targets worth 250 each (struck in
  mid-air too: a flight carries no y, so the original's air rule falls out of
  the geometry), a finish bonus of 100 per second left, endless papers, its own
  driving bed (`paperboyCourse`) and a TARGETS/TIME HUD relabel. Crash or
  timeout ends the course and returns him to the street he cleared from, with
  every earned point carried back; a failed FINAL course is handed back fresh
  (the route win stays pending). The sim side is `COURSE` in levels.js plus
  `makeCourse`/`stepCourse`/`endCourse`, pinned by papercheck's COURSE section
  (11 pins, 2 mutants), and the shipped witness line (`witness.js` COURSE_PLAN)
  clears 15/15 at MID pedal on tick 1600 with the ending hash pinned. Slice 4
  SHIPPED — the two honest gaps closed: the demo RIDES (the attract loop's
  final stageclear hands the course to the witness line, once per loop — a
  ~30 s finale; the course end resets the loop, so the demo never ends and
  the win sweep yields to the course bed), and WATCH has its course policy —
  the junction is the start line (fresh within grace, before the first
  release point, undriven), a fresh policy rides to the end and steps off,
  and the pill mirrors the rule. papercheck's slice-4 section pins the
  JSX-resident handoff/seat rules (source regexes) and adds the witness-line
  mutant (gravity up: the line cannot ride — caught).
- ~~No paper resupply on the route — the original's stack runs dry mid-route and
  bundle pickups reset it to full (MobyGames: "must collect additional bundles
  during play"; Edgepedia's history). Ours deals `houseCount + 6` per stage and
  answers `empty` when the stack is out — the naive scout run hit 13 `empty`
  events before it learned.~~ SHIPPED (#12763) — the cabinet's bundles are back:
  four tied stacks of papers stand on the walk between doorways on every route
  (alternating sides, spread across the ride), and riding over one resets the
  stack to the stage's full deal. A catch, never a crash, one chance per stack,
  and papers only ever move TOWARD full (a throw spends them; a bundle
  refills) — so `stateHash` carries the collection through `papers` with no
  bundle term, and the witness hashes stay byte-identical. The stacks draw in
  the crate's pixel language (cream sheets, shaded bottom, red strap) at the
  same proj() scale; the collect is a rustle under a lifting blip, a
  PAPERS RESTOCKED toast and cream sheets off the stack, and the attract copy
  teaches it. papercheck's BUNDLES section pins the route clearance (houses,
  dogs, carts, crates), the alternation, collect/never-recollect/miss-costs-
  nothing/full-is-a-ceiling, the papers-witnessed hash, and the
  `bundleGrabS=0` mutant dying for it. One honest note: the zero-spare slack
  audit runs with resupply OFF — the solver's kerb-hug line would otherwise
  collect a bundle mid-audit and the budget proof would measure the refuel,
  not the route.
- No week structure, no difficulty choice, no route map — the original is a
  Monday-to-Sunday week across three streets with score multipliers (Easy
  Street 1x, Middle Road 2x, Hard Way 3x) and a daily street-overview map
  between deliveries (Wikipedia; the GameFAQs Amiga manual). Ours is three
  themed stages at one speed: the progression reads as levels, not a week on
  a paper round, and the player never chooses their street.
  Slice 1 (#12774) adds the street choice — the multiplier half of the
  original's opening rule: C (or the CHOOSE STREET button) opens the scene,
  Easy Street ×1 / Middle Road ×2 / Hard Way ×3, arrows move the highlight,
  Space rides, Escape steps back. One `pay()` in the sim is the only place the
  multiplier touches money (all seven payment sites route through it; the
  course and a DEV stage jump carry the chosen street), the HUD chip and end
  card name it, and the default stays ×1 so every witness and pin is
  byte-identical. papercheck's STREET CHOICE section replays the proven run at
  ×1 and ×3 — identical event sequence, every priced event tripled — and the
  `payMult=false` mutant dies for it. ~~Still open: the daily route map~~
  SHIPPED (#12807) — the daily street-overview map below.
- ~~No week structure~~ — the week frame SHIPPED (#12798, slice 2): the run
  IS the original's week — seven days MON→SUN (`WEEK = [0,1,2,0,1,2,0]` in
  levels.js, the three streets cycling day % 3), one paper round a day, the
  training course after every day including Sunday, and the week ends on the
  Sunday close: the win card is WEEK COMPLETE, keeping the lives×100 bonus
  (Wikipedia: "seven levels, each corresponding to a different day from
  Monday through Sunday"; the GameFAQs Amiga manual: the week ends on the
  Sunday course with a bonus for remaining lives). `g.day` joins the sim
  state and `stateHash`; stageclear advances the day and loads that day's
  street; the HUD chip and the banners name the day ("TUE · RADISH
  DOWNTOWN"); the attract copy teaches the week and the original's Sunday
  rule — heavier papers that fly slower (`CFG.paperSpdSun`, feel only: the
  hit law is the throw's window judged at the crossing, so the planner never
  sees it). The solver's receipts are keyed by DAY (si cycles — MAPLE rides
  three of its days; the day never repeats), and the week exposed a real
  build bug: `solveStage`'s day length is now counted the way the sim counts
  it (accumulated pedal additions) — `ceil(len/v)` ceil()s one tick past the
  accumulated truth at an exact multiple (RADISH's 5600 at MASH's 2.8) and
  slides the cart phase off the chained game. MID, exact in binary, never
  changes, so the witness script stays byte-identical. papercheck's WEEK
  section pins the law, the MON→SUN walk, the day-aware hash, the slower
  Sunday flight with the hit law unmoved, the day-keyed receipts tiling the
  run, and the timeline itself; the `weekDays=6` and `paperSpdSun=PAPERSPD`
  mutants die for it (and the `wwin` mutant's old catcher was the phase bug,
  not the window law — its probe now pins the window's VALUE through the
  slack rule's own 12px boundary). ~~Still open: the daily street-overview map
  between deliveries~~ SHIPPED (#12807): the original's between-deliveries
  street overview is now the game's day boundary — the week opens on MON's
  sheet, and a mid-week course end folds into the NEXT day's map instead of
  straight onto the street (Sunday's win close and the demo never see paper).
  The sheet is a pure derivation (`routeMap.js` reads levels.js — the same
  doors, wants, bundles, crossings, dogs and the same `houseCount + 6` deal
  `loadStage` hands), drawn as the banner's paper voice widened to a page:
  the route flattened left-to-right with the yard signs, resupply, wrecks,
  carts and dog lines at their own `s`, the day's plan (PAPERS · WANTS ·
  SMASH, ×n when the street pays more), a legend, and the course outcome as
  the note. One fold action (Space/Enter/Z or a tap) rides the street; the
  sim never steps under the sheet, so nothing is spent reading it, and the
  map is shell state only — `stateHash` and every witness stay byte-identical
  (#2863's law). papercheck's ROUTE MAP section witnesses the data link per
  day against `makeGame`, pins the JSX doors, and the `sparePapers=0` mutant
  dies for the lie.
- The hazard roster is thin — the original fields cars, dogs, skateboarders,
  breakdancers, construction workers, rolling tires, lawnmowers, drunkards and
  a tornado (Wikipedia; MobyGames). Ours had three families — dogs, crossing
  carts, crates — and the scout's skilled run died to exactly those three.
  ~~The roster's second family~~ SHIPPED (#12827 gap 1): the skateboarder is
  on the street. One rider per stage (`riders: [{ s, side }]` in levels.js),
  s-triggered like the dog's crossing but with its own rules: the s-trigger
  commits the roll (`riderLead` px before the trigger, then the kid sweeps the
  full road at `riderSpd` px/tick), the sweep owns a lane (`riderHit` px half-
  width — a boy mid-band at the rider's x pays a life), the rider emits a
  `roll` event at commit (the close-range tell, a triangle sweep in index.jsx)
  and is GONE past the far kerb — it does not park at the kerb like the dog,
  so the lane it crossed is clear again. Dodge-only: the forward-scare loop
  stays dogs-only by design, so a rider is never startled into a different
  path. The planner blocks the union of the commit tick and the tick before
  (the sim's accumulated `s` can cross the lead one tick later than
  `ceil(lead/pedal)` says — a rider exactly one tick ahead made CRAWL fail
  until the union), skips riders gone at `riderSpd * k > 120`, and the route
  map draws the kid at its own `s` (papercheck pins the data link). Placement
  is locked by the audit row: ≥60px from houses and crates, ≥80px from dogs,
  crossings and bundles, no door window of its OWN side inside the trigger —
  MAPLE s=2540 (left), RADISH s=3220 (right), IRON HILL s=2800 (left).
  Still open: breakdancers from the original's list (the car shipped as
  family five and the drunkard as family six, both below).
- ~~The rolling tire~~ SHIPPED (#12827): the original's one hazard that moves
  ALONG the street toward the boy — every family before it crosses or stands.
  `tires: [{ s, x }]` in levels.js (IRON HILL s=4500, x=-18, the only tire):
  the s-trigger commits the roll (`tireLead` px before the anchor), the tire
  enters the world `tireAhead` px PAST the anchor and rolls back down the
  street at `tireSpd` px/tick, the `tire` event is the close-range tell (a low
  descending sawtooth rumble — distinct from the rider's `roll` and the dog's
  lunge), and it is GONE once it has rolled `tireTail` past the anchor. Dodge-
  only like the rider: a forward paper does not stop it, and a dormant tire
  (never committed) is not on the road — the collision guards on `tC`. The
  planner blocks the union of the commit tick and the tick before (the sim's
  accumulated `s` can cross the lead a tick late — the rider's law), only
  while the tire is within `tireS + pad` of the boy, and the route map draws
  it on the asphalt strip. `tireRoll: false` keeps the hill's tire inert — it
  never enters the world, and the mutant dies for the roll. The audit row
  locks the placement: fully on the road, run-out both ways, ≥60px from
  houses and crates, ≥80px from dogs, crossings and bundles. Still open: the
  rest of the original's list — breakdancers, tornado.
- ~~The lawn mower~~ SHIPPED (#12827 family four): the hazard with NO trigger —
  every family before it waits on the boy's s (the dog's lunge, the rider's
  commit, the tire's roll); the mower mows whether or not he is there. One per
  street (`mowers: [{ s, x0, x1 }]` in levels.js — MAPLE s=3790 band [-50, 14],
  RADISH s=1400 band [14, 56], IRON HILL s=2090 band [-50, 10]): the machine
  ping-pongs across its band at `mowerSpd` px/tick as a PURE function of the
  absolute tick (`mowerX` in sim.js — the same closed form the planner and the
  witness read, so there is no commit and no union in the DP block: pure
  timeline). The band reversal is the ONE event (`engine`, a low square cough
  in index.jsx — distance-filtered there, because a trigger-free hazard has no
  distance guarantee), and the collision is the closed form: `|m.s − s| <
  mowerS && |mowerX(m, tick) − x| < mowerHit`. The patrol starts at tick 0 with
  no spawn — the machine is mid-band wherever the week's clock has it, so the
  street is never empty of it. Each stage keeps one dry lane past the deck's
  reach (MAPLE right, RADISH left, IRON HILL right). `mowerMow: false` keeps
  the band inert scenery — no events, no collision — and the mutant dies for
  the mow. The audit row locks the placement: band fully on the road, anchor
  with run-out, ≥60px from houses and crates, ≥80px from dogs, crossings,
  bundles, riders and tires, same-family ≥100. The route map draws the band as
  a thin line with the machine's deck on it (papercheck pins the data link).
- ~~The oncoming car~~ SHIPPED (#12827 family five): the fastest hazard on the
  roster, and the only one with a TWO-STAGE sound. `cars: [{ s, x }]` in
  levels.js (MAPLE s=4550 x=20 right lane, RADISH s=5000 x=-20 left lane,
  IRON HILL s=5550 x=18 right lane — each stage's car owns the lane the mower
  does NOT): the s-trigger commits the drive `autoLead` px BEFORE the anchor
  (the horn — first stage, soft), the car enters the world `autoAhead` px past
  the anchor and comes back down the street at `autoSpd` px/tick, and the
  second, louder horn (a two-tone square chord — `carhorn` with `close: true`)
  fires once the car is within 90px, latched once per car. The keys are `auto*`
  because `carSpd`/`carAhead` already belong to the cart family. Dodge-only
  like the tire: the car never turns toward the kerb, a dormant car (never
  committed) is not on the road — the collision guards on `tC` — and
  `autoDrive: false` keeps the street's car inert scenery (the mutant dies for
  the drive). The planner rides the same LIVE-s law as the tire (block the
  union of the commit tick and the tick before, close the lane only while the
  car is within `autoS + pad` of the boy), so the proven run routes around it.
  The audit row locks the placement: fully on the road, run-out both ways,
  ≥60px from houses and crates, ≥80px from dogs, crossings, bundles, riders,
  tires and mowers, same-family ≥100. The route map draws the lane as a bright
  dash with the car's body and headlight dots on it (papercheck pins the data
  link).
- ~~The drunkard~~ SHIPPED (#12827 family six): the hazard that walks the
  street on his OWN clock — the stagger is the rule, the sway is only the
  render. `drunks: [{ s, from }]` in levels.js (MAPLE s=4160 from the left
  kerb, RADISH s=2500 from the right, IRON HILL s=3200 from the left — each
  anchor ≥80px from the nearest hazard): the s-trigger commits the stagger
  `drunkLead` px BEFORE the anchor (the `drunk` event — a slurred mumble, two
  descending sawtooth tones, fired once on his anchor), and the drunkard steps
  off his kerb (`from * 60`) crossing at `drunkSpd` px/tick with a
  walk/freeze cadence — `drunkWalk` walking ticks then `drunkPause` frozen
  ticks, forever — and is GONE once he reaches the far kerb (he never parks
  there, the rider's law). Dodge-only like the tire: a forward paper does not
  stop him, and a dormant drunkard (never committed) is not on the road — the
  collision guards on `tC` — and `drunkWander: false` keeps the kerb's man
  inert scenery (the mutant dies for the stagger). The keys are `drunk*`
  because no other family walks. The planner rides the closed form
  `drunkX(d, k)` — the commit tick itself is walk slot 1, the same convention
  the tick loop uses — blocking the union of the commit tick and the tick
  before and closing the lane only while the drunkard is within `drunkS + pad`
  of the boy, so the proven run routes around him and the form and the loop
  can never drift (witness 6f pins slot-for-slot agreement over two full
  stagger cycles). The audit row locks the placement: anchor with run-out,
  kerb start on the road, ≥80px from houses, crates, dogs, crossings, bundles,
  riders, tires, mowers and cars, same-family ≥100. The route map draws the
  kerb tick and the shirted dot on the walk (papercheck pins the data link).
- ~~One target per house — the original accepts a paper at the mailbox OR the
  doorstep, the mailbox worth more (MobyGames: "delivering to a mailbox is
  worth more than landing a paper on a porch"). Ours has a single door-window
  target, so the aim decision the original teaches never happens.~~ SHIPPED
  (#12827 gap 2): the mailbox is a second, earlier, narrower target on the
  want houses — the door stays the door, the planner stays the law, and the
  lean-early-for-the-box-vs-lean-late-for-the-door call is now the game's
  signature micro-decision. See "The rules that are load-bearing".

Ruled out by play, not filed: the attract (live demo on the proven route,
cycling copy, the WATCH seat), the phone pad at both sizes (tap-to-start,
stick drag x 0→64, A throws, B present, landscape reseats), the pause overlay,
the stage-clear banner, the win close and its fanfare. Polish notes for a
later pass — not gaps per #10816: the registry pad declares no aLabel, so the
phone A face reads the default FIRE instead of the game's throw verb (#11970
family), and the desktop HUD pill clips against the app-chrome rail at
1280x720 (app-level chrome; logged in the scout's issue, ArenaArchery
precedent).

## Files

- `sim.js` — the pure tick machine. s-forward + lateral x, bang-bang
  steering, carts on absolute tick phases, dogs keyed to your `s`, one
  `step(state, input)`, zero `Math.random` (papercheck throws on it). The
  street choice (#12774) lives in one place: `pay(g, v)` — every money site
  routes through it, `makeGame(stage, mult)` / `makeCourse(mult)` carry the
  street, and `stateHash` still hashes score (the ×1 default is byte-identical
  to the pre-street build; a ×3 run legitimately diverges the moment a point
  is paid). `makeGame(stage, mult, day)` carries the week's day (#12798):
  stageclear advances MON→SUN and loads that day's street, Sunday's heavier
  papers (`CFG.paperSpdSun`) fly slower while the hit law stays put, and
  `stateHash` sees the day.
- `levels.js` — three scripted routes: houses (one char per slot, L/R),
  `wants` (index-aligned with houses, 'w' = ordered the paper), crates, dogs
  (`s0` keyed), crossings `{s, P, ph, from}` (cart grid
  `ph + k·P`, enters at |x|=84, sweeps in 56 ticks, 79+ tick gaps). Palettes
  for day/dusk/night. Plus `COURSE` (#12724): the training course's geometry —
  four ramps, six barriers, fifteen targets — validated at import. And
  `STREETS` (#12774): Easy Street ×1 / Middle Road ×2 / Hard Way ×3, the
  1989 manual's opening rule. And `DAYS`/`WEEK` (#12798): the seven-day
  frame — MON..SUN, the streets cycling day % 3, Sunday the morning paper
  round back on MAPLE.
- `routeMap.js` — the daily route map's data layer (#12807): `routeMapFor(day)`
  reads the week's own schedule and that day's street (houseList, wants,
  bundles, crossings, dogs, crates, the `houseCount + CFG.sparePapers` deal) —
  a pure derivation, so the sheet the player reads before the ride IS the
  ride's plan. No state, no drawing; index.jsx paints it.
- `witness.js` — the course witness line (#12724): `COURSE_PLAN` (15 throws,
  in RELEASE order), `COURSE_LANES` and `makeCoursePolicy()` — the
  deterministic MID-pedal policy that clears the course 15/15. Slice 4: one
  source of truth for both riders — the demo handoff makes a policy at tick 0,
  a WATCH seat makes a fresh one.
- `planner.js` — `solveStage` (grid DP + lean-constrained throw ticks +
  candidate backtracking) and `solveGame` (the whole week chained — seven
  days, receipts keyed by day — absolute cart phase threading, one
  continuous witnessed run to the Sunday win). The day length is counted the
  way the sim counts it: accumulated pedal additions, because `ceil(len/v)`
  lies by a tick at an exact multiple and slides the cart phase off the
  chained game (#12798's build lesson).
- `index.jsx` — projection: `proj(x, dy)` (quads far→near, sprites scaled by
  the same `k`). paperplay samples THIS function to prove the drawn boy sits
  where the physics put him. Also the bed director (#10840): screen/stage/
  pause → theme, level and tempo, shell state only.
- `scripts/papercheck.mjs` — route audit (a window a crate/crossing would
  steal is a build failure), engine pins, the breakage layer (#12718: smash,
  pay, never rebuild the streak), the course (#12724: COURSE pins, the
  witness hash), the demo ride (slice 4: source pins for the handoff and
  the seat, the witness-line mutant), the street choice (#12774: the proven
  run replayed at ×1 and ×3 — identical event sequence, every priced event
  tripled — plus the tip/target/time-bonus sites and the scene's JSX laws),
  the proven run, the slack ladder, determinism, the route map (#12807: the
  data link witnessed per day against `makeGame`, the +6 deal pinned to the
  shipped contract, the JSX doors pinned), sixteen mutants.
  `scripts/paperplay.mjs` — Chrome, real keys only:
  timed throws, lean gate, crash ledger, death, restart, the street choice
  (#12774: button + C open it, arrows ride, Space confirms ×3 — and any key
  from attract opens the week on the day's map, the fold riding ×1 play,
  #12807), the day boundary (#12807: MON's clear folds into Tuesday's sheet —
  day, note, the world frozen under the paper, the Tuesday street back),
  pixels vs physics, the route's bed (#10840) —
   and the look of 1989, graded in pixels (#186): a column of fully-opaque
   road/grass pixels must stay flat — 3+ luminance edges (Δ≥5) or a 10th–90th
   percentile spread above 5 is the old two-tone banding (its steps are 6.1
   and 9.3; the threshold sits under both and above renderer rounding), and
   it fails. The percentile spread is what keeps a mailbox crossing the
   sample column from reading as banding. The boy's sprite mask must be
   taller than it is wide (the profile "bike is sideways" fails).

## Knobs worth knowing

`CFG`: `wwin` (16), `steer` (2.4), `PEDAL` [1.2, 2.0, 2.8], `dogR` (30),
`carAhead` (26), `carSpd` (3), `riderRoll` (true — the engine-switch knob: it
exists ONLY so the mutant `riderRoll=false` can turn the skateboarder
(#12827 gap 1) into kerb scenery), `riderLead` (40), `riderSpd` (3.6),
`riderHit` (9), `stun` (45), `iframes` (120), `subEcon` (true),
`subBonus` (100), `breakPts` (75), `tipR` (16), `billDelay` (10), `billFly`
(16), `payMult` (true — the engine-switch knob: it exists ONLY so the
mutant `payMult=false` can turn the street choice (#12774) into scenery). Grid `G`=0.8
is 3 slots per steer tick; DP slots and sim positions coincide exactly at
2.4 px/t so DP x-positions ARE sim positions.

`paperplay` once raced the crash section by seeding `s` inside the crate's
band — the harness can't cheat, but it can be sloppy: seed OUTSIDE the band
and let the clock carry the boy in, like a player would.
