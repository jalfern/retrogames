# ASTEROIDS — engine notes

Atari 1979. Wire-frame vectors on a wrapping screen: fly the wedge, shoot the
rocks, don't touch them.

## Rules that are load-bearing
- **Arcade scoring 20 / 50 / 100** for large / medium / small rocks
  (`scoreForSize` in `sim.js`). One fully-destroyed large rock scores the
  known arcade total **520** (20 + 2×50 + 4×100) — asteroidscheck pins it.
  Fidelity note: the b15 handoff map sketched "10/50/20" — that is not the
  machine's table; the arcade numbers ship (#237 law, recorded on #1473).
- 3 lives, bonus life every 10,000 points (`livesForScore`).
- Rocks split large→medium→small (size/2 chain, splits stop at size ≤ 15).
- Ship vs rock (restored — the Feb port's ship could not die): collision
  takes a life AND the rock takes the hit — split chain, the 20/50/100 table
  and the bloom, exactly like a shot (#9383: the cabinet's collision broke the
  rock too; ramming was never a pure loss). The ship returns dark after ~1 s
  with ~2 s of blinking invulnerability. 0 lives = GAME OVER (`done: true`),
  any key/click/tap restarts (`startRun`).
- Wave clear refills the field: the cabinet's own law (#12350) — wave 1 opens
  with **4** large rocks, **+2** per wave, capped at 11; past the cap the
  field grows by splits alone.
- Momentum physics: thrust along the nose, friction 0.99, wrap everywhere.

## Seeding (#1473 batch 16)
One mulberry32 stream per run, regenerated at every human start honoring
`?seed=N`: every rock silhouette, velocity and position, particle sprays and
shot-noise jitter draw from it — zero `Math.random` outside the two seed
generations in `index.jsx`. Since b26 the stream rides INSIDE the world
(`gs.rngState`, same mulberry32 steps), so the WATCH driver can clone the
world and fork the dice deterministically from `(seed, tick, rngState)` —
candidates are judged under identical future weather. Report
`{tick, score, done, seed, lives, wave}`; QA contract `exposeGame` id
`asteroids`, buttons `left/right/up/a`, state carries `stateHash(gs)`.

## The whole-tick lift + WATCH driver (#1637 batch 26)
`makeRun(seed)` is the entire world; `tickAsteroids(gs, input)` is what
`update()` used to be (drift, wrap, splits, respawn dark + grace, wave regen,
terminal) — `index.jsx` keeps only shell: canvas, sound from the event bag,
chrome. `watchStep(gs)` (Y / the pill) scores the greedy play plus twelve
candidates (rotate L/R/hold × thrust/hold × fire/hold) by replaying the game's
OWN physics on a cloned world, 70 ticks ahead, under greedy continuation:

- **each candidate is HELD 10 ticks** before greedy takes over — one rotation
  tick barely bends the future, and when every candidate ties the ship never
  turns (1-tick rollouts left it firing into empty space beside the last rock);
- **dodge is honest**: flee only rocks whose quadratic time-to-collision
  reaches the hull inside 45 ticks — creeping pebbles never arrive, and
  fleeing them is what made the first driver orbit the last rock forever;
- **shots lead the target**: solve |Δ + v·t| = BULLET_SPEED·t (the game's own
  linear arithmetic) and the fire window opens at the rock's angular half-size
  — a distant pebble must be CLOSED before a hit is geometrically possible;
- **value** = ticks survived ≫ rocks smashed ≫ lead-aim shaping (gap shut +
  alignment + loaded shot) — shaping keeps a gradient toward the kill until a
  horizon is long enough to SEE it.

Measured 40 seeds × 120 s: all 40 finish the watch, 38 zero-death, waves 2–4,
worst seed still banks 8300 (974,430 fleet total).

### Panic reserve (#2001 part 4)
The arcade ace kept hyperspace for the desperate moment, never as transport —
so the driver does too. `watchStep` considers the jump ONLY when every steering
candidate comes back dead inside the horizon (value below the survival floor),
and the jump must outlive them all to be taken. It rides the run's seeded
stream (cloneWorld carries `hyperReadyAt`/`hyperUntil` and DERIVES the clone's
own stream from it — #12350 corrected the record: not the seat's raw state),
so the sweep judges the machine's dice law on a cloned world; the seat's exact
teleport stays the machine's own roll. Effect: zero-death 24 → **38/40** (fast
9 → 12/12), measured 13 jumps fast / 128 full — scarce, and spent only
cornered.
Deliberate kiting shipped after it (#3706 below). **Under #12331's gamble the
fleet re-measured**: zero-death **17/40** (fast 7/12), 35 taken / 30 failed
jumps full (6 / 6 fast) — the machine's cornered ace died on the bad rolls and
so does this hunter; the sweep floors were re-measured with it. **#12350
re-measured under the cabinet's wave law**: zero-death **20/40** (fast 7/12),
44 jumps taken / 17 failed full (2 / 4 fast) — the thinner opening corners the
ace less often, and the floors moved with the law.

## #12331 — the hyperspace gamble

The scout round played the panic button live on both form factors and held it
against the 6502 disassembly (rev 4 ROM): the cabinet's jump was a GAMBLE, and
ours had replaced it with mercy — a free teleport plus ~0.75 s of arrival
grace. The machine's law is now the shipped law:

- **the dice**: a 0-31 roll; 24-31 (25%) fails and the ship is destroyed where
  it stood. That same value reduced to 0-7, doubled and increased by 4 (so
  4-18) fails too when it is below the rock count on screen — a crowded field
  is a deadlier gamble (measured over 200 seeded jumps: about a quarter fail
  on an empty field, far more on a crowded one).
- **the safe spawn**: a jump that survives both dice waits (bounded seeded
  retries) for a point with no rock within `HYPER_SAFE` and `HYPER_EDGE` away
  from the edges — the machine's "no asteroids in the immediate vicinity, not
  near the edges" — zeroes the throttle and blinks while rematerialising.
- **no grace**: the arrival mercy is gone; a rock parked on the landing point
  kills at once. The safe spawn is the law, not a mercy window.
- **the driver inherits it**: `watchStep`'s panic rollout replays the
  machine's dice law on the clone's DERIVED stream (#12350 corrected the
  record — cloneWorld hashes the state, it does not fork the seat's), so a
  cornered hunter takes the jump only when the clone's roll shows it living;
  the seat's own roll is an independent draw of the same dice — the gamble is
  real for the hunter too — and where the clone's roll kills, the hunter keeps
  the wheel and dies as the machine's ace did.

Gates: the fate scan pins one seed of each fate off the stream (a surviving
jump and a killing roll); the blink / no-grace / edge / safe-spawn pins ride
the surviving seed; the failed-jump pin rides the killing seed (a life, the
dark pause, no teleport); the crowd-scaling counts 200 seeded jumps per field;
the no-grace ram pin parks a rock on the landing point. Mutants: the dice leave
the stream, grace re-arms, the fail dice are deleted, the crowd term is
deleted, the cooldown is deleted — five, all die.

## #3706 — the kiting dance

The machine pays **200 large / 1000 small** for the saucers — the board's
biggest money — but the WATCH pilot never saw it: `rollout()` paid rocks
(`ev.smashed` × 120) and added nothing for `ev.saucerKilled`, and the eye fled
a hull at ttc < 75 even though its gun is honestly tracked as bullets (±60
ticks). Every rollout that killed a saucer valued the same as one that
outran it — a bounty docked. Two dice-free moves open the dance:

- **the ledger pays** — `rollout()` credits `SAUCER_SCORE[size] × 1.2` onto
  the rocks' scale (a small rock = 100 arcade = 120 units, so small UFO
  +1200, big +240 — the machine's own 10×/2× ratios). The horizon×10000
  survival floor swamps any bounty, so no candidate is ever *bought* into a
  death; the bounty ranks among survivors, which is exactly where the dance
  lives. A dead saucer also erases its future fire, so survival already leans
  toward the pilot that banks it; this makes the bank explicit.
- **the margin is the rock law** — a hull is a flee-threat only inside
  `HULL_DANCE_TTC = 45`, the same "does it actually reach the hull" horizon
  the rocks already use. Past the margin, greedy no longer turns its back:
  the nd bounty discount (−120 px past 160) already ranks the hull first, so
  the pilot keeps the crosshair on it and fires on the lead window — sidestep
  the weave, answer the gun, bank the 1000. Rocks and bullets keep the
  verbatim flee law; the panic reserve still catches a point-blank hull.

Measured, ten seeds × 2400 ticks seated: **14 saucer kills** (the docked law
banked 5 on the same seeds); **#12350 re-measured: banked 14, 2 field deaths
of ten** under the cabinet's denser-sooner ramp — the dance is dice-free and
buys no candidate into death, so the bound moved with the law (two over the
measured fleet). Gated in asteroidscheck §kiting
(14 gates: margin reuse, ledger + threat source pins, three banked-bounty
seeds on a pinned kite world — a spectator rock parks the wave law out of the
premise — the fleet bank ≥10 with field-level deaths, the cornered hull buys
the jump across nine seats, the rock flee never fires) plus two mutants —
bounty docked again, old
75 margin restored — both die.

## Flying saucers (#2001)
The 1979 machine's signature threat. Alarms arrive every 8–14 s while rocks
are on the field (first after ~18 s), entering from a random edge and wrapping.
The **large saucer** (r 22, speed 2.0) drifts with erratic course changes and
**fires randomly** (#12372 below — never aimed at the ship; it is a nuisance
and a score target, never the aimed killer). The **small saucer**
(r 12, speed 2.7) flies the arcade's sine weave and shoots at the ship —
rookies spray, veterans pin (#3553 below), and past 35,000 it is born
accurate (#12372 below).
Saucer bullets fly at 4 (outrunnable), kill the ship on hit,
hull contact kills — and the respawn grace covers all three death paths.
The field answers back too: a saucer that meets a rock dies on it (#12366
below — the shared-field law).

Scoring is the machine's table: **200 large / 1000 small** for the saucers,
and a saucer's own bullet smashing a rock pays the **bonus** instead of the
base table — large UFO 50/100/200, small UFO 200/1000/5000
(small/medium/large rock) — the reckless alien gunner is bonus fire, and its
bullets split rocks on the same chain. Attract mode shows saucers but never
fires (`!gs.attract` gates the gun). Wave clear is rocks-only — an alarm
never gates the refill; a saucer that outlives its set piece leaves after 15 s.
All arrival/path/shot dice ride the run's seeded stream (`?seed=N` replays
every alarm); the stateHash covers saucers, and the WATCH driver treats hulls
and hostile fire as threats and discounts a saucer's range by 120 px when
choosing what to hunt — the 1000-point kill is worth closing on.

## #3553 — the small saucer learning curve (below the gate)

On the machine the small saucer's aim was not a constant: it started loose and
tightened the longer that saucer survived, so leaving one alive was the
mistake. `SAUCER_AIM` (`sim.js`) models it **below the #12372 score gate**:
the small UFO's shot error is full width **1.1 rad** at spawn and eases
**monotonically** to the shipped ±0.15 floor over `learn = 600` ticks (10 s of
its 15 s life); after the horizon it stays at the floor. The age rides the
saucer's own `life` countdown, so:

- **no new field and no extra dice** — the shot line still makes its single
  `rnd()` call per shot; the draw is just scaled by the eased width, and the
  dice stream stays aligned with every pre-#3553 seed at spawn/arrival;
- past the gate the ease is replaced whole-cloth by the accurate floor
  (#12372 below) — no learn-up for the endgame sniper;
- the large saucer never aims at all (#12372): it fires at a random bearing.

Gated in `asteroidscheck`: the rookie spray observed >±0.15 across six shots
on the pinned seed, the width law exactly at `learn`, the monotone span, the
floor holding to `life → 0`. Two mutants: **learning deleted** (locked to the
floor — kills the rookie gate) and **ease never reaches the floor** (halved
rate — kills the mature pin).

## #12372 — the score-gated threat curve

The cabinet gated the threat by **score**, not by saucer age alone (#3553's
curve is per-saucer age; the machine's was the score):

- **the large saucer fires randomly** — `ang = rnd * 2π`, never at the ship.
  It is a nuisance and a 200-point target, never the aimed killer.
- **the small saucer's share of arrivals grows with the score**:
  `saucerSmallChance` = 25% below 10,000, 50% to 34,999, 75% at ≥35,000. One
  die at the spawn line draws the size off the curve (stream-honest).
- **past 35,000 the small saucer is born accurate**: `saucerAimWidth` returns
  the ±0.05 `accurate` floor from its first shot — the aimed killer was the
  late-game threat, not the opening minute's.
- **the tell keeps #3568 coherent**: the gated sniper reads tell 1 from frame
  one (the hull glows hot and the shot sfx starts at the top of the ladder),
  so the player *hears* the endgame law arrive.

Gated in `asteroidscheck`: the gate boundary (born accurate at 35,000, rookie
one point under), the 25 → 50 → 75% tiers, the spawn die's source shape, a
24-shot mean resultant < 0.5 for the large saucer's random fire (an aimed gun
sits at ~1), a fresh alarm at 40,000 landing inside ±accurate/2 from its very
first shot, and the tell gates (the sniper reads veteran at any age; its first
shot event carries m=1). Four mutants guard the curve: **gate deleted** (never
accurate), **sniper's tell goes cold**, **large saucer keeps its aim**, and
**size mix goes flat** (the old 50/50 coin flip returns).

#3553's never-dry note: the pick was ASTEROIDS (weakestStage score 4, oldest
of the score-4 tie at registry #3); line 0 of the honest-gaps list ("no
rock-vs-rock") is an adjudication — the machine had none — so the oldest real
gap was this one. The WATCH driver keeps its shipped floors (re-measured at
this head in the full sweep).

## #12366 — the shared-field law

The scout's rev 4 record named it: on the machine a saucer destroyed by
colliding with an asteroid was a real event — the shared field could clear an
alarm for free, and a crowded field was cover. Our saucers flew through rocks
untouched, so the field never answered the gun. Now it does:

- **the hull dies on the rock** — circle-to-circle on the same radii the gun
  passes use (`SAUCER_RADIUS + a.size`; big 22 + 40, small 12 + 40): the
  first overlap in the tick kills the saucer, with the shot-down saucer's own
  death read — the 12-particle spray, the sized `saucer` bloom, the screen
  shake, the size's boom sweep.
- **the rock is untouched** — the scout's disassembly record names the
  saucer's death and nothing else: no split, no table, the rock exactly where
  it was. (A later round that reads the rock breaking too would be a new law
  with its own proof — not this one.)
- **the bounty is the gun's** — a crashed saucer pays nobody: no score, no
  popup digits, no kiteLog entry, no rollout credit. "Clear an alarm for free"
  means the field clears it; the 200/1000 stays what the player's shots earn.
- **alive meets alive** — the crash pass runs after both gun passes and before
  cleanup: a saucer a bullet downed this tick does not also crash (the gun's
  kill stands alone), and a rock a bullet broke is already resolving. A
  saucer that crashes cannot also kill the ship in the same tick — it leaves
  the field with the crash.
- **no new dice, no new fields** — the crash is pure geometry; its particles
  ride the run's stream like any kill's, and `stateHash` keeps its shape.
  Attract alarms crash too — the field law is not a ship law, and a spawn can
  even insta-crash into an edge rock (the arrivals gate tombstones those).

Gated in `asteroidscheck`: the small saucer crossing a rock dies on it (rock
intact, score frozen, the saucer's own sized bloom), the large saucer crashes
on the same law at its own radius, and a downed saucer does not also crash
(the gun's kill stands alone). The craft-gates that measure the gun (the
#3553/#12372 aim curves, the tell ladder) now isolate behind a size-1
spectator rock and a pinned alarm timer, so the field's new lethality never
crashes a subject mid-measurement. Four mutants: **the saucer flies through
rocks** (shared field deleted), **the crash pays the bounty** (the field
collects what the gun earned), **the crash breaks the rock too** (the record
over-read), and **the field pays the bounty visibly** (the crash pops the
digits).

## Sound ladder (#2001)
Runtime-synthesized, all through `audioController`: the arcade's two-tone
heartbeat whose tempo climbs as the field thins (`beat = max(22, 14 +
rocks × 14)` ticks), the per-size hover throb while saucers are on screen
(slow and low for the large, fast and high for the small — #9496), an
arrival sweep, the alien's shot tick, and a stepped kill explosion. The shot
is now a descending saw sweep, not a bare tick.

## Look polish (#2001)
The vector bar of docs/ART.md. #8632 re-tuned the phosphor burn to match:
the halo hugs the core (0.12 alpha, +1.7px) over thinner per-tier cores
(1.8/1.45/1.2) with mitred corners, so the etched jag reads at play scale
instead of bleeding into neon-tube bubbles — draw-time only, gates untouched.
Rocks JAG like the cabinet etched them: the
vertex radius die swings ±0.25 / ±0.2 / ±0.15 of nominal for the large / medium
/ small tiers — coarser the bigger the rock — on the same dice count, so seed
fields keep their stream position. Every kill stamps a **flash** (rock 1.5× its
size, saucer 1.8× its radius, ship 2× SHIP_SIZE) that the shell paints as an
expanding fading ring, decayed on sim ticks. The ship is the arcade's **notched
wedge** — nose, twin aft fins, a thruster notch cut into the back — exported as
`SHIP_HULL` so the drawing and the asteroidscheck pin share one table. The
death → dark (RESPAWN_DELAY) → blink-grace (INVULN_TICKS) chain is pinned
tick-exact in both the sim and the drawn ship's visibility gate (#2001
backlog item "sprite↔state after death-respawn", sim + wiring half; a pixel
probe would need the live seat).

## #9383 — the ram law

The scout round played the collision law live: a rock dropped ON the ship three
times (the DEV panel's own cheat) — three lives spent, three rocks intact, the
score frozen at 20. The 1979 machine paid for the rock too: hull and rock meet,
the rock takes the hit exactly like a shot — split chain (size > 15 → two
halves), the 20/50/100 table, the particle spray, the sized bloom — and the
ship pays the life. `tickAsteroids` now runs that hit path on the ram (the same
seeded dice as the bullet path), and the hit rock is filtered in the same tick.
Gates: six in `asteroidscheck`'s ram-law section (big ram = life + 20 + two
mediums + bloom; small ram = fully destroyed, the chain stops; the grace window
covers the ram) + one mutant ("the rammed rock survives"). The saucer-bonus
gate's world now sets `invulnUntil = 1e9` — its ship sat on the rock it was
testing, and the ram law honestly touches it now. Prove-red: `rammed.hit =
false` turns the split and small gates red; restored green at 149/0.

## #12350 — the wave law

The scout round (#12331) held the field against the cabinet: our wave law was
the port's invention, not the machine's. The machine's law is now the shipped
law:

- **the opening**: wave 1 spawns **4** large rocks — the port opened 6, and a
  player comparing fields saw our opening minute denser than the cabinet's.
- **the ramp**: each wave adds **+2** rocks (the port added +1), capped at 11 —
  the cap bites at wave 5, not 6; past the cap the field grows by splits alone
  (the machine's field reached 27 rocks on screen with splits included).
- **the law is a stream law**: the spawn draws one silhouette per rock off the
  run's mulberry32 stream, so a law change shifts every seeded stream after it
  — `?seed=N` still replays every field, but the fields themselves are new.
  Everything pinned to absolute stream positions was re-derived from data: the
  fate scan re-finds its seeds (it always did), the sweep floors re-measured
  (the thinner opening bought the hunter room — zero-death 20/40, failed jumps
  17, jumps 44), the dance's kite worlds park a spectator rock so the wave law
  can no longer mask them, and the cornered-trap gate's taken-jump claim became
  fate accounting (the clone's derived stream vs the seat's own roll — one of
  the machine's two fates, each costing exactly what it should).

Gates: the opening/ramp/cap pins (4, 6, 10, 11 at waves 1/2/4/5, 11 at wave
10) with fail-once mutants — the law reverts to the port baseline (6, +1) and
the ramp halves to +1 with the opening intact; both die. Mutant count 42,
recounted from the array.

**One proxy lost its bite — and got a direct pin.** The mutant re-run measured
**41/42**: "the driver's eye forgets the wrap" (phantom distances at the seam)
survived — the cabinet's thinner opening gave the blind eye room to bank a full
wave set on the fast fleet, where the port law's denser field had killed it by
mortality. The sweep floors are quality *proxies*; this law got a direct pin
instead (§seam fold in asteroidscheck): a rock 40 px across the wrap is 40 px
AHEAD to the fold — the gun meets it on the first tick and the rock dies by
fire — while the phantom fold reads 560 px BEHIND and never fires. Fail-once
proved: planting the mutant's `span*4` thresholds turns both seam legs red.

## #12425 — vector shrapnel

The scout round (#12331) read deaths as dot puffs: 2 px warm squares and a ring
bloom, where the cabinet threw **vector shrapnel** — short line fragments flung
outward and spinning, four distinct patterns in ROM (one re-used by Battlezone).
The ship's own breakup was the machine's signature death read; ours read as a
puff.

Every explosion now throws spinning line fragments, four reads by what died (the
#6189 hull-debris system grew from hull-only to every death):

- **the ship** — the signature breakup: an inner ring of five fast short shards
  and an outer ring of seven slow long hull strokes, counter-phased.
- **the large rock** — a nine-stroke starburst, long and slow.
- **the small rock** — four short fast confetti strokes (medium: six).
- **the saucer** — the rim burst: the disc comes apart along its plane, most
  fragments riding the rim line, every one spinning the disc's way.

The fragments draw on the field's own beam language (wide faint overplot, then
the bright core) and ride the shake wrap. The sim's 2 px dot puffs stay as
embers *under* the vectors — the shrapnel is the read, the dots are the dust.
No sim field, dice or seed moves: the shrapnel's jitter rides the draw-side lcg
keyed off the run seed + death tick (the #6189 debris law), and the only sim
change is the ship death flash carrying `kind: 'ship'` so the shell can tell the
signature breakup from a rock bloom. The four reads are pinned in
asteroidscheck (§vector shrapnel) with fail-once mutants — tag deleted, loop
deleted, one ring, tier collapse, random spin, dots-instead-of-lines — each
must die.

## #12452 — the attract taglines strike whole

The stroke font (#7617) is a partial grid, and five of its characters were
never cut: **B, X, J, comma, colon**. The attract taglines are the biggest
block of letters on the field, so they showed it first — "BIG SAUCERS FIRE
BACK" struck as "IG SAUCERS FIRE ACK", "EXTRA LIFE EVERY 10,000" lost its X
and comma, "SHIFT: HYPERSPACE JUMP" lost its colon and J. A blank is not a
dim letter: `drawStrokeText` falls back to the space glyph, so the missing
characters vanished mid-word.

The five are now cut on the same 4x6 beam grid as everything else — B carries
the D family's beveled bowls (lower bowl a shade wider, so it reads B and not
a barred box), X is the two full diagonals crossing at the waist, J is the
only hook-under letter, the comma hangs a tail under the baseline, and the
colon is two beam blobs on the center line. Draw-time only: no sim field, no
dice, no hash moves (pinned — the font must never ride `sim.js`).

The coverage pin (§attract taglines strike whole in asteroidscheck) reads
`INFO_MSGS`/`PRESS` from `attract.js` and every terminal/HUD string the shell
strikes, and fails on any character without a glyph. **H rides along**: #12451
landed first and cut it with the GAME OVER card backing, so the pin enforces
all six — no exceptions.

Gates: seven new (coverage of every struck string, the five glyph cuts exist,
the font stays out of the sim) + one fail-once mutant ("the B glyph is
deleted" — the taglines blank out again, the coverage pin dies).

## Verify
```
npm run asteroidscheck            # determinism + 1979 law + wiring + driver sweep + seat/saucer/hyper/look/panic/learning/kiting/ram/shrapnel/tagline rules (203 gates)
npm run asteroidscheck -- --mutant  # 59 mutants — recounted from the MUTANTS array (#12452; the #12425 breakdown below is stale) — all must die. The newest guards the tagline reads: the B glyph deleted, the coverage pin dies
ASTEROID_SWEEP=fast npm run asteroidscheck  # 12-seed × 60 s sweep (what the mutant children run)
npm run watchcheck -- --only asteroids      # live seat: seat/blips/takeover/re-seat
npm run lint:asteroids
```

## The silhouette bites and spikes (#13295 art pass)
The rocks used to jitter their radius uniformly (+/-15-25%), which lands every
vertex near the mean circle: at play scale the rocks read as convex polygon
stickers, and the jagged vector rock is the one shape a stranger remembers
from this game. `makeAsteroid` now resolves each vertex's single draw
bimodally — a deep bite (concave facet against its neighbours) or a raised
spike, radius 0.64-1.41× size instead of 0.75-1.25× — with the SAME rand()
calls per vertex, so the seeded stream's positions and every downstream roll
stay byte-identical. Draw-side shape only: no rule, no dice, no sim change.

## The attract performs (#13297 art pass, round 2)
The #365 veil dimmed the whole frame uniformly, so the drifting rocks behind
the title were a whisper at play scale — bar 6 wants the attract to show the
game off, and the show was there and unseen. The attract now runs a soft
pool: each rock is re-struck toward play brightness by its distance from the
copy block (`copyBlock` in `attract.js`, the single source the layout comes
from), the veil holds at the frame edges, and a feathered quiet plate keeps
feathers because a hard rectangle edge read as a seam across the frame once
the pool lit around it. Draw-time only: no sim field, no dice, no hash; the
world-layer rock stroke moved into `strokeRock` so both passes strike the
same geometry.

## Honest gaps
- **DISCLAIMER**: No rock-vs-rock interaction (the machine had neither).
- **CLOSED by #3553:** Small saucers ease their aim over time in the original;
  ours were locked at ±0.15 rad. The learning curve is now modelled — see
  "#3553 — the small saucer learning curve" below.
- **CLOSED by #3706:** Deliberate kiting (drawing the saucer, beating its fire
  back) is not modelled; the panic reserve (#2001 pt4) stopped the tight-wave
  bleed, but the driver flees honestly rather than playing for the
  docked-bounty dance. See "#3706 — the kiting dance" below: the pilot now
  banks the 200/1000 money instead of outrunning it.
- **DISCLAIMER** (#391, AGENTS.md): `snapshot/restore` stay omitted — the sim's
  state holds what JSON can't copy, the blessed omission: the seeded stream rides
  `gs.rngState` and mid-rollout JSON round-trips would fork dice the live world
  never rolled.
- **SHIPPED (#12331):** hyperspace was a free escape — ours teleported anywhere
  and armed ~0.75 s of arrival grace. The machine's jump was a GAMBLE (6502
  disassembly, rev 4): a 0-31 roll, 24-31 (25%) fails and destroys the ship;
  that value reduced to 0-7, doubled and increased by 4 (4-18) fails too when
  it is below the rock count on screen — the gamble grows with the crowd; a
  successful jump waits for a spawn point with no rock in its vicinity and away
  from the edges. No grace existed. Restored same session — see "#12331 — the
  hyperspace gamble".
- **CLOSED by #12350:** the wave law was ours, not the machine's — wave 1
  opened with 6 rocks and added +1 per wave (capped 11). The cabinet opened
  with **4** large rocks and added **+2** per wave, also capped at 11 (the
  field allowed up to 27 rocks on screen, splits included). Restored — the
  opening is 4, the ramp +2, the cap 11; see "#12350 — the wave law" below.
- **SHIPPED (#12372):** the machine's score-gated threat curve is restored —
  the large saucer fires RANDOMLY at every score (never aimed), the small
  saucer's share of arrivals grows 25% → 50% → 75% with the score (one die
  off `saucerSmallChance`), and past 35,000 the small saucer is born accurate
  (±0.05) with its tell hot from frame one. #3553's per-age ease survives
  verbatim below the gate. See "#12372 — the score-gated threat curve" above.
- **SHIPPED (#12366):** saucers passed through rocks untouched — the machine's
  shared-field law is restored: a saucer that meets a rock dies on it (the
  field clears an alarm for free, a crowded field is cover), the rock is
  untouched, and the bounty stays the gun's. See "#12366 — the shared-field
  law" above.
- **CLOSED by #12425:** deaths were dot puffs — 2 px warm squares plus a ring
  bloom. The cabinet's explosions were VECTOR SHRAPNEL: short line fragments
  flung outward and spinning (four distinct patterns in ROM, one re-used by
  Battlezone). The ship's own breakup was the machine's signature death read.
  Restored — every explosion throws spinning line fragments, four reads by what
  died; see "#12425 — vector shrapnel" above.
- **CLOSED by #12452:** the stroke font was missing B, X, J, comma and colon —
  the attract taglines struck with blanks ("IG SAUCERS FIRE ACK"). The five
  glyphs are cut on the same beam grid and a coverage pin holds every struck
  string (attract, terminal, HUD) to spelling itself — H included: #12451
  landed first and cut it, so the pin enforces all six. See
  "#12452 — the attract taglines strike whole" above.
- ~~**OPEN (#12331 scout):** the GAME OVER card draws over the live, still-drifting
  rock field with no backing — played live, "HIGH SCORE 1470" sat half-hidden
  behind rock outlines. The terminal three lines need to read on any field.~~
  **CLOSED by #12448** (never-dry): the card lays one dark plate behind the
  beams before the first stroke — sized to the widest terminal line plus pad,
  centred on the card box, stable while the restart prompt blinks — in the
  field's own dim (#365's attract treatment, local instead of full-screen), so
  the beams land on a quiet patch and read on ANY field. Draw-time only: no sim
  field, no dice, no hash — the driver sweeps stay byte-equal. Pinned by the
  #12448 block (plate under the beams, widest-line width, the field's dim) and
  a `--mutate` mutant re-plants the missing backing.
- **CLOSED by #9383:** the ram law — on the 1979 cabinet a hull-to-rock
  collision broke the rock too (split chain + table + bloom, like a shot);
  ours took the life and left the rock untouched (played live: three drops on
  the ship, three lives spent, three rocks intact, score frozen). Ramming was
  never a pure loss. Fixed same session — see "#9383 — the ram law".
- **CLOSED by #9496:** hyperspace was unreachable on a phone — the cabinet's
  fourth button (and this game's own #2001 panic reserve) is Shift-only, and
  the registry `pad` entry declared no verbs, so `faceLayout` hid B and the
  component's `secondAction={{ label: 'HYPERSPACE', code: 'ShiftLeft' }}` prop
  was dropped in silence: the phone pad carried FIRE and an invisible stick in
  BOTH layouts, and a phone player could never panic-jump. Fixed by declaring
  the verb in the registry `pad` (`buttons: [{ label: 'HYPERSPACE', code:
  'ShiftLeft' }]`, the Defender #3443 BOMB precedent) — the component law was
  already right, and the chip now renders and dispatches the code the game
  hears.
- **CLOSED by #9496:** no HIGH SCORE — the cabinet keeps and shows the
  machine's best, ours had no surface for the score chase. Now on the house
  slot `arcade.asteroids.top` (ArmorOptional/BigLoop pattern): loaded at
  mount (private-mode safe), banked at the terminal when the run beats it
  (`ev.over` re-stamps every tick, so the compare is the guard; attract never
  writes), shown as a `TOP` line under SCORE on the HUD panel, on the attract
  screen, and on GAME OVER beside FINAL SCORE. Draw-side only — never a sim
  field, never the dice stream.
- **CLOSED by #9496:** the saucer's hover throb now tells sizes apart — the
  cabinet's law: slow and low for the large, fast and high for the small, how
  a player names the threat by ear. The shell keeps a Map keyed by saucer
  identity (shell-side only, pruned as saucers leave the field): the 200-point
  sprayer throbs every 12 ticks at 392/330 Hz, the 1000-point pinpoint shooter
  every 6 at 659/554 — two alarms throb independently, phase-decorrelated off
  `s.phase`. The uniform 560/470 warble that made every saucer sound alike is
  gone (pinned in `asteroidscheck`, with a mutant that re-plants the old bug).
