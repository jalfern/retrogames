# CONTRA — Jon's #1530 commission, staged

Konami's arcade run-and-gun (1987), RETRO bar (docs/ART.md): 384x224 native,
everything generated in code. Filed and built as #2779, one PR per stage:

## The look (Rule 1, #7548)

- **What the player should remember:** a night jungle shoreline — a run-and-gun
  under a wall of layered canopy that breathes with depth, foam at the bottom.
- **Technique:** native 384x224 pixel sprites; the backdrop is code-drawn
  parallax bands (round / fan-palm / spiky / columnar crowns) from hashes, no
  assets anywhere.
- **Palette and light:** near-black jungle greens; one moon from the top-left
  (every lit rim faces top-left), fireflies the only warm accent. Night because
  the stage is an infiltration after dark.
- **The one thing that gets real care:** the crown wall — four crown
  silhouettes, atmospheric haze on the far band, leaf notches on the lit rims,
  sky gaps between crowns (#7596).
- **What it must not look like:** SUPER MARIO (bright saturated daylight sky)
  and IRONKEEP (grey stone interior); Contra differs by being a foliage wall
  over open water, dark by design.
- **Ours:** the heroes' and soldiers' two-tone pixel bodies are our own design;
  the 1987 cabinet is the bar for feel and depth, never a model sheet.
- **The interior (#12993):** beyond the gate the palette turns to the
  machine's own flesh — plum-charcoal plating over a near-black void, cyan
  conduit veins, and a crimson heart behind an armored shutter (SHUT = plates
  with a glowing seam, OPEN = the core bleeds light). It must not look like
  the jungle (no viridian anywhere inside) and not like IRONKEEP (no grey
  stone): organic machinery, dark by design, one accent hue per element.

- **S1 — the jungle** (merged `8b6dd17`): horizontal scroll, 8-way run-and-gun,
  SPREAD capsule, soldiers/turrets/TNT, attract, `contracheck`.
- **S2 — the base** (merged `8ada95b`): the waterfall vertical section + the
  boss gate with the destructible core — stage 1's real finish.
- **S3 — the weapon wall** (merged `086554e`, #2788): the capsule wheel (S/M/F/L),
  the MACHINE GUN stream, the FIREBAR, the LASER, tree-line snipers, grenade
  soldiers — plus the S3.5 arms depot (`bb56470`, #2791).
- **S4 — two-seat co-op** (this): the blue soldier. A CPU ally fights beside
  you by default; on a desktop keyboard a second player claims his seat any
  time with WASD + F (jump) + G fire — and stands up from it by simply
  standing up (the seat comes back to the wingman; #2837).

## What S3 is

The original's most recognizable system: flying capsules that carry LETTERED
weapons. Catch the capsule and your gun becomes its letter — SPREAD (5-way),
MACHINE GUN (a 20-round/s stream), FIRE (a slow flame ball that undulates and
pierces), LASER (the fastest round, also piercing). The weapon still dies with
you: capture kills the wheel back to the rifle. The capsule draws its kind AND
its altitude on spawn — low (stand), mid (hop), high (full jump) — closing the
old honest gap that the capsule "flew at one height".

The jungle also recruits the cabinet's ambushers: four tree-line **snipers**
(crouched in canopy nests, long range, the fastest aimed round in the game at
3.2 px/tick, telegraphed by a flashing scope glint while the shot charges —
and since #2905 they WALK: after every shot each nest shifts to its next
perch, so the crossfire moves between volleys) and three **grenade soldiers**
(armoured two-hit vests that lob arcing bombs and nothing else — the cabinet's
bandoliers carry no rifle, #2905 — the bombs detonate where they hit the
ground, and being airborne over the landing beats them).

## What S4 is

The cabinet's other half: **a second soldier in blue**. He is fielded from the
drop — shadowing your shoulder, shooting his own rifle cadence, hopping the
same rounds you hop, taking the same hazards — and any moment a human touches
WASD/F/G on the same keyboard the seat is claimed: the blue `2UP` tag in the
HUD starts answering the pad, and the CPU hands over for the rest of the run.
That ordering is
Jon's multiplayer rule: CPU ally by default (phones keep working — there is no
second touchpad), two players as the desktop option.

The laws the blue seat lives under, all proven in `contracheck`:
- **Shared physics, structurally**: both seats run the SAME `seatStep()` —
  run, 8-way aim, coyote, one-way ledges, hop, fire cadence. Identical physics
  is not a promise, it's the same load-bearing function.
- **Shared pool (#2814, the cabinet's law)**: ONE life bank serves BOTH seats —
  any death, hero's or blue's, drains the shared counter. A seat that dies with
  the pool empty is down for good and leaves the HUD; GAME OVER lands the
  arcade way — the instant both seats are down (`seatsDown()`). A partner who
  volunteers can cost the team a life, exactly like the machine. The blue
  death still never freezes the world — his tumble counts down inside the live
  step while the hero keeps running.
- **Respawn at your side**, not where he fell (arcade drop-in), with i-frames
  and a clean rifle; in the falls he never respawns below the torrent.
- **Climb by feet, retreat by road** (#2798): a falls target must be reachable
  from his FEET (apex-window), never steered by a shelf that is only in reach
  from mid-air — chasing one walked him into the same gap-grave at x=172 on
  most seeds; the desperate hop fires only when NOTHING above is reachable;
  and he never fall back into a round still in the road (the hero's zigzag
  law, ported — spawn-door side excepted, where the hop answers instead). The
  12-seed sweep check demands no repeated identical ally grave.
- **Nearest-hero aim law**: enemies lead the NEARER live hero's lane — put the
  blue soldier on a walkway and the sniper's round re-leads from down-sloppy
  to flat (proven by the vy delta).
- **Capsules are per seat**: whoever touches the letter takes the gun; the
  other keeps his.
- **Honest brain**: `allyBrain` sees only visible state (positions, bullets,
  hero's lane), never `gs.r`, never off-screen enemies — the same rule the
  autopilot obeys, so the ally is as good (and as fooled) as a fair player.
- **Seat ceremony (#2837)**: drop-in ARRIVES — the first P2 touch doesn't
  puppeteer the standing wingman where he is; he pulls out and a fresh soldier
  rappels in at the hero-side spot (`allySideSpot`, the same shoulder law as
  the death respawn), clean rifle, `inv` covering descent + the usual grace.
  And a pad-claimed seat nobody drives for `seatIdle` = 600 live ticks (10 s
  of no held key, no tap) hands itself back to the wingman brain — cost-free,
  position and gun kept, 60-tick mercy window, `p2gone` chirp. Presence
  (any P2 press) resets the patience; harness-pinned seats (`human` without
  `padClaim`) are immune; a re-touch arrives on the rope again; and a touch
  during the blue tumble skips the respawn wait entirely.

## What S5 is — the arcade loop (#2894)

The cabinet's second wind: **the run doesn't end at STAGE CLEAR — stage 1 comes
back faster**. The gate dies, the fanfare plays, and the world rebuilds: same
seed, score carried, the gun the run carried — and every PRESSURE tempo raised
by one notch (`loopK`, a pure staircase: x1.00 at loop 1, +0.10 a pass, pinned
at x1.30 from loop 4). What speeds up: soldier/turret/sniper/depot/cannon rearm
intervals, the gate's door spill, the grenadiers' throw cadence, walker pace,
the core shutter cycle (`coreT` advances by k — both windows shorten, the duty
ratio stands), courier traffic and the snipers' perch shuffle (#2905). What
never speeds up: hero physics, enemy
round SPEEDS, and the torrent. That's a law, not a mercy — the lane-aim law
says a hop is always the answer to an aimed round, and `hopBand` is tuned to
these exact paths; the loop compresses flight TIME, never flight paths. The
first cut scaled bullet speeds too and the zero-latency honest autopilot died on
half the seeds at only x1.12 — that's how the tuning was proven rather than
guessed. Surviving a pass pays the classic loop courtesy: **+1 shared life,
banked to five** (seed 6 clears loop 1 at 0 lives left; without the bank the
same seed cannot carry loop 2). Loop 1 is byte-identical to the pre-loop game
(pinned through 5 winning autopilot seeds); loops 2, 3 and every capped loop
sweep 12/12 clears. The HUD marks the pass in gold under the 2UP tag, the clear
screen promises `STAGE 1 STRIKES BACK — LOOP n`, and one attract line tells the
player the loop exists before they ever see it. Since #3056 the carry is per
seat: **both** soldiers march into the next pass wearing the guns the run
captured.

*Fidelity note (#237 rule): the 1987 arcade cabinet's own memory here is a
Mission-8 credits ending; this repo's honest-gap spec said "the arcade loops
stage 1 with faster settings", so the loop is built as the spec says, and the
disagreement is recorded on #2894.*

## #3056 The seat carry — both guns march into the next pass

The arcade loop (#2894) carries the score, the bank, the shared pool and "the
gun the run carried" — but the code only carried `gs.p`'s weapon. In co-op that
run has TWO guns, and the wingman's captured letter (MACHINE, FIRE, LASER, the
per-seat capsule law from S3) died at STAGE CLEAR while the hero's marched on.
A player sees it directly: SPREAD on both seats entering the gate, a rifle on
seat 2 when `STAGE 1 STRIKES BACK` fades. That is the S4 structural law —
"whatever law the hero obeys, the blue seat obeys" — broken at the boundary.

The fix is the hero's carry rule applied to seat 2 verbatim:

```js
if (carryGun !== 'rifle')  next.p.weapon  = carryGun
if (carryGun2 !== 'rifle') next.p2.weapon = carryGun2   // #3056
```

Three laws survive it untouched, all pinned in `contracheck`:

- **Per seat, not swapped.** `spread/machine` and `laser/fire` both carry on the
  correct seats — it is not a one-gun copy. A gunless boundary stays twin rifles
  (no phantom upgrade; the pre-carry world is byte-for-byte the old one).
- **Referee-clean.** `p2.weapon` has ridden `stateHash` since S4, so the carry
  adds zero hash surface and a replay that silently un-carries diverges loudly.
  The carry draws nothing from `gs.r`: a carried run driven twice is hash-
  identical across the boundary.
- **Death still outranks the carry.** Both seats revert to rifle on death
  (`sim.js` respawn lines) *before* any boundary, so the loop only ever moves a
  gun a seat was legitimately holding when the gate blew. A wingman who fell
  short of the gate rebuilds with the clean rifle his respawn gave him.

## Engine notes

- **S4 `gs.p2`**: the seat object mirrors `gs.p` field-for-field (lane, cool,
  weapon, inv, dead, safe) so every hazard loop simply iterates both seats.
  `step(gs, pad, pad2)` — `pad2` is read only once the seat is human-claimed;
  until then `allyBrain(gs)` returns the pad, and it is deterministic: same
  seed, same fight, hash-stable (`stateHash` extended over the p2 fields and
  every bullet's owner `o`).
- **Shared pool (#2814) — the divergence is closed:** S4 shipped two banks
  (hero 3, blue 3) because the two-bank law was easy to pin; the original
  Konami cabinet shares ONE pool between both seats. Fidelity beats
  provability (AGENTS.md), so the cabinet rule now ships: `gs.lives` is the
  single pool, `killPlayer`/`killAlly` both drain it, and GAME OVER lands when
  both seats are down. Proving moved with the rule: `contracheck` pins that a
  blue death costs the pool, that a hero down leaves the partner running the
  run, and that GAME OVER needs both seats down — and the mutant set grew:
  `one-bank-lie` (seat 2 ignored — hero down ends the run) plus
  `blue-death-is-free` (the volunteer costs nothing — the partner becomes an
  immortal tank). Seed 1 taught the honest cost: with one pool, rounds aimed at
  the i-framed hero sail through to the partner's chest, so the partner now
  **hops the arc, not the line** (the dodge judges a round's height AT
  ARRIVAL — `pred = b.y + b.vy·min(eta,16)` — the same law ported into the
  autopilot, plus **stay-in-line** (never outrun a live hero into the uncleared
  kill zone) and **watch-your-back** (turn and shoot the walker that got
  behind the nose gun). Seeds 1..12 still clear, determinism intact.
- **`hopBand` 46→40** (S4 re-tune): the autopilot/ally hop window in px. At 46
  the ally jumped too early under the falls' gun lines and three sweep seeds
  stalled; 40 wins all 36 sweep seeds (the hero's own autopilot hops marginally
  later too — the attract demo shows it).
- **Phases carry the partner**: `enterFalls`/`makeBoss` place blue with 60-frame
  spawn grace (the arriving gunner shouldn't get him free), and the falls
  climb uses the hero's target-shelf index (`gs.apT`) as his line, dropping to
  his own lowest-reachable-shelf logic when the hero is out.
- **S3.5 the arms depot (#2790)**: a shootable emplacement at x 1700 — 10-hit
  slab (cracks deepen, embers glow), aimed slit gun (lane-aim law), a hatch
  that spills one vest-grenadier at a time ONLY with the spill point inside the
  view (door law + spawn-shield), a roof sniper that falls with it; its death
  pays a volley of M/F/L capsules at three altitudes (+1000, same courier
  physics). Pierce included — walls are walls.
- **Perch-drift law (#2905):** each tree-line nest owns three canopy perches
  (home, −34/+6, +30/−7 relative to its table position) on a FIXED rotation —
  zero gs.r draws, the courier/cascade law reused: same seed, same crossfire.
  The shift starts the instant the round leaves (muzzle-flash frame) and walks
  `PERCH_RELOC = 30` ticks advanced by `gs.lk` (loop tempo, like the walker
  pace) — it settles ~80 ticks before the next glint at k = 1 and still ~50 at
  k = 1.3: **the aim is frozen while the telegraph flashes, and no round ever
  leaves a moving nest.** The depot-roof nest is exempt — its `sn.x === dp.x`
  identity IS the roof-blown-off law. The vest grenadier throws only: the
  rifle branch of the soldier-fire law is gated on `!s.nade` (cabinet fidelity
  — the advancing bandolier lobs, it never sprays flat rounds).
- **Lane-aim law (S3, new):** enemies aim at the hero's LAST GROUNDED line
  (`p.lane`), never at the airborne body; snipers additionally fire only at
  grounded targets. Formalizes the S2 autopilot lesson ("flat aimed rounds are
  HOPPED, not out-run") into a sim law: a hop is always the answer to an aimed
  round. Without it the first S3 build killed seeds with rounds aimed at heroes
  mid-jump — a dodge the cabinet never demands.
- **The runner's stream (#13157, squad slice):** the cabinet's jungle window
  fields sustained tracer streams (reference clip `jungle-run-8way-fire`), not
  one silent round per rearm. A rifle runner (`!s.hold`, no lobber) commits a
  short telegraphed volley — `burstMin`..`burstMax` (2-4) rounds — and only
  then rearms on the usual 45+j (`burstRearm`). The volley rides the HOP CYCLE:
  `burstGap` (33) ticks, inside one somersault flight (`SOMERSAULT_TICKS` 37),
  so every round of the pull is individually hop-answerable — the clip's dense
  tracer cadence (rounds a few ticks apart) violates the fairness contract's
  own first clause, exactly as #12993's grammar predicts (a round fired at an
  airborne seat crosses its falling arc, and a hop cannot be re-spent mid-air —
  the loop bank's graves died that way). Two gates carry the law: the rifle
  HOLDS its chambered rounds while the seat is airborne (the whole pull waits
  for the deck — the stream fires at the deck, the hop stays the answer), and
  holds within `streamMin` (60) — no point-blank: inside the hop's reaction
  band a stream is a wall no hop can ride. The stream size rides the SAME `j`
  draw the rearm has always consumed: ONE draw per round fired, ZERO new
  `gs.r` — the tuned rnd stream is never re-rolled by the law itself, so the
  autopilot never feels the burst except as the volume of fire the player
  weaves through (the organic probe reads mean 1.14 rounds in flight vs the
  old law's standing 0.2). Every round is the same lane-aimed report (the lane
  law above, the muzzle flash, the range gates untouched — no new angles).
  Hold gunners keep the single-round law (their steep fire carries the #12993
  fairness grammar), and the leap spends the stream (the rifle stays silent
  through coil and arc). The cadence's green window is narrow and patchy
  (resonance luck — the tuned autopilot re-rolls into old-law crossings): the
  sweep certifies 33 (green {32, 33, 34, 36, 37}, both neighbours of 33 green;
  31, 35, 38 red). Pinned in contracheck's #13157 block: the exact CFG values,
  volley shape on a range-pinned runner (|dx| 120 ≥ streamMin, scenario
  control), exact hop-cycle spacing, the rearm, the zero-draw law, the hold law
  and the organic-probe volume; the 12-seed sweep and the loop bank re-prove
  winnability under the new cadence.
- **Pierce tracking** rides the bullet: fire/laser bullets carry `hits` (stable
  index keys into soldiers/turrets/barrels), each body takes a piercing round
  once. Plain rounds stay single-target — piercing belongs to the wheel.
- **Barrel chain law (#6434):** a barrel's blast sets off the NEXT barrel inside
  its radius — `BARREL_AT` plants the 640/662 pair 22px apart, well inside
  `blastR` 36, and the sim has always called the system "barrel chains". The
  chain is pure geometry (zero `gs.r`): the same links fire on every seed, each
  link pays its own +500 with its own pop, and it recurses through the same
  `boom()` — a row of barrels goes down link by link. The `gone` flags and the
  score ride `stateHash`, so a run that never lit the fuse diverges loudly.
  Honest fidelity note (#237/#3041 precedent): the cabinet's exact chain behavior
  is not documented in-repo; the rule is scoped from the game's own barrel
  geometry and this README's own "barrel chains" wording.
- The MG's stream is a cadence change (`fireCoolMachine: 3`), not a new
  projectile; the firebar's undulation rewrites `vy` from a per-bullet phase
  (`ph += 0.42`, `vy = vy0 + sin(ph) * 1.5`) — deterministic, no rng per tick.
- Grenades ride the existing `eb` stream with `gr: true` + gravity `+0.16` and
  detonate via the existing `boom()` at the ground line (blast law unchanged:
  symmetric — the pit can eat the thrower's friends too).
- #2782 polish pass (S1+), ratchet camera/torrent, the armored gate and the
  S2 autopilot lessons all stand — see git history and the S2 notes in
  `origin/forge/contra-waterfall`.
- `sim.js` is the whole truth, pure Node: fixed 60 Hz `step(gs, pad)`. Every
  sim random rides `gs.r`; `stateHash` = FNV-1a over the rounded state
  (extended in S3 for weapon/bullet kinds, pierce counts, capsule kind,
  snipers, lane, nade vest hp; #2894: `gs.loop`/`gs.lk` ride the hash too;
  #2905: every sniper's perch index and mid-shift leg ride it — a replay that
  skips a nest's walk diverges loudly). Events stay unhashed, per Joust's law.
- **#2894 harness surface**: `makeGame(seed, loop)` starts at any pass; the DEV
  `setup({ loop: n })` retargets tempo mid-run (probe carries `loop`, `lk`,
  `seed`); DebugKit grows a `LOOP +1` cheat. Loop math is exported for checks:
  `loopK`, `LOOP_STEP`, `LOOP_CAP`, `LOOP_LIFE_BONUS`, `LOOP_LIVES_MAX`.
- **Phases**: `gs.phase` jungle | falls | boss. Snipers and grenades are
  jungle-only — the canyon and the gate keep their own roster.
- **Pod carriers (#2847)**: `gs.carriers` — one courier at a time, scheduled
  on seed/tick arithmetic (`nextCarrier`, letter and altitude derived from
  `gs.seed ^ carrierN`) with ZERO `gs.r` draws: the tuned autopilot stream and
  every rng-driven law byte-for-byte survive. The band (`CARRIER_ALT` =
  [150, 164], box 16×9) sits ABOVE the gun-line — a plane never eats a round
  aimed at the ground; taking it is a deliberate up-aim or a hop. Two hits
  (`carrierHp`), +500, `cargo` event; the jettisoned pod (`gs.pods`) falls
  with light chute gravity (`podGrav` 0.06, cap 1.6) to the deck line
  (`ground − 2`), and the capsule pickup law applies verbatim per seat (same
  touch box, capture kills the wheel). Contact is non-lethal — cargo, not a
  weapon; an untouched courier escapes WITH its pod and reschedules (+380..620
  ticks). The canyon clears the sky; carriers and pods ride `stateHash`.
   #2852 polish: the jettison SNAPS (`recoil: 6` — the load hangs a beat while
   the hooks flick open, then drops), and touchdown kicks a `dust` event with a
   12-tick sand speck puff (`puff`) at the deck line; the rotor draws a
   translucent disc sweep under two counter-phase blade lines, and the fly-in
   carries three delayed low thumps (~6 Hz rotor beat).
- **Gate pierce law (#2854)**: the fortress gate's cannon housings no longer
  swallow piercing rounds. An `f`/`l` round meeting a housing sparks once and
  **keeps flying** (`hits` tags `'g' + gi` — one take per housing per beam,
  the soldiers/turrets/snipers/carriers law verbatim). Ordinary rounds still
  spark and stop dead at the mount, and the core branch is untouched: the
  shuttered core remains the ONE weak point — opening it is still the fight.
  Zero `gs.r` draws; the winnable-seeds pin stands unchanged. A laser bought
  from the depot now rewrites the gate fight exactly like it rewrites the
  jungle: line a beam through the guns and it reaches past them.
- **Gate guns cave (#2880)**: the gate's outer guns are answered. Each cannon
  housing is an arms-depot slab — `hp: 10`, spark per hit, **ten rounds cave
  it**: a named `boom` and +300, and that gun is silent for the rest of the
  fight (`dead` skips the firing cadence), its charge glow dies and the slab
  draws blackened with a cracked muzzle, ember flicker and a rising smoke
  wisp; half-dented armour shows spalled concrete before the cave. A caved
  housing stops intercepting rounds altogether (the mount was the armour, not
  the wall — arcade planes don't block shots), and takes no pierce "one take"
  either. Live housings keep the armour law and the #2854 pierce law verbatim,
  and the shuttered core stays the ONE win: guns are an answer, not a second
  door. `hp`/`dead` ride `stateHash` (a replay that caves a gun diverges
  loudly); zero `gs.r` — hits are deterministic, the cadence rnd untouched.
- **Scripted finale + vine carriers (#2885)**: two laws from the waterfall.
  (1) When the core falls, the gate dies SCRIPTED: `CASCADE` is an ordered
  site list — near gun, wall foot tier, spawn arch, far gun, mid tier, parapet
  tier, core housing, and the heart last — one blast every `cascadeStep` (8)
  ticks. Zero `gs.r`: the same fire walks the same wall on every seed (pinned
  cross-seed, `r` untouched through the whole dying phase). (2) The gorge's
  hanging vines (`VINES`, falls only): rope-swing arcs on pure tick math
  (period 96, amp 1.1 rad — tips sweep ±~70 px and rise ~44 px). The reach
  law: catch a tip AIRBORNE with the jump key HELD (intent) while the body is
  in the tip box; grounded contact never grabs. A rider hangs (one-armed
  pose, fire still live), and the vine FLINGS them at the far apex at least
  `vineCarryMin` (20 px) above the catch, momentum and all — an alternate
  line up the climb; jump releases early with the swing's speed, and
  `vineRideMax` guarantees nobody hangs past one swing. The torrent still
  takes a low rider — hazard law untouched. `seatStep` carries the whole law,
  so the blue seat rides under the identical code; riders and tips ride
  `stateHash`. The 12-seed autopilot sweep still clears 12/12 — its pulse
  taps (never holds) so the demo line keeps its feet, and when it DOES catch
  a vine on a launch tick the arc drops it on the climb (4 seeds show a vine
  ride in attract — the mechanic advertises itself).
- **The gorge's air war (#13123)**: the climb is never sky-free. One winged
  sensor pod at a time (the one-at-a-time law verbatim) crosses the gorge on
  the honest-band schedule: `DR_BANDS` are world-fixed midpoints between
  consecutive ledge lines whose whole arc extent clears every vine-tip grab
  box and ledge surface at EVERY tick — `droneBandOK` is the ONE law spawn and
  pin both read (fairness by geometry; a height with no honest band keeps its
  mouth shut and the schedule retries). The pod fires only on a telegraphed
  lane: a 30-tick glow window (`drTele`) precedes every round, and a closed
  lane RE-OPENS the glow — a retry round is never born cold. And it presses
  DOWNWARD ONLY (`dy > 8` on the aim): a seat that climbs above the pod's lane
  closes the lane — air support from above, never an AA gun, so the sidestep
  dodge (the shelf gunners' answer) answers every round it births; that law is
  what keeps the #2894 loop-bank clearability proof intact. The body is a
  sensor: contact is a brush (spark + flash), never a body-check — the hop and
  the vine stay the answers; the kill vector is the round, and two rounds from
  the wheel put the pod up with the burst the cabinet pays (+300, the turret
  tier). Zero `gs.r` — schedule, band, jitter and oscillation ride the hash,
  so the tuned autopilot stream byte-stands; the 12-seed sweep clears 12/12
  under the air war, and the courier law holds verbatim (these are enemy
  drones, never cargo — carriers and pods stay zero below the falls). The
  crossing also rides the ATTRACT demo line the way the vine ride does
  (#13146 item 2, measured 2027-01-02): the demo runs the honest brain from
  the cycle seed with no warp, and every cycle seed that reaches the gorge
  catches a pod on screen — 13 of the 16 cycle seeds (1987 +7k) get there,
  all 13 show the crossing for 32–96 ticks (half a second to a second and a
  half, one pod per pass at the `drEvery` cadence). The band law is what
  makes "reaches the falls" and "shows the pods" the same promise: a whole
  crossing stays inside the view. A contracheck leg pins it — a cadence
  change that lets the climb outrun the sortie reddens the check instead of
  silently making the mechanic invisible until a human climbs. The
  rifle-vs-pod window is `drHW` wide (±8 px, the sprite's own half-width) and
  it is honest: a straight-up round fired from inside the window always
  connects, from outside never (#13146 item 1 follow-up, pinned and measured
  2027-01-02 — ±8/0 → 3/3 hits, ±9/±12 → 0/3, every round fired). One trap
  the pin documents: a seat that STANDS STILL in the gorge drowns — the
  ratchet camera (`rise` 0.22/tick) carries the torrent to a standing seat in
  ~60 ticks, the death freeze eats the following shots, and the respawn fires
  from off the pod's line; a browser leg that parks and fires reads "1 hit in
  10" against an honest window. Legs that measure the air war stall the
  torrent (pin `camY`, the #13123 scripted-leg idiom) and let the seat stand.
  The +300 purse pops ON the pod — the kill pop carries the pod's own
  coordinates at the kill tick (`dr.y - 10`, exact: dx 0.00, dy 0.00
  measured) — "the purse lands where the eye was", pinned next to the window.
  The cadence itself keeps time (#13146 item 3, the tempo work — the clip's
  "bound in pairs over the gap" feel bought with tempo alone): the
  one-at-a-time gate never bends, but the re-arm now speaks in pairs —
  after an ODD pod its WING (`drWing` 64, ~1.1–1.5 s at loop 1) closes up
  from the other mouth, the bound pair's second scout, and after an EVEN
  pod the BEAT (`drEvery` 200, ~3.3–3.7 s) resumes; the jitter window is
  narrow (`drJit` 24) so arrivals read as a patrol's heartbeat, not
  weather. Both ride the `sortieK` half-ramp and the same seed-keyed
  jitter (zero `gs.r`; speeds never move). The 12-seed sweep still clears
  12/12 under the denser air war, and a contracheck leg pins the re-arm
  windows (wing after odd, beat after even, never two pods in the sky).
- **#3035 the somersault (ART bar 2 — falls animate)**: the arcade jump is a
  forward roll, and it now rolls here. `seatStep` carries a presentation clock
  `rollT` on each seat (precedent: `walk`): the jump line arms it at 1, the head
  of seatStep advances it while airborne, ground clears it, and the vine catch
  zeroes it — a hanging rider never tumbles. Walking off a ledge or pressing
  through a platform never arms it: the tumble is reserved for the jump, so it
  KEEPS meaning. `SOMERSAULT_TICKS` (37) is the observed Euler arc
  (2·|jumpV|/grav minus the jump tick) — the body completes exactly one turn as
  the feet land, and the harness pins constant-to-arc so physics drift can't
  split them. `drawPlayer` rotates legs, torso, head and bandana tails about the
  body centre (±2π over the span, flipped by facing); the GUN ARM draws OUTSIDE
  the rotation, at the live `ax/ay` — mid-jump aimed fire is Contra's signature
  and the drawn sprite must keep matching the logical aim. Structural law: both
  seats run the same seatStep, so the blue soldier somersaults too (pinned on
  his own jump event). Referee law: `rollT` is absent from `stateHash` by design
  (states differing only in rollT hash identically — pinned), consumes zero
  `gs.r`, and the whole autopilot sweep clears exactly as before the change.
- **#3038 the duck — the cabinet's three ground profiles**: `posture` per seat
  (0 stand | 1 kneel | 2 prone) lives in the shared `seatStep`, so the blue seat
  ducks under the identical code (structural law). DOWN on the ground cycles the
  profile one step per fresh press (holding latches; flat is the floor), UP
  stands; a jump stands you back up (and rolls the somersault), mid-air is
  never ducked, and DOWN+jump on a walkway keeps its drop-through meaning —
  the press-through never kneels. What the profile changes: the muzzle comes
  down with the body (`duckMuzzle` 16/11/6 — the drawn arm lines up at the same
  mark) and fires LEVEL (a ducked rifle never points up or down; UP is spent
  standing); travel halves to a crawl (`duckSpeed` — the trade); and the hit
  box shrinks with the drawn body (`duckCenter/halfH/halfW`: tops at 27/17/8
  px over the deck, a prone body stretching 9 px wide). Every gun in the game
  leads the chest line (lane−14) locked at the shot, so the tiers fall out like
  the cabinet's: a chest round kills stand and kneel and passes OVER prone; a
  head-high round kills stand and sinks under the kneel. Fairness is the same
  shape the hop teaches — duck AFTER the telegraph, never before the aim locks —
  and the ground answers back: the blast radius is measured off the lowered
  belly (deck+2.5 of 30 px — a grenade at your feet still takes a flat body),
  soldier contact is the feet law (a boot runs over a crawl), the torrent is
  untouched. `posture` rides `stateHash` (profile moves hit boxes and muzzles —
  a replay that silently un-ducks diverges loudly), consumes zero `gs.r`, and
  the honest autopilot never presses DOWN grounded (pinned across seeds), so
  every pre-duck seed, replay and twin law stands byte-for-byte. Bonus from the
  seam: the #3000 `AIM DOWN` shout now takes the wingman to a knee — what the
  words actually mean. Audio: a soft fabric dip per profile change, the mirror
  chirp on standing; one attract line on each console teaches the duck.
- **#3057 the payout reads — score popups (never-dry stage, #1571 rung):** every
  point the game pays now stamps its value where it was earned: `+100` off a
  soldier, `+150` off a nest, `+300` off a turret or gate gun, `+500` off a
  courier or TNT, `+1000` off a letter, `+5000` off the gate core. The value
  rides the unhashed event stream (one chokepoint helper, `pop()`), the digits
  are original 5x5 bitmap stamps (the GLYPH idiom — no text APIs on the world
  grid), gold on a warm shadow, rising 12 px over 48 world ticks and blinking
  out at the tail. #13088 tiers the shout: the rank-and-file rows (+100/+150/
  +300) stamp in a stepped-down `popDim` gold while the loud rows (+500 and
  up) keep the full-gold two-tone read — same idiom, same shadow, same life,
  only the tonal weight separates, so a cluster of small stamps sits under the
  payout moments instead of competing with them. Presentation outside the
  referee, the #3035 class: the helper
  draws zero `gs.r`, digit sites pair 1:1 with score sites (19/19 static pin),
  a duplicate capture pays nothing and owes no digit, the blue seat pays through
  the same `killSoldier` path, and twin runs stamp byte-identical trails — every
  pre-bed pin, twin stream, autopilot sweep and PLAICRAFT take byte-stands.
- **#3064 rappellers (falls only)**: `gs.rapT`/`gs.rapN` schedule one
  rope-riding gunner at a time onto `RAP_STATIONS` (x 44 / 196 / 340,
  staggered hangs), zero `gs.r` — jitter `(seed·37 + rapN·61) % 110`, gap
  divided by the #2917 `sortieK` half-ramp — and the schedule plus every rider
  (`rap`: 1 slide / 2 hang / 3 cut-fall / 4 retire, `shots`, `hangT`, `vy`)
  ride `stateHash`. A rappeller IS a `hold:true` falls gunner — same shot law
  (sp 1.8, range 210), non-lethal contact — gated `rapGate` 24 (never fires
  straight down), `rapRearm` 110/lk, `rapShots` 3, `rapPatience` 120
  empty-band ticks (the wire is never squatting). The cut pays `rapDrop` 300
  at the single `killSoldier` chokepoint and drops him ALIVE: `drown` at the
  torrent line, or rifle-gunner recruit (+100 as ever) on a ledge his fall
  crosses past `rapLandMin` 28. See the #3064 note at the foot of this README.
- Audio: every new action synthesized via `audioController` — the MG's ripping
  pop, the firebar's breath, the laser's falling zap, the sniper's crack and
  the lob's whistle answer the existing set.
- Keyboard: Arrows move + aim all 8 ways (down aims only airborne — DOWN on
  the ground is the duck: press once to kneel, again to lie prone, UP stands;
  low profiles fire level and crawl at half speed),
  SPACE/Z or the pad's A jumps — and HELD through a swinging vine tip in the
  canyon, it GRABS the vine (tap again to fly off). X/C or the pad's B fires.
  `?` pauses — and #3047 gives the pause something to duck: the run marches
  under an ORIGINAL cabinet-idiom bed (attract stays silent by the autoplay
  law; the seat-start brings it up, the gate revoices, loops lift it). See
  the #3047 note at the foot of this README. When the pool runs dry the cabinet asks once more: during the
  CONTINUE count ANY key or tap pays a continue (see #3042 below).
  Seat 2 (drop-in): WASD + F jump + G fire — the first touch claims the seat.
  `warpFalls`/`warpBoss` construct phases properly (DEV hooks + DebugKit);
  DebugKit gained CYCLE WHEEL and P2: HUMAN SEAT cheat buttons.

## Verify

```bash
npm run dev -- --port 5173 --strictPort   # another terminal
npm run contracheck                      # sim core + browser leg
npm run contracheck -- --mutant        # replants spawn-shield, sealed-core,
                                       #   silent-MG, non-piercing-beam,
                                       #   impervious-depot, one-bank-lie,
                                       #   blue-death-is-free, never-release,
                                       #   cargo-jettison, carrier-impervious,
                                       #   housings-eat-beams, cascade-random,
                                       #   vine-deadwood, vine-sink, loop-dead,
                                       #   loop-overdrive, loop-blind, voice-flat,
                                       #   gunship-impervious, stiff-hop,
                                       #   roll-on-step, duck-deaf,
                                       #   prone-immortal, no-crawl-price,
                                        #   extend-deaf, carry-blind,
                                        #   score-wipe, window-short, count-stalls,
                                       #   rung-resale, bed-deaf, lift-flat,
                                       #   heat-silent, coin-dropped, lead-vanished,
                                       #   seat-gun-stripped, popup-loot,
                                       #   hall-forget,
                                       #   barrier-deaf, barrier-eternal,
                                       #   hazard-immortal, eater-erases,
                                       #   down-hangs, corpse-key,
                                       #   rap-cheap, rappel-blind
CONTRACT_ONLY=contra npm run contractcheck   # the window.__game contract
```

`contracheck` proves (S3 additions bolded): boot · determinism (seed+pads
twice, other seed differs) · the 8-way law · run/jump/gravity · rifle vs
SPREAD counts · capsule→SPREAD and death→revert · one-hit death + respawn
i-frames · barrel chains · the stage fights back on every seed tested · no
spawn shield (both axes, **soldiers and snipers**) · the gate is a door not a
wall · the torrent drowns · the ratchet never retreats · shelf one-way +
honest-hop geometry · open-core hits and shut-shutter armor · core destruction
ends stage 1 with the bonus · the door caps and the cannons talk · **MG
streams at least twice the rifle** · **laser is the fastest round** · **fire
undulates across its line** · **FIRE and LASER pierce; the rifle stops at the
first body** · **capsules grant every letter and the draw covers the wheel** ·
**snipers fire, fast and telegraphed** · #2905 **one nest fires from three
perches on the fixed rotation · the aim is frozen while the glint flashes (no
mid-telegraph shuffle, no shot from a moving nest) · the roof nest is exempt,
one origin forever · the vest throws and never rifles** · **grenades arc and
detonate on the
ground; the vest eats two rounds** · **winnable: autopilot clears
jungle+falls+boss on seeds 1..12 with the new roster**, not cherry-picked ·
GAME OVER path · attract self-demo · real keys start/run/jump/fire/die/
restart · **live MG stream and live capsule letter in the browser** · live
warp + armor law · **capsule letters are crisp 5x5 bitmap stamps, not fonts**
(#2789 salvage: S17/M13/F12/L9 pixel counts, wheel inks, no text APIs) ·
**S4 co-op: the blue seat fires unasked and advances ·
earns an attributable kill with the hero silent · the sniper re-leads the
nearer blue lane (down-solo vs flat-coop) · capsules and kills are per seat ·
#2814 shared pool: a blue death costs the shared counter · a hero down leaves
the partner running the run · GAME OVER needs BOTH seats down · the blue death never freezes the world · respawn
lands at the hero's side · pad2 drives a claimed seat · live drop-in with
KeyA · #2837 seat ceremony: the rappel arrives at the hero-side spot (never
where the wingman stood) with mercy and a clean rifle · drop-out fires exactly
at patience, cost-free · one touch resets the patience · harness-pinned seats
immune · arrival beats the death tumble · ceremony hash-stable · zero page
errors · **#2842 ceremony polish: cling-rappel pose + touchdown dust · a
chopper silhouette hovers the rope and flies the wingman out (the vanishing
seat has an exit) · the 2UP tag blinks-in all the way down the rope and
gold-blinks the last two seconds of patience before the wingman takes the
seat back · p2gone answers its fall with a rising handoff chirp (6 tag-state
pins)** · **#2847 pod carriers: deterministic fly-in (zero gs.r — soldier wake
timing byte-identical to a carriers-free run) · letters cover the wheel and
both bands fly across seeds · two-hit airframe (+500) jettisons its lettered
pod · pod falls, settles at the deck, delivers its gun on contact · capture is
per-seat · contact non-lethal · the band never eats ground fire · one courier
over the jungle at a time · an untouched courier escapes with its pod and
reschedules · the waterfall clears the sky · couriers ride the hash · live
courier and deck-pod delivery in the browser** · **#2854 gate pierce law: a
laser and the firebar spark through a cannon housing and keep flying, each
housing one take per beam · ordinary rounds still die at the mount · a beam on
the SHUT shutter still dies there (the ONE weak point never moved)** ·
**#2885 scripted finale: the dying gate's blast list walks the CASCADE sites
position-by-position, guns first and the heart last, byte-identical on every
seed with gs.r untouched through the whole countdown · #2885 vine carriers:
reach law (airborne + jump held + tip box; grounded never grabs), carrier law
(flung ≥ vineCarryMin above the catch with upward momentum), structural law
(the blue seat rides the same seatStep), hazard law intact (the torrent takes
a low rider), riders ride the hash · live canyon paints vines over a
bare-canyon pixel baseline · live grab, live release, and the script-length
finale countdown through real keys** · **#2902 loop presentation: the resume is
an interstitial — LOOP banner gold on screen while the world's tick stands
still, then the stage resumes one notch hotter; the heads row gold-flashes the
banked +1; the loop-4 sky reads redder than loop 1 live; the LOOP tag paints on
its warm plate (loop 1 shows nothing) — plus the sim-side law: heatSky/
heatMuzzle byte-base through loop 2, one notch at loop 3, capped at loop 4;
loopVoice unity → x1.06 → x1.12 → capped x1.18; hash-clean (palette and voice
consume zero gs.r); attract teaches one LOOP 2 pass with the banner and cycles
back to loop-1 copy** · **#2917 second air layer: the door grinds before the
hull (telegraph lands gsTelegraph before lift-off, zero gs.r — soldier wake
timing byte-identical to a sortie-free run) · one sortie at a time · the hull
is lane-aimed, pinned-speed and SHALLOW (every gs round satisfies |vy| ≤
gsVyMax < the autopilot's 1.2 hop window) and fires only over the fortress at
a grounded hero · three rounds down the airframe (+400, spark per hit, named
fireball) · pierce one take per hull per beam · contact kills either seat
while a grounded flat shot passes under the band · falls clears the sky ·
hangar, schedule and airframe ride the hash · live: the door grinds and the
gunship paints sky pixels over a sortie-free baseline, and a pinned hull takes
three rounds through real keys** · **#3035 somersault: the clock arms with the
jump event and exactly one 37-tick revolution completes as the feet land · a
ledge step-off and a platform drop-through ride the arc upright (the tumble is
reserved for the jump, so it keeps meaning) · the vine catch zeroes the roll ·
the blue seat clock arms on HIS jumps too (structural) · states differing only
in rollT hash identically and autopilot streams twin (presentation outside the
referee) · live: bandana red crosses the feet line mid-arc through real keys
(the static tuck could never invert), on both arm-states, while the AIM-UP hops
carry cold-dark barrel ink over the pivot that the flat hops do not — the body
turns and the aim does not** · **#3038 the
duck: DOWN cycles stand->kneel->prone on fresh presses and latches, UP stands ·
a jump stands (the somersault still rolls), air never ducks, DOWN+jump still
drops through · the profile crawls at half speed and its rounds leave LEVEL at
deck+11 (kneel) / deck+6 (prone) · the profile takes the hit: a chest-line
round kills stand and kneel and passes OVER prone; a head-high round kills stand
and sinks under the kneel · the ground stays lethal: a deck blast (outside the
contact band) takes the prone hero and a soldier runs over a flat body · posture
rides stateHash and the autopilot logs ZERO DOWN presses — every pre-duck seed
stream twins · the blue seat kneels under HIS pad through the same seatStep, and
shouted AIM DOWN takes the wingman to a knee · live: two real ArrowDown presses
land posture 2 and the paint follows — bandana red inside 9 px of the deck with
the top of the column empty, ArrowUp sends it back to the crown** · **#3041 the
score extend: crossing 30,000 pays +1 to the shared pool and advances the mark
one rung (first 30k, then +50k) · at the 99 cap the mark advances and no salute
is owed · one rung per tick, oversized jumps paid on consecutive ticks ·
arcadeLoop carries the mark with the score · zero gs.r and hash-clean · every
honest loop-1 clear lands below the mark so no pre-extend byte moves · live: a
real kill crosses the mark, the pool grows and EXTRA LIFE paints gold on the
salute band** · **#3042 CONTINUE: the window is arithmetic (GAME OVER reads, the
Konami digit falls 9…0 one a second, `out` closes the book — the whole count is
the accept window) · the carry enters at makeGame (default 0 hash-identical, a
carried score diverges loudly) · live: the count paints and falls on world time,
a real key pays — score carried, pool 3, loop 1, purse spent — a real tap pays
the same, the armed run returns at 30 (NES continue law), an empty purse offers
no count, and an unanswered count lands on the attract screen unasked** · **#3057
the payout reads: every autopilot run sums its stamped digits exactly to the purse
(19/19 score sites pay, six tiers across the run), duplicate captures pay nothing
and owe no digit, the blue seat pays through the shared path, the digit trail twins
byte-identically (zero gs.r, one chokepoint), and live a captured letter stamps
gold `+1000` where the pod sat** · **#3064 rappellers: one rope-rider at a time
on the seed-keyed station wheel (zero gs.r — schedules twin byte-for-byte and the
whole game is a zero-rng draw apart from the pre-existing ones) · the ride runs
slide→hang→(cut|retire), telegraphs `rapTele` before its first round, and obeys
the falls gun-law verbatim — non-lethal contact, gated `rapGate` wide so no round
falls straight down · the cut pays the turret tier (+300) at the single
`killSoldier` chokepoint and drops him alive: drown at the torrent line, or
rifle-gunner recruit on a ledge his fall crosses past `rapLandMin` · schedule and
rider ride `stateHash` · the honest autopilot with the ropes running still clears
12/12, and live the climbing game cuts its own rappeller — the probe watches the
man's own state flip to the cut-fall while the purse lands — on a canvas that
paints rope, hang and tumble** · zero
page errors.

## Honest gaps

- **OPEN — #13146 item 2 record: the demo line dies before the gorge on three
  of sixteen cycle seeds.** The attract demo's own seed cycle (1987 +7k, the
  shell's `attractReset` law) was never swept — measured 2027-01-02 with the
  honest brain, no warp: seeds 1994, 2001 and 2071 die in the jungle (ticks
  877–986), so a viewer on those passes sees the demo die, the two-beat hold,
  and a reset — the falls, the vines AND the pods never show on that pass.
  The other thirteen all reach the gorge and thirteen of thirteen show a pod
  crossing (the pin above). This is a demo-line quality gap, not an air-war
  gap: the mechanic advertises wherever the line gets, and the line gets there
  13/16. Owner paths, both bigger than a polish bullet: presentation-side demo
  seed choice (the cabinet may pick a seed the honest brain clears — the
  player's own run keeps its Date/query seed, so this never touches fairness)
  or autopilot robustness over the jungle (the tuned-brain law — the fairness
  spine, do not nudge it lightly). A death is legitimate variance; three of
  sixteen passes showing nothing but a death is the part that reads as a flaw.
- **CLOSED by #13436**: scout round 5 (slot c, squad contra) played the run and
  held it against clip `jungle-run-8way-fire` — the stage-1 jungle had no wall:
  the backdrop was tonal bands over a sky gradient (the #9839 note's own
  confession) and the fight line hung as bars in void, while the cabinet fields
  a dense bamboo culm wall over a rock face the shelves seat in. Now the jungle
  carries the wall: a cached culm course (hashed verticals on a 5px pitch, deep
  bamboo joints, the lit left face every third culm, leaf clusters at the tops)
  at 0.35 parallax behind the crown bands, and a masonry rock-face course (the
  gorge rock family leaned into the viridian: plated tones, seams, cracks,
  moss at the top course) at 1.0 from y 150 to the sand behind the fight line,
  with a shadow band under each `JL_SHELVES` so every ledge reads protruding
  from the mass it sits on. Art-only: two cached tiles, zero `gs.r`,
  `stateHash` untouched, and the 12-seed sweep cannot feel a pixel. Pinned by
  contracheck's four source legs, proved red on the old bytes.

- **CLOSED by #13437**: scout round 5 (slot c, squad contra) held the falls
  against clip `waterfall-gorge-climb` — the cabinet's gorge spans its shelf
  notches with rope and plank suspension bridges in nearly every frame, while
  our climb was slab-to-slab with nothing across the gaps. Now the two open
  notches carry spans: a plank deck (the barrel family's wood idiom — lit top
  line, seams, dark under-edge) on struts with a sagging hand line, a main
  suspension rope arcing anchor-to-anchor with rope hangers, rock knobs the
  rope ties into, and the gorge's spray under the deck. The deck is platform
  law, not a new law: it enters the falls' ledge table as geometry, so
  `seatStep`'s own ledge pass carries it — one-way from above, a seam you run
  onto from the shelf below, a hop onto the shelf corner above. The targeting
  tables (autopilot, ally brain, rappel landings) keep reading `FALLS_LEDGES`:
  the bridges are a route the player takes, not a ladder the brains climb.
  Zero `gs.r`, constant table (no new hash surface), and the 12-seed sweep
  re-proved the climb under the new deck. Pinned by contracheck's seven legs
  (table geometry, deck law, seam, one-way, hop, brains-never-climb, physics
  merge), proved red on the broken merge line. Flame jets deferred: a hazard
  flame needs its own telegraph law, and set-dress fire that does not burn
  reads as a lie — a follow-up slice if the squad wants the clip's fire.

- **OPEN — slice #13438 (squad shelf)**: the boss wall reads as three dots —
  the cabinet's base computer (clip `boss-gate-core`) is a two-row grid of
  boxed core modules, each wearing a colour state eye at rest; our bastion wall
  is three staggered mounts (#13156's eyes included) in a field of brick, so
  the battery's pattern never reads as a grid.

- **CLOSED by #13192**: the jungle run line was fire-quiet — scout round 4 held
  boss answer against the reference set and the bastion wall read inert at
  rest — three dark slabs on grey block, state only in a 24-tick fire-window
  glow — while clip `boss-gate-core` keeps a LIT state eye on every module at
  rest (idle blue, active red), so the player reads the wall's pattern between
  volleys and picks a target by eye. Now each mount wears a state eye through
  `battEyeState` (sim.js, pure read over its own countdown — zero `gs.r`, no
  hash surface): dim cool pupil at rest, a warming amber one band in, the hot
  blink inside the pinned fire window (the #2880/#12994 glow law, untouched),
  and no eye at all on a caved mount — the charred stub stays the dead read.
  The warm band only warns EARLIER than the glow, never later: fairness moves
  not at all. Pinned by contracheck's node leg (ruin / hot-band / warm-band /
  idle / monotone ladder / the art source pin). See the #13156 note below.

- **OPEN — slice #13157 (squad shelf)**: the jungle run line is fire-quiet —
  a 12-second invulnerable stand with 11 soldiers, 3 turrets and 5 snipers
  alive measured enemy rounds in flight (`probe().eb`) at mean 0.2, while
  clip `jungle-run-8way-fire` fields sustained tracer streams (six-to-ten
  rounds in the air at once). The ask: a telegraphed burst cadence per runner
  that keeps the hop answer (lane-aimed, no new angles) and re-proves the
  12-seed sweep under the new cadence.

- **CLOSED by #13184**: the boss shaft was staged over the open river — the
  gate and bastion fights happened on a deck over the jungle's water band,
  girder void and all, while clip `boss-gate-core`'s shaft is a sealed
  interior room. Now the arena is sealed in our own look language: a
  far-shadow chamber wall (recessed panels, conduit sockets) with a left
  pilaster and a ceiling beam the gate wall hangs from, and a closed deck
  underside (panels, truss rail) so the floor is the room's floor — no sky,
  no cascade, no water band under the fight. Zero sim change; the 12-seed
  sweep clears under the new staging.

- **CLOSED by #13123**: the shelf sky was empty while the climb ran — the
  cabinet's stage-2 gorge fields red winged sensor pods over every shelf gap
  (reference clip `waterfall-gorge-climb`), and our gate law (#2847, cargo)
  had zeroed the whole air layer at the falls, enemy sky included. Now the pod
  family fields it: bound arcs on honest bands, telegraphed descending fire,
  brush contact, a two-round purse — and the clearability proof held (#2894
  loops 4/9 at the bank: the pod presses from above only, so the sidestep
  dodge answers every round it births).

- **CLOSED by #13122**: scout round 3 (slot d, squad contra) held stage 1
  against the reference contact sheets and the jungle's walls carried nothing
  between the ground turret posts and the boss gate — while clip
  `capsule-sensor-pods` names the cabinet's wall wheel-sensors: spoked pods
  socketed in the wall face, answering the run with lane fire, a red-to-green
  telegraph on kill. Now seven sockets bolt to the walkway strut heads (the
  last walkway stays bare — the bridge approach is the bridge's own set
  piece): each answers the side it faces with ONE aimed round after a red
  fire-window glow, and only a GROUNDED seat on its own deck — the hop stays
  the answer, the wheel never answers point-blank. The kill runs the clip's
  own read — red ticks, green ticks, then the burst and the +150 (the
  small-fixture rung, under the armed turret's 300) — and the charred stub
  stays on the wall. Fixed site table off `PLATFORMS` (zero `gs.r`), the
  rounds, telegraph clocks and fire windows ride `stateHash`, the honest
  12-seed sweep still clears under the first extend mark. Pinned by
  contracheck's node leg. See the #13122 note at the foot of this README.
- **CLOSED by #13065**: scout round 2 (slot d, SQUADSCOUT contra) played the
  falls as a player — desktop real keys and phone trusted touch — and the
  section's grab verb had no readable object: `drawVine` painted the strand as
  2px dots on a ~3px pitch in dark greens, so on the slate gorge wall the one
  thing the falls' core law ("VINES SWING OVER THE FALLS — HOLD JUMP TO GRAB
  ONE") depends on read as a faint dotted trace — the least legible pixel run
  in the game, caught in three independent frames (attract, a death burst, a
  FIREBAR leg). Now the braid is continuous — one weave pixel per 1px step,
  the two-tone checker IS the weave, a lit rim on the top-left face per the
  look law's light — with leaf pairs at three stations, and the leaf-knot tip
  carries a **glint**: a bright cross + halo pixels while an airborne seat is
  inside the sim's own `vineGrabHW`/`vineGrabVH` box. The affordance rides the
  object itself and mirrors the grab law verbatim — a draw-only read of the
  same box; the sim, the grab and the hash never see a pixel. Pinned by
  contracheck's node leg (braid continuity: ≥70 weave pixels, red on the
  dotted trace) and the browser legs (the glint on the rider, none with the
  vines gone). Shots before/after in `docs/shots/issue-13065/`.

- **CLOSED by #13088 (geometry leg) — scout r2 (#13065): the jungle's fight
  line is no longer one flat deck.** The cabinet's stage-1 jungle stacks the
  fight: rock shelves at two or three heights carry soldiers, prone gunners and
  turret nests above and below the run line (reference clip
  `jungle-run-8way-fire`), so the 8-way aim and the hop have upper ground to
  use from the first minute. `JL_SHELVES` now stairs the run off the ground —
  four low shelves (y=164, rise 32) and four high shelves (y=140) paired one
  hop apart (edge gap ≤55, jump apex ~48), in the gaps between the walkways,
  over the ground turret (470), the barrel pair (980) and the runner (1400);
  the bridge approach (1806+) stays #12992's single file. They wear the
  gorge's own `drawLedge` art and join `JL_LEDGES`, so the seatStep ledge law
  (jump through from below, land from above) covers them — the verticality is
  landable, not scenery. Re-proven: the 12-seed autopilot sweep clears 12/12
  (shelf-only, zero gs.r — the hash never feels the rock). The POSTS leg is
  scoped to the density pass (#13088 items 2-3): every shelf-post placement
  tried (4 gunners + 1 shelf turret; 4 gunners; 4 at the walkways' fire band;
  2 gunners) breaks the sweep — each high shelf sits within 260px of a deck
  turret (470/1050/1600), so any post on one overlaps its fire envelope and
  the fixed autopilot policy finds no window to cross. Posts ship with the
  retune that gives the autopilot the hop answer for the denser band; the
  flat-deck gap itself is gone.

- **CLOSED by #12015**: the eliminated seat finally speaks. Scout round 1
  (slot e) played desktop and phone and caught it live: when the shared pool
  ran dry the hero just stopped answering — no banner, no HUD mark, no sound —
  while the CPU wingman played the run out (the cabinet's own law ends a run
  only when BOTH seats are down, so the blue seat alone can still CLEAR a
  zero-bank stage). A phone player, whose only seat is the hero, became a
  spectator with no explanation. Now, the tick the seat goes out: a hot-red
  **OUT** chip takes the empty pips' slot in the heads row (the blank row
  reads as a fact, not a glitch), a one-line salute reads "YOUR SEAT IS OUT —
  THE WINGMAN CARRIES THE RUN" ("SEAT 1 OUT — P2 CARRIES THE RUN" when a human
  seat 2 stands), and a two-note cue rides the elimination. One per run,
  guarded off the other salutes' band; pinned by contracheck's node and
  browser legs. See the #12015 scout note.

- **CLOSED by #3064**: the gorge got its rappellers. The waterfall was a
  one-way street — the hero climbed and only what already stood on the shelves
  answered; nothing ever came DOWN the cliff. The cabinet's gorge reinforces
  from above: a gunner zips the rope into the falls at one of three stations,
  hangs, telegraphs, and fires down (never straight down); the cut pays the
  turret tier (+300) and drops him alive — the torrent takes him or a shelf
  hands him back as a rifle gunner. Zero `gs.r`, schedule and rider ride the
  hash, and the honest autopilot still clears 12/12 with the wires live — and
  cuts its own rappellers in the live proof. Never-dry stage (#1571): the
  cliff's reinforcement was missing from the shelf while every README gap read
  CLOSED — scoped live from the cabinet. See "#3064 The gorge's rappellers" at
  the foot of this README.

- **CLOSED by #3060**: the wheel got its FIFTH letter. This README's capsule
  spec listed S M F L for months while the 1987 cabinet's wheel carries a fifth
  wedge — **B, the barrier**: an energy shield that swallows enemy rounds for a
  few seconds. The disagreement (#237 rule) was recorded and the gap scoped live
  from the cabinet: a cyan drift capsule on its own zero-rng lane, per-seat
  shield truth in the sim, hazard-priority kept, and the twelve-seed sweep
  byte-stable. See "#3060 The fifth letter" at the foot of this README.

- **CLOSED by #3056**: the arcade loop now carries BOTH seats' guns. The #2894
  carry rebuilt the blue seat as a rifle, so a wingman's captured MACHINE/FIRE/
  LASER died at STAGE CLEAR while the hero's SPREAD survived — breaking the S4
  structural law ("whatever law the hero obeys, the blue seat obeys"). The
  hero's rule applied verbatim to `gs.p2.weapon`; per-seat, hash-clean, zero
  `gs.r`, and death-revert still outranks the carry. Never-dry stage (#1571):
  the rule was missing from the shelf while every README gap read CLOSED — scoped
  live from the cabinet's per-seat carry. See the #3056 note above.

- **CLOSED by #3000**: Contra opens the mic — the wingman takes shouted orders
  (`AIM UP / AIM DOWN / AIM LEVEL`, `FOLLOW / HOLD / SPREAD`) through a pure
  grammar + honest sim seam; every call banks as `voiceCmd` (seat 1) and the
  consent-gated raw track rides the take, so Contra joined the voice games
  (#1711 S5 lineage). See the #3000 note below.
- One pad on phones (**DISCLAIMER** — open, by law): the blue seat is desktop-keyboard only
  (Jon's rule — no second touchpad, #2058), so a phone friend's take is hero + CPU
  wingman; the wingman's CPU hands never produce training rows (#2058).
  Spoken orders (#3000) are the law-abiding second channel the arcade's
  co-op talk actually was — the pad row still stays hero-only. NOT BUILDABLE:
  a second on-screen pad is a non-feature by Jon's own rule — the honest fix
  for it (shouted orders) already shipped, so this must not re-score on the
  never-dry ladder (#2488 marker law).

- **CLOSED by #2837**: seat ceremony shipped — drop-in rappels in at the
  hero's side (never puppeteers the standing wingman) and a seat idle 10 s
  returns to the wingman brain; see the Seat ceremony law above.
- **CLOSED by #2847**: flying pod carriers shipped — low gunships ferry one
  lettered capsule each across the jungle; two rounds down the courier and its
  pod drops to the deck, obeying the capsule pickup law verbatim. See the Pod
  carriers note below.
- **CLOSED by #2854**: gate pierce law shipped — fire and laser spark through
  the cannon housings and keep flying (one take per housing per beam, the
  bodies law verbatim); ordinary rounds still spark and stop dead, and the
  shuttered core remains the ONE weak point. See the Gate pierce law note above.
- **CLOSED by #2852**: pod-carrier polish shipped — the rotor reads as a
  blurred disc (translucent sweep + two counter-phase blade lines), jettison
  snaps (6-tick cable recoil with hook-open frames), the pod kicks a sand puff
  on touchdown (`dust` event + specks), and the fly-in gains a ~6 Hz rotor
  beat. The original's SECOND air layer (mid-boss gunships, hangar door) was
  still standing after this pass — it shipped next in #2917 (see the second
  air layer note below).
- **CLOSED by #2880**: the gate's outer guns are answered — each cannon
  housing takes the depot slab law (ten rounds, spark per hit), caving with a
  named blast and +300; the gun falls silent, the muzzle light dies and the
  wreck smokes. A caved housing stops eating rounds (pierce included); the
  shuttered core stays the ONE weak point. See the Gate guns cave note above.
- **CLOSED by #2885**: the waterfall's two signature absences shipped — the
  dying gate now blows at SCRIPTED sites position-by-position (guns, wall
  tiers, heart last; zero gs.r, identical every seed), and the gorge carries
  four hanging vines: airborne + jump held catches a swinging tip, the arc
  flings the rider at least vineCarryMin above the catch, jump releases
  early. Both seats, hash-clean, torrent law verbatim. The ORIGINAL's full
  vertical set (mid-boss gunships, hangar door) shipped next in #2917 — see
  the second air layer note below.
- **CLOSED by #2894**: the arcade loop shipped — STAGE CLEAR no longer falls back to
  attract: stage 1 rebuilds at LOOP n with the pressure tempo raised (k = 1 + 0.10
  per pass, pinned x1.30 from loop 4): soldier/turret/sniper/depot/cannon rearm,
  the door spill, the nade cadence, walker pace, the shutter cycle and courier
  traffic all run at k. Round SPEEDS and the torrent stand pinned — the lane-aim
  law is the fairness spine and the hop window is tuned to those paths; k
  compresses flight TIME, not flight paths. Score carries, the shared pool carries
  plus the loop courtesy (+1 life, banked to 5), the gun carries, the seed is kept,
  and the HUD marks the pass in gold. The honest autopilot clears every seed on
  every loop — the loop never becomes unwinnable.
- **CLOSED by #2905**: the tree line walks and the bandolier keeps its fire
  honest — each canopy nest rotates through three fixed perches after every shot
  (zero rng, frozen aim during the telegraph, roof exempt), and the vest
  grenadier is lob-only like the cabinet's: the rifle branch no longer answers
  for `nade` soldiers.
- **CLOSED by #2902**: the arcade loop now SPEAKS — see "#2902 What the loop
  looks and sounds like" below.
- **CLOSED by #3035**: the somersault jump shipped — the cabinet turns the hero
  a full revolution through every jump (ART bar 2: falls animate); ours hung a
  static tuck. `rollT` per seat arms on the jump event, clears on landing and on
  a vine catch, and never arms for a step-off or a drop-through; the body paints
  one 37-tick turn while the gun arm holds the live 8-way aim. Presentation is
  provably outside the referee: rollT never enters `stateHash`, zero `gs.r` —
  every physics pin, replay and twin law stands byte-for-byte.
- **CLOSED by #3038**: the cabinet's duck shipped — DOWN on the ground cycles
  stand → kneel → prone, UP stands, and the whole body obeys: the muzzle drops
  to deck+11 / deck+6 and fires level, travel becomes a half-speed crawl, and
  the profile takes the hit (a chest-line round eats stand and kneel and passes
  over a flat body; a head-high round sinks under the kneel). The ground stays
  honest — deck blasts are measured off the lowered belly, soldier contact is
  the feet law, the torrent never moved — and the honest autopilot never ducks,
  so every tuned seed stream runs byte-for-byte (pinned: zero DOWN presses).
  See #3038 in the engine notes below.
- **CLOSED by #2917**: the SECOND air layer shipped — a hangar mouth in the
  fortress parapet grinds open (the attack is telegraphed by the door, never
  born on screen), one armoured gunship sorties at a time, patrols the arena
  sky and works the deck with lane-aimed down-rounds at pinned, SHALLOW speed
  (the hop is always the answer), takes three rounds with a spark per hit and
  a named fireball (+400), and the pierce law applies verbatim. The shuttered
  core stays the ONE weak point; schedule, altitude and rearm jitter are pure
  seed/tick arithmetic (zero `gs.r`), and the honest autopilot still clears
  12/12 loop-1 seeds — the fairness findings are in the engine note below.

- **CLOSED by #3037**: the most famous instruction in arcade history is real here —
  `↑ ↑ ↓ ↓ ← → ← → B A` typed at the attract screen starts the run with **30** in
  the shared pool. Referee-clean: a pure sim-side detector (`konamiFeed`, zero
  `gs.r`), the prize enters only at `makeGame(seed, loop, lives)` (default 3 keeps
  every shelf pin byte-for-byte; lives already ride `stateHash`, so armed runs are
  honest replays), and the loop carries a >5 pool un-clamped (≤5 carries exactly
  as before). Attract teaches it, the typed notes glint gold, a `THIRTY UP!` salute
  rides the hot start, and the pad rides the attract screen with a `B` button so a
  phone can type it. See the #3037 note at the foot of this README.
- **CLOSED by #3042**: the cabinet's second chance is real here — GAME OVER no
  longer dumps the run at the first press. The screen reads, then `CONTINUE?`
  counts **9…0 in world seconds**; any key or tap in the window pays a continue:
  stage 1 loop 1, shared pool 3 (an armed run returns at 30 — the NES continue
  law), **the score carried**, purse of 3 per game. Unanswered, the count closes
  to the title by itself; at zero the purse offers no count at all. The window is
  pure sim law (`contPhase`), the carry enters at `makeGame(seed, loop, lives,
  score = 0)` (default 0 = the old world byte-for-byte; score already rides
  `stateHash`), and the purse is shell state like IronRing's credits (#1103).
  Never-dry stage (#1571): the rule was missing from the shelf while every README
  gap read CLOSED — scoped live from the cabinet. See the #3042 note at the foot
  of this README.
- **CLOSED by #3047**: the silent stage got its march — the cabinet drives the
  run under a driving E-minor bed, and the fortress gets a tritone variation-up.
  Two ORIGINAL compositions in AudioController's house idiom (never a transcription
  — the header law, the `joust`/`marble` precedent), cadence-locked to the world
  clock (one step = 6 ticks; one loop = 24 rifle cadences, the qbert law), with
  the tempo lifted by the loop heat (the loopVoice family) and ducked by the help
  screen. Presentation outside the referee: zero `gs.r`, no hash surface, attract
  stays silent by the autoplay law — every pre-bed pin, twin stream, autopilot
  sweep and PLAICRAFT take byte-stands. See the #3047 note at the foot of this
  README.
- **CLOSED by #3061**: the cabinet never forgets. The title ranks your best
  runs — `TOP SOLDIERS`, five deep, score plus the LOOP badge the run rode —
  and a fall that takes the crown blinks `NEW RECORD!` on the salute band.
  Persisted locally, validated on read, banked at HI's own honest gate (only
  live play ends; the attract demo neither falls nor writes; a zero-score fall
  is not a raid). Never-dry stage (#1571): the shelf kept no memory of loop
  progress while every README gap read CLOSED. See the #3061 note at the foot
  of this README.

## #2917 The second air layer — hangar sorties at the gate

Konami's gate kept its sky armed: while the heart beats behind the shutter, a
bay in the parapet sends out an attack plane. The stage's sim spine:

- **Telegraph first, always.** The door cycle is `open → launchAt → hull`: the
  mouth grinds for `gsTelegraph` (34) ticks — beacon blinking, ribbed shutter
  rising into the lintel, bay floor glowing — and only then does the hull drop
  out of the mouth. Nothing is ever born from a shut door (the spawn-doors'
  law, promoted to the sky).
- **One sortie at a time** — the courier law (#2847) verbatim. The next door
  cycle is armed `gsNext` (480) plus seed jitter, faster on hotter loops —
  but by `sortieK` = HALF the tempo ramp (`1 + (k−1)/2`), not by k itself.
  Schedule, altitude choice and rearm jitter are all seed/tick arithmetic:
  **zero `gs.r` draws** (pinned — the tuned autopilot stream and every
  rng-driven law byte-for-byte stand), and door, schedule and airframe all
  ride `stateHash`.
- **The strafe law (fairness by construction).** The hull's rounds fly at
  `eBulletSpeed` — pinned since #2894 — and are lane-aimed at the nearer
  grounded hero, but `gsVyMax` (1.0) caps how steep a hull round ever dips:
  it always lands in the flat-shot family the game already teaches the answer
  to (the autopilot's hop window is `|vy| < 1.2`). The hull only fires while
  OVER the fortress (`x > wallX`) — never from directly overhead, so every
  round gets the long flight — and only at a GROUNDED target, the snipers'
  law verbatim: shooting at a hero who has already made the move the game
  teaches is a tax, not a shot.
- **The airframe is shootable armour** — three rounds (`gsHp`), spark per hit,
  white flash, scorch at two, flame-and-smoke at one, named fireball +
  `gsScore` (400) at zero. FIRE/LASER pierce one take per hull per beam
  (#2854 law); contact with the hull kills either seat (the runner law — this
  is a weapon, not cargo), while the band (`gsAlt` 52..70) sits above a
  grounded hero's flat aim and below his hop apex, so an aimed hop under a
  passing sortie survives by design.
- **The fairness finding (why the threat bends, not the brain).** Three
  autopilot additions were tried during this stage's tuning and EACH LOST
  seeds (12/12 → 11, 10, 8): an arrival-hop for hull rounds, a wall-pin hop
  fallback, and hull-priority fire that pulled the brain out of its patrol
  band. So the THREAT moved instead — the `gsVyMax` cap, the over-the-fortress
  firing window, the grounded-target law and `gsRearm` 320 (a strafe, not a
  torrent) were tuned until the UNCHANGED autopilot cleared 12/12 again. The
  autopilot is the calibration standard; a threat that needs a new brain
  answer is a threat that needs a softer schedule. The finding repeated at
  heat: the sim-core draft ramped sortie cadence by the full tempo k, and the
  capped-loop bank (loops 4 and 9) died on seeds 6 and 9 — the hull's shallow
  round arrives at the wall where there is no road, on top of the cannons'
  already-hot rearm. `sortieK` halved the ramp and the bank cleared 12/12
  again, loop 1 untouched. Cadence is the dial; the brain and the bullet are
  not.
- **Two traps for the next hand** (from the draft PR): `gsFirstShot` (40) must
  stay under the fortress-crossing time (~65 ticks at k=1) or the hull
  silently never fires — a pin must catch that; and the autopilot must not
  change to accommodate new threats.

## #2902 What the loop looks and sounds like (presentation)

The cabinet-era language for "the stage comes back hotter", all derived from
`gs.loop` at the shell (the sim can't lie about the heat — and none of it
consumes `gs.r`, so replay determinism and every pre-loop pin stand):

- **The resume is an interstitial**: STAGE CLEAR hands back PLAY with a banner
  slam — wipe bars sweep in from both edges, `LOOP n` lands oversized and
  settles, and `STAGE 1 STRIKES BACK — TEMPO x1.20` reads under it
  (`drawLoopBanner`). The world is HELD for `LOOP_FX` (110) beats while it
  reads — the two quiet beats before the jungle starts moving. The sim is not
  ticked during the hold, so the resumed run's tick stream is identical to a
  banner-less resume (the autopilot seeds don't even notice).
- **The bank celebrates**: the shared-pool heads row flashes gold while the
  banner holds — the +1 loop courtesy landing is something you see.
- **Heat you can see**: the jungle sky runs one notch redder at loop ≥3
  (`heatSky`, capped two notches from loop 4, mirroring LOOP_CAP), and the
  soldiers'/snipers' muzzle flashes drain green toward red-hot from loop ≥2
  (`heatMuzzle`). Loop 1/2 return the exact base palette byte-for-byte.
- **Heat you can hear**: enemy reports (rifle/turret/sniper/cannon/depot slit)
  rise in pitch `loopVoice` = +6% a pass, capped x1.18 with the tempo — tied
  to `gs.loop`, never rng. The resume itself gets an ascending call with a
  snare slap under the slam frame.
- **Attract teaches the loop**: the demo survives its endings (it used to
  freeze on its last frame forever — found and fixed here), and a demo win
  rebuilds the SAME seed at loop 2: the banner slams over the attract jungle,
  the autopilot runs ~15 s of the hot stage, then attract copy returns.
- **Phone legibility**: the `LOOP n` HUD tag sits on a warm dark plate with a
  gold border — 8px gold over the bright jungle sky was the wash-out the QA
  pass flagged at phone scale.

Law that still stands (and is pinned): the loop tempo (`loopK`) is the ONLY
gameplay escalator. Nothing in the presentation scales round speeds, the
torrent, or the hop-fairness spine.


## PLAICRAFT trainable adapter (#1712, Contra next per #2953)

Contra is the second trainable game in the store — the same contract Gauntlet
enforces, proved end-to-end by `npm run plaicraft:datasetcheck` (scripted
human, not just a stub):

- **Consent gates recording, never play**: Contra's arcade law is *any key takes
  the seat*, so play never waits on paperwork. The question goes up at the
  human's first press and `beginRun()` only ships bytes the stored grant covers
  (mid-take grant records from that tick; declined → plays exactly the same).
  Recorded ticks are pad-pair banks — the autopilot demo that runs before the
  first press never enters a take (the Gauntlet rule the store rejects machine
  takes on).
- **Pad pairs as labels**: every recorded tick banks `[pad1, pad2]` — the 9
  boolean buttons VirtualControls dispatches per seat. The adapter maps pad1 →
  seat 0 and pad2 → seat 1 with `model.js`'s honest 67-feature vector (vision
  mask: enemies outside the live viewport are zeroed; the raw sim never enters
  a row).
- **Drop-in ceremony**: P2 joins mid-level like the arcade — `rules.seat2`
  records the tick of each successful `dropIn` (first drop, the death-out at
  `seatIdle` 600, and the loop-boundary re-drop after the score screen). Row
  law: seat rows exist exactly between claim and release; a seat-1 row between
  seatIdle and re-drop is refused. The claim latches at the keydown that calls
  `dropIn` (auto-repeat is blocked, so re-claims are always fresh presses).
- **Loops carry**: stage 8 win loops to stage 1 in-run (`sim.js` `arcadeLoop`,
  the score/lives+bonus/gun carry), so one take spans loops; the recorder never
  ends a take at a loop boundary (#2958: endings are run states, a `clear`
  screen is a scene).
- **One file, two paths**: the DEV `__game.buttons` recorder and the production
  recorder arm through the same spec (`recSpec`) — same law online as in QA.
 - **#3000 voice**: `voiceCmd` banks spoken wingman orders (intents, `seat: 1`);
   the raw mic track rides the take through the auto layer, honestly declared
   `voice: { slots: [0] }` — one device mic covers the thumb seat; the wingman
   seat is CPU by law and a "voice" claimed for him would be a wallhack.

## #3000 The wingman who answers — shouted orders (#1711 S5 voice lineage)

The cabinet's co-op was two men talking over the gunfire; phones get one
touchpad (Jon's rule), so the words ARE the second gunner's channel. Words
steer the CPU wingman — the Gauntlet partner model (#1249), applied to Contra.

- **Pure grammar** (`voicecalls.js`, contracheck-pinned like FireCrew's
  voiceradio): two channels, each shout replaces only its own —
  aim (`AIM UP` / `AIM DOWN` / `AIM LEVEL`) and formation
  (`FOLLOW` / `HOLD` / `SPREAD`). Specificity: aim first ("aim up the ladder"
  moves the barrel, not the feet); sky threats rank ABOVE the word "down"
  ("bring the gunship down" points the barrel UP at the plane). Bare
  directions and commandless verbs REFUSE — the wingman acts on orders, not
  guesses ("up!" is a jump or a climb, and "aim" without a height is a
  shrug). An unrecognized shout banks `ok:false, why:'NO CALL'` and keeps
  every channel's last order.
- **The order seam** (`sim.js` `applyCall(gs, intent)`): two slots
  `gs.orderAim`/`gs.orderForm` (+ `gs.holdX`), defaults `level`/`follow` =
  today's stance — **an un-spoken run is the pre-#3000 game byte-for-byte**
  (twins hash-identical, pinned), orders ride `stateHash` (a replay cannot
  silently drop a shout), and `applyCall` consumes **zero `gs.r`** — a shout
  cannot bend the seed. `arcadeLoop` resets orders: a new stage starts with
  nothing said.
- **Obedience stays honest**: `allyBrain` obeys only inside what it already
  sees (it never reads `gs.r` or off-screen state — same rule as before), an
  aim order moves the BARREL, never the hop/dodge decisions (pad.a untouched —
  the fairness spine is pad-and-threat only), and a HUMAN in the blue seat
  keeps his own hands (orders steer the brain, not a person's pad).
- **Survival outranks the shout**: HOLD stands at its post (clamped to the
  live screen — an order is always keepable at least to the visible line) and
  SELF-RELEASES when the scroll reaches the post (the board took his position;
  wingman autonomy, pinned: stands ~24 ticks, drift ≤ 2px, then chases). In
  the falls, formation is IGNORED — the torrent law out-ranks the shout
  (pinned: a held seat's climb is byte-identical to the un-spoken twin; a
  held seat there is a drowned seat).
- **Mic law reuse, no new asks**: the #1711 auto-record gate is the consent
  surface — a stored voice grant arms recognition at human start (plus
  `acquireListenBadge` — LISTEN ≠ REC, #1427); desktop `V` toggles the radio,
  reusing the stored grant before the #1247 prompt (#2985 pattern); permission
  dying mid-run disarms loudly ('NO MIC, NO RADIO'); GAME OVER / unmount kill
  the mic — it never stays hot. No speech engine (Safari, headless) = the
  channel honestly reports UN-ARMED and play is untouched.
- **The take remembers**: every heard phrase banks through `recordVoiceCmd`
  (#1249) as `{t, said, intent|null, ok, dir?, why?, seat:1}` — seat 1, the
  seat the words steer — and the consent-gated raw track rides the take
  (motion-only takes are over). Words bank as INTENTS, never as fake pads —
  seat rows stay human-only (#2058).
- **Presentation**: the banner echoes every call under the HUD strip (ART
  one-message law) — gold for obeyed (`AIM UP`), grey-green for refused
  (`NO CALL`); a gold notch blinks above the wingman while `AIM UP` holds the
  sky; ack chirp / refuse knock via `audioController` (ART bar 4); one attract
  line teaches the order set (touch copy says the mic, not the keyboard).
- **Harness**: `npm run contracheck` grew 20 #3000 pins — grammar (27 calls +
  9 refusals), honesty (zero `gs.r`), defaults + loop reset, the invariant
  twin law, hash divergence, SPREAD/FOLLOW/HOLD dynamics (scripted drill,
  seeds 1..12 — seed 9 dies holding, so the drill names a survivor), the
  falls override, AIM UP diagonals (0 vs 541 up-rounds), the human-seat
  override, and a browser leg: headless reports un-armed, `__contraTest.say`
  drives the mic seam, and a contract capture banks `voiceCmd`. Named
  mutants: `voice-deaf` (the seam ignores aim shouts — "the radio became
  theater") and `drift-hug` (defaults drift — every pre-voice pin stands on
  sand); both die by name.

`scripts/plaicraft-dataset.mjs#contraRows` replays take actions against the
headless sim (`sim.js` + `sim.run`) and rebuilds with `arcadeLoop` at the
victory boundary; a take whose claimed drops the sim never performs is refused.
Named mutants (`--mutant` 10–12): adapter bypass, drop-in-law ignore, and
loop-carry skip all fail loudly. Known gaps: one pad on phones (by law, and
#3000's spoken orders are the second channel that law allows); voice capture
itself shipped in #3000 — the pad takes stay labeled AND the words bank.

## QA #3019 — the refuse knock survives the phone (2026-11-23, studio)

`callNo` was a lone 180 Hz triangle; #3016 raised its gain but small phone
speakers physically roll off below ~250 Hz, so the fundamental cannot be made
audible by volume. The knock now carries a 330 Hz octave at slightly lower
gain (0.055 vs 0.08, 50 ms vs 70 ms) — still one dry "nothing to obey" tap,
but its harmonic rides above the rolloff knee. Pinned by a `contracheck` leg
that spies oscillator births around `say()` (synchronous slice — race-free):
refuse schedules exactly [180, ≥250], the ack's 620 Hz sweep is untouched.

## #3037 The Konami code — the legend and the referee (never-dry stage)

Kicked from the #1571 ladder (`KICK CONTRA -1 weak` via feedback #2971; every README
gap CLOSED at kick time), the gap was scoped live from the cabinet: the one signature
rule the shelf was still missing was Konami's own — `↑ ↑ ↓ ↓ ← → ← → B A`, typed at
the attract screen, starts the run with **30 lives** in the shared pool.

- **The shell owns the typing, the sim owns the law.** `konamiFeed(progress, key)`
  is pure arithmetic in sim.js — the harness pins it in Node — and the shell just
  forwards attract-screen keydowns into it. `gs` is untouched until
  `startPlay(lives)`: the attract demo runs byte-identical while a finger types
  (zero `gs.r`, zero hash perturbation off-sequence).
- **Where the prize lands.** `makeGame(seed, loop = 1, lives = 3)` — a third arg
  whose default IS the old constant, so every pre-Konami pin, replay and dataset
  byte stands; `lives` already rode `stateHash`, so armed runs are honest replays.
  Absurd pools clamp to 99 (the HUD's numeric form).
- **The loop carry law.** `arcadeLoop` banks the courtesy only while the pool is
  at or below `LOOP_LIVES_MAX`; a bigger pool carries whole (30 marches through the
  arcade loop). Value-identical at ≤5 — but this is a real law change, and one
  existing browser leg silently encoded the old clamp (it compared pools across two
  stages, leaning on the harness's 99-sentinel normalizing to 5 at every boundary).
  It now asserts `min(5, lives-at-win + 1)` from the observed win pool: identical
  at every value the pre-Konami game could reach, honest at the new ones.
- **The entry law.** At attract the NEXT correct note is swallowed (an NES title
  swallowed arrows too); a slip resets the count (a stray `↑` restarts it at 1, the
  behaviour every kid learned by heart); any other press starts as it always did;
  and the completing press doubles as the start press — the any-key law IS the
  start button in this arcade — so the seat is taken hot. Touch: the pad rides the
  attract screen (arrows + `A`=Space + `B`) and the pad is excluded from
  tap-to-start so typing can't double-fire it; a background tap still starts.
- **Seat 2 law untouched.** The code is one hero's typing: `KeyA` at attract is
  the code's last note — during play it remains P2's left and `dropIn` is
  play-only. The HUD head row gains the gold numeric form past seven heads (30
  soldier icons would run off the 384px grid).

**Trap for the next hand:** kProg lives only at attract — `startPlay` and `endTo`
reset it. Never feed the detector during play: that would hand out lives mid-run,
and it doesn't help the #1712 bank either (pad pairs know nothing of cheats and
must stay that way — the typing happens before `beginRun`, by construction).

## #3041 The score extend — the cabinet pays its 1UP (never-dry stage)

Kicked from the #1571 ladder (`KICK CONTRA -1 weak`, second pass; every README
gap CLOSED at kick time, the point coming from feedback #2971 — a `waiting-jon`
trainable-adapter artifact), the gap was scoped live from the cabinet: the run
could earn points forever but never earned anything for them. The arcade pays
**extra lives for score** — the Konami instruction card's documented prize is
the **30,000-point extend**. That rule now stands here:

- **The rule.** Crossing `gs.nextExt` (first mark 30,000) adds **+1 to the
  shared pool** and advances the mark by `EXT_STEP` (50,000). Fidelity note
  per the #237 rule: the first mark is the manual's; the repeat rung is the
  era-typical Konami staircase — the exact repeat interval is not documented
  in the repo, recorded here rather than guessed silently. The pool caps at
  99 (the HUD's numeric form, `makeGame`'s clamp): at the cap the mark still
  advances and no salute is owed — a rule that lies about paying is worse
  than a cap.
- **Referee-clean.** The crossing check sits at the head of `step`: pure
  arithmetic, **zero `gs.r`** (pinned — a paid tick and an unpaid twin advance
  the seed identically), and `nextExt` rides `stateHash` (a replay that
  silently skips an extend diverges loudly). One mark per tick; the biggest
  single award in the game (+5000, the core) cannot outrun a 50,000 rung, and
  the harness pins that an oversized jump is paid on consecutive ticks, never
  skipped or doubled.
- **The mark belongs to the RUN.** `arcadeLoop` carries `nextExt` with the
  score — a rung spent in loop 2 is never re-sold at the stage boundary
  (named mutant `carry-blind` dies for trying).
- **Byte stability.** The honest autopilot's loop-1 clear score tops out at
  19,900 (pinned across seeds 1..12) — below the first mark — so every
  pre-extend seed stream, twin law, pin and PLAICRAFT dataset byte stands
  untouched. Konami 30-lives pools ride the rule too (extends add to any pool
  under 99; the loop carry law from #3037 — pools >5 carry whole — is
  untouched).
- **Presentation.** The sim banks an `extra` event; the shell rides it with a
  gold `EXTRA LIFE!` plate on the salute band (y 58..76, the Konami salute's
  band — the code lands at attract, the extend lands in play, and both guard
  each other), the #2902 heads-row gold flash re-used for the landing, and a
  three-note rising sting shorter than the code's salute. One attract line in
  each copy set teaches the mark. DebugKit gained `ARM EXTEND` (stands the
  score one kill below the mark) so the whole rule is phone-checkable in
  seconds.
- **Harness.** `contracheck` grew 8 sim legs (marks, crossing, cap, one-rung-
  per-tick, loop carry, zero-rng twin, hash divergence, loop-1 score ceiling)
  and 3 live legs (a real kill crosses the mark through held keys on a fixed
  seed — pool, mark and salute all bank; the plate paints gold; zero page
  errors). Named mutants: `extend-deaf` (the mark never pays — the 1UP is
  folklore) and `carry-blind` (the mark resets at the boundary — the same
  life is re-sold every loop). Both die by name.

**Trap for the next hand:** the crossing check MUST sit at the head of `step`,
before the death-freeze return — a kill that crosses while the body is frozen
still owes its life on the next live tick, and a check parked after the freeze
would delay it exactly one death and break twin determinism at the boundary.

## #3042 CONTINUE — the cabinet's second chance (never-dry stage)

Kicked from the #1571 ladder (`KICK CONTRA -1 weak`, via feedback #2971 — itself
waiting-jon; every README gap CLOSED at kick time), the gap was scoped live: the
1987 machine does not end your game when the pool runs dry. Per the arcade
rulebook, after GAME OVER the player *can continue by pressing Start — up to
three times per game*. Ours was one-way: any press ≥0.9 s dumped to attract and
the score became history. The Konami continue countdown is already house law on
this shelf (IronRing #1103), so this stage ports the machine's rule, not a new
invention.

- **The window is sim law, the clock is the shell's** (the `konamiFeed`
  precedent): `contPhase(overT)` is pure arithmetic in sim.js — `read`
  (GAME OVER speaks, 90 world ticks), `count` (the coin is accepted, Konami's
  digit falls 9…0, one a second), `out` (the book closes). The over screen's
  own tick stream drives it — never `setTimeout` (harness-waits law). Fairness
  is pinned as arithmetic: nine digit-changes, monotone, no skips; every tick
  before `out` answers a coin and none after.
- **The prize enters at `makeGame(seed, loop, lives, score = 0)`** — a fourth
  arg whose default IS the old constant, so every pre-continue pin, replay and
  take byte stands. Score already rides `stateHash`, so a carried run is an
  honest replay and a replay that silently wipes the carry diverges loudly
  (`score-wipe` dies by name for exactly that).
- **The purse is shell state**, like IronRing's credits: 3 continues per game,
  fresh at every attract start, carried across arcade loops (the game is the
  game). It is not hashed because it is not sim truth — the run it buys is.
- **What a paid continue buys**: stage 1, loop 1, shared pool 3, the score the
  run earned, rifle, wingman back on his post (a friend re-claims the blue seat
  under the #2837 law; the tap/press that pays belongs to the hero). AN ARMED
  RUN RETURNS ARMED — 30 lives — the NES law documented verbatim ("the cheat
  remains in effect when the player runs out of lives and uses a continue");
  the shell remembers the prize (`armedRun`), never the detector — kProg stays
  attract-only per the #3037 trap.
- **Unanswered is honest**: the expiry needs no key. When the count dies the
  machine returns itself to the attract screen — the next player gets the
  cabinet back, forfeit purse and all. At zero the purse offers no count at
  all: GAME OVER is the last word, and the old press-to-attract law answers
  exactly as it did before this stage existed.
- **The score-extend seam (#3041 landed mid-build)**: the mark is a RUN
  property — the law `arcadeLoop` carries across loops must also hold at the
  CONTINUE entry. `makeGame` derives `nextExt` from the entry bank (`extMark`),
  so a carried bank continues at the next rung it has NOT crossed (a rung
  already bought is never re-sold; `rung-resale` dies by name). Default bank 0
  => `EXT_FIRST`: every pre-extend byte stands.
- **Presentation**: the digit sits gold under the score line and blinks red-hot
  for the last two seconds (IronRing's warning family); a dry slot-click ticks
  the seconds and a rising sting answers the re-entry, both via
  `audioController`; one attract line on each console teaches the count.

**Trap for the next hand:** the restart-on-press law changed meaning — a press
in the window now BUYS the run instead of leaving it. Any future assertion that
dies-and-restarts must say which it wants: pay (press inside the window) or
leave (empty purse via `setup({ noContinue: true })`, or wait the ~11.5 s
expiry). The two legs this stage re-forged are the worked examples.

## #3045 CONTINUE polish — the ceremony (QA pass)

- **The coin clacks before the count.** `CONT_COIN = CONT_READ - 30` — a
  metallic band (noise transient + two high pings) lands a half-second ahead of
  the 9, inside the read, so the machine acknowledges the pay before it starts
  its promise. One clack per death, purse-gated in the shell.
- **The heat is arithmetic.** `contBeat(overT)` (sim, pure, the `contPhase`
  precedent) answers what each world tick *sounds like*: `coin` / `tick` /
  `hot` / null. Digit ticks stand byte-for-byte where #3042 pinned them;
  inside the last three digits the beeps multiply — 2/s on the 3, 3/s on the
  2, 4/s on the 1 and the 0 — and the word's red blink doubles to match.
  Still world ticks, never setTimeout; the shell only maps names onto sfx and
  counts them (`cont.beats` on the probe) so the live leg can prove the
  ceremony without an audio capture.
- **The cabinet's full-screen call.** `CONTINUE?` bold 24px flashing (gold↔white,
  red-hot under the 3), digit gold beside it, and the purse as the machine's own
  `CREDIT n` row — small white digits, low right (384x224). The tap-hint line
  keeps the #2971 phone law verbatim.
- **Phone take (verified, pinned as source law):** the pad is stowed through the
  over screen (`visible` is play/attract only), so no B button can mis-pay a
  count and no pad tap double-answers it; live can't prove it DOM-side because
  #906 hides the pad after any keyboard use, so contracheck pins the shell's
  gate as text. Carried-score salute stays silent — the cabinet flashes nothing.
- **Proof:** contracheck gains 5 sim legs (clack placement, ten untouched ticks,
  per-digit heat rates `1,1,1,1,1,1,2,3,4,4`, heat never stomping a boundary,
  pad-gate law) + 1 live leg (ceremony counters through a real expiry) and two
  mutants — `heat-silent`, `coin-dropped` — that die by name.

## #3047 The stage bed — the cabinet's march (never-dry stage)

Kicked from the #1571 ladder (`CONTRA -1 weak`: feedback #2971 names the game,
every README gap CLOSED at kick time, QA no longer inside after #3045 shipped),
the gap was scoped live from the cabinet: the 1987 machine never plays silent —
stage 1 drives under one of the most recognizable marches in arcade history, and
this port, with ~40 synthesized effects, played the whole run in SFX-only
silence. This stage closes that, entirely presentation-side:

- **Two ORIGINAL beds, house idiom.** `MUSIC.contra` — a driving E-minor march
  (gallop lead, octave-pumping bass, snare-forward `perc`), and
  `MUSIC.contraGate` — the variation-up the fortress gets: an octave higher,
  tritone stabs (the `siege` family's own colour), step tightened 0.1 -> 0.09.
  Konami's theme is copyrighted and the AudioController header law forbids
  transcription, so these are OURS in the same breath and register (the
  `joust`/`marble` precedent) — and a contracheck leg proves mechanically that
  neither is a copy of any bed already on the shelf.
- **Cadence locked to the world clock** (qbert's law): one march step is
  exactly 6 ticks, so one 32-step loop is exactly 192 ticks = 24 rifle
  cadences (`fireCool` 8) — gunfire and music cannot drift over a run.
- **The bed law is sim arithmetic** (the `loopVoice` precedent): `bedFor(phase)`
  names the bed (jungle and waterfall share the march — the section break is a
  camera turn, not a song change — the boss takes the variation), `liftStep(k)`
  voices the tempo, pinned with LOOP_CAP like everything else hot. The shell
  only maps names onto the engine.
- **The lifecycle is the cabinet's**: attract keeps its silence (the #3018
  autoplay law — and the press that takes the seat has already unlocked the
  audio), the seat-start brings the march up, the gate revoices, `startLoop`
  re-opens stage 1 with the step lifted by lk (the loopVoice family for the
  ears), `?` ducks to 0.15 while the help reads, GAME OVER strikes the band so
  the coin clack and digit beeps own the over screen (#3045), and a paid
  continue brings the march back at loop-1 tempo.
- **Referee-clean by construction**: the helpers consume nothing, sit outside
  `step`, touch no state; a contracheck twin maps the bed law across a full
  autopilot win and hashes byte-identical to the unmapped twin (`gs.r` equal).
  Every pre-bed seed pin, replay, demo and dataset take stands untouched.
- **Harness**: 7 new sim legs (table law, cadence lock, variation-up, originals
  check, bedFor, liftStep, referee twin) + 6 live legs (attract silence, real
  seat-start cadence, loop-3 lift through DEV retarget, gate revoice at heat,
  pause duck and restore, GAME OVER silence). Named mutants: `bed-deaf` (the
  stage never names a bed) and `lift-flat` (hot loops march at loop-1 tempo) —
  both die by name.

## QA #3052 — the stage-bed mix pass (phone ears, 2026-11-23 lane a)

Follow-up to #3047: the beds proved their LAW; this pass measured their MIX.
Headless can't hear, so it does what #3019 proved works — model the phone's
small-driver knee (~12 dB/oct below ~250 Hz) over what the bus actually
carries, computed from the lanes AND sampled off the live wire via new DEV
readbacks (`__audioMix()`: a lazy 2048-fft spectrum tap on musicGain plus the
live gain automation value — opt-in taps, no game's sound moves).

Findings (Mac, headless Chrome, real keys) — **no gain fix owed**:
- Bus rides the contract: gain 0.16 exact, crest ~12/128 (~2× a single MG
  shot's authored peak) — gunfire rides under the march's crest, and booms
  (noise 0.12 + sweep 0.09) still punch transient above it.
- Phone ears: after the knee, 65-70% of the surviving jungle energy is the
  MELODY (measured postKneeLeadFrac 0.65-0.70; the computed model says 0.60)
  — the pump and dum die on small speakers exactly as #3019 taught, and the
  lead carries the march where they cannot.
- The gate is escalation, not chipmunk: melody +12 semitones minimum, bass
  held in the pump register (max gate bass ≤ max jungle bass), step tighter;
  measured lead stays within ~3 dB of the jungle's.
- Pause duck 0.15 walks down a monotone slope to ~0.03 and climbs back to
  0.16 with every step a curve (max single step < 0.06) — a step-back, never
  a splice; `setTargetAtTime` cannot click.
- Over screen: bed null AND ceremony ticking (4 SFX in the window) —
  intentional silence, not a dropout.
- #2058 law, Contra side: the bank has exactly one `recordLiveTick` site
  carrying only `toBank(pad)`/`toBank(p2)`, and `toBank` reads only pad axes
  — music rides no row, so takes recorded over the march replay identically
  with the bed on or off. (A device take stays on the QA nodes' wish-list;
  nothing here blocks it.)
- Harness: 6 static mix legs (knee split ×2 beds, escalation-vs-chipmunk,
  shot-ceiling contract, pad-only bank, duck depth) + 8 live legs (crest,
  measured knee survival, MG stream with a held trigger, duck slope, resume
  slope, gate escalation in-run, over-screen intent, page errors). Named
  mutant `lead-vanished`: legal rests across the whole lead lane — every old
  table leg still scans green; only the knee math notices the march lost its
  voice, and it dies by name.

Static-floor note: dB->power is 10^(x/10) — an early mirror of the live math
used 2^(x/10), pinning the static split 0.13 low; the unit fix made the model
agree with the measured bus.

## #3061 TOP SOLDIERS — the cabinet never forgets (never-dry stage)

The HUD's HI already rides live (`contra:hiscore` banks at the run's end,
#3042-era law) — but that one number was ALL this game remembered. The 1987
cabinet kept a top-score table in attract (era Konami — the GK lineage of
Gradius and Life Force, ranks in gold), and this game's progress ladder is the
LOOP (#2894): reaching loop 3 is the achievement, and until now nothing said
so after GAME OVER closed the count. The shelf's own precedent is Minesweeper
#3026 — the same never-dry shape: local bests, honest gates, validated store.
Score 1 on `weakestStage` (the #2971 name; every README gap CLOSED, no lane
inside) kicked it, both slots tonight having already taken #3056 and #3057.

The laws this stage ships, all referee-clean (#3035 class):

- **The board**: `TOP SOLDIERS`, five deep — rank, six-digit score, `L<n>`
  loop badge only where a pass was actually rode (loop 1 is the stage, not a
  badge — the #2894 marking law). Shown on the attract title, and beside
  `NO CONTINUES` when the purse is empty: the final fall reads its own rank.
- **Pure data laws in sim.js** (`hallAdd`/`hallRead`/`HALL_CAP`): entries
  `{score, loop, t}`; validation trusts only integer score/loop and finite `t`
  (corrupt stores drop, never repair); score-desc, a tie keeps the OLDER run,
  the sixth fall drops the tail. The helpers take arrays, never `gs` — zero
  `gs.r`, zero hash surface; banking beside a live run leaves the world hash
  byte-identical (pinned).
- **The record moment**: an entry that outscores the board's crown lights
  `NEW RECORD!` gold-blink on the salute band (#3037/#3041's y-band, free on
  the over screen) with a rising triad answering the gameover fall — matching
  the crown is not beating it, and a zero-score fall is no raid at all.
- **Honest gates** (#3026 law): the bank rides HI's own gate — `endTo('over')`
  fires only from live play, so the attract autopilot can never fill the board
  with demo gold (pinned live: a fresh device's store stays `null` through a
  fall at zero). A continued run (#3042) falls once per GAME OVER — the board
  reads ranks, not audit; Konami hot starts bank unmarked, as the cabinet's
  own rankings took them.
- **Persistence**: `localStorage` key `contra:hall`, JSON, write wrapped
  (private mode keeps the board session-live). `t` is stamped by the shell —
  the sim-side helpers never read a clock, so every ordering law re-derives
  identically in Node.

Fidelity note (#237 rule): Contra's exact attract-table lettering is not
documented in the repo — the era-typical Konami board (ranks `1st/2nd/3rd`,
score in gold) is the claim we built to; the house gold/Courier idiom carries
the wording. Verify: `npm run contracheck` gained 9 static legs (validation,
order/tie/cap, record/tie/zero laws, referee-clean by construction, store
round-trip) and 5 live legs (empty plate, corrupt-store render, the record
fall through the real death law — board, store and NEW RECORD pixels — the
zero-score refusal, page errors), and the named mutant `hall-forget` dies
(“the cabinet forgot — a 9999 fall banks nothing and calls no record”).

## #3060 The fifth letter — BARRIER (never-dry stage)

The 1987 wheel carries five wedges, and this repo's shelf listed four (S M F L).
The missing letter is **B — the barrier**: the cyan van that drives in off the
right of the jungle and hands you an energy shield which swallows enemy rounds
for six seconds (`CFG.barrTicks: 360`, fixed — it is not a gamble and it never
refreshes longer than it says). The B is **not a gun**: it coexists with whatever
barrel you hold, so it rides its own capsule entity `gs.bcap` on its own
zero-rng lane (`barrFirst/barrJitter/barrNext/barrJitter2` — all seed/tick
arithmetic per the #2847 carrier precedent). `CAP_KINDS` stays the four guns and
every pre-#3060 letter draw byte-stands. Capturing pays a letter's wage (+1000
through the #3057 `pop` chokepoint, digit-sum mirror intact); a refresh while
the shield is already up pays nothing, the wheel's own duplicate law.

**The laws.** Shield truth is sim truth: `p.barr`/`p2.barr` ride `stateHash`
alongside the drift and its schedule — a replay that lies about the shield
diverges loudly. Per-seat and structural: the blue seat gets the same ring, the
same drain, the same death-clears. **Hazards outrank the shield** — contact,
hull, blast and the torrent take a shielded seat exactly as they take an
unshielded one; the ring eats *rounds* (`b.gr` grenades included), nothing else.
Death clears the fuse (killPlayer/killAlly and the respawn branch), `enterFalls`
clears the sky (the drift is a jungle gift — a *held* shield survives the camera
turn, the canyon gunners still throw at it), and the arcade-loop boundary
rebuilds clean: marks and score carry (#3041/#3042), fuses do not.

**Mark, never erase — and the law's honest cost.** A swallowed round is MARKED
(`b.eatP`/`b.eatQ`) and keeps flying in the sim; the shell simply stops drawing
it. The first cut deleted eaten rounds from `gs.eb` — and the honest autopilot,
which hops rounds it can see, re-timed its runs and broke seeds 5 and 8. The
table the brains read is the contract: never hide a round from it. One place the
law genuinely spends world currency: a swallowed grenade cannot burst where it
lands (deck spark, no fireball), and a blast that never happens can spare a
turret — so on the seeds where the ring eats live grenades the run's timing
really does move. Fidelity first (the shield eats the round, blast included);
the twelve-seed sweep carries the proof, and the zero-`gs.r` lane keeps the
seed itself frozen. The mark law has a positive leg (a spent round is still on
the table the brains read) and a named mutant (`eater-erases`) that deletes it
and dies for it.

**Schedule calibration (bend the feature, never the brain — #2917).**
`barrFirst` opened at 560 and ate seed 6: the jungle's first death cluster sits
at t≈570–760, and a shield that swallows a death the autopilot was priced to
take re-times the whole run — seed 6's rescued hero eventually went down
*mid-vine* with the pool spent, where no calibrated wingman can solo the arena.
Moved to 800, the van still catches the runner on all twelve sweep seeds and
swallows real rounds on 3 (2, 10, 11 — grazes, not rescues), but never at a
priced death. Measured against `origin/main` pre-barrier: zero `gs.r` draws
(the seed itself is frozen by construction), all twelve seeds still clear, and
on eleven of them the win tick is untouched and the score is exactly +1000 ×
captures. Seed 2 finishes 79 ticks earlier — its ring ate a live grenade, and
the blast that never happened spared something alive downstream: the honest
price of eating a round, disclosed here rather than papered over. (The spawn
jitter also got honest high-bit harvest — `(seed^const)>>>21` was constant
across the harness's low-bit seed set, so the lane wasn't really seed-keyed
until #3060's own leg caught it.)

**The hang the shield found (game-code fix, not feature).** Seed 6's diagnosis
exposed a latent softlock predating BARRIER: a hero whose LAST life was spent
while riding a vine went `out` still hooked to it — the vine never released the
dead who don't respawn (only the respawn path released), the torrent's drown
check kept firing on the corpse below the waterline every tick (`return` before
bullets, enemies and the gate — `gs.ev` grew toward OOM), and the falls'
boss-call keyed on `p.onGround` of that dead air. #2814's own law — *the run
goes on under whoever still stands* — was only half-written. Now: a seat that
goes DOWN releases its vine; the torrent collects only from the living
(`!p.out`); and the stage's **carrier** is the seat that still stands — the
camera anchor and the arena gate follow the solo wingman, and the gate grinds
open for him. Two legs pin it (a downed hero never hangs the stage: one pdown,
no respawn, resolved) and two mutants name its harm (`down-hangs`,
`corpse-key`).

**The look.** Cyan family: shell `#2fd8e8`, highlight `#9ff5ff`, ink `#e6ffff`,
window `#07333d`, warning `#12707e`; a 5×5 B glyph; the ring is three beads
orbiting the seat with the shelf's last-second blink (`barrWarn`); the HUD
carries a per-seat shield pip; `barr` and `absorb` sfx; both consoles teach
"S M F L B" and the shield line; the DEV kit can GRANT BARRIER (phone-checkable).

## #3064 The gorge's rappellers — the cliff answers the climb

The waterfall was a one-way street: the hero climbed, and the gorge threw back
what already stood on its shelves. Nothing ever came DOWN. The cabinet's gorge
reinforces from above — gunners zip the rope into the fight, hanging in the air
exactly where your rifle points when you aim up. That absence is what the
never-dry review named (#3064, "the gorge's rappellers"); it now ships as
falls-only law:

- **Three stations, one man on the wire.** `RAP_STATIONS` pins the drop
  columns at x 44 / 196 / 340 with staggered hangs (54 / 42 / 62), and the
  wheel `rapN` turns them in order — the courier (#2847) and sortie (#2917)
  one-at-a-time law verbatim. The gap is seed/tick arithmetic —
  `round((rapEvery + (seed·37 + rapN·61) % 110) / sortieK(lk))` — **zero
  `gs.r`** (pinned: with the ropes running, every pre-rappel stream and every
  rng-driven law keeps its exact shape), and the #2917 half-ramp means hotter
  loops get more ambushes without outrunning the clearable bank. Schedule
  (`rapT`/`rapN`) and rider (`rap`, `shots`, `hangT`, `vy`) ride `stateHash`;
  `enterFalls` re-arms the first drop, so a warp and an honest climb agree.
- **The ride is a state machine on the soldier** (`s.rap`): **1** slide down
  at `rapSlide` 0.75 px/tick → **2** hang at the station's mark, a half-second
  telegraph (`rapTele` 30) before the first round → **3** cut-fall: the rope
  parts and he tumbles at `rapFallG` → **4** retire-slide back up and off the
  frame. A rappeller **is** a falls gunner (`hold: true`, sp 1.8, range 210) —
  fairness by identity: every law that answers a shelf gunner (non-lethal
  contact #2847 class, hop, duck, the #3060 ring) answers the hanger with zero
  new rules.
- **He never fires straight down.** `rapGate` 24 — inside that column the gun
  stays silent, so every round he throws keeps its lateral answer in play (the
  lane-aim spine, now in the vertical too). Fixed `rapRearm` 110/lk,
  `rapShots` 3 rounds per ride, and `rapPatience` 120 ticks with nobody in his
  band sends him back up the wire: the rope is an ambush, never a squat.
- **The cut pays the turret tier and drops him alive.** The single
  `killSoldier` chokepoint routes rope-riders to `cutRap`: +300 at the
  neutralising hit — the same tier as a turret or gate gun, because a hanging
  marksman IS an emplacement, one short of the courier's 500 — `boom`, the
  #3057 `+300` popup, then gravity. Below his post, two endings: the torrent
  line takes him (`drown`, owed nothing more), or a ledge top his fall
  **crosses** hands him back as a rifle gunner worth the rifle's +100 on foot
  (`rapLandMin` 28 keeps him off his own station, so the recruit always lands
  in the fight, not behind it). The purse is paid at the cut; the landing only
  changes who keeps fighting — shooting the rope never double-dips.
- **Fairness findings (the threat bends; the brain doesn't — #2917).** The
  first schedule (`rapFirst` 70, `rapEvery` 400) read as a rumor: a ~550-tick
  climb met a single rope and players would finish the gorge never having
  looked up. `rapFirst` 30 / `rapEvery` 170 puts the wire on screen while the
  climb is still armed, at three-plus drops a pass. And a discovery about the
  harness, not the game: a hero who stands under a station *drowns* — the
  torrent ratchet ignores i-frames (its own law since #2885, and correct: the
  falls punish standing still). So the live cut-leg hands the seat to the
  honest autopilot (`opts.auto`, the same brain the 12-seed sweep runs) and
  proves the cut by **identity**: the probe watches that man's own state flip
  to the cut-fall while his purse lands. A held-trigger live leg would have
  been fiction anyway — this game fires on the keydown edge. The sweep with
  rappellers running clears **12/12**, lives stable, twins hash-identical: the
  ropes bend the fight, never the win.
- **The look.** The rope draws from the cliff-top anchor to the harness (the
  seat-ceremony `drawRappel` idiom, reused not copied), the hanger works the
  arms-up climb-and-hang pose, and on the cut he tumbles clear of the frayed
  stub; the landing kicks the shelf's `dust`, the torrent his `drown`, and
  every drop announces itself with a descending triangle whistle (`rapdrop`,
  900→320 Hz) so the ambush is heard before it is seen. Both consoles teach
  `THE CLIFF RAPPELS GUNNERS INTO THE FALLS — SHOOT THE HANGER`.
- **Provable.** Thirteen sim legs (schedule law, zero-`gs.r` twin pin, state
  machine, gate, purse, drown/recruit, hash surface, sweep) plus two live legs
  (the world watches him slide; the climbing game cuts its own rappeller), and
  two mutants that name the harm if the law rots: `rap-cheap` (the hanger dies
  at the rifle tier — the gorge forgets who it lost) and `rappel-blind` (the
  schedule silenced — the wires become paint).

## #3066 NAME YOUR RANK — the signed board (never-dry stage)

#3061 claimed its lineage out loud — "era Konami, the GK-lineage of Gradius
and Life Force" — but left every rank anonymous. That lineage signs its
boards: Gradius (1985) stops the game the moment you make the table and asks
you to NAME your ship — three initials, joystick scheme, a finite count, and a
default that commits itself. The cabinet remembered the run but never learned
the soldier. This is the ceremony the board missed.

- **The ask.** When a fall banks a row and the book closes (the CONTINUE count
  expired unanswered, or the purse was empty and GAME OVER has read), the
  lower screen becomes `NAME YOUR RANK!`: three slots defaulting `AAA`, the
  cursor boxed white, #3045's plate idiom and the last-two-seconds heat.
  Left/right walks the slots (wraps), up/down cycles A–Z (wraps), B confirms
  and advances — and commits past the third — A signs whatever stands.
  `NAME_SECS` 9 in the #3042 single-digit idiom; when the count dies the
  default commits itself: the ceremony never blocks the next attract. After a
  commit the signed board holds `BOARD_HOLD` ticks — the player sees their
  rank named — and the title takes the screen back.
- **The signature.** `who` is exactly three letters A–Z (`whoOk`). It rides
  the `contra:hall` store and every board row: signed initials shine gold like
  the score they earned. A legacy store (rows from before the ceremony) keeps
  reading — its anonymous rows hold `???` in pale green — and is never
  repaired; a row whose `who` is malformed is corruption and drops, the same
  never-trust law the score fields obey.
- **One name signs the session.** A row owes its name whenever it banks; if
  the player answers the count instead, the debt waits for the book's real
  close, and the one name typed stamps every row THIS session left unsigned
  (`hallStamp` reaches only the timestamps the session presents — foreign
  rows and already-signed rows stand untouched, and a name once given is
  given: the board-hold swallows the any-key law).
- **The cabinet asks people, never the machine.** `askSign` refuses an
  auto seat, a mid-count book and an empty debt; the harness-driven autopilot
  (#3064 seam) banks but is never asked, and its rows stay anonymous — the
  same honesty gate #3061 gave the bank, extended. Attract never hosts the
  ask; the pad stows on the over screen except while the ask stands, where
  it is the phone's joystick (a tap outside the pad commits, era-simple).
- **Referee-clean (#3035 class).** `who` never enters `gs`, the helpers take
  arrays and never `gs`, zero `gs.r`, no hash surface — every pre-#3066 pin,
  twin stream, the 12-seed autopilot sweep and the PLAICRAFT take byte-stand.
- **Provable.** Eight static legs (the who-table, the dial, the cursor,
  confirm/commit, the count, the stamp's reach, legacy-vs-corrupt reads, the
  ask decision), six live legs (a legacy row rides unnamed; an unanswered
  count closes into the ask; real arrow keys spell BCA; Space signs and the
  store carries it; the board holds then the title returns; the machine is
  never asked), and the named mutant `sign-forgets` dies — the ink taken,
  the board never kept.

## #3067 The canopy's frogmen — the leaping infantry (never-dry stage)

Kicked from the #1571 ladder (`CONTRA -1 weak`: feedback #2971 names the game,
every README gap CLOSED at kick time, QA not inside after #3052 shipped — and,
honestly recorded, the seventh same-source rung on the current kick; the warden
directive explicitly ordered never-dry and the gap was real, so it shipped). The
gap, scoped live from the cabinet (Contra, Konami 1987): the arcade's infantry
do not walk the trail at you — they **leap**, turning through the air down the
lane. Every soldier in this port was grounded. The canopy gives him back:

- **Perch → coil → drop → deck → runner.** Phases live on the soldier (`leap`,
  `drop`, `jlLand`): he waits at a bough on the tree line, squats into a coil
  (jlCoil 10, white glint blinking), releases, free-falls his station column
  under plain gravity, staggers on the deck (jlLand 12 — dust + a recover-pose
  crouch), then walks and shoots as a plain rifle runner. Fairness by
  identity: hp1, the +100 purse through the single `killSoldier` chokepoint,
  the runner contact law after recovery — no new answers for the brain.
- **Geometry, not mercy.** The bough sits on the sniper's shelter line
  (chest gap 56 px ≥ the round box 13): the flat stream cannot reach the
  perched man, so he is alive and visible until he commits. The silent-perch
  law (his rifle only answers from the deck) is not decoration — the first
  build armed the perch and seed 7 died its pool on canopy rounds the tuned
  economy had never priced; the drop is the whole attack, and it is honest
  about being one.
- **The deck-stagger is the load-bearing fairness.** For EVERY spawn lead,
  `t_hit − t_land = (lead−110)/2 − ((lead−jlDropBand)/2 + jlCoil + ~21) = −1`:
  geometry parks the landing exactly where the advancing seat's nose arrives,
  so a lethal touchdown is a guaranteed life tax, not a threat you read.
  jlLand 12 covers the pass (the seat crosses the column inside the stagger);
  after recovery the plain runner contact law answers — a hero who loiters
  in the column gets what any runner gives. `land-tax` (stagger stripped) dies
  by naming the touchdown kill.
- **Zero gs.r, hashed, one at a time.** Schedule `jlT`/`jlN`, the three-lead
  wheel `JL_STATIONS` (170/230/290 camera-relative — deterministic in replay),
  and the cadence are seed/tick arithmetic pinned against a frog-free twin
  (gs.r identical); schedule, phase and fall speed ride `stateHash` (a replay
  that silenced a bough diverges loudly); one man per pass (courier/sortie/
  rappel law verbatim); the arcade loop re-arms the wheel per stage.
- **Calibration (the threat bends, the brain doesn't — #2917).** Two earlier
  shapes were rejected by the sweep: ground-spawned bounders (the autopilot's
  constant flat stream erases any new ground entity inside ~one bullet
  flight — the lane read as a rumor, bounds≈0) and a ground arrival that
  leant on timing luck. The canopy shape clears **12/12** with the lane live,
  one honest life-cost on seed 7 (its economy was already knife-edge; the
  bank still clears). The honest autopilot meets at least one frogman on
  every seed (pinned) — the theatre is guaranteed, the death is not.
- **The look.** The harness-man carries a chest-harness X and drops out of the
  same canopy line the snipers own; the coil squash, spread fall and recover
  crouch ride `drawSoldier`'s transform-before-draw idiom (one shared body,
  four poses, no new kit). Leaves chop on arrival, two warning pips on the
  coil, a falling whoosh, a deck thud with the shelf's own dust; both
  consoles teach `FROGMEN DROP FROM THE CANOPY — SHOOT THEM ON THE WAY DOWN`.
- **Harness.** `contracheck` grew 13 sim legs (schedule determinism + wheel
  coverage, zero-`gs.r` twin, bough shelter, silent perch, deck-stagger, purse
  identity, one-at-a-time + lane-live + 12/12 bank, hash determinism +
  divergence, phase discipline + loop re-arm) and 3 live legs (the ceremony
  off the probe, the wheel turning under the honest brain, page errors).
  Named mutants: `frog-blind` (canopy stops releasing its men — the boughs
  become paint) and `land-tax` (stagger stripped — the drop becomes a tax).

## #12994 The boss roster — the cabinet answers your loop

- **The law.** The boss inventory is data: `BOSS_ROSTER` in `sim.js`, one entry
  per family, each carrying its telegraph, pattern, phase and score constants.
  `bossForLoop(loop)` answers the boss moment — LOOP 1 is THE GATE (entry
  zero: its object is the shipped object, every constant value for value, the
  loop-1 surface byte-identical — 12 seeds x 900 ticks hash-match main), and
  LOOP 2+ is **THE BASTION**, the gun family's second member. `warpBoss(gs, id)`
  takes an optional id so a pin can test one family's law in isolation.
- **The bastion.** The wall face itself as a battery: three staggered barrel
  mounts instead of two cannon housings, each MOUTH-GLOWING for its whole
  telegraph window (`battTele` 24 ticks, the gate's own #2880 blink language)
  before a round leaves — nothing is ever born on screen (#2917's law). The
  family shares its weak point: the core sits at the gate's exact position on
  the gate's exact shutter law, so the brain's answer never changes. The hangar
  stays SEALED — the battery IS the air layer (#2917's density lesson). The
  finale is its own scripted cast (`BASTION_CAST`, 14 sites: barrels, tiers,
  the core last, zero `gs.r`). Scores: a caved mount pays the turret tier
  (+300), a core hit +100, the core's fall +5000.
- **The phase law.** The wall escalates as the core bleeds: phase 2 at core
  ≤ 7, phase 3 at ≤ 3 — the re-arm compresses (x0.95 / x0.9), the glow window
  widens (+4 / +8 — the tell gets louder as the fight gets louder), phase 3's
  doors spit faster (x0.9). The thresholds key to the CORE's health, the
  family's one weak point, so the escalation reads off the cracks the art
  draws (`drawBastionStructure`, keyed to `boss.coreHp`).
- **What the sweep named (the tuning story).** The first draft killed the
  honest autopilot on 5/12 seeds. Instrumented attribution, not guesses, drove
  every change: (1) TWO flat mounts meant the second round crossed while the
  first hop's fall was still committed — 10 of 14 boss deaths rode the mid
  mount's road — so the battery runs TWO steep howitzers high and close
  (|vy| 1.52..1.82 at the patrol band — the sidestep answer, compatible with
  itself) and ONE long gun far (0.51..0.57 — the hop answer, the gate's own
  flat-gun band); a far mount physically cannot run steep at the pinned 2.0
  speed (it would need vx≈3.8 to drop into the band). (2) A fixed opening
  volley RESONATES with the patrol routine's fixed phase — three seeds died to
  the SAME fight tick — so the opening timers carry a true per-seed scatter
  (`seedJit`, an avalanche hash; the naive `seed ^ i·K` form let the multiplier
  dominate the high bits and every seed landed on nearly the same offset) and
  the re-arm/doors jitter PER SHOT off the tick clock. All zero `gs.r` — the
  #2917 lane. Result: loops 2/3/4/9 clear 12/12 with the honest autopilot;
  the warp-start fight clears 12/12 on its own.
- **Harness.** `contracheck` grew 14 sim legs: the roster law (gate = entry
  zero value-for-value, bastion = the second member, the shared weak point),
  telegraph integrity (every battery report names its mount, every round flies
  at the pinned 2.0, the glow window outlasts nothing), the phase law
  (thresholds, glow widening, per-phase re-arm windows), zero-`gs.r` (1200
  ticks leave the seeded stream untouched), the sealed bay, the door cap under
  spill, the score tiers (+300/+100/+5100), the cast data, and the headline
  warp-start sweep. The #2894 cannon-law pin re-scoped through the `warpBoss`
  id seam (the law lives in the gate's code; the gate is still entry zero).
- **Honest gaps.** (1) No reference set was available for the battery
  (`~/Dev/forge-reference/contra/` — PLAN.md pass 2 confirms): the mounts,
  cadence and phase numbers are scoped from the SHIPPED family grammar and the
  sweep's own named harms, recorded here for later correction (#237). (2) The
  bastion's laws carry no named mutants yet — the 14 legs pin them, but a
  `battery-blind`/`bastion-flat` pair is owed if the family grows a third
  member. (3) The hull's finale boss is NOT this entry: the #2885 cascade
  fiction already calls the gate's core "the heart", so the hull finale rides
  the roster table when lane c builds the hull area (#12993's slice) —
  post-merge record: the hull (#12993) shipped instead with its own scripted
  cascade heart (`HULL_SITES`) at the gate core's own armor number, not a
  roster entry; the separation the hull slice asked for held, and this line is
  recorded as the prediction pass 2 made it.

## #12995 The runner's leap — the jungle's closing commitment

The squad's enemy-roster slice measured the cabinet's soldier band first: the
seven named types (rifle soldiers, turrets, TNT, tree-line snipers, grenade
soldiers, gorge rappellers, hangar gunships) all ship with their tables and
laws. What the measurement found missing was a *law*, not a type — the 1987
cabinet's jungle infantry did not only walk in. A runner that closed on the
seat **committed**: crouch, then one arcing leap. That law now ships, on the
#3064/#3067 pattern (own lane, zero `gs.r`, fairness is geometry):

- **Runners only.** `!s.hold && !s.rap && !s.leap` — gunners hold their posts,
  the wire keeps its state machine, and canopy-born men keep their drop (two
  airborne laws on one body is the collision this shelf refuses). The purse,
  the contact law and the `killSoldier` chokepoint answer a leaping runner as a
  rifle runner always has — identity, +100 and all.
- **The cadence is the lob idiom.** `lcd` wakes at
  `round((leapCd + ((s.x*37)>>>3) % leapJit) / k)` — x-keyed arithmetic, zero
  `gs.r`, so every tuned stream and every rng-driven law keeps its exact shape
  with the leaps running (pinned: the twelve-seed bank and the hash twins).
- **The band is the fairness.** `leapMin` 70 / `leapMax` 250 — close enough to
  matter, far enough to answer; `|dy| < 8` keeps him on the seat's own level.
  The coil (`leapCoil` 22, the `rapTele` class) is the telegraph; the arc is
  fixed at the commit and never steered (`leapVx`/`leapVy`, the frogman's
  commit law verbatim — the landing column is readable the moment he commits).
- **The commit is silent.** No round from a man in coil or arc (the lob-hall
  law's shape — the leap is the whole attack of the commitment). The rifle
  stays silent through `s.lc`; the fire gate carries `!s.lc`.
- **The leap rides the hash.** `lcd`/`lc`/`lcT`/`lgy`/`lvy`/`lvxa` ride
  `stateHash` — a replay that let a committed arc diverge silently diverges
  loudly (the #3067 twin law, the lane's).
- **The look.** The coil squash + glint-blink and the committed arc lean ride
  the same transform-before-draw idiom as the bough drop — zero new art kit,
  one shared body (docs/ART.md: original and code-drawn, nothing borrowed).
- **Provable.** Five sim legs (ceremony order, arc geometry, silent commit,
  seed determinism, hash twin) and one named mutant: `leap-blind` (the runners
  stop committing — the cabinet's closing leap becomes only paint). The
  FIRE/LASER pierce lineup disarms the leap (`lcd: 1e9`) — that law is about
  the gun's pierce, and a committing runner moves out of the flame's lane.

## #12993 The hull — the gate is a door, not a victory

Konami's stage 1 ends at the boss gate; the cabinet's fantasy continues past
it. #12993 builds the interior: **the breach is not the win — the heart is.**
Killing the gate core opens the wall; through it runs a 1536px corridor of
ribbed plating into a chamber where an armored heart waits. The heart falls,
the run ends in `win`, and the #2894 loop courtesy is unchanged — the next
pass starts at the jungle, hull and all rebuilt fresh.

### The law

- **Breach is transit.** `enterHull` is a stage change, not an ending: the
  hero enters at x40 (no invulnerability — the breach cost is the corridor),
  the ally keeps his `enterFalls`-law invulnerability, the garrison is
  rebuilt pre-placed, and every outside schedule (`nextCapsule`, `nextBarr`,
  `nextCarrier`, `sortieT`, `rapT`, `jlT`) is silenced to `1e9`. The interior
  spawns **nothing** on a timer: the heart's guns run on fixed arithmetic —
  zero `gs.r` reads of their own (pinned). The garrison's soldiers ride the
  jungle soldier code verbatim, re-arm included — their draws ride the shared
  stream exactly as outside, and the #2885 cascade pin scopes its zero-draw
  claim to the cascade window for that reason.
- **Strut law** (`CFG.hullGunGate` = 72). Inside the hull a rib gunner never
  fires within 72px of the seat — the `rapGate` (#3064) / `jlGate` (#3067)
  law extended to the interior. A point-blank round has no answer; a strut
  round keeps the hop answer at every distance.
- **The air law** (the strut law in the vertical — the #3067 frogman grammar,
  rebase addition). The rib gunner aims the LANE (the last grounded feet-y),
  so a stream fired at a seat that is mid-hop crosses its falling arc — and a
  hop cannot be re-spent in mid-air. The gunner holds its round while the
  aimed seat is airborne, so every round keeps the hop answer. The loop bank's
  two last-life graves (seed 6 loop 2, seed 7 loop 4 — the bastion answers
  loops 2+) died exactly here: one stream fired at an airborne seat each, and
  the fall met the lane crossing. Runners stay exempt — ground-to-ground flat
  fire is the clean hop already.
- **Reach law.** The heart answers only a seat inside the firing band
  (`x >= hullWallX - 32`). Fired from approach distance its rounds sweep
  diagonally faster than any escape (two graves found between x1388 and
  x1412 during calibration); at band distance every round is the 45° family —
  slip or hop, always answerable.
- **Chamber economics.** The heart is the gate core's own number for armor
  (`hullCoreHp` 8 — the fight's LENGTH is the fairness dial for a last-life
  seat), the gate's own 22px patrol band, and a fixed rearm cadence of one
  round per opening (`hullRearm` 80 with the window at 110: a shutter with a
  gun in it, not a torrent). +100 per hit, +5000 for the kill.
- **Death is choreography** (#2885). The heart does not pop: `HULL_SITES`
  fires a scripted cascade — conduit nodes blow in sequence, the heart last —
  then `gs.end = 'win'`.
- **Carrier law** (#3060 verbatim): when the hero is down for good, the
  camera follows the seat that still STANDS, and the ally's corridor anchor
  is `max(cam+60, hullChamber+60)` — the run goes on without the hero.

### The look

The machine's own flesh — not the jungle's viridian, not the gate's steel:
plum-charcoal plating (`#221226` on a `#0d060e` void gradient), cyan conduit
glow (`#3fe0f0`) breathing at two speeds (the backdrop's veins at tick/34,
the heart's bleed at tick/9), and the heart itself — a crimson core
(`#ff3b5c`) in an armored shutter. SHUT it hides behind plates with a seam
that still glows; OPEN it bleeds light through veins into the wall. The
breach door at the corridor's left edge is the scorched frame the run came
through, embers flickering in it. Every strut carries the gunner's perch and
a lit conduit node at each end. Deterministic `hullH1()` speckle, zero
assets, drawn at native resolution like the rest of the cabinet.

### Calibration — the breach audit

The honest brain bled lives in the hull before it shipped. Every grave was
audited to the tick (scratch `diag10`–`diag12`):

- **Corridor graves** at +105..115 ticks: point-blank strut rounds (vy 1.3,
  dx≈30) killed last-life seats — the strut law at 72px fixed all of them.
- **Chamber graves** at x1388–1412: approach-fired heart rounds swept
  diagonally faster than any escape — the reach law fixed them.
- **The standoff**: the alone-ally anchor at `hullWallX - 44` parked the ally
  2px off the heart's box corner (a 45° round from there clears the top by
  two pixels) while the reach law held the heart silent — neither side could
  end the fight. The anchor now stands INSIDE the band at `hullWallX - 24`.
- **The chamber-local runner**: the last corridor runner at x1240 read as
  chamber-local (`>= hullChamber - 80`) and hijacked both chamber legs' fire
  off the heart — moved to 1160.
- **Sweep**: 12/12 wins on loops 1, 2 AND 3 after the audit (the three
  pre-existing thin wins — seeds 12/5/6 — were verified against main's sim
  at `2decd53`: they win at the GATE with lives 0/1/1 there; the hull turns
  that tick into corridor entry, so nearly-empty seats now face the finale
  and the audit's fixes are what carry them through).

### Harness

`contracheck` pins the hull: the breach law (no win at the gate, phase
discipline), the heart's armor/open cadence and zero-`gs.r` schedule, the
stateHash surface (hull state rides the hash), the cascade choreography, the
strut, air and reach laws, and a browser leg that warps to the hull (`warp:'hull'`
on the probe's `setup` — the DebugKit's `TO THE HULL` button drives the same
warp by hand) and lets the honest brain drive the chamber to the win.

## #12992 The bridge — the cabinet's crossing section (never-dry stage)

Squad slice 1 of #12979's gap list (lane b). The gap, **scoped live from the
cabinet** (#3064 pattern — no reference capture exists for Contra, so the
scope came from independent web sources read against each other: the Contra
Fandom wiki's bridge page, GameFAQs walkthroughs of the arcade original, the
vermiceli/nes-contra-us source, and trueachievements guide comments): the
arcade's jungle ends in a **bridge over a river gorge that explodes
section by section as the player crosses** — the chase is the set piece.
Soldiers **charge across while it blows**; a section **telegraphs** (its lamp
reddens) before it goes; the fall is **into the water below**. This port had
the depot and the tree-line above empty air where the crossing belongs. The
bridge gives the stage its last piece of theatre:

- **Geometry.** One span where the cabinet puts its first bridge: the gap is
  x ∈ [1806, 1950] at deck level, **four sections of 36 px** (s0 1806–1842,
  s1 1842–1878, s2 1878–1914, s3 1914–1950), fully on screen at the camera
  clamp. The barrel rides s0, the runner holds s2, the sniper nest keeps the
  canopy above the approach — the crossing reads as the cabinet's: troops and
  TNT committed to the same fatal plank.
- **The chain is arithmetic, not dice.** The first **deck-level foot** on the
  span lights the fuse (`t0 = tick`, event `bridgefuse`); section i blows at
  `t0 + 48 + 36·i` — fuse 48, cadence 36, **telegraph 30** (the lamp reddens
  half a second before the report). Zero `gs.r` draws anywhere in the schedule
  (#3064/#2847 law): the chain is seed/tick arithmetic, replay-deterministic,
  and `stateHash` rides `t0` + `dead[]` + `boomT[]` like every mutable truth.
- **Running survives; stopping drowns.** The floor stops answering under a
  blown section, so the seat falls — and the river is **terrain**: it takes
  him with `inv` blazing (event `splash`, no coords — the drain reads the
  seat's own x). The chase literally cannot catch a runner (cadence 36 px per
  blow vs the run's ~2 px/tick), which is the cabinet's own fairness: the
  bridge kills the hesitant, never the committed.
- **The bridge takes what stands on it.** Anyone alive over a dead section at
  blow time goes with it for the standing purse: the runner who chases the
  seat onto the hole pays `killSoldier` (+100, the same chokepoint a bullet
  pays — no new answers for the brain), and the TNT barrel riding s0 **sinks
  silent** (gone, no report of its own — the barrel is scenery with a fuse
  you did not light). Frogmen landing on a blown section are gated the same
  way; the cull stays silent below the water line.
- **Reset rides the hero, never the wingman.** The bridge rebuilds whole in
  the p respawn block only (q respawns leave the wreck standing — the seat
  that drowned pays for the crossing twice if the bank is still hot). Safe
  points exclude the deck for both seats, so no respawn ever re-seats a hero
  over a hole.
- **The overhead walkway cannot light the chase.** The trigger is deck-level
  feet (`y ≥ ground − 8`): the canopy air above the span, and the walkway
  itself, are silent. The walkway's last platform moved 1760 → 1724 so its
  rope strut lands on solid bank, not on s0 (4 px clear of the depot cap) —
  contracheck pins only PLATFORMS[0]/[1]; the move is free, and the twelve
  WINNABLE seeds re-swept clean after it.
- **The AI crosses like the cabinet's troops.** The autopilot hops a hot
  section (`bridgeHot`: lit or already blowing) as insurance — it never stops,
  so it crosses anyway; the ally's bridge law (`pad.right` outranks every
  trailing instinct on the deck) is the same hop. Neither law is needed to
  survive — both are needed to never park.
- **The look.** The gorge is cut clean through the shore band: rock-deep
  walls on both banks, the river at the bottom with its foam line, anchor
  plates where the span meets rock. Four steel sections — deck plate, truss
  underside, plank seams, rust flecks — each with a **telegraph lamp** that
  blinks red through its 30-tick window, and **torn stubs** at every broken
  edge so the wreck reads as shredded, not removed. Trunk pillars whose bark
  would grow out of the span are skipped. The blow rides the TNT beat
  (`blastFx … 'bridge'`): shake, the pyramid fireball, embers, and a report
  that escalates per link (#6444 idiom); the fuse is a quiet hiss; the
  splash is droplets at the seat's own x.
- **Harness.** `contracheck` grew the **S3.6 bridge-run** sim section — the
  recorded `bridgeRun` stream (fuse tick, every blow, the splash) under seven
  laws: stateHash rides the clock and the dead, the full chain in chase order
  with the purse, the autopilot crossing live (fuse 963, blows 1011/1047 on
  seed 1, falls opens alive and dry), the stopper caught by s0 at fuse+48 and
  the river taking him, the respawn finding the bridge whole, canopy air
  silent while deck feet light it, and the barrel/runner swallowed with the
  section. The **bridge-run browser leg** drives the same crossing through
  the real shell on real keys: the fuse lights, the lamp reddens, the chain
  fires section by section behind the runner, who crosses dry — zero page
  errors. The baseline is untouched: seed 1's autopilot stream (falls at
  1058) is byte-identical before and after the bridge.

## #12996 The hangar bay — the place behind the door

#2917 gave the gate its air layer: the hangar grinds open, a hull drops out,
the arena answers with the hop. What the sortie layer never had was the
*place* the roster comes from — the door opened onto a lit throat and
nothing else. The bay is now a place, on one pure law
(`hangarBayRead(boss)`, sim.js): the read that paints it is referee truth and
nothing else, so the bay can neither lie to the player nor drift from the sim
(#3035 idiom — presentation provably outside the referee; zero `gs.r`, zero
new hash surface, the autopilot bank untouched at 12/12).

- **The reveal is the grind, verbatim.** `reveal` is the #2917 shutter law
  lifted out of the art and pinned as a function: the door rises over
  `gsTelegraph`, stands open while `gsGrind − gsTelegraph` remains, falls back
  over `gsTelegraph`. The art reads the function instead of re-deriving it, so
  the bay's uncovering and the door's grind cannot disagree — pinned at every
  door state, both limbs, bounds held.
- **The bay uncovers bottom-up.** The armory draws inside the mouth *over* the
  throat's glow and *under* the shutter: as the door rises the cradles and the
  parked hulls come first, the glow after. The first things the player sees of
  the bay are the hulls it exists to feed — nose-left on their cradles, canopy
  glass cold at rest (the flight idiom's exhaust flicker belongs to the
  sortie, not the cradle), ordnance rack on the left wall, fuel line down the
  far side. Lit rims face top-left, the moon law. The airframe is ~37 px and
  the bay mouth 30: the noses ride, the rest is lost in the depth bands —
  the armory is deep, and the schedule keeps sending more.
- **The heat reads off the core.** At `core <= coreHp/2` — the cracks' own
  threshold, the same one the referee already punishes — the throat's ember
  notches down toward the core and the fuel line takes a heat shimmer. The
  escalation is readable from across the arena without a single new state.
- **The cascade darks the place.** `boss.dying > 0` and the armory's lights go
  out with the blown mouth: the sky empties when the heart dies (#2917), and
  the bay empties with it — no ember, no glass, cradles cold in the dark.
- **The beacon's tell is unchanged.** `live` is the #2917 law verbatim — a
  sortie grinding or due — so the warning light the telegraph established
  keeps meaning exactly what it always meant.
- **The bastion stays sealed.** #12994's family law: the battery IS the
  bastion's air layer, so its mouth never grinds and never paints the bay.
  `hangarBayRead` returns the sealed read for `hangarOn: false` (and for
  nothing at all), and `drawBastionStructure` keeps its own fully-down shutter
  — the family's distinction stays readable on screen, in pixels.
- **Provable.** Seven sim legs (purity on a frozen boss, reveal verbatim at
  every door state, both limbs' half-reveals, the heat notch at the cracks'
  threshold, the cascade's dark, the beacon's live law, the sealed-mouth law on
  the *real* gate and bastion boss objects) and four browser legs over the
  mouth rect (open bay paints canopy glass and ember where the shut shutter
  shows neither; the heat notch deepens the ember; the cascade takes both; the
  sealed bastion mouth never paints them).

## #13122 The wall sockets — the jungle's wheel sensors answer the run

Scout round 3 (slot d, squad contra, SQUADSCOUT) held stage 1 against the
reference contact sheets and the walls answered nothing. Clip
`capsule-sensor-pods` (1:18.5–1:36.5) names the family: "wall wheel-sensors
with a red-to-green telegraph on kill, kill bursts" — spoked pods socketed
into the stage-1 wall faces, spinning, answering the run. Here the only
wall-mounted guns in the whole run were the gate's two housings (`wallX`) and
the bastion battery (#12994): a player running stage 1 beside the clip saw
bare decoration where the cabinet's walls fight back.

**The family.** `SOCKET_AT` is a fixed site table off `PLATFORMS` — one wheel
bolts to each walkway end's strut head (the odd walkways answer from both
ends, so the crossfire changes side across the stage), wheel outboard, facing
the runner. Zero `gs.r`: the schedule rides the hash like every other
roster's. The LAST walkway stays bare — the bridge approach belongs to the
bridge's own set piece (#12992), and a wheel covering the crossing is a round
the chain law never agreed to.

**The fire law — fairness by construction.** A socket answers ONE side (the
side it faces — a round from behind is a class the dodge law does not read),
ONLY its own deck (a seat grounded on the structure it is bolted to — a round
crossing a gap between decks snipes the hop, so the wheel never covers the
arc), never point-blank (`sockMin`, the grenade lob's "not too close" law),
and only inside its camera window. The fire window glows red for `sockTele`
ticks BEFORE the round leaves — the telegraph is the warning, the hop stays
the answer, and the round's `vy` rides the dodge law's arrival prediction like
any turret's. The round expires at the deck edge it covers (`sk` — the
emplacement's arm ends where the structure ends, and the limit rides the hash
with the rest of the round).

**The kill law — the clip's own read.** The sensor is glass (`sockHp: 1` —
the clip names them sensors, not sandbags): one round pops the housing, then
the kill runs the cabinet's telegraph — `sockDie` ticks, red then green — and
only at the end of the run the burst and the pay: `sockPay` 150, the
small-wall-fixture rung (the roof's value — glass pays under the armed
turret's 300, over the runner's 100). A socket mid-telegraph cannot fire and
cannot take a second death. The charred stub stays on the wall.

**The sweep held — and the calibration is the story.** The honest 12-seed
autopilot still clears, loop-1 best under the first extend mark. Three laws
came out of the sweep, not out of a guess: the point-blank shot (a seat
hugging the housing had zero ticks to read the telegraph — and the cascade it
started outran the stage), the pay ladder (the autopilot's jump-fire kills the
early pods, and a pod paying the turret's 300 drags the tuned score stream
across the 30,000 mark — the fixture pays its own rung), and the bridge
approach (the chain pins are drift-sensitive — the last walkway is the
bridge's). Five node pins carry the family: sites deterministic off
`PLATFORMS`, the glow strictly before the round, the kill red-then-green to
the burst and the pay, the art painting the same run the sim runs, and no
fire mid-telegraph. The probe fields (`sockets: {n, tele, die}`) ride the DEV
hook for the browser legs.

## #13156 The wall's state eye — the bastion reads as a pattern at rest

Scout round 4 (slot d, squad contra, #12979) played the loop-2 boss answer as
a player — desktop real keys and phone trusted touch — against the frozen bar
in `~/Dev/forge-reference/contra/`: clip `boss-gate-core` (telegraph-and-
pattern law, core destruction, hit feedback) shows the cabinet's shaft as a
grid of core modules that EACH wear a coloured state eye at rest, so the
player reads the wall between volleys. Ours answered with three dark slabs:
state lived only in the 24-tick fire-window glow (`battery.glow`, the #2880
blink language widened by phase in #12994), so mid-fight the wall was blank
rock and the round-4 frame read as furniture.

**The law.** `battEyeState(g, tele)` in `sim.js` — a pure read over the
mount's own countdown (`g.t`, `g.dead`): `ruin` when dead (the charred stub
stays the dead read, no eye), `hot` when `g.t < tele` (the pinned fire window
itself — the probe's glow law and the art's blink band, byte-identical),
`warm` when `g.t < tele + BATT_WARM` (30), `idle` beyond. The art paints the
ladder: a dim cool pupil on a dark socket at rest, a warming amber with a
gold centre one band in, the hot blink inside the window. Zero `gs.r`, no
`stateHash` surface — presentation outside the referee, the #3035 rollT law;
the countdown ladder is monotone idle -> warm -> hot, and the warm band only
warns EARLIER than the glow, so no fairness pin moves: the 12-seed autopilot
sweep and the loop bank clear byte-for-byte (the sim never sees a pixel).

**Proof.** contracheck's node leg gains six pins: ruin carries no eye at any
countdown, the hot band is strictly below `battTele`, the warm band sits
between the window and rest, rest reads idle, the countdown ladder is
monotone, and art.js draws the eye through the same `battEyeState` call
(source pin — the drawn read and the pinned read cannot disagree). Before /
after frame of the wall at rest in the PR.
