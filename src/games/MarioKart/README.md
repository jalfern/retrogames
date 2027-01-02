# SUPER MARIO KART — engine notes

## The look (Rule 1 page, #10167)

- **Remember seeing:** a behind-the-kart SNES GP — grey tarmac ribbon with
  red/white kerbs, mowed-stripe grass, a brown mountain wall, and your own
  cap and engine note at 190 km/h.
- **Technique:** pixel sprites and a flat-shaded world at 256×224, upscaled to
  screen resolution; the HUD is a cabinet bottom bar, not a DOM overlay.
- **Palette and light:** bright noon, the SNES named palette — blue sky, brown
  rock, two greens, one red kart. Sunlight is the default; no night trick.
- **The one thing with real care:** the mini-turbo spark ramp (pale → orange →
  blue) and the hop arc on release — the feel of the drift lives there.
- **Must not look like:** SSX (dark character-select UI) or TIDAL RUSH (3D
  water in storm light). This is a bright top-table cabinet view, not a mood
  piece; and unlike SUPER MARIO BROS it is a chase camera, not a side view.
- **Ours:** our own circuit, karts and driver. The named brief is a feel bar,
  never a model sheet.

Route `/mario-kart`. A 5-lap GP against seven CPU karts across three
SNES-styled circuits, drawn at 256×224. The player starts LAST (row 7 of
eight) — the whole race is the overtake. X/↑ gas, S/↓ brake, ←→ steer, R/C drift, Z/Space item;
hold X through the countdown for the rocket start (#7018).

## The files

| file | contract |
|------|----------|
| `sim.js` | the whole machine: pure `step(state, input)` at 60 Hz. Zero `Math.random`, zero clocks. `CFG` is the tuning table; `stateHash` mixes x/y/a/v/lap/place/item only. |
| `track.js` | the circuit as DATA — centreline points, checkpoints, dash panels, item boxes, `surfaceAt` (road/kerb/grass/wall). `kartcheck` audits it before anyone drives on it. |
| `planner.js` | the autopilot — the same input contract as the player's keys. It wins the GP in Node, drives the attract demo, and is the certified stream `kartcheck` re-proves. |
| `art.js` | the SNES named palette (`SNES`), the kart sprite bank (3 steering poses × 2 rev frames), sky/ground. |
| `index.jsx` | shell only: fixed step, camera, render-only FX (sparks/dust), HUD, sfx, `__kartTest` DEV hook. |

## Mini-turbo (#7045)

Hold the drift (`inp.drift` + steer + v > 4.5) and `driftT` counts. The
renderer reads the charge off the same counter: pale sparks until
`CFG.mt1` (9 ticks — the orange line), `CFG.mt2` (16 — the blue line).
Releasing the drift while still rolling (v > 4.5) pays a short boost —
`mt1Boost` (40) at orange, `mt2Boost` (60) at blue — and pushes a
`{ e: 'mini', who, lvl }` event the sfx turns into a rising square chirp.

The numbers are measured, not guessed: this track's corners last 5–16
drift ticks (a histogram of every drift release across the certified race),
so the thresholds sit inside that band — orange on most corner exits, blue
on the long ones. `scripts/mtmeasure.mjs` is the throwaway tuner that
produced it (delete freely; it is not a gate).

Three laws keep it honest, each pinned in `kartcheck`:

- **A crashed drift pays nothing.** The v > 4.5 gate at release means a
  wall bump or a spin-out hands out no boost — charge you never finished.
- **A hit cancels the charge.** `spin()` zeroes `driftT`; otherwise the
  counter freezes during the spin and a later release would resurrect a
  boost for a drift you never finished.
- **The boost cannot ride the cap.** A mini-turbo tops out at the same
  `top + boostOver` ceiling as the mushroom (the old unbounded boost once
  banked 3-second fake laps).

The planner learned to **hold-drift on straights** (hysteresis): once the
charge is building it commits to the drift through the corner exit instead
of dropping it the instant the angle eases, and releases where the road
straightens. The CPUs need no lesson — the sim rule gives them natural
corner-exit minis — but the player's edge is the commitment.

## The release pop (#7087)

ANY drift release pops the kart — the original's slingshot feel; the charge
only decides the boost. The sim owns the state: `hopT` counts down from
`CFG.hopDur` (16 ticks ≈ 0.27 s) and the renderer lifts the sprite along
the sine arc `hopH · sin(π · (1 − hopT/hopDur))` while the ground shadow
stays on the road and shrinks with height. `spin()` cancels the hop
mid-air (same law as the charge: a pop you never finished pays nothing) and
a finished kart never hovers.

The pop is pure Z: no movement code reads `hopT`, so `stateHash` and every
pinned stream (demo, proven win, seeds) are byte-identical with the hop on
or off — `kartcheck` pins that identity hash-for-hash (hop off vs hop on).
The sfx is a short upward blip at takeoff and a soft thud at landing
(`land` event), PLAYER-only, like the rest of the mix; the landing dust
puff is render-only FX, live only.

## The red shell (#11170)

The pursuit missile the back of the grid never sees — until now.
`ITEM_TABLES[5]` (last place) gives its second slot to the red shell: the
comeback law of the original's weighted boxes. `spendItem` locks the nearest
unfinished rival **ahead by progress** (`aheadKart`) and launches from
`g.shells` with `home: true`. Each tick `shellsStep` steers toward the lock
by at most `CFG.homeTurn` (0.08 rad) — a curve, not a teleport; 0.08
rad/tick outruns the track's own curvature at shell speed, so the missile
can follow the road. Same speed, life and wall law as the green shell; a
lost lock (target finished, or nobody ahead — the leader fires) rides
straight. CPUs and the autopilot fire it through the same gate as the green
shell. `kartcheck` pins it with geometry where the curve is load-bearing:
the shooter 90 px off the start straight, the lock 180 px down on the
centre — the green shell sails past, the red one closes and spins the lock
out; `homeTurn: 0` turns the leg red (prove-red).

## The starman (#11179)

The invincibility gift the back of the grid never sees — until now.
`ITEM_TABLES[5]` (last place) extends the comeback cycle to five slots:
`mushroom, redshell, star, mushroom, shell`. `spendItem` opens a `CFG.starT`
window (300 ticks = 5 s) and announces it (`star` event). Three laws, one
window: **the club** — `kartBump` spins any rival the holder touches out of
the race (`why: 'star'`, `by` the holder); two stars rub, neither spins.
**The shield** — `shellsStep` lets shells and peels pass through the holder:
invincible, not absorbing. **The course limit** — `drive` ends the window
early on GRASS (`staroff` event); kerbs are track furniture and do not
cancel. CPUs and the certified autopilot spend it through the same gate as
every item — instantly, the star needs no aim. The renderer owes a SNES-gold
five-point star sprite (named palette role, outline rim like every sibling),
the HUD slot icon, a fifth pickup-arpeggio voice pitched above the red
shell's, a launch shimmer + gold flash, and a tick-driven orbiting-star
sparkle over the holder — a pure function of `g.tick`, so a replayed attract
demo glows identically. `kartcheck` pins every law on staged geometry (the
window opens, contact spins, ordnance passes, grass cancels / kerb does not,
expiry, two stars rub, both spend gates); the `kartBump` law off by hand
turns the contact leg red (prove-red). The certified stream is untouched:
the autopilot never rolls the star slot, so the pinned hash stands.

## The lightning (#11165 item 1)

The back of the grid's verdict on the whole pack. `ITEM_TABLES[5]` (last
place) grows the comeback cycle to six slots — the lightning is APPENDED, so
the proven first five rolls never move. `spendItem` sets `smallT` (a
`CFG.lightT` = 300-tick window, the starman's own) on every OTHER unfinished
kart; the shooter rides untouched (`lightning` event). Two laws, one window:
**the shrink** — the renderer draws a struck kart at `CFG.lightShrink` scale
around its ground contact (rivals through the sprite box, the player around
`PBOT`), so nobody floats; **the crawl** — `drive` takes `lightSlow` (0.62)
off the road cap on EVERY surface, grass and kerb included, and the overspeed
bleeds back down through the existing coast and cap-bleed laws — no special
case. A finished kart is spared. CPUs and the certified autopilot spend it
through the same gate as every item — instantly, the bolt needs no aim.

**An interpretation, documented**: the lightning PIERCES the star aura — a
star holder shrinks anyway. The star guards what TOUCHES its holder
(`kartBump`, `shellsStep`); the lightning is not ordnance, it is the sky's own
verdict on the pack. `stateHash` does not mix `smallT` (the `starT` precedent:
timed effects are presentation; only item PRESENCE is hashed). The renderer
owes a white-body gold-core bolt sprite (named palette roles, outline rim),
the HUD slot icon, a zigzag pickup arpeggio topping out below the star's
highest voice, a falling sky-crack sweep under a noise burst, a white `boltT`
wash for the shooter OR the victim, and the shrink scale — all pure functions
of sim state, so a replayed attract demo shrinks identically. `kartcheck`
pins every law on staged geometry (field shrinks + announces, the crawl
measured against an unshrunk control, the finished spared, the bolt pierces
the star, expiry, both spend gates, the six-slot cycle); the `spendItem`
`o === k` skip off by hand turns the shooter check red (prove-red).

## The feather (#11165 item 1)

The back of the grid's way up. `ITEM_TABLES[5]` (last place) grows the
comeback cycle to seven — the feather is APPENDED, so the proven first six
rolls never move. `spendItem` opens a `CFG.featherDur` window (42 ticks)
and announces it (`feather` event). **An interpretation, documented**: the
1992 feather is a held hop button; our input contract has no spare button,
so the spend IS the leap — one soaring hop at more than twice the pop's
height, same gate as every item, instant spend for CPUs and the autopilot.
Three laws, one window: **the peel** — `shellsStep` lets peels pass
underneath (no spin, and the peel stays for the next kart, the star aura's
own law, #11179); **the ordnance** — shells pass underneath too; **the
traffic** — `kartBump` lets a leaping kart sail OVER its rivals: no push,
no speed rub, and the star's club cannot reach a leap (the star guards what
TOUCHES its holder — a leap is not a touch). Nothing can cut the window
short: no ordnance, bump or peel can touch a leaping kart, so there is no
spin-cancels law to write — the immunity IS the law. `stateHash` does not
mix `featherT` (the `starT`/`smallT` precedent: timed effects are
presentation; only item PRESENCE is hashed), and the certified stream
stands — the autopilot never rolls the feather slot. The renderer owes the
SNES-white plume sprite (named palette roles, outline rim like every
sibling), the HUD slot icon, a rising pickup arpeggio topping out below the
star's highest voice, a spring chirp at launch and the pop's soft thud at
landing (`featherland` event), and the hop family's sine arc at
`CFG.featherH` for player and rivals — a pure function of `featherT`, so a
replayed attract demo leaps identically. `kartcheck` pins every law on
staged geometry (the window opens and announces, the peel and the shell
pass underneath, the star club fires on the control and cannot reach the
leap, the window expires and lands, both spend gates, the seven-slot
cycle); the banana loop's feather skip off by hand turns the peel leg red
(prove-red).

## The triple shells (#11165 item 1)

The 1992 cart hands the back of the grid a volley of three green shells;
ours now does too — the roster bullet's gap, appended to the back tables
under the append law: places 5-8 grew from seven entries to eight, so the
first seven rolls stayed the proven cycle. Only MARIO's certified stream
rolled past the prefix (one volley — re-pinned 953a9103 -> 363a27f7);
DONUT and GHOST kept their pins byte-identical. One item, three charges:
each press fires the next green shell (the single shell's own speed, life
and wall law — the volley is the whole difference), the slot counts down
×3/×2/×1 in the HUD, and the item clears on the third. The autopilot
empties the hand at the pack by the green shell's rude-neighbour law.
`kartcheck` proves the volley: one shell per press, the item held between
shots, cleared on the third.

## The first-lap chip (#11184)

The place chip used to invert for the ENTIRE first lap: a lap banks only on
a crossing with the full checkpoint mask (the anti-shortcut law), so the
first kart over the line kept `lap: 0` with a small `s` — progress near
zero — while karts still on the start straight carried `s ≈ T.len - x` and
ranked ABOVE it. The chip (and the attract standings) contradicted the eye
at the start of every race. The fix is in the RANKING read, not the bank:
`checkpoints` sets a `crossed` flag on any forward crossing that does not
bank (and clears it on a bank or a back-up across the line), and
`progress()` ranks a crossed-but-unbanked kart as a `lap + 1` fraction —
ordering only. The anti-shortcut law is untouched: an unmasked crossing
still never banks a lap, so a shortcut still cannot win. The fix is
continuous at the bank (the lap+1 fraction becomes the real lap), which
keeps `aheadKart`'s red-shell lock and the CPU's pursuit logic reading the
same order the chip shows. `kartcheck` pins both halves: the crosser ranks
first through the un-banked window, and the infield-cut probe above still
banks nothing.

## The driver's seat (#11384)

The 1992 cart's eight-driver roster ships behind a select screen between
course and race: MARIO, LUIGI, YOSHI, PEACH, BOWSER, DK JR., KOOPA, TOAD
(grid order — DAISY is off the roster, she is not on the cart's eight; her
sprite palette stays in the bank, unused). Each driver is a WEIGHT CLASS:
`topMul` scales the ROAD cap only, `accMul` scales the engine accel — the
grass/kerb caps stay absolute (the road's fault, not the engine's, the CCS
law), and the CPU brake scales with topMul too (`cpuInput`'s vmax), so a
heavy CPU carries its class speed instead of braking it away. Fear (bravery)
stays `skill`'s alone — the pack was tuned with skill, and the retune that
keeps the certified wins is part of this ship (LUIGI 0.93, BOWSER 0.895 — a
coordinate-descent search over the six win races; `kartcheck` re-proves
all of them, plus the slack wins).

MARIO at 1.0/1.0 is the shipped baseline — the default player's physics
never moved; the certified streams re-pinned once because the default grid's
RIVALS changed (Daisy out, Luigi in), not because the player moved. The
player keeps the event contract `who === 'PLAYER'` (the renderer's SFX and
the check counters read it); the driver rides on `color` + stats.

The seat's actuator laws mirror the course select: ←/→ (or 1-8) move the
gold frame, any other key races the highlighted driver, Y races AND watches,
a phone tap on a card races THAT driver. The card face IS the driver: the
kart sprite in its road colours (ONE palette table — `DRIVER_COLORS`,
art.js — paints both the bank and the card) over two stat bars: TOP (the
road cap the class rides) and ACC (the engine it brings), normalized over
the roster's own span.

The engine voice reads the class too (#11411): every `DRIVERS` row carries
a `voice` column — the engine note's base (BOWSER lugs at 43 Hz, TOAD
revs at 50, MARIO's 46 is the shipped baseline) — and the cabinet's
continuous sawtooth reads the player kart's `voice` (it rides the
makeGame spread), so the heavies sound deeper and the lightweights higher.
ONE table, two readers: the note and the stat bars both read `DRIVERS` —
no parallel voice bank to drift from the stats (the DRIVER_COLORS
single-table law). The spool recipe is untouched — 5-tick sawtooth,
`v * 7.5` Hz, 0.03 under the event tones — #7027's source pin re-pinned
to the new base, not re-rolled; `stateHash` never mixed the column, so
the certified streams stay byte-identical.

### The field of eight (stage 2)

The player rides row 7 — LAST, the whole race is the overtake — and the
grid fields the WHOLE rest of the roster, rows 0-6 in order. Grid geometry
is a law, not a vibe: rows `CFG.gridSp` = 60 px apart by ARC LENGTH (the
old segment-count approximation mis-landed rows wherever segments ran
uneven — it dodged MARIO's slick column by accident), alternating columns
at lat ±85. The footprint is audited from the real `makeGame` positions on
all three circuits by `kartcheck`: no row within 48 px of a slick (the
slick law kills a v>1 kart inside 36), within 66 px of a box (a free item
at GO), inside a dash panel band ±10 (a free boost at GO — the rocket
law's spirit, #7018), or BEHIND a slick in its narrow column (it crosses
the stain at launch and spins at GO). Prove-red: the old 118 px spacing
lands rows on the DONUT panel (4323-4433), the GHOST panel (4129-4239)
and behind the MARIO slick column (4717) — and the autopilot loses MARIO
from P6. The chase projection itself cannot show a grid on a curve (a kart
projects below the frame inside ~234 px and |l| up to 366 px throws the
front rows off the sides — at GO the field was literally invisible), so
the count phase wears a frontal **grid tableau** (#11384 stage 2, the
1992 cart's own answer): an orthographic card, two staggered columns,
eight karts by row, faded out over the first 45 race ticks as the field
launches into the projection view — draw-only, no sim state, no stream
touched. The eight-row end card runs at 8 px pitch (96..152) with GHOST
and the tap prompt dropped to 162/172 — the old five-row geometry walked
the last row straight into them.

`ITEM_TABLES` grows 6-8 and never touches 1-5 — the proven cycles stand
(the append law's spirit: a re-pinned stream, not a re-rolled one). The
back tier climbs: the arsenal (redshell/star/lightning/feather) runs 4/7
at 5th and 6th, 5/7 at 7th, 6/7 at 8th; mushroom leads EVERY cycle; no
banana, ever, in the back. LIGHTNING rides only 5th (the proven table)
and the very back: the first design put it in every back-tier table and
the MARIO GP went RED under the weapon storm (the shrink-storm at triple
the certified era's frequency — `kartcheck`'s win gate caught it, the
same gate that caught #197). The measured design wins all six races
(three GPs, with and without boxes). The knock-on: the planner had been
eating every oil stain on MARIO (a solo run spun a dozen times) and
eight-deep traffic left no margin to absorb it — it now steps around
stains the way it steps around peels, and MARIO slack flipped from lose
to win. The CC-ladder run carries the centerline law for the same
reason: row 7 sits on a curve, and without the steer the FASTER class
digs into the kerb first — the surface cap, not the engine, reads slower.

## Time Trial (#11430)

The 1992 cart's second mode is NOT a second engine — it is the same
machine with the rivals REMOVED. `makeGame(cc, course, driver, solo)`
grows an optional fourth argument: `solo` fields ONE kart (the player,
row 0 — pole, because there is no one to overtake), NO item boxes (the
cart's Time Trial fields none, so the HUD's item slot stays a bare
frame — a "?" would promise a pickup that can never come), and the
hazards stay (gophers, slicks — the course is the course). Every law
below `makeGame` (checkpoints, the lap bank, the finish, the events) is
the GP's own, and the default stream (`solo = false`) is byte-identical
to the pre-#11430 field — the sim law holds without a second code path.

The renderer carries the mode: `st.mode` ('gp' | 'tt'), picked on the
course select by the mode strip (two tabs above the cards; ↑/↓ or M on
the keyboard, a tap on the tab on the phone — the flip is a PICK, so it
sits above the any-key-walks-on law and never races anything).
`resetTo('race')` passes `solo` into the sim; the ghost stays GP-only
(it is the certified GP line — a TT run rides against the clock and the
board, not a phantom).

Records follow the #11165 classTimes law exactly: a 50cc run is not a
150cc run, so the board is per ENGINE CLASS and per course. One key,
`arcade.kart.ttRecords`, shaped `{ [cc]: { [courseName]: [ticks] } }`,
top five per column, banked on the live `end` event (which fires exactly
once per run — `step()` sets `g.end` and returns early after). The end
card's TT branch is the cart's board, not a standings table: finish time
and course over the top five, gold leader, the fresh run's row flagged
NEW! and blinking white/orange, "OUT OF THE TOP FIVE" when the run stays
off the board. Draw-only; the sim still freezes at `g.end`.

The HUD drops the place chip in TT (there is no place to read — the lap
panel and speed bar own the corner). Attract and menu backdrops keep the
shipped GP demo. Test hooks: `__kartTest.mode()/setMode()`, `ttBoard()`,
`ttNew()`; `resetSim` respects the mode.

## The castle's stage 2 (#11411): zippers + Thwomps

Bowser Castle 1's mechanic-heavy signatures, first half: **ZIPPERS** — the
rim's boost strips, the dash panels' hotter cousins. A ROLLING kart inside a
strip (arc window + a 25 px lateral half-width) fires `CFG.zipBoost` (75) —
stronger than the panel's 55, the panel's own gate (a big boost is never
overwritten), a parked kart untouched. An interpretation, documented: the
strip's pull IS its boost — the original's wall-magnetism is the forward
fire, our own; the ramp's air law shipped with stage 3, below. **THWOMPS** — the
keep's hammering stone: a block that hangs over the track on its own clock
(`thwompCycle`, a PURE function of `g.tick + phase` — the renderer reads the
same export, so a replayed attract demo slams identically) and slams: hover,
drop in 14 ticks, rest. The tick it lands, a ROLLING kart within `thwompR`
(40) is crushed into a spin — the slick's own law (the star aura, the leap
and the spin ride past, a parked kart is untouched). The hammer IS the
mechanic: the block never drags. The landing thud is the castle's own voice
(an ambient event — the block slams whether or not a kart is under it, the
dash precedent carries no who-gate).

Placement rides OFF the certified line's envelope — the burrows' own recipe
(the WIN gate's race measures both proven paces threading every one at
radius + margin: the zippers at 92 px, the Thwomps at 76 px), so the pinned
streams stand byte-identical (`38fc8e28` unmoved): the human line rides the
rim, the proven paces never touch one. The ramp's launch-and-gap law shipped
with stage 3, below.

## The castle's stage 3 (#11411): the ramp and its air law

Bowser Castle 1's launch wedge, the stage-2 comment's deferred half. **THE
LAW** (sim's `rampZones`, beside the zippers' call): a ROLLING kart at
`CFG.rampLaunchV` (5) or faster, over the wedge's arc window (`s0`-`s1`) +
lateral half-width (`CFG.rampHalf` 90), leaves the ground on the hop
family's sine arc — `airT` counts down from `CFG.rampDur` (28) at
`CFG.rampH` (16), the renderer's own Z law. While the arc lives the kart
is AIRBORNE: slicks, burrows, shells and peels pass underneath (the
feather's law, #11165) while rival karts still collide — the jump is short
and low, a documented interpretation, not the feather's gift. `rampCd`
(90) is set at launch and outlasts the arc, so a slow landing inside the
window is not re-launched (the slickCd's own law); the landing announces
itself with the pop's own `'land'` event (#7087), the launch with a rising
sweep under the lip. Nothing cuts the arc short — no ordnance, bump or peel
can touch an airborne kart, so there is no spin-cancels law to write.
**THE WEDGE** (track's `rampDefs`, one entry: `f` 0.78, `lat` 0, `half` 70
— the west run's wide band, s 3543-3683): mid-road, so a human line
through it launches; kartcheck audits it asphalt, clear of the launch zone
and the grid footprint, inside the road, and clear of every slick and
Thwomp by ARC distance (the spin hazards the arc passes over; boxes and
dash panels ride the zone freely — the feather's law lets a leaping kart
take one). **THE PINS STAND**: `airT`/`rampCd` are additive — no motion
code reads `airT` and `stateHash` does not mix it — so `38fc8e28` stands
byte-identical with the wedge ON the racing line, audited per scenario:
launch at speed, arc from `rampDur`, land event, no spin airborne, slow
kart untouched, hash unmoved by a planted arc. Prove-red: `rampLaunchV` to
99 turns the launch laws red, restore turns them green. One projection
law worth knowing while watching it: the ground fan cuts off ~143 px ahead
of the kart, so the wedge reads on the approach and slides under the
cutoff at the launch gate — the same way every road feature leaves the
frame; the arc, the sweep and the landing dust carry the moment past it.

## The cloud banks (#12566)

The sky's clouds were a binary sine-interference mask in ONE flat tone —
torn-paper cutouts with no volume, the one place ART.md bar 3 ("skies have
gradients") still showed at a glance. `buildSky` now raises three puffy
banks of round lobes (deterministic LCG, wrap-aware across the 256 seam so
the scroll never shows a join) onto a 3-level shade mask: 1 = lit crown,
2 = body, 3 = shaded belly; per column the top 3 px of every covered run
take the crown and the bottom 3 the belly — the SNES volume idiom. The
renderer samples the ramp (`cloudHi` / `cloud` / `cloudLo`, derived per
course from that course's own `sky.cloud` through the new `shadeHex`), so
Ghost Valley's moonlit haze and Bowser Castle's ember clouds keep their
own tone. Render-only: the sim never sees the sky and the pinned stream
stays byte-identical.

## The course gold (#13249, scout round 2)

The 1992 cart's courses carry COINS — the manual's own economy: "Each coin
you pick up (up to 10) makes your cart go faster… if you don't have any
coins and an enemy hits you, you will spin out", with the cost table
(item attack 4, Lakitu tow 2, collision 1). Ours had none: the roads were
inert of gold. The economy ships in four laws:

- **The pickup** (`sim.js coins()`): a ROLLING kart (the v gate, the
  slicks' own law) that rolls within `coinR` pockets it — purse, the taken
  flag, the `coin` event. ONE-time per race (the cart's coins do not
  respawn). The gold is a gift, not a hazard: no star/leap exclusion.
- **The cap** (`drive`'s baseTop): each coin rides the ROAD cap only
  (`coinTop` per coin, `coinCap` ceiling) — the grass/kerb caps stay
  absolute (the CCS law untouched). The purse is NOT in `stateHash` (the
  balloons' additive law), but it moves `v` through the cap, so the
  streams move with it — which is why the calibration below exists.
- **The costs** (the manual's table): an ITEM hit spends four
  (`coinItemCost` — slicks and Thwomps are furniture, not items, and the
  star's club is a weapon); a racer bump spends one apiece, once per
  `coinBumpCd` (a long rub is one contact, not a drain). The star pays
  nothing (invincible). The arena fields no coins — balloons are the
  battle's health — and TIME TRIAL fields none (the wiki's own law). The
  shield half rides the same window behind the bounce gate (#13420): a
  zero-purse kart spins out only when the contact is a true head-on bounce
  (`coinBumpSpinV`) — see "The purse's shield half" below.
- **The grid starts EMPTY**: the manual's law is "collect as many as you
  can". The rank-based starting purse this build first drafted sourced
  nowhere in the manual and was dropped before it shipped.

**The calibration is the engine note.** The first draft rode the cart's
legend (+1 km/h per coin) at +5.4% at the cap — and flipped the certified
field: every course's win went knife-edge (the purse alone moved MARIO to
P4; the pickups alone to P2). The grid search over `coinTop` × bump-cooldown
found the manual's own adjective: "the effect on your speed is not very
noticeable". At `coinTop 0.01` (+2 km/h at the cap of ten) ALL EIGHT
certified streams — four courses × GP and zero-box slack — win unchanged,
no pin re-cut. The gold is a real law at the original's own magnitude, and
the proven paces still thread every course.

**The placement is the second note.** The coins ride the certified line's
MEASURED lateral envelope (per course, off the autopilot run — the
hazard-audit recipe turned around: the purse is the racing line's reward,
not the centerline's, and the CPU's center-hug leaves them for the driver
who carries a line). `kartcheck` audits every coin: on asphalt, clear of
the slick columns, the box rows, the grid footprint, the Thwomps, the zip
strips (the zip's own grab law mirrored) and the ramp band — ten on MARIO,
nine each on the other three, the count varying per course.

**The surface**: a gold disc sprite in the outline family (the box's item-
sprite idiom), bobbing on the road like the boxes' idle weight-shift; the
HUD carries the purse between the speed and the bar — a disc and the count,
GP/MATCH only (never the compact half-view band, never TT's bare frame);
the pickup blips a short high square (PLAYER-only, the mix's own law).
Render-only chrome over the sim's state — the pinned determinism laws
stand.

## The coin item (#13434)

The manual's twelve-item table's own dispenser, the purse's other half:
the COIN item — "adds 2 coins to your total", the manual's figure, GP/MATCH
only. It joins EVERY place's cycle as its LAST entry under the append
law's spirit — the first rolls of every proven cycle stay put, and the
pinned 7-roll cycle audits never moved (the coin is the ninth roll of the
back tables, the fifth of the front). The spend is a GIFT, not a weapon:
`spendItem` adds 2 to the purse (the total grows past the road cap like
course gold does — `coinTop`/`coinCap` still meter the speed bonus), the
slot clears in one press, and CPUs and the autopilot spend it the instant
it lands (the mushroom's rude-neighbour law — no aim, no wait; a held coin
would only clog the slot). The arena's table filter (`boxes()`) never
hands it out: the battle fields no gold, the purse law's own spirit
(#13249). The chrome: the slot draws the course-gold disc, the pickup
arpeggio grows a coin entry under the star's top voice, and the spend
chimes a two-note gold double of the course blip (PLAYER-only, the mix's
own law). `kartcheck` proves the dispenser: +2 and a clear on the spend,
the instant spend on both brains, the road rolls it at the coin index and
the arena never does (the filtered cycle keeps its shape — the filter, not
a re-roll), and the icon/chime source-pinned.

## Gates

- `npm run kartcheck` (~4 s, Node): circuit audit, the proven autopilot win
  (and a no-item-boxes slack win), pack pace, a crude-driver human thumb,
  the rules block (#7018 rocket, spin/banana/boost, the mini-turbo section
  above, the hop section, the red shell, starman and lightning sections),
  the driver's seat (#11384 — the roster of eight, the weight-class bounds
  and extremes, the grid laws (eight karts, row 7, place 8, the full
  rival roster), the footprint audit on all three circuits (slick/box/
  panel/crossing margins, prove-red at the old 118 px spacing), the
  back-of-grid stage bracketing places 5-8 (the proven cycle re-pinned
  and the back tier's climb, density never inverting), each class's
  staged feel, the baseTop/acc/cpuInput laws, the CC ladder's
  centerline law, and the seat's chrome + flow pins), art palette
  pins, determinism. `--mutate` must go red.
- The renderer half (spark ramp + chirp recipe) is pinned by regex on
  `index.jsx` — the headless sim cannot hear or see.
- Browser: `npm run dev`, then drive it — drift into a corner, watch pale →
  orange → blue, release on the straight for the boost.

## Honest gaps

- ~~Mini-turbo hop: the original pops the kart on release~~ **CLOSED by
  #7087** — the sim hop state ships: any drift release pops the kart on a
  deterministic arc (see "The release pop" above).
- Sparks are render-only FX — they never touch the sim, so attract replays
  and `stateHash` stay byte-identical regardless of charge.
  **DISCLAIMER** — a decided design, not a gap: render-only FX is the law
  that keeps the stream honest (the hop follows the same law, #7087).
- ~~The results card mutates under the player~~ **CLOSED by #11153** (scout
  round 1) — the attract demo's loop reset also fired on the end screen, so
  four seconds after the flag "YOU WIN! / 1ST PLACE" became a fresh race's
  standings ("5TH PLACE", a TIME counting up) with a new countdown racing
  behind the card, and the keyboard needed 21 presses to leave the TAP OR
  ANY KEY the card itself promised (the phone tap leaves in one). The reset
  is attract-only now; one fresh keypress leaves; `kartplay` pins both legs.
- **The item roster** (scout round 1, #11153): the RED SHELL (the signature
  homing pursuit weapon) **shipped by #11170**, the STARMAN (invincibility;
  contact spins rivals; running off-course cancels it) **shipped by #11179**,
  the LIGHTNING (shrinks and slows the whole field) **shipped by #11165 item
  1**, the FEATHER (the leap over peels, shells and rivals) **shipped by
  #11165 item 1** and the TRIPLE GREEN SHELLS (the three-shell volley the
  back of the grid fires at the pack; one per press, the slot counts down)
  **shipped by #11165 item 1** — see "The red shell", "The starman", "The
  lightning", "The feather" and "The triple shells" above. What the 1992
  cart still hands out that ours does not: ~~fake item boxes~~ **RETIRED
  by scout round 2 research (#13249)** — the fake item box debuted in MK64;
  the 1992 cart has none, so the claim was never a gap. What the manual's
  twelve-item table still hands out that ours does not: ~~the COIN item
  itself ("adds 2 coins to your total", GP/MATCH only — the gold economy's
  own dispenser)~~ **SHIPPED by #13434** (see "The coin item" above), the
  character weapons (Bowser's bouncing Fireball,
  Yoshi's egg, Peach/Toad's Poison Mushroom) and Boo's item theft.
- ~~**No engine classes**~~ **CLOSED by #11165 item 2** (scout round 1):
  50cc / 100cc / 150cc ship — the attract screen picks the class (←/→ or
  1/2/3; the phone keeps the default 100cc, no touch selector), the class
  scales the player's top speed and acceleration, the CPU rivals and the
  phantom autopilot pace with it, and each class keeps its OWN best-lap /
  top-3 board (the pre-class boards migrate into the 100cc column). 100cc
  is the shipped default, so the pinned `kartcheck` stream is unchanged.
- **One circuit against twenty** (scout round 1) — **partially closed by
  #11343, then #11165 item 3, then #11411 stage 1**: the original is four
  cups of five courses (Mario Circuit, Donut Plains, Ghost Valley, Bowser
  Castle, Choco Island, Koopa Beach, Vanilla Lake, Rainbow Road). Ours now
  carries FOUR — MARIO CIRCUIT, DONUT PLAINS 1 (the Mushroom Cup's second
  round: the long straight, one sweeping right-hander, the river crossed on
  two bridges, brighter plains and a white fence), GHOST VALLEY 1 (the third
  round, per the cart's own order — snesmaps.com; Mario Wiki: "an old bridge
  surrounded by Boos": a winding night loop, dark blue-purple ground, a
  dark-wood bridge railing, a swamp band crossed on two bridges) and BOWSER
  CASTLE 1 stage 1 (#11411: the track rides — a hand-carved centerline under
  a night-castle palette and fire-glow sky, the lava moat crossed on two
  bridges, a colonnade of stone pillars on the banks, an E-Phrygian bed;
  its zippers and Thwomps shipped with stage 2, the ramp and its air law with stage 3) — behind a
  course-select screen (arrows/1/2/3/4, or a phone tap on a card; the cards
  shrink to fit the 256px portrait cabinet, and the four-card plate wraps
  "BOWSER CASTLE 1" to two lines by measure). The same autopilot wins all
  four circuits and `kartcheck` audits all four by the same laws; the
  streams re-pinned twice — once with the driver's seat (#11384 stage 1 —
  the default grid's rivals changed, Daisy out / Luigi in) and once with
  the field of eight (#11384 stage 2 — seven rivals instead of four, the
  planner learned to steer around oil stains, and the back-tier item
  tables changed): MARIO `363a27f7` (win 1:04.87, zero-box slack
  1:04.42), DONUT `ace0d5af` (win 1:05.82, slack 1:05.10), Ghost
  Valley `28f29647` (win 0:57.92 — slack with zero item boxes 0:57.35),
  and Bowser Castle `38fc8e28` (win 0:47.77 — slack with zero item boxes
  0:47.72; the shelf's shortest course at 4632px, so its race-length floor
  scales down with it).
   The triple shells (#11165 item 1) moved MARIO's pin once more — the
   append law at work: only that stream rolled past the proven prefix (one
   volley, 953a9103 -> 363a27f7); DONUT and GHOST kept their pins
   byte-identical.
  The stain-steering planner is FASTER than the certified line it
  replaced (MARIO 1:08.73 → 1:04.87) — dodging the oil is worth about
  four seconds a race. Ghost
  Valley is a flat-out course (every corner
  inside the min-radius-200 law), so its slicks ride the MEASURED
  CPU-vs-player line bands — two on the conservative centerline hug, two
  off both lines as threats to the wide human line. Bowser Castle follows
  the same recipe: its four slicks sit against the freshly measured player
  and CPU lat bands (the first draft's on-line slicks trapped the
  autopilot — proven paces must thread every stain). What still waits: the
  cup ladder's remaining courses (Bowser Castle 1 is complete: its zippers and Thwomps
  shipped with stage 2 of #11411, the ramp and its air law with stage 3), Ghost Valley's fog and Boo
  sprites,
  ~~per-course sky and tunes~~ **CLOSED by #11411** (the sky palettes and
  each course's own bed — see "No course music" below), and Rainbow Road.
- ~~**Five racers and no driver choice**~~ **CLOSED by #11384 (both
  stages)**: the cart's eight drivers ship behind a select screen with
  weight-class stats, and the FIELD fields all eight racers — the player
  starts LAST (row 7), the rivals row 0-6 in roster order, the grid rows
  60 px apart by arc length with the footprint audited clear of every
  slick, box and dash panel on all three circuits, and the item tables
  extend to places 6-8 (the back tier climbs; lightning rides only the
  proven 5th and the very back — see "The driver's seat" above). DAISY
  stays off the roster (not on the 1992 cart's eight; her palette stays
  in the bank, unused).
- ~~**GP only**~~ **PARTLY CLOSED by #11430**: TIME TRIAL ships — the solo
  field (rivals removed, no item boxes, hazards kept), per-class per-course
  top-five records with the fresh run flagged on the end-card board (see
  "Time Trial" above). **MATCH RACE ships by #11411** (slice 1): the third
  mode tab puts a second human in seat `karts[1]` ("PLAYER 2", first roster
  driver that is not P1's pick, grid row 6) on the SAME keyboard — P2 pins
  I gas / K brake / J+L steer / U drift / O item, taught on the countdown.
  The renderer runs ONE pipeline twice (`renderView` swaps W, the raster
  buffer pair, the chase camera and the seat kart per half), so each view
  gets its own chase, lap panel and compact bottom band; the seam is a hard
   divider. ~~Slice-1 gaps, on purpose: the screen-space fx layer (sparks,
   launch flash, confetti) belongs to the PLAYER's events and paints in the
   LEFT view only — P2 keeps the sprite-attached feedback (charge flames,
   boost jets, star aura)~~ **CLOSED by #13429**: the fx layer is per-seat —
   each view paints its OWN pool (drift sparks, dust, skids, launch flash,
   lightning crack, finish confetti), born in that seat's view-local x and
   driven by that seat's kart and its own events (the sim names the second
   human 'PLAYER 2' exactly so the gates split by seat). ~~The end card reads
   P1's place, so a P2-first finish scores P1 "lose"~~ **CLOSED by #13429**:
   the card reads the human who actually crossed — "PLAYER 2 WINS!" when P2
   takes the flag, the chip's own ordinal law for the suffix ("2ND", never
   "2TH"), and the finish sting (fanfare + confetti + kick) rides the winning
   seat. P2's item-slot spring stays P1-keyed (the slot is seat 1's HUD
   chrome — a later slice). ~~BATTLE mode (balloons) still waits~~ **CLOSED
   by #11613, verified live in #13434**: the balloon battle is the fourth
   mode and rides (three balloons each, every hit pops one, zero is OUT,
   last kart standing wins — end law + card pinned in `kartcheck`). The DEV
   hook now seats it too (`__kartTest.setMode('battle')`, #13434) — before
   that the harness could never reach the mode, which is why it read as the
   "unplayed half".
- **The circuit is inert asphalt** (scout round 1): the original's courses
  carry hazards — ~~oil slicks that spin you out~~ **CLOSED by #11165 item
  6** (four stains ride MARIO CIRCUIT — see "The oil slicks" above), ~~gophers
  that ride your kart until you shake them off with L/R~~ **CLOSED by #11411**
  (three burrows ride MARIO CIRCUIT — see "The gophers" above). The scout's
  "inert asphalt" is answered: stains AND burrows.
- ~~**The results card shows only you**~~ **CLOSED by #11165 item 7**: the
  flag now falls on a standings table of the whole field — every kart's place
  at the moment you crossed (finished karts show their time, the rest ride on
  progress), gold for the leader, your row in white (the COMET DRIFT #10157
  family). Draw-only; the sim still freezes at `g.end`, pinned streams
  byte-identical.
- ~~**No course music**~~ **CLOSED by #11165 item 8**: the race now carries an
  original F-major course bed (`MUSIC.mkcourse` — the header law keeps the
  SNES cart's own tunes out; I–V–vi–IV pump over a root/fifth bass with a dry
  kick-snare drive). It drops at GO (the CometDriftHD seam), glides with kart
  speed via the `setMusicStep` race seam (grass drags it, a mushroom screams
  it), and the checkered flag stops it — win, loss, or unmount (#2336: the bed
  belongs to the run). ~~Per-course tunes wait on the cup ladder~~ **CLOSED by
  #11411**: every course carries its OWN bed now — `track.js` gives each course
  a `bed` name and a resting `bedStep`, and GO drops the SELECTED course's bed
  (`mkcourse` F-major I–V–vi–IV at 0.105 for MARIO CIRCUIT, `mkdonut` C-major
  I–V–vi–I bounce at 0.112 for DONUT PLAINS, `mkghost` D-minor i–VII–VI–V
  descent with a harmonic-minor C# lift at 0.122 for GHOST VALLEY, `mkbowser`
  E-Phrygian pedal — the lead walks down E-D-C-B (i-VII-VI-v) and the
  Phrygian second's half-step bites over the held E, at 0.118 for BOWSER
  CASTLE — all four original, all four under the header law). The race seam
  glides around each
  bed's own resting step, so the tempo families stay distinct while grass and
  mushroom still drag and scream them alike.
- ~~**The purse's shield half**~~ **CLOSED by #13420** (scout round 2,
  #13249): the manual's "if you don't have any coins and an enemy hits you,
  you will spin out" — the zero-coin bump spin — **rides the sim behind a
  bounce gate** (`coinBumpSpinV`). The scout's measurement stood: with our
  eight-kart pack the empty-purse spins cascaded (the rubs never stop, and
  every course's certified win flipped), because our contacts are continuous
  rubs and the original's were bounces. The revival is the gate the scout
  named, calibrated by grid search: the hardest contact the certified field
  measures rides below 11 (one at 10.5 flips MARIO's knife-edge win), so the
  line sits at 12 — only a true head-on bounce spins an empty purse; the
  pack's welds and rear-end taps stay below it. The cascade stays dead on
  three legs: a spun kart decelerates to a crawl (the pair's next contact is
  soft, the gate shut), `spin()`'s own guard holds the line, and the
  `coinBumpCd` window cools each enemy. The star pays nothing and is never
  spun (the club law's spirit); a full purse pays the spend, not the spin.
  Its own certification rides `kartcheck` — the law fires on a forced
  head-on duel, the pack's band never trips it (PROVE-RED: lower the gate
  and the rub spins), a full purse and a star are exempt, and the
  every-purse-empty cascade stays bounded over a full race; the six win
  proofs above are the certification that the law rides without touching the
  proven paces.
- **The overhead course map** (scout round 2, #13249): the 1992 cart's race
  HUD carries the course's own overhead map — the layout and the field's
  positions at a glance. Ours has none (the play-scout's race shot records
  the empty corner). HUD chrome, player-visible, waits on its own pass.
