# SPY HUNTER

The arcade's 2D driving title: `/spy-hunter`. Two hand-scripted road stages
of the 1984 highway, the weapons-factory intermission between them, and the
bridge-demolition river-run finale — then the mission LOOPS, the way the
arcade never ends. 256x224, all art and audio synthesized at runtime.

## The contract that keeps it honest

`sim.js` is pure `step(state, input)` — zero `Math.random`, zero DOM — and
`script.js` is the traffic as **data**: every enemy is `{t, type, x}` fired
off the stage clock. That is what lets `scripts/huntercheck.mjs` project the
road as data before anyone drives it: oil may never seal all three lanes
(spinning has no answer when there is nowhere to land), nothing spawns
off-road, every scripted car reaches the driving row, every stage carries
its missile crate AND the boat that makes missiles matter. The intermission
is audited with the same contract: every scripted weapon spawns on the line,
the line feeds the chute, the gun can reach every item, the clock ends the
stage, and nothing in the factory can kill. A road that can't be won is a
build failure; so is a factory that can.

## Why the autopilot simulates instead of scoring

The first planner priced threats with hand-drawn rings around each hazard
(danger inside 17 px, deterrence inside 26). It lost twice, the same way:

- **The equilibrium trap.** Two lanes straddling an oncoming column each
  scored "deterrent + move cost" — a tie the loop broke by alternation, so
  the car twitched 2.2 px per tick and got run over standing still.
- **The hidden interaction.** A bomb falls straight through the *transit*
  of a lane change, and an oil spin drifts the car ~50 px into whichever
  lane the spin points at. No per-object ring can see either one.

The planner now clones the real `step()` and rolls it ~1.3 s per candidate
lane. The model IS the game, so nothing the game can kill you with is
invisible to the driver. Decision cost is ~2 s for a whole campaign — paid
once, on a timer off the first paint, and reused by the attract demo.

The rollout fixed the twitch's cause but not its shape: a reward lane (a
crate prices -600, a kill -70) can outbid every other lane by hundreds, and
two of them 60 px apart flip control every tick as the player-relative grid
shifts under the car's steps — the equilibrium trap wearing a new face.
#7387 added the half the cost function could not: `decide()` COMMITS to the
lane it picked; the committed lane's own rollout is the only re-check (dead
or arrived re-picks, alive stays the course). Loop 2's river had killed the
first autopilot with 35 ticks of x=65<->68 oscillation inside the 1700-heli's
bomb column — every rollout counting the bomb down while the two cheapest
lanes fought over the wheel. Commitment walks out of it.

## Where the harness found REAL bugs

- The boat object had no `type` field. Missile kills booked `kind:
  undefined`, so the campaign happily *made* boat kills while every
  consumer "reported" none. The gun-can-reach-the-river probe found it
  because it asserted the kill, not the explosion.
- Two of six mutants survived their first probes, both probe bugs, both the
  same lesson: **a probe that reads the event instead of the behavior**
  survives exactly the bug it is supposed to catch. `spin=0` still pushed
  the 'spin' event (the probe now requires the spin DURATION — control
  actually stolen); a never-cooling gun still fires one sputtering shot
  through a re-lock (recovery is now a sustained burst).

## Rules the arcade promised (each pinned in huntercheck)

- The road cannon can NEVER touch the boat; missiles can, and it comes back.
  Missiles home on the nearest vehicle — a laker 2 px closer steals the
  salvo (correct behavior; it once masqueraded as a broken missile until
  the probe cleared the road).
- Oil grabs once per slick, spins for `CFG.spin` ticks, steering is dead
  throughout, then you recover. Respawn glass makes you briefly immune —
  including to oil (a harness that flooded immunity graded an invincible
  car and called the road dead).
- The gun overheats at `heatMax`, locks cold, and recovers through
  cooling — not through the trigger.
- Grass kills slowly (`offMax` ticks), the wall kills now, Sweepers push
  instead of killing, and a car that runs you over is never credited as
  your kill — the ledger check recomputes `score` from booked events.
- Bonus crossing pays 0 or exactly 2000, once.
- The mission never ends: the last stage's clear books the MISSION COMPLETE
  beat, then the mission loops inside the same credit — score and lives
  carry, every road/river threat runs faster (capped) on each loop, and
  every loop ≥ 1 brings a DENSER road (#7343: the roster deepens — roads
  only, saturating at loop 2).

