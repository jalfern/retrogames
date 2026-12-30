# MISSILE BATTLE (`/missile-battle`)

Missile Command done honestly: every warhead that ever falls is **named in a
script**, every intercept is pure intercept math, and the attract demo is the
autopilot's own proven run replayed tick-for-tick through the same `step()`
the player drives. Not the original Missile Command clone that shipped in the
initial commit (`/missilecommand`, still there, untouched) — this is the
harnessable rebuild #73 asked for: *"vector-field simulation + deterministic
attack waves."*

## Look (ART.md Rule 1)

- **What the player should remember seeing:** six cities and three batteries
  seated on a mountain ridge under a star sky, and the moment a chained blast
  swallows a splitting warhead whole.
- **Technique:** 256×224 canvas at 1:1 sim units — flat vector shapes with
  glow trails (missiles, interceptors, blast rings), everything else pixel-flat;
  no sprites, no assets.
- **The trail law (#10990):** every trail is TWO passes — a wide faint
  underlay halo under a bright tapered core — so a falling warhead reads as a
  falling line and a shot as a rising line at play scale, against the sky's
  negative space. Warheads ride 44 frames of memory; interceptors the same
  law over 14 plus a small head glow (they cross the sky in seconds; a long
  tail would clutter it). The spent tell keeps its dimming on both passes.
- **Palette and light:** night navy to horizon bloom with a fixed star field
  (#3990), and one reason for it: the sky is the battlefield's negative space —
  every trail and chain reads against it. Structures carry the only colour:
  teal cities, violet batteries, cyan-west / amber-east in the duo sectors.
- **The one thing that gets real care:** the blast chain — material hue per
  source (`iv`/`chain`/`city`/`base`/`dud`), an expanding shockwave ring at the
  edge, and the crater the ridge keeps after a structure falls (#3979).
- **What it must not look like:** POLARITY — same navy void and stars, but
  there the field is a fog under the ship; here the ground is data (a named
  RIDGE table) and the sky is empty on purpose. SPACE INVADERS — same dark
  sky, but a marching sprite grid; here every enemy is a named script entry.
- **Ours.** Cities, batteries, ridge and the MIRV menagerie are original
  designs; Missile Command (Atari, 1980) is the bar for feel and rules, never
  a model sheet.

## File boundaries

| file | job |
|---|---|
| `waves.js` | the attack scripts: `{t, kind, x0, ti, spd, split}` entries. Three barrages: FIRST SALVO, SATURATION (two bombers + the first weaver + the first killer satellite), GRAND BARRAGE (weavers that shed MIRVs; two `jinks: 2` veterans; the finale's satellite). No random exists in this file. |
| `sim.js` | pure `step(state, input)`. Batteries with coverage arcs, interceptors that fly to a point, a blast that expands and **chains**, MIRV siblings that converge on their parent's city with a speed spread so their arrivals stagger into each other's chain blast. Cities rebuild between waves (classic), which is what makes every wave a closed, re-solvable puzzle. |
| `planner.js` | the autopilot: least-ground-ETA first — but a warhead with an unspent split is answered by its SPLIT-ETA (mothers die before they multiply, #2379), intercept scanned tick-by-tick against the *exact* enemy motion law (the weaver's sine and its committed jink), batteries picked least-loaded so every tube keeps its slack. |
| `index.jsx` | shell + renderer at 1:1 pixel-per-sim-unit, the `__mbTest` hook, DebugKit with a PROGNOSIS that re-solves **the live mutated board** (not just wave tops). |

## The rules that are load-bearing

- **A blast is born breathing.** A blast created at `r=0` was filtered out
  before its first growth tick — chain kills had *never fired anywhere*,
  including the "proven" runs, until the harness pin proved it. The proof a
  chain exists is a `kill` event with `chain:true` **8px outside the main
  blast's reach**, not a vibes check.
- **Ids live in the game state (`g.nextId`), not in a module global.** A
  module-global `eid` made two games hash differently and made two states
  that should be identical differ — determinism is per-game.
- **NaN slips past `>` comparisons.** `vy > maxVY` is false when `vy` is
  NaN, and `JSON.stringify` prints NaN/Infinity as `null` — a bomber without
  a `spd` poisoned its whole drop line and the logs lied. The spawn guard is
  `!(vy <= maxVY) || !Number.isFinite(vy)`.
- **Firing at the present tense is a legitimate miss.** The blast cannot
  chase a receder; intercept math (and the browser driver) must aim at
  `dist/ivSpeed × vy` ahead. The harness that aims at the *current* enemy
  position fails the game honestly.
- **A spec field is not a fact until the sim compiles it.** The wave scripts
  declare bomber altitudes and the audit read them lovingly — while
  `spawnEnemy` hardcoded `y:-4` for every kind and bombers cruised invisible
  above the aim band, unkillable by anyone (#2306). The audit's numbers were
  true of the script and false of the world. What a spec promises must be
  pinned against the spawned state (`missilecheck` BOMBER HUNT: `e.y` must
  equal the script's `y`, and the cruising altitude must sit inside the aim
  band).

## Two-player alternating batteries (#2473 — the arcade's second console)

Original: **Missile Command** (Atari arcade, 1980) — 2P splits the map and
takes turns under the sky. Five features, all honoured:

1. **Sectors**: the map is a border — P1 the cyan west (cities 0–2 + the west
   battery), P2 the amber east (cities 3–5 + the east battery). The middle
   battery is the shared reserve either defender mans; each player's own two
   tubes are always theirs.
2. **Alternating waves** (`g.seat = wave % 2 + 1`): each barrage is one
   player's defense turn. The named scripts in `waves.js` are never
   re-authored — `retarget()` folds every entry onto the defender's sector
   (`SECTOR_TI`: city k → slot k%3 of your three, west/east batteries map to
   yours, reserve stays central) and flips the spawn column (`W − x0`) so a
   seat's wave is the same script mirrored into its own sky. Deterministic,
   replay-stable, still zero-random.
2b. **Square parity (#3971)**: three waves can't alternate fairly — seat 1
    defended waves 1 and 3 while seat 2 got the single middle wave. Duo now
    fights a SIX-wave set (waves.js `WAVES_DUO`): two scripts per barrage,
    parity even, seat 1 mans the originals (waves 1, 3, 5) and seat 2 the
    twins (waves 2, 4, 6) — each defender mans one script of every class and
    both ride the same ascending ladder. Each twin is the **mirror ghost** of
    its original (`mirror()`: every column flips `x0 → 256 − x0`, bombers
    cruise the other way, weaves flip `amp → −amp` so the sine mirrors too,
    while targets, speeds, splits and the drumbeat are identical). After the
    sector retarget the pair folds to the same warhead multiset per sector
    city and the same arc balance the solo economy was tuned against —
    fairness by construction, and `missilecheck` proves both GRANDs hold at
    slack. The escalation table rides the script's class flag (`esc: true`),
    not the wave number, so the duo SATURATION pair still teaches the plain
    escape and both GRANDs escalate. Solo still plays the frozen trio
    (`CFG.duoSet` switches the whole law; the `duoSet off` mutant must die).
3. **Per-player ledgers**: kills credit the defender of the wave; the
   wave-clear bonus splits per seat (own tubes, own cities; the reserve's
   leftover rides to whoever defended, since only they could spend it).
4. **Fallen sector + rescue**: a side whose three cities all die during a
   wave is OUT — its tubes are manned by the survivor from then on (the
   arcade's carry-the-flag end). The war ends when BOTH sectors go dark;
   reach the end of GRAND BARRAGE and the sole holder (or the higher ledger
   if both held) tops the board. (#3971 fix while extending to six waves:
   `seatForWave` checked `g.out[s]` — a 1-based index into the 0-based `out`
   — so a fallen seat 2 kept defending its own turns; it is `g.out[s - 1]`,
   pinned both directions in `missilecheck`.)
5. **CPU seat first** (AGENTS.md multiplayer rule): the menu cycles
   SOLO → YOU + CPU SEAT → 2 HUMAN with **M** (attract only). The autopilot
   drives seat 2 through the same `decide()` that proofs the attract demo,
   and it stands down at the sector line because the ownership law lives in
   the sim, not the shell. On the autopilot's waves the human console is
   DARK — no launch, no refusal, the arcade's dead second panel. 2 HUMAN
   shares ONE aim control — arrows + Space on a desktop keyboard, taps on
   the phone — alternating by turn, and there the sim's `denySeat` voice is
   what a crossing hand hears. There is deliberately no second touchpad.

**Byte-safety**: every law short-circuits on `!g.twoP`; the seat/ledger rides
`stateHash` only when duo is on (the `amoExt` pattern — the frozen solo hashes
cannot move). The duo economy: `CFG.duoAmmo` adds 6 per tube because a sector
defender mans two tubes against the whole named barrage; the slack rule
lowers `ammoWave` and the duo budget follows, and every duo wave still holds
both sectors at 13/tube (`missilecheck` ALTERNATING section).

## Terrain — the ridge and its craters (#3979)

The arcade sat its cities and bases on a mountain-ridge vector silhouette and
every hit left a crater. The rebuild shipped with a flat horizon (a ±7px sine
wobble) and vanishing impacts; #3975 called it, #3979 fixed it.

- **The ridge is data, not noise.** `sim.js` exports a named `RIDGE` control
  table (x, height above `groundY`) and `ridgeY(x)` interpolates it — deterministic,
  zero `Math.random`. Control columns dip to **exactly** `groundY` at each city
  (54/82/110/146/174/202) and battery (16/128/240) column, so every sprite stays
  seated exactly where the renderer draws it and `missileplay` samples it; peaks
  (up to 26px) rise between columns and at the screen edges. The renderer fills
  the silhouette and strokes a faint crest rim.
- **Craters are state-derived.** `cratersFor(g)` returns one scar at the column
  of each city/battery destroyed this wave; the renderer carves a scorched notch
  there. Nothing is stored in game state — the scar is a *reading* of `alive`
  flags — so the frozen solo `stateHash` cannot move (TERRAIN pin 6 proves flipping
  both switches leaves the hash byte-identical). Cities/bases rebuild between waves
  (#2473 law), so craters clear on the rebuild: honest to *this* barrage.
- **`CFG.ridgeOn` / `CFG.craterOn`** are the mutation switches. `missilecheck
  --mutate` turns each red (`ridgeOn off` flattens the horizon; `craterOn off`
  erases the craters), so the polish is load-bearing, not a decorative constant.

This PR ships the ground (item 1) only; one feature per PR — the other two
#3975 shortfalls followed as their own PRs (sky gradient #3990, bomber profile
#4007) and are marked CLOSED with evidence below.

## Harness

- `npm run missilecheck` (static CI gate): script audit (targets coverable,
  speeds bounded, splits have answer time), frozen `Math.random`, engine pins
  (exact intercept, chain, spans, rebuild, banner), the proven run
  (0 cities lost), **the slack rule** — every wave re-solved with ONE FEWER
  interceptor in EVERY battery — determinism, the TERRAIN ridge+crater pins
  (#3979), and eighteen mutants that must die (`--mutate`).
- `npm run missileplay` (browser, `smoke` job): real keys only. Arrows are
  HELD (a `press()` fits inside one frame gap — the keepplay lesson), the
  driver leads its shots, sections run on quiet reloaded stages so a scripted
  barrage never races a probe, and pixels are sampled at the exact canvas
  coordinate the sim reports.

## Honest gaps

- The autopilot never shoots bombers on purpose (it shoots their drops); the
  opportunistic branch is gated on ammo surplus and rarely fires. — **CLOSED
  by #2306** (two root causes: `decide()` opened with `if (!live.length)
  return {}`, so the bomber branch was unreachable whenever a bomber flew
  alone, and the branch itself gated on a fixed `ammo >= 7` surplus that
  almost never held. Now the doctrine is *deny the delivery*: when nothing
  needs answering this tick, hunt the loaded bomber whose next drop is soonest
  — legal only while total tube ammo exceeds the open-threat reserve (warheads
  not dying in a blast and not reserved by a shot in the air), so a held-back
  tube can never be spent on a fancy kill. A pre-drop kill cancels every drop
  it still carries: the proven run fires 49 interceptors (was 60), bags all
  four bombers, and every scripted drop is denied before delivery. Gates in
  `missilecheck` BOMBER HUNT: quiet-sky kill at 3 rounds/tube (below the old
  gate), held-tube refusal, whole-game denial count, two named manual
  mutants.)
- Smart-bomb weave is a fixed sine, not an evasion of interceptors. —
  **CLOSED by #2375** (the *jink*: a short-fused blast arriving within 30px
  of the bomb provokes a committed lateral escape away from the detonation
  point, one per bomb plus a cooldown. The first interceptor is a feint that
  learns where it runs; the next round is aimed there. `CFG.dodge`,
  `dodgeOn` mutant switch; JINK section in `missilecheck`. It still reads a
  blast-in-flight, not a *launch* — a battery firing the instant the bomb
  appears outruns nothing; the reaction is to the missile, as the original's
  felt).
- The yellow bomb dodged but stayed singular; every jink read identical; every
  kill popped the same orange. — **CLOSED by #2379** (the full menagerie:
  GRAND BARRAGE smart bombs **shed 2-3 MIRVs near the deck** at their scripted
  altitude through the same `spawnChild` law as ICBM splitters — mothers
  converge on the parent's city. **Escalation**: SATURATION carries the first
  (baseline) weaver; from wave 3 `CFG.dodgeEsc` commits further and faster
  (v1.35 × 18 vs 1.1 × 14 — a longer, hotter streak), and two scripted
  veterans (`jinks: 2`) hold a second escape. When the last escape ends the
  bomb flashes **`spent`**: pale trail, red X — the dodge will not come this
  time. Blasts carry a material `src` (`iv`/`chain`/`city`/`base`/`dud`) and
  the renderer gives each its own hue. The planner answers the doctrine with
  doctrine: **mothers die before their split** (threat ETA = sooner of
  ground/split), and a bomb mid-jink is led to where its streak ENDS. Gates:
  MENAGERIE section in `missilecheck` (shed law, no-early-shed, tell +
  veteran budget, escalation drift 18.9 vs 9.8, material tags) and 3 new
  mutants; the slack rule (9/battery) still wins every wave.)
- ~~No two-player; the arcade's alternating batteries is one `input` object
  away, but nobody asked yet. Needs a design stage per Jon's rule (CPU
  default first), not a drive-by.~~ **CLOSED by #2473** (the full alternating
  law is in §Two-player above: sector ownership in the sim, mirrored-column
  retarget of the named scripts, per-seat ledgers, seatOut + survivor rescue,
  CPU seat by default, **M** menu cycle, one shared aim control — no second
  pad, per Jon's rule. Solo hashes frozen; slack holds every duo wave at
  13/tube.) What stays open: the arcade ran 2P as long as both players
  stood, so turn parity was never fixed — with three named barrages seat 1
  defends waves 1 and 3 while seat 2 gets the single middle wave. A six-wave
  alternating set (two scripts per barrage, parity even) would square it;
  unscripted work, not a law gap. — **CLOSED by #3971** (the square set is
  law 2b above: `WAVES_DUO`, mirror-ghost twins, escalation by class flag,
  the `g.out[s]` seat-pass fix, both GRANDs proven holdable at slack, and a
  `duoSet` mutant that dies).
- The ground is a flat line and impacts vanish — the arcade sat cities and bases
  on a mountain ridge and left a crater where each fell. — **CLOSED by #3979** (a
  named deterministic `RIDGE` height table + `ridgeY(x)` lift a mountain silhouette
  that dips to exactly `groundY` at every structure column (sprites stay seated,
  solo hashes frozen), and `cratersFor(g)` carves a persistent, state-derived
  crater at each structure destroyed this wave, clearing on the rebuild.
  `CFG.ridgeOn`/`craterOn` switches; TERRAIN pins + two mutants in `missilecheck`.)
- The sky is a flat `#04040c`. The original's vector field read as deep blue-black
  with a faint vignette; a vertical gradient plus the fixed star field would seat
  the trails and chain blasts in an atmosphere rather than a void. (Stars exist;
  the gradient is the open part. Carried from #3975 item 2 — one feature per PR.)
  — **CLOSED by #3990** (the gap shipped but stayed open in this list for a week:
  a named `SKY` stop spec in `sim.js` — zenith → mid → horizon bloom → floor —
  behind a `CFG.skyAtmo` scenery switch with a frozen-hash law, baked ONCE into a
  static layer plus a radial CRT vignette; `SKY ATMOSPHERE` pins + a `skyAtmo off`
  mutant in `missilecheck`. *Lesson: close the README gap in the PR that ships it
  — a stale gap text re-fires `weakestStage` into a phantom never-dry kick (#4025).*)
- The bomber reads as a dart. SATURATION's signature silhouette needs a 2-3
  segment fuselage and a bomb-bay flash on each `drop`, so "loaded vs emptied" is
  readable at a glance — the tell the autopilot's deny-the-delivery doctrine leans
  on. Carried from #3975 item 3. — **CLOSED by #4007** (segmented hull/belly/nose
  with cockpit + bomb-bay flash on each drop, same one-feature-per-PR lane; also
  left its gap text behind — closed here for honesty).
- The HALL OF FAME only remembered completed defenses — a run that ended in a
  dark map (the arcade's normal ending, and what an early run actually ends
  as) never entered the table, so a losing player saw an empty board forever.
  The arcade entered EVERY game's score. — **CLOSED (#9467, scout
  round):** `finish()` writes the board on every end, win or dark — the same
  score the end card shows is the row the table keeps — and `missileplay`'s
  dark-map leg now pins that a lost run enters the hall of fame (proved red by
  reverting the write by hand).
- The last `CITY LOST` toast paints over the end card's headline on every dark
  run — the sixth city's toast and `THE MAP WENT DARK` share the frame (text
  over text; ART.md Rule 6's family). — **CLOSED (#9494):** the toast's 500 ms
  fade ghosted through the card's translucent scrim, so `finish()` now kills the
  toast on the spot (no fade) and `startPlay` hands the fade back to the next
  run; renderer-side only, sim hashes untouched.
- The between-wave breather is a two-second `WAVE CLEAR +N` toast; the arcade
  paused on a scoring screen that counted each surviving city and base, so the
  player saw what the bonus was made of. — **CLOSED (#9494):** the breather IS
  the scoring screen now — during the clear phase a panel counts every
  surviving city (lamps, ×10) and every battery's tubes (×5), then the bonus
  and the score (duo: the 1P/2P ledger the old toast carried); the bare-total
  toast is gone. Renderer-side only, sim hashes untouched; `missileplay` pins
  the breakdown on a drained wave (solo + duo) via the `drain` rig. Open: the
  panel auto-advances with the 170-tick breather rather than waiting a key.
- No initials entry: the arcade's table asked for three-letter initials before
  a score was kept; this one files date + score automatically, so a record is
  anonymous. — **CLOSED by #9704** (a qualifying score — one that earns a top-8
  row — opens a three-slot entry on the end card: the stick/arrows cycle the
  letter, Space confirms each, and the row files with its initials and lights
  up; a score that earns nothing files anonymously as before, #9467's law
  standing. Renderer-side only — `sim.js` and its frozen replay hashes are
  untouched; the pad rides visible through the entry so a phone plays the
  ritual; `missileplay` pins it on a dark run — entry opens, the stick cycles,
  Space ×3 files `ZAA` and lights the row — plus a non-qualifying-skip leg on
  a stocked table).
- The menagerie was one silhouette short of the arcade's: the **KILLER
  SATELLITE** — the last enemy of the original roster — never shipped. The
  arcade introduces it in wave 2; it crosses at mid-level altitude and fires
  attack missiles at the cities, worth 100 points, the richest single kill in
  the game. — **CLOSED by #12565 (scout round 2, shipped same session):** the
  satellite rides the bomber's cruise-and-fire law (`kind: 'sat'` — scripted
  altitude, scripted clock, `vy: 0`), in its own band: **60–74**, above the
  bomber deck (38–56) and below the MIRV split altitude (76+), so no two
  menagerie silhouettes ever share a lane. Two attack missiles in SATURATION,
  three in the GRAND finale, **cities only** — the bases keep their own
  warheads. Let it cross and you lose the 100, not the city: its warheads are
  ordinary interceptable icbms and the escape carries no penalty. The look is
  its own — icy-white hull, solar wings that darken as the load empties (the
  loaded-vs-emptied tell the bomber already earns, #3989), a red beacon that
  blinks every 18 ticks, and an orbital-whine launch under the tube thump.
  The planner answers it with doctrine: the satellite joins the hunt class
  (deny the delivery, #2306) and wins drop-ETA ties over a bomber by value.
  Gates: the WAVE SCRIPT AUDIT pins the laws at the source (no satellite in
  wave 1 — the arcade's first appearance; the 60–74 band; cities-only drops;
  5 satellite deliveries per script set, twins included) and the KILLER
  SATELLITE section pins them at the scenario level (the #2306 altitude law
  extended — zero descent across a full crossing, escape on the ledger as
  `kind: 'sat'`, the 100-point kill, the delivery law). Two satellites in the
  finale were tried and cut: the proven run's contract is a perfect demo, and
  the arcade shipped one crossing per wave.