## The weapon rack (#7242 stage 1 — roster + weapons)

The G-6155's rack cycles **vulcan → missiles → smoke → oil** (ArrowUp/Down
or the pad's d-pad cycle it; tapping a HUD chip selects directly). The
trigger fires the SELECTED weapon; the legacy missile button (X) bypasses
the rack, so the proven campaign, the attract replay and the slack rule stay
byte-identical no matter where the rack points. The vulcan keeps its own
cooldown and buffered trigger; missiles/smoke/oil fire on a shared rack
interval (`CFG.rackCd`) — a held trigger is a rhythm, not a magazine dump
(the browser probe caught the dump before the pin did). Each weapon carries
its own ammo:

- **Vulcan** — infinite, but the overheat contract above is untouched.
- **Missiles** — the crate economy (`+3` per crate, the slack rule's lever).
- **Smoke screen** (start 2, `+2` per Supporter crate) — a cloud that hovers
  over the drop point; enemy shots crossing it are annihilated. Your own
  shots fly through: the smoke is not a wall for the one who laid it.
- **Oil layer** (start 2, `+2` per crate) — a slick behind the car; wheeled
  enemies that touch it spin ONCE per slick, control stolen for the full
  spin (the player's own oil contract, mirrored onto the road). The heli
  flies over it, the boat stays on the water, and your own slick never
  grabs you.
- **The black interceptor's PIT** — the rambler keeps its ram tracking, but
  alongside you it shoves toward the nearest verge: control theft, not a
  kill. Oil stolen its control? It cannot pit.

Roster verified against the 1984 Bally/Midway cabinet; the one noted
disagreement: the cabinet's only low flyer is the bomb-dropping helicopter,
so low aviation is modelled as `heli` (issue #7242's design comment).

## The weapons-factory intermission (#7242 stage 2)

Between the two road stages the campaign enters `INTERMISSION — WEAPONS
FACTORY`: a side-view factory where the enemy builds its hardware. Weapons
enter at the left as **parts** (`facSpawnX`), ride the conveyor at
`facLineV`, and assemble in three visible stages (parts → frame → finished,
`build` 0..1) toward the **chute** at `facShipX`. Roster in `FAC_TYPES`
(`sim.js`): rocket (hp 1 / 400), tank (3 / 600), chopper (2 / 800),
speedboat (2 / 700) — armor is the difficulty curve, and every chip is
visible (notches chewed into the silhouette + a spark glint).

The contract the audit enforces:

- **The line is data.** Spawn events are `{t, type}` in `script.js`, fired
  off the same stage clock as road traffic. The audit projects all 17:
  spawns match the script, the chute feeds, nothing over-delivers.
- **The gun reaches the line.** Vulcan bullets and missiles both answer to
  line items; a hand-placed 3-hp tank proves the armor falls chip by chip
  before the kill books (a hp-1 rocket would prove nothing).
- **A shipped weapon is the enemy's, not yours.** Reaching the chute books
  a `ship` event (toast + lamp flash + shipped counter) — never a death.
  The price of a missed shot is a harder road, not a lost life.
- **The intermission is a breather.** No walls, no grass damage, no enemy
  fire; the boat stays `state:'gone'` in its river for the whole stage. The
  audit parks the car at the wall with the trigger hot for the full clock:
  zero deaths, lives untouched.
- **Road weapons stay road weapons.** Smoke and oil refuse to fire here and
  spend nothing (the limit is not theatre in either direction).
- **The clock is the threat.** ~30 s (`ticks:1800`) and the stage ends
  straight into the banner — no bonus crossing; that one belongs to the
  road. The shift-clock strip on the wall empties as it runs out.

The autopilot's factory branch is one rule — align under any `run` item and
fire — and the proven campaign re-wins through it (the slack rule counts
factory kills too). The scene draws in the road's own pixel language:
integer rects, `texHash` texture, every machine/piston/rotor/lamp on the
world clock (pause freezes them mid-stride), factory music a lower
mechanical pulse with the press keeping time.

## Intermission two: the bridge and the river run (#7242 stage 3)

The campaign's last stage (`kind:'river'`, `bridgeTicks:900`, `ticks:2400`)
is one stage in two acts. **Act one, the bridge** (`stageT < bridgeTicks`):
the deck IS road asphalt — `paintRoad` first, then water, railings and
piers over it, so the continuity reads. The sim's walls (x<16 / x>204) are
drawn exactly there: railing posts over open water, piers standing in the
current at the 61px expansion joints, foam at the waterline, warning lamps
on the world clock. Demolition events drop **rubble spans** — solid
(`RIVER_TYPES`: log, rock, rubble all `isSolidType`), with armor far past
any chip (hp 1e9: the gun cannot chew a fallen span, and the draw shows no
spark for a reason). The bridge is a slalom, not a shooting gallery; oil
still works on the deck (the sim refuses it only `inRiver`).

**The launch** (`bridgeTicks`) is booked once by the sim: it clears
`ents`/`eshots` and pushes `{type:'launch'}`. The renderer answers with a
sweep, a shake, a toast — and the car becomes a boat **from the launch,
not from the stage**: the switch is `inRiver`, never `isRiver` (a browser
shot caught the car sailing the deck; the wheels leave with the hull).

**Act two, the river run**: the channel widens between dried banks
(reeds, driftwood, mud), the boat clamps to 30..194, and the roster swims:
logs and rocks drift as solids, **mines** sit armed (horn + lamp),
**patrol boats** rush down-screen at vy 4.4 and fire one aimed shot per
pass (wake trails up), and supporter **rafts** carry the same missile/gun
crate contract as road supporters. Water shimmer rides under the road riff
in the boat act (`playNoise` on a 28-tick half-cycle).

The stage clock is the threat again: at `ticks:2400` the far bank books
`stageclear` + the campaign **win** — no bonus crossing (that one belongs
to the road). `hunterplay` pins the act with seven real-key checks: rubble
spawns and the gun cannot chew it, the launch books once and clears the
bridge world, patrols spawn and shoot back, a real trigger kills a river
threat. The boat hull is row spans in the same pixel language (integer
rects, `texHash`, world clock) — pause freezes the wake mid-stroke.

## The full loop (#7242 stage 4)

The 1984 cabinet has no ending: after the river run the mission begins
again inside the same credit. So the last stage's clear is no longer a
terminal win — it books the **MISSION COMPLETE beat** (phase `'mission'`,
`CFG.missionTicks` ≈ 5 s): the world clears with it (nothing can kill during
the beat — the factory breather law generalized), a four-note fanfare plays
on the sim clock (pause freezes it mid-phrase; the riff rests), and the
banner draws the tally and the loop it feeds. Then **the loop**: `g.loop++`,
stage 0, the world rebuilt from data, **score and lives carry** (one credit,
one run), and the car keeps its place with the spawn immunity a fresh game
gets. The high-score board books the beat — the achievement moment — and
only on the play screen (the attract replay stays silent and books nothing).

**The ramp**: `loopRamp(loop) = min(1 + 0.1×loop, 1.5)` scales every
road/river THREAT's spawn speed, capped at +50% (loop 5+). Speed only — the
Supporter's resupply rhythm, the fire cadences and the tracking laws stay
law on every loop. The within-pass ramp already lives in the STAGES data
(STAGE 2 is denser, killer early).

**The deepening (#7343, river #7368)**: the ramp is no longer speed-only —
later loops also bring a DENSER road, and a denser river. `script.js`
carries `LOOP_ROSTER`: two hand-authored tiers of `{t,type,x}` overlay for
the two ROAD stages and the river run, merged by `stageEvents(stage, loop)`
— loop 0 IS the base table (the same array, so every loop-0 proof, the
determinism replay and the attract demo stay byte-identical), loop 1 merges
tier 1, loop 2+ saturates (an endless road is an unwinnable road). The
arcade's own answer to "the cabinet never ends": more traffic, which the
ramp then accelerates. The factory conveyor stays a breather every loop,
and the river's bridge act is law — the river's tier additions are river-run
only (t >= 900, the 12 demolition events untouched), and no supporter is
added: the crate economy and the slack rule's lever fire identically every
loop. The river tiers deepen the channel itself: tier 1 fills the gaps
between the base roster; tier 2 adds late-channel teeth placed past the
1700 heli's bomb window, so the mid-river path stays the one loop 1 proved.

The placement laws hold on the MERGED road by audit, not by construction:
`huntercheck`'s projection re-runs at loops 1-2 — oil never seals all three
lanes, nothing spawns off-road, every scripted car reaches the driving row,
the base table survives every merge (the crate/boat contract is law across
loops), and the deepening saturates (loop 5 fires what loop 2 does). Stage
1: 21 → 27 → 32 spawns; stage 2: 26 → 31 → 36. The river is audited the
same way over its own merged table — density, saturation, the 12-event
bridge act surviving every merge, every tier event on a lane center inside
the river-run clock, no supporter: 43 → 49 → 52 spawns. The projection's
ghost camera is pinned to the road center — pit mechanics drag a
non-steering ghost toward the verge and tracking cars follow it off-road:
camera noise, not a data violation.

**Winnability is proven, not assumed**: the proven autopilot — which prices
the real `step()`, ramp and deepening included, and commits to its lane
(#7387) — reaches the beat with zero deaths (the slack rule re-runs to the
beat), and clears loop 1's FULL chain with zero deaths: the deepened road,
the factory breather, the second road, the bridge and the deepened river —
every stage booked, the river's MISSION COMPLETE at chain tick 9520. The
chain drive then carries through loop 2's saturated chain — the ramp-1.2
channel where the 1700-heli's bomb cascade killed the first autopilot
(#7387: reward-lane oscillation inside the bomb column, fixed by commitment)
— and loop 2's river books MISSION COMPLETE at chain tick 19339, still zero
deaths (the whole proof runs ~15 s). The saturated loop-2+ table is proven
twice over now: by the density/saturation data law AND by the autopilot's
own run. A ramp — or a deepening — that kills the proven run is a ramp that
comes down.

The audit: the beat books exactly once per mission; the reset is total;
score and lives carry (`lives === CFG.life − deaths`); the ramp is capped
and the deepening audited on the merged data — roads AND river (density,
subset, saturation, placement laws at loops 1-2, the bridge act surviving
every merge, behavioral spawn counts); the beat spends no lives. Four
mutants guard the loop laws: `loopRamp=0` (the loop never wakes),
`loopRampMax=inf` (the ramp never caps), `missionTicks=0` (the beat is not
a beat), `rosterDeepen=0` (the roads and river never deepen — its probe
counts spawn ids booked over each stage clock, not table lengths).
`hunterplay` grades the beat → loop through the browser's stepping arm.

## Honest gaps

- **SHIPPED (#13082, scout round 2): the campaign wore three numbers for one
  stage.** The HUD's stage box and the clear card count the stages 1-4, while
  the start banner wore the data's own name — so on the second highway a
  player saw a box reading **3**, a banner reading **STAGE 2**, and a clear
  card reading **STAGE 3 CLEAR!** in the same run: three surfaces, two
  numbering schemes, no way to tell which stage just ended. Now `stageLabel()`
  (`script.js`) is the single source the box, the start banner, the clear card
  and the DEV state line all read — roads wear their ordinal, the
  intermissions keep their named banners — and four huntercheck pins hold the
  law. Mutation proof: reverting the label to the data name reddens two of
  them (363/365).

- ~~The river deepens on every loop now, but the autopilot winnability proof
  reaches loop 1 (the road precedent's bar — the first deepened loop). The
  saturated loop-2+ roster runs the same channel at ramp 1.2+, where the
  1700 heli's bomb cascade is a planner-robustness matter the density /
  saturation data law does not cover: a loop-2 autopilot proof does not
  exist yet.~~ CLOSED (#7387): the proof exists — the chain drive carries
  through loop 2's saturated river with zero deaths (chain tick 19339). The
  cause was the planner's, exactly as the gap guessed: a reward-lane
  oscillation (the equilibrium trap's descendant) parked the car inside the
  1700-heli's bomb column for 35 ticks; `decide()` now commits to its lane.
  The attract demo replays the proof — DEEP_STOP_AT_LOOP 3 carries it through
  the saturated river.

- **SHIPPED (#11023, scout round 1): the rack's refused weapons were silent
  dead ends.** A player who pointed OIL at the moving river — or SMOKE/OIL at
  the factory floor — and pulled the trigger got nothing: no event, no spend,
  no sound, no signal. In the campaign's finale, on every loop, the trigger
  simply read as broken. Now the chip wears its refusal before the trigger
  finds out (`rackInert`: the factory refuses smoke and oil, the river the
  oil; the chip dims, a faint yellow border keeps the pick readable), and a
  dry pull books one named `rackdry` per weapon per rack interval — the chip
  flashes red and a low blip answers, a rhythm, not a scream. The throttle is
  `p.dryCd` and never `p.rcd`, so the firing cadence the proven campaign and
  the slack rule are proved against does not move; the legacy X missile key
  stays silent. 13 new huntercheck pins; mutation proof: dropping the
  `inRiver` guard reddens five of them.

- ~~**The gun's HEAT bar is hidden below 640 px.** The HUD's HEAT label + bar
  is `hidden sm:inline`, so at phone width (measured 390x844: the span is
  `display:none`, w0 — desktop w97) a phone player has no continuous heat
  readout and no pre-warning before the gun locks cold for ~1.3 s; the
  overheat toast and the red OVERHEAT! lock text still land, but the bar that
  fills as the heat climbs — the desktop player's warning — never appears.
  A phone needs a compact heat indicator of its own, not the desktop's.~~
  CLOSED (#11059): the phone has its own readout — below the breakpoint the
  GUN rack chip WEARS the heat: a 2 px strip along the chip's bottom edge that
  fills with `heat/heatMax` and reddens in the last quarter (the pre-lock
  warning), in the chip-wears-its-state language #11023 opened; desktop keeps
  the labeled HEAT bar untouched. The top HUD row at phone width was too
  crowded for a second inline bar (LOOP + OVERHEAT! together overflow it), so
  the strip costs zero layout. `hunterplay` grades the strip at 390x844
  (exists, fills, reddens) and guards the bar at 1280x720.

## Slack rule

The proven campaign (the beat + the loop, zero deaths, 50 kills) re-wins
with one fewer missile per crate, two fewer, ZERO missiles, and one fewer
life. It fires 6 missiles and catches 8 crates in the proof — including the
rack's smoke and oil resupply — so the slack claim is not vacuous. "Win"
now means the beat: the campaign is proven to the MISSION COMPLETE booking
and the loop that follows it, and that loop's deepened road is re-won by the
same autopilot.

## Files

| file | role |
|------|------|
| `sim.js` | pure machine: geometry, entities, weapons, stage flow, events |
| `script.js` | the stages as data (`{t, type, x}` + lane centers; the factory's `{t, type}` line; the per-loop `LOOP_ROSTER` overlay, #7343 roads / #7368 river) |
| `planner.js` | the autopilot (simulative rollout + lane commitment, #7387; the attract demo, the harness oracle) |
| `index.jsx` | renderer, audio riff, attract replay, DEV hook, DebugKit |

`huntercheck` (Node) is in the `static` CI gate with `--mutate`;
`hunterplay` (real keys, pixels) runs in `smoke`.

## Spy Hunter

**SPY HUNTER** (`/spy-hunter`) is the arcade's driving title: two hand-
scripted highway stages with a weapons-factory intermission between them
and a bridge-demolition river-run finale — after which the mission LOOPS
the way the arcade never ends (MISSION COMPLETE beat, score/lives carry,
capped speed ramp and a denser road AND river on every loop ≥ 1) — at
256x224, every sprite and the music riff synthesized at runtime. `script.js` is the traffic as *data*
(`{t, type, x}`), which is what lets `huntercheck` audit the road before
anyone drives it; `sim.js` is pure `step(state, input)` with zero
`Math.random`; the autopilot decides by **rolling the real sim forward ~1.3
s per candidate lane** and **committing to the pick** (hand-drawn threat
rings lost to the real box twice — see `src/games/SpyHunter/README.md`), and
the attract demo is that proven run replayed tick-for-tick — through loop 2's
saturated river included (#7387). Verify with `npm run huntercheck --
--mutate` (in the `static` gate) and `npm run hunterplay`.
