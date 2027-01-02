# ARMOR OPTIONAL

## Look page (ART.md Rule 1, #7548 — codified with the look slice, #7572)

- **What the player should remember seeing:** a lone steel knight — SIR ORRIC —
  on a moonlit rampart, a blue sash streaming off his waist, and the plates
  coming off him hit by hit — until the sash turns the red of his tunic.
- **Technique:** cabinet-scale pixel canvas, but the hero is not a sprite
  sheet: ink-outlined capsule limbs and shaped plate over a joint rig, nine
  clips crossfaded — every stride is drawn, not copied.
- **Palette and light:** night, with a job. The moon is the cold source and
  sets the ground: moon-grey rampart stone under an indigo sky band (navy is
  sky, never ground) — and it sets the knight too: a moon-bright rim rides
  the helm's crown and the breastplate's top curve, one pixel inside the ink,
  so pale steel never collapses into one value family with the stone behind
  him (#13224). The warm source is the torch — the only weapon — so its
  gold flame reads as "the thing that hurts", and the armour economy (pale
  steel vs bare skin) stays legible against the cold ground. The knight's own
  torch pools the walkway warm around him on the rampart as it does in the
  crypt: the hero is the most-lit actor on the wall.
- **The one thing with real care:** the sash. A verlet ribbon, forked at the
  tip, trailing through run and leap, settling into a sub-3px sway band at
  rest, and swapping blue (plates on) to red (plates gone): the health bar as
  cloth. It reads at cabinet scale: a wider root than the waist, a lit core
  along the band, and a fork heavy enough to split at a glance (#13224).
- **The bound (slice 11):** cold steel — bluer and darker than the needle's
  grey, an arrowhead in the air with the spring legs trailing, a wedge sunk
  into its authored band on the coil. The coil shivers and the eye slit
  GLARES in its last beats (the telegraph is the whole design); the landing
  beat is a squash with the eye DIMMED, because the landing beat is the
  torch's window. The eye keeps the cast's threat red — family language; the
  silhouette and the shell carry the species.
- **The shrike (slice 17):** dark iron — darker and bluer than the bound's
  cold steel, the sky kind sits farther from the moon; a hooded wedge with a
  bright beak leading the wheel, angular ink wings swept back from the
  shoulder, and a two-segment wake trailing on a slow sine (cloth that
  obeys, drawn behind the body). The wing beat is two frames riding the
  act's quickened march — the sky keeps pace with the rampart even while its
  altitude keeps its own clock. The eye is the cast's threat red, lit through
  the wheel: family language, but the silhouette is the only one that hangs.
- **The husk (slice 18):** the second colossus, and the only one that is
  EMPTY — the keeper's family (the same masonry bulk, the same threat-red
  slit) but colder, darker and set farther from the moon, because there is
  nothing home: an open hollow of ink where the chest should be, sleeves
  that end in empty cuffs, and a helm slit that stays DARK at pace —
  nothing to light — GLARING the cast's threat red only through windup and
  charge, when the suit is moving. It is the one silhouette in the cast
  that LOWERS ITS HEAD: the charge runs head-down with the pauldrons
  dropped, trailing low dust, and the wall beat hangs lower still. When it
  goes down there is no fire to pay — iron on iron, one last time.
- **The niches (slice 19):** three sealed steles set into the wall face above
  the platforms — darker mortar panels with a seam frame and a hairline
  crack, a glint every 130 ticks (the bells' own rhythm, dimmer). Broken,
  they are the only thing on the rampart that gives light back cold: an ink
  interior, a chipped sill, two shard sparks and rubble at the foot — and
  they NEVER warm and never refill. The torch flame stays the only warm light
  on the wall; the secret's whole palette is the night's own.
- **The race heraldry (slice 21):** the race's opponents each carry their own
  bundle through the knight's skin hook — THE RIVAL in cool machine steel and
  a blue crest, still under the ghost's translucency; PLAYER TWO in green
  plates, tabard and crest at full opacity, so the pair reads at a glance even
  when both knights are armored. Sir Orric's own heraldry never moves: a race
  paints beside him, not over him.
- **The crypt under the rampart (slice 32):** the second arena (#8306 item 1)
  — the parity law picks the ground as well as the colossus: odd acts the
  Gate Keeper on the moonlit rampart yard, even acts the husk in the crypt
  under it. The night stops at the vault: earth and broken stone overhead,
  the one rib of the vault still whole (a stepped arc over the fight's middle
  ground, world-fixed), four swaying chains — one has lost a link — a thread
  of moon through the collapse's eye with motes drifting down through it, and
  vault water finding the floor. Below the walkway the rampart's masonry is
  sunken: the same section grid and shape language, one step warmer and
  darker, with a rubble foot, mineral damp, and the buried arches of the room
  the stone once held. The seal reads as what fell — a lintel slab down across
  the doorway, rubble at its foot, no crest: the crypt remembers none. The
  torch is the only warm light down here, so it says so — a pool under every
  flame, and the knight's own torch pools the walkway warm around him.
- **Must not look like:** CAPSULE CHAIN and CRATER HOP — the nearest shelf
  neighbours, small faceless figures adrift on a navy field. Ours is one named
  knight in profile, one saturated heraldic accent, cloth that obeys physics,
  and a torch flame as light source.
- **Ours:** the knight, the rampart, the keeper, the husk, the bound and the
  shrike are invented here; the bare state is a tunic-clad man, not a borrowed
  hero. The cast is named in the narrator's voice (#7753 item 5): **SIR ORRIC**
  the knight, **THE SENTRIES** the spikers' collective (the needle, the bound,
  the shrike), the keeper by his two forms (THE GATE KEEPER / THE EMBER WITHIN),
  and the empty suit that caps the even acts (THE HUSK, slice 18).
  The knight never names himself — his one cry, the strip's 'MY PLATES!', is
  first person, and the act banners already carried the sentries' name.

A Ghosts 'n Goblins (Capcom, 1985)-style platformer rebuilt in code at cabinet
scale — our own cast, our own rampart, our own lines (#7417, slices 1–10). The
signature cruelty is the whole design: **the armor IS the health bar.** One hit
strips the plates; the next hit kills. The torch arcs on a real parabola and
only ONE flies at a time. The stage is a fixed, authored sequence — never
rolled — and the attract demo is the planner's no-hit clear, which is the
winnability proof. Slice 2 adds the stage's item surface: **the warning bells
ring and drop the gifts** — the spread shot, the shield, brief invincibility —
and death reverts you to the plain torch. Slice 3 adds law 4: **the act starts
over, harder** — the march quickens per act and one authored ledge watch joins
each act, west to east, so the bell route is guarded act by act. Slice 4
unlocks the ramp: **past the sixth act the needles move** — the tiers the ×1.3
geometry could not prove get their ground watches re-authored per tier, and
the march's cap rises ×1.3 → ×1.5. Slice 5 caps every act with **the Gate
Keeper**: cross the gate and it SEALS behind you, and the colossus rises in
its own yard — five torch bites shatter the stone shell, **and it rises
again** as the ember within (seven bites, wider, faster) until the true clear.
Slice 6 raises the cap: **the rampart marches ×1.6 at act 11** — act 10 runs
×1.54 uncapped, and each new tier's ground watch is re-authored and re-proven
at its exact march, because no table survives a borrowed multiplier. Slice 7
raises it again: **the rampart marches ×1.66 at act 12** — and at that march
the phase chaos lands permissive: the authored needles thread as-is, proven at
the tier's exact march with the tightest living-spiker margin at 46 px. Slice
8 raises it once more: **the rampart marches ×1.72 at act 13** — and the chaos
lands permissive again: the SAME cap table threads the new march as-is (no new
table authored), and the zero-hit bar now spans thirteen acts. Slice 10 raises
it again: **the rampart marches ×1.78 at act 14** — act 13 runs ×1.72 uncapped,
and the SAME cap table threads the new march as-is for the third time: the
zero-hit bar spans fourteen acts, and the thread is measured down to its
eroded edge — a 0.04 px ground pass over ~51 px of air, the tightest approach
2.1 px past the ledge watch's band — so the next rise re-probes contact-aware
(the probe is on #7417). Slice 11 adds **the bound**: one authored leaper
joins the cast per act, west to east, coiling inside its literal band before
a pure-solution arc to the far end — and the landing beat is the torch's
window. The planner learned a second look too: **the measured audit** — a
jump that lands the knight on a platform is re-run on clones of the live
state, and the maneuver that measurably reaches the gate clean takes over
the one that measurably dies. The zero-hit bar holds at fourteen acts, and
the ×1.60 transfer death is repaired, not forbidden. Slice 12 raises the cap
once more: **the rampart marches ×1.84 at act 15** — act 14 runs ×1.78
uncapped (its eroded thread stays pinned), and the shared cap table does NOT
thread the new march (measured: the eroded S3 ground pass meets the ledge
watch's corridor — one hit at tick 304, x≈432-436 across the probe seeds), so
the tier got its OWN authoring per the slice-4 law: S2's east end reaches
+4 px. The new table threads ×1.84's exact march contact-aware — minDy 33.8
at the gate leaper's window, the audit never trips (a clean C0 thread) — and
rides every march downward as-is (×1.60-×1.78 measured, audit OFF at ×1.60):
the permissive streak continues, and the eroded ×1.78 thread is repairable —
the resolver keeps the split because [11]'s marches stay pinned at their own
authored geometry. Slice 13 raises the cap once more: **the rampart marches
×1.90 at act 16** — act 15 runs ×1.84 uncapped (its eroded thread stays
pinned), and the ×1.84 table does NOT thread the new march either (measured:
S3's ground needle grazes the thread — one hit at tick 326, minDy 0.16,
identical across all seven probe seeds), so the tier gets its OWN authoring
again per the slice-4 law: S2's east end reaches +4 px once more (434 → 438).
The new table threads ×1.90's exact march contact-aware — minDy 33.8 at the
gate leaper's crouch, the audit never trips — and rides every march downward
as-is (×1.66-×1.84 measured; at ×1.60 the audit repairs the thread). The
streak is measured to END at ×1.96: the east ledge watch clips the knight at
tick 459 under [13], so the next rise authors [14]. Slice 14 lands it: **the
rampart marches ×1.96 at act 17** — act 16 runs ×1.90 uncapped (its thread
stays pinned), [13] does NOT thread the new march (the tick-459 clip, minDy
5.1, identical across all seven probe seeds), so the tier gets its OWN
authoring again: S4's east end reaches +4 px (664 → 668) — the first jump
that re-phases NO other watch. The new table threads ×1.96's exact march
contact-aware — minDy 33.8 at the gate leaper's crouch, the audit never
trips — and rides ×1.78-×1.90 downward as-is (×1.72/×1.66 the audit repairs;
×1.60 audit OFF dies exactly where [11] pinned its death). The streak is
measured to END at ×2.02: S3's ground needle clips the knight at tick 366
under [14], so the next rise authors [15]. Slice 15 lands it: **the rampart
marches ×2.02 from act 18** — act 17 keeps ×1.96 uncapped (its thread stays
pinned), [14] does NOT thread the new march (the tick-366 needle clip, minDy
10.5, identical across all seven probe seeds — the control never clears), and
NO single ground jump threads ×2.02 (120 candidates swept, best minDy 10.5).
The breakthrough is a TWO-jump pair (180 winning pairs measured): S2's AND
S5's east ends each reach +4 px (438 → 442, 744 → 748) — the slice-4 law's
exact increment on both ends. The new table threads ×2.02's exact march
contact-aware — minDy 33.8 at the gate leaper's crouch, the audit never trips
— and rides ×1.96 and ×1.78-×1.84 downward as-is. Slice 16 lands ×2.08:
**the rampart marches ×2.08 from act 19** — act 18 keeps ×2.02 uncapped (its
thread stays pinned), [15] does NOT thread the new march (the east ledge watch
catches the knight at tick 454, minDy 0.1, identical trace across all seven
seeds and both loops — the control never clears), and unlike ×2.02 the
one-jump story DOES exist here: 60 single seat-end patches swept, 13 thread,
469 of 1440 pairs. The winner is S4's east end +2 px (600-668 → 600-670) —
the smallest delta of the route-sharers, on the slice-4 law's end. [16]
threads ×2.08's exact march contact-aware (minDy 33.8 at the gate leaper's
crouch, clear at tick 1226, the audit never trips — 14/14 native on the
committed table) and rides ×2.02/×1.96 and ×1.78-×1.84 downward as-is. The
next honest step is ×2.14, UNPROVEN — and it carries a float tail (1 +
0.06·19 = 2.1399999999999997, not the literal 2.14): the next rise must
measure float-exactness first, then re-probe contact-aware and author its own
table. Slice 17 adds **the shrike** (#7753 item 2): the fourth kind, the SKY
kind — one authored shrike joins per act from act 2, west to east, band-locked
in the crown band the jump arc's apex rides through, so it threatens exactly
at jump apex and the walkway beneath stays safe ground. It wheels on a pure
cycle — no RNG anywhere — on its own clock that never scales with the march,
and only a jump-throw or a platform-throw can bite it: the kill is the climb.
The bar is re-calibrated to RUN 23000 — the same sixteen acts, measured: the
sky threads, or the bar goes red. Slice 18 adds **the husk** (#7753 item 3):
the second colossus, the parity law's even-act cap — cross the gate in an
even act and the EMPTY suit rises at the east end instead of the keeper. It
paces an authored beat, lowers its pauldrons and GLARES its slit through the
windup, and charges in a straight line at constant speed to the wall stop —
the whole fight is one dodge: the jump. Six torch bites, one form, no
shell/ember split; at three bites left the suit tightens — the telegraph and
the window both shrink, the charge kinematic never changes. It throws
NOTHING: bones stay empty through its fight. Slice 19 adds **the hidden
secrets** (#7753 item 4): three niches AUTHORED into the wall face above
the platforms, each offset from its bell so the bell route stays clean.
They live off the proven march path by pure geometry — a ground jump
apexes below their contact band, only a deliberate second jump from a
platform passes through it — and they pay shards only (+150, three pots'
worth): score, never a gift, never a rolled thing. The knight's body is
the hammer; the torch never touches; death cannot smash; the loop seals
them whole again. Slice 22 lands ×2.14 — the rise slice 16's note asked
for: **the rampart marches ×2.14 from act 21** (act 20 rides its FLOAT
TAIL — `1 + 0.06·19 = 2.1399999999999997`, BELOW the literal 2.14, so
`min()` returns the tail, not the rung: the first float tail the ladder
ever carried, and the probes prove the tail's exact march). Act 19 keeps
×2.08 uncapped (its ladder lands on 2.08 exactly; its thread stays
pinned), and [16] does NOT thread the new marches — the east ledge watch
catches the knight at tick 485, minDy 3.8, identical trace across all
seven probe seeds and BOTH marches. And for the first time in the ladder's
history the one-jump story dies outright: 60 single seat-end patches —
three zero-hit RESCUES on S4 (the audit commits an escape), zero clean C0
threads — so the sweep went to pairs: 1620 combinations screened audit-OFF,
80 clean C0 candidates, all 80 passing the full bar. The winner is slice
15's shape at slice 16's delta: S2's AND S5's east ends each reach +2 px
(352-442 → 352-444, 680-748 → 680-750) — the slice-4 law's end AND
direction on both patches, the smallest delta of the route-sharing three,
and the widest margin of its family. [17] threads the cap's marches
contact-aware — minDy 48.0, the audit never trips, a clean C0 by
construction — clear at tick 1152 on the tail / 1237 on the literal, and
rides ×2.08/×2.02/×1.96/×1.90/×1.84/×1.78 downward as-is (the ×1.96
margin erodes to 15.1 — eroded but PROVEN); the floor is ×1.66 (the ledge
watch catches at tick 298, the act does not clear). The next honest step
is ×2.20, UNPROVEN — loop 20's ladder lands on 2.2 exactly (no tail), so
that rise pins the literal, and must still re-probe contact-aware and
author its own table. Slice 23 lands ×2.20 — the rise that prescription
asked for: **the rampart marches ×2.20 from act 21** (act 20 keeps its
FLOAT TAIL — `loopMult(19) = min(tail, 2.2) = tail`: the march
stays byte-identical — and act 22 keeps ×2.20 too, the cap persisting
past the literal's first ride: `min(2.2, 2.26) = 2.2`). The rise
pins the LITERAL — `1 + 0.06·20` = 2.2 exactly, no tail. [17] does
NOT thread the new march — the east ledge watch catches the knight at tick
477 and the control clears with one hit — and the ladder's history turns
again: not one single patch threads (0 clean C0s of 60), and the pairs
screen returns 8 candidates, all the SAME route, whose stageMin 14.39 sits
0.39 px below the ≥15 floor at the shrike's wheel — so the sweep goes down
to triples: 1548 combinations screened, 242 clean C0s, 16 at ≥15, all one
family at minDy 48.00. The winner is slice 22's shape at slice 23's delta
with a third end: S2's, S4's AND S5's east ends each reach +2 px
(352-444 → 352-446, 670-672, 750-752) — the slice-4 law's end AND
direction on all three, 6 px total, the family's smallest delta. [18]
threads the cap's march contact-aware — minDy 48.0, the audit never trips,
a clean C0 by construction — and rides ×2.08/×2.02/×1.96/×1.90 downward
as-is; ×1.84 erodes to 14.1 (zero hits — eroded but PROVEN); the floor is
×1.72 (one hit, the act still clears). The next honest step is ×2.26,
UNPROVEN — loop 21's ladder is 2.26 exactly, act 21 keeps ×2.20 on [18]
(the march does not move), and act 22+ would ride the literal on its own
authored table [19], which must still re-probe contact-aware and author
its own table. Slice 24 lands ×2.26 — the prescription made real: **the
rampart marches ×2.26 from act 22** (act 21 keeps its literal ×2.20 —
`min(2.2, 2.26) = 2.2`, the march does not move). The rise carries NO
tail — `1 + 0.06·21` = 2.26 exactly, so the cap pins the literal and the
new march IS the literal (loop 22's ladder is 2.32, above the cap — act
23+'s min() takes the cap too). [18] does NOT thread the new march — the
east ledge watch catches the knight at tick 473 (minDy 0.15, identical
across the probe seeds and BOTH loops) and the control clears with one
hit — and the ladder's history turns again: not one single patch threads
(0 clean C0s of 60), the 1770-combination pair screen returns 35 clean
candidates of which 24 are ONE route-sharing family (minDy 33.15), and
the triple screen (2030 combinations, 1496 clean) measures all 120
delta-6 triples DEAD — the smallest clean delta is 8. The winner is the
pair: delta 6, the family's smallest, and the only one carrying the
slice-4 law's END (east) AND direction (outward) on both patches — S4's
east end reaches +4 px (600-672 → 600-676, the law's exact increment)
AND S5's east end reaches +2 px (680-752 → 680-754). [19] threads the
literal's march contact-aware — minDy 33.15 at the ground needle
384[352-446] (the knight passes (385.8, 150.8) against (395.2, 184) at
tick 268), clear at tick 1144 on act 22's husk / 1229 on act 23's Gate
Keeper — the parity law's two forms — and rides ×2.20/×2.14/×2.08
downward clean (36.38/36.15/36.38); ×2.02/×1.96 take one hit each (moot
in-game — those marches belong to [15]/[16]); ×1.90 the audit repairs
(44.5); ×1.84/×1.78 ride clean (17.67/16.78); the floor is ×1.72 (one
hit, minDy 0.15 — the act still clears). The next honest step is ×2.32,
UNPROVEN — loop 22's ladder is 2.32 exactly (no tail), so that rise pins
the literal too, and must still re-probe contact-aware and author its own
table [20]. Slice 25 lands ×2.32 — the prescription made real: **the
rampart marches ×2.32 from act 23** (act 22 keeps its literal ×2.26 —
`min(2.26, 2.32) = 2.26`, the march does not move). The rise carries NO
tail — `1 + 0.06·22` = 2.32 exactly, so the cap pins the literal and the
new march IS the literal (loop 23's ladder is 2.38, above the cap — act
24+'s min() takes the cap too). [19] does NOT thread the new march — the
ground needle S4 catches the knight at tick 469 (minDy 0.57, identical
across the probe seeds and BOTH loops) and the control does not clear (4
hits, 2 lives, stalls in the yard at t2200) — and the ladder's history
turns around: the one-jump story is ALIVE at this cap (slice 16's shape),
3 clean C0s of 60 singles all at minDy 33.15, and the pair screen (1770
combinations) returns 149 clean candidates riding the same three fixers.
The winner is the smallest delta and the only single carrying the law's
END (east) AND direction (outward): S5's east end reaches +2 px (680-754
→ 680-756). [20] threads the literal's march contact-aware — minDy 33.15
at the ground needle 384[352-446] (the knight passes (381.8, 150.8)
against (391.5, 184) at tick 264), clear at tick 1236 on act 23's Gate
Keeper / 1151 on act 24's husk — the parity law's two forms — and rides
×2.26/×2.20/×2.14/×2.08 downward clean; ×1.90 the audit repairs (44.5);
×1.84 clean (17.67); the hits at ×2.02/×1.96/×1.78/×1.72/×1.66 are moot
(those marches belong to lower tables via the resolver). The next honest
step is ×2.38, UNPROVEN — loop 23's ladder is 2.38 exactly, act 23 keeps
×2.32 on [20] (the march does not move), and act 24+ would ride the
literal on its own authored table [21], which must still re-probe
contact-aware and author its own table. Slice 26 lands ×2.38 — and the
prescription's last clause turns out to be unnecessary: **the rampart
marches ×2.38 from act 24** (act 23 keeps its literal ×2.32 — `min(2.32,
2.38) = 2.32`, the march does not move). The rise carries NO tail — `1 +
0.06·23` = 2.38 exactly, so the cap pins the literal (loop 24's ladder is
2.44, above the cap — act 25+'s min() takes the cap literal too). And
[20] DOES thread the new march — the control runs clean 7/7 at loop 23
(t1197, minDy 36.15 at the ground needle 385.3[352-446] tick 261, the
audit never trips; the ×2.32 thread's tightest pass — 33.15 at tick 264,
the same needle family — moves to tick 261 and WIDENS) — so NO table
[21] was authored and the resolver does not split: act 24+ rides ×2.38 on
the SAME [20], two marches, one proven thread (slice 10's shape). The
bar: acts 24-25 clear at ×2.38, 14/14 native (seven seeds × loops 23/24 —
act 24's husk t1197 / act 25's Gate Keeper t1282, the parity law's two
forms), plus loop 22's persistence pin on the ×2.32 march, 7/7 (Gate
Keeper t1236). [20] rides ×2.32/×2.26/×2.20/×2.14/×2.08 downward clean
(33.15/33.15/36.15/33.15/36.38); ×1.90 the audit repairs (44.5); ×1.84
clean (17.67); the hits at ×2.02/×1.96/×1.78/×1.72/×1.66 are moot (those
marches belong to lower tables via the resolver). The next honest step is
×2.44, UNPROVEN — loop 24's ladder is 2.44 exactly, so the next rise
pins the literal too; it must re-probe contact-aware FIRST (slice 26's
shape: measure before authoring — the shared table may already thread).
Slice 27 lands ×2.44 — and the prescription's measurement decides the
shape: **the permissive streak ends, and [20] does NOT thread the new
march** (the ledge watch 674.2@142[640-680] catches the knight mid-jump
at tick 473, dy 4.59 at (663.9, 137.4), identical trace across all seven
probe seeds — the sky keeps its own clock, so it is the planner's knight
path that moves), so the tier SPLITS at loop 24: **the rampart marches
×2.44 from act 25** through its OWN authored table [21] — S5's east end
reaching +4 px (756 → 760, the slice-4 law's exact increment) paired
with S4's east end pulled back 2 px (676 → 674, slice 8's move on the
needle under the watch that caught the control). The rise carries NO
tail — `1 + 0.06·24` = 2.44 exactly — and act 24 keeps ×2.38 on [20]
(`min(2.38, 2.44) = 2.38`, the march byte-identical — the persistence
pin, 7/7 at t1197/36.15). The one-jump story is ALIVE at this cap (5
clean C0s of 60 singles — all eroded to 0.60, below the ≥15 floor) and
the 1770-pair screen returns 261 clean candidates; the winner is the
smallest delta carrying the law's END (east) and direction (outward).
The bar: acts 25-26 clear at ×2.44, 14/14 native on [21] (minDy 17.46
at the shrike's wheel 640.7[620-730] tick 453 — the sky kind is this
march's needle; the audit never trips; act 25's Gate Keeper t1235 / act
26's husk t1150, the parity law's two forms). [21] rides
×2.20/×2.14/×2.08/×2.02/×1.96 downward clean (36.38); ×1.78 clean
(17.67); ×1.84 the audit repairs (48.0); the hits below are MOOT (those
marches belong to lower tables via the resolver). The next honest step
is ×2.50, UNPROVEN — loop 25's ladder is 2.5 exactly, so that rise pins
the literal too; it must re-probe contact-aware FIRST (slice 27's shape:
measure before authoring — the shared table may already thread).
Slice 28 adds **the hunter** (#8142 item 2): one authored sky kind per act,
west to east like the bound and the shrike before it — but its life is a
different shape. It cruises a fixed altitude wheel (y 90–102: above the
shrike crown band, above the ground-jump apex ≈129.8), and the trigger is the
knight's own immobility — the **watch law**: a grounded knight ON THE WALK
LINE (y ≥ GROUND_Y − 0.5), inside 40 px, whose x has not moved ≥0.05 px for
HUNTER_WATCH = 60 consecutive ticks (the watch resets the instant he moves,
leaves the ground, or leaves the window), torch cooled. The number is
measured, not guessed: a full sweep of the planner's runs (loops 0–30, seeds
1/7/42 identical) tops out at a 56-tick stand-run, so 60 clears every
solution with margin — while a real camper standing one second still is dived
(hit at ~t 79: 60 watch + 18–21 fall). Then it commits — a ballistic dive
solved ONCE at the trigger (`dvx = dx/fall`, `fall` from the strike altitude),
Euler-exact, no tracking, no RNG (law 3: the sky is authored, seed-independent).
The math is the design: WALK 1.35 px/tick drifts ≥24 px clear of every
touchdown for every trigger offset in the gate, and the watch never even
starts for a moving knight — **a camper is hunted, a walker is missed**.
Strike beat at
y 182 (six ticks), climb straight home on the frozen wheel base, 90-tick
cool. Bands authored clean of pit lips, pit apexes and platforms: act 2 x 128
(clean west ground), act 3 x 372 (between pit 1 and the bell platform), act 4
x 508 (shares pressure with the bound's band 2 by design — the audit's
zero-hit clears are the referee). Kills pay 300; the torch pops it like any
flyer; the planner needs no new look — cruise altitude sits outside the scan
window (|dy| ≥ 14 is scenery), and the audit's clone-and-step simulates the
dive for free.
Slice 29 lands ×2.50 — the prescription's measurement decides the shape
again: **the cap tier's fourth march, and [21] does NOT cleanly thread it**
(clears 7/7 but the S5 ground needle at 752.5 within [680-760] grazes the
knight at tick 562 — minDy 0.60, below the ≥15 floor), so [22] is authored.
The rise re-probed contact-aware FIRST (slice 27's shape): the seed-1 sweep
of 60 single-knob probes (±2/±4/±6 either end of the loop-21 band, loops
25/26) finds 7 clean threads, ALL on the S5 needle (minDy 17.60) — x0−4,
x1−4, x0−6, x1−6, x0+4, x1+4, x0+6 — six of them ride the west end or pull
east inward, and only x1+4 (S5.x1 760 → 764, +4) carries the slice-4 law's
END (east) AND direction (outward), so [22] = {x:704, x0:680, x1:764}: the
loop-21 march widened +4 px east, the law's exact increment. The other 47
probes all clear-phase-erode to 0.57-6.00, and 6 trip the audit (i4.x1+2 /
i4.x0−2 / i4.x1+6 at dy 33.15; i2.x1−4 0.16, i2.x0+4 0.55, i2.x0+6 0.16) —
ONE thread suffices, the slice-25 shape, no pair. The tier SPLITS at loop
25: **the rampart marches ×2.50 from act 26** through its OWN authored
table [22], and loops ≤ 24 keep [21] at ×2.44 (`min(2.44, 2.5) = 2.44` —
the march byte-identical, the persistence pin: loop 24's seven-seed clear
measured 17.46/t1234). The rise carries NO tail — `1 + 0.06·25` = 2.5
exactly — so the cap pins the literal. The cast at loops 25-42 is
SEVENTEEN spikers (5 ground needles + 3 ledges + 3 leapers + 3 shrikes + 3
hunters — hunters ride gs.spikers since slice 28), and the bar re-verifies
natively on the committed table: 14/14 across seven seeds × loops 25/26
(minDy 17.60 at the shrike's wheel 636.2[620-730] tick 448, the knight at
(630.2, 132.7) — the sky kind is this march's needle; the audit never
trips; act 26's husk t1154 / act 27's Gate Keeper t1239, the parity law's
two forms). [22] rides ×2.44 clean (17.46), ×2.20/×2.14/×2.08/×2.02 clean
(36.38), ×1.84 clean (14.10), ×1.78 clean (17.67); the hits at
×2.38/×2.32/×2.26/×1.96/×1.90/×1.72/×1.66/×1.60 are MOOT in-game — the
resolver never sends [22] below loop 25. The next honest step is ×2.56,
UNPROVEN — loop 26's ladder is 2.56 exactly, so that rise pins the literal
too; it must re-probe contact-aware FIRST (slice 29's shape: measure before
authoring — the shared table may already thread).
Slice 30 lands ×2.56 — the prescription's measurement decides the shape
again: **the cap tier's fifth march, and [22] does NOT thread it
NATIVELY** (clears 14/14 — hits 0, lives 3 — but the AUDIT trips: the
default plan hits and the escape commits at dy 33.15, so the clear rides
the repair path, not the native thread), so [23] is authored. The rise
re-probed contact-aware FIRST (slice 29's shape): the seed-1 sweep of 60
single-knob probes (±2/±4/±6 either end of the loop-22 band, loops 26/27)
finds 5 clean threads — S4.x0+6, S4.x1−4, S4.x1−6 at minDy 33.15
(t1281/1196), S5.x0−2 at 17.60 (t1239/1154), S5.x1−6 at 17.60
(t1262/1177) — and NONE carries the slice-4 law (the east end moving
outward): four ride the west end or pull east inward. The 1770-pair
screen's 212 clean candidates hold 58 law-carrying pairs, and EVERY one
is a delta-4 route-sharing family riding the west-end fixer S5.x0−2
(carriers inert — identical trace — or marginal at 17.67): law
window-dressing, rejected (slice 29's taxonomy). The winner is the
delta-6 pair in slice 27's shape: the gate-side law carrier S5.x1+2 (764
→ 766, +2 — slice 25's exact increment) paired with S4's east end pulled
back 4 px (674 → 670 — slice 8's move), so [23] = [22] with S4's band
626[600-670] and S5's 704[680-766] — the pair whose trace differs from
either single. The tier SPLITS at loop 25: **the rampart marches ×2.56
from act 27** through its OWN authored table [23], and loops ≤ 25 keep
[22] at ×2.50 (`min(2.5, 2.56) = 2.5` — the march byte-identical, the
persistence pin: loop 25's seven-seed clear measured 17.60/t1154). The
rise carries NO tail — `1 + 0.06·26` = 2.56 exactly — so the cap pins the
literal. The cast at loops 26-42 is SEVENTEEN spikers (unchanged —
hunters capped at the three authored), and the bar re-verifies natively
on the committed table: 14/14 across seven seeds × loops 26/27 (minDy
30.69 constant — the pair's needle geometry is deterministic; the audit
never trips; act 27's Gate Keeper t1225 / act 28's husk t1140, the
parity law's two forms). The candidate-A shape (S4.x1+2 + S5.x0−2 — the
rejected delta-4 family) ALSO measures 14/14 at 17.67 but is rejected on
the law: its carrier rides the west end. The next honest step is ×2.62,
UNPROVEN — loop 27's ladder is 2.62 exactly, so that rise pins the
literal too; it must re-probe contact-aware FIRST (slice 30's shape:
measure before authoring — the shared table may clear but trip the
audit).
Slice 31 lands ×2.62 — the prescription's measurement decides the shape
again: **the cap tier's sixth march, and [23] does NOT thread it
NATIVELY** (clears 14/14 — hits 0, lives 3 — but the AUDIT trips on
every seed: the default plan hits and the escape commits at dy 33.15,
so the clear rides the repair path, not the native thread), so [24] is
authored. The rise re-probed contact-aware FIRST (slice 30's shape): the
seed-1 sweep of 60 single-knob probes (±2/±4/±6 either end of the
loop-23 band, loops 27/28) returns 41 clean C0s — but only FOUR are
audit-free (S4.x0+2, S4.x0+4, S4.x1−2, S4.x1−4 at 15.36, t1140/1225)
and NONE carries the slice-4 law (the east end x1 moving outward): the
audit-free singles ride the west end or pull east inward. The 1620-pair
screen (same-edge pairs skipped — a net move the singles already cover)
returns 784 clean C0s, 305 law-carrying, 17 no-audit and non-inert: the
delta-4 family S5.x1+2 + S4.x0+2 / S5.x1+2 + S4.x1−2 (30.69,
t1140/1225) is the smallest delta carrying the law; the delta-6
S5.x1+4 family measures a wider 33.15 but rides the larger delta (slice
27's "smallest delta" law); the inert S1/S2/S4.x1+2-on-the-S4-fixer
families (15.36, identical traces) are window-dressing, rejected (slice
30's taxonomy). The winner is the delta-4 pair in slice 30's shape: the
gate-side law carrier S5.x1+2 (766 → 768 — the east end reaching
OUTWARD, slice 30's exact increment, the carrier NON-inert: the single
trips the audit at t1215/1300) paired with S4's east end pulled back 2
px (670 → 668 — slice 8's move halved, the same seat and edge as slice
30's partner), so [24] = [23] with S4's band 626[600-668] and S5's
704[680-768] — the pair whose trace differs from either single. The
tier SPLITS at loop 26: **the rampart marches ×2.62 from act 28**
through its OWN authored table [24], and loops ≤ 26 keep [23] at ×2.56
(`min(2.56, 2.62) = 2.56` — the march byte-identical, the persistence
pin: loop 26's seven-seed clear measured 30.69/t1225). The rise pins
the LITERAL — `1 + 0.06·27` = 2.62 exactly — but loop 28's ladder
`1 + 0.06·28` carries the FLOAT TAIL (2.6799999999999997, below the
literal — slice 22's shape), so the NEXT rise (×2.68) must measure
float-exactness FIRST. The cast at loops 27-42 is SEVENTEEN spikers
(unchanged — hunters capped at the three authored), and the bar
re-verifies natively on the committed table: 14/14 across seven seeds ×
loops 27/28 (minDy 30.69 constant — the pair's needle geometry is
deterministic; the audit never trips; act 28's husk t1140 / act 29's
Gate Keeper t1225, the parity law's two forms). [24] rides ×2.56/×2.50
clean downward (33.15) but the floor ×2.44 takes hits (0/7, minDy 0.57)
— MOOT in-game, the resolver never sends [24] below loop 27. The next
honest step is ×2.68, UNPROVEN — loop 28's ladder carries the tail, so
that rise measures float-exactness FIRST, then re-probes contact-aware
(slice 31's shape: measure before authoring — the shared table may
clear but trip the audit).

Slice 32 lands the second arena — **the parity law picks the ground as well
as the colossus** (#8306 item 1): odd acts the Gate Keeper on the moonlit
rampart yard, even acts the husk in the crypt under it. The selector is the
sim's authored truth (`yardArena`, sim.js) and the fight's kinematics are
byte-identical — same floor, same wall stops, same beat, same HP economy;
only the sky changed. The crypt paints in fillRect ink and pixel discs, all
hashed, no RNG anywhere: the earth's strata, the collapsed ceiling's teeth,
the one rib of the vault still whole, four swaying chains (one has lost a
link), a thread of moon through the collapse's eye, vault water finding the
floor, and below the walkway the rampart's masonry sunken — a rubble foot,
mineral damp, and the buried arches of the room the stone once held. The
yard's corners hold the bones it was given and the column drum the fall
brought down; the seal reads as what fell — a lintel slab down across the
doorway, no crest. Armorcheck section 49 pins the parity: both arenas are
the same floor, and the selector rides the act, not the seed.

## Engine

- `sim.js` — pure, deterministic, pad-driven (`{left, right, up, b}`): the
  two-hit economy (strip → 96 ticks of mercy → death; a pit kills whatever it
  is wearing), the arcing one-torch law (g = 0.155/tick², the next throw waits
  for the last to land or expire), the fixed stage (three ground segments, two
  pits, three platforms, the authored cast — five ground needles on patrols,
  one ledge watch per act, one bound per act (slice 11), one shrike per act
  from act 2 (slice 17), one hunter per act from act 2 (slice 28, #8142
  item 2) — the gate at x=744),
  the run clock (monotonic across the act's restart), and the fx event queue
  the shell drains for juice. `stateHash` covers sim truth only. Slice 32
  adds `yardArena(gs)` — the authored parity selector (odd acts the rampart
  yard, even acts the crypt under it): sim truth, display-side only — it
  picks the ground that paints, and no kinematics ride it.
- Slice 2's laws, on top: three **warning bells** authored above the three
  platforms (28 px over each ledge — a ground-thrown torch peaks at y≈166 and
  can never reach a bell band, so the attract bar stays pure; only a ledge
  throw or a jump-throw rings one). The torch's bite extends to the
  environment: **one torch, one bell, spent**. Each bell drops one **gift**,
  drawn by the sim's own mulberry32 seed (a small seed starved xorshift32 —
  the first probe drew spread three runs straight), so the seed decorates the
  RUN, not just the art. The gift falls as light as the torch, settles on its
  platform, and is grabbed by walking or jumping into it. The three gifts,
  exactly the issue's list: **spread** (every throw opens a fan — two extra
  torches ride the volley; the one-throw cadence law keys on the primary
  alone), **shield** (pops for the plates: the hit is absorbed, the ledger is
  untouched, a 32-tick mercy keeps one contact from chaining into a strip),
  **invincible** (360 ticks: the ledger freezes, but the pit still kills —
  invincibility is not worn). **Death reverts to the torch**: respawn clears
  every gift; broken bells stay broken through respawns (stage truth); the
  loop restart restores them.
   **The dead answer the torch** (#12051, scout round 2): a bite leaves a
   corpse on the stone and SOUL_TICKS (60) later the soul lands — the
   sentry stands back up at its fall in its own kind's authored state,
   once per act, the second bite final — but only where the knight is
   SOUL_GAP (110 px) away, so the risen are scenery to the planner by
   geometry (every window forward, the pass-window ±10 px) and a threat to
   the human who lingers or doubles back. The stage keeps them through
   respawns, as the bells' do.
- Slice 3's laws, on top — **the escalation (law 4)**: the act restart keeps
  score, lives, the hits ledger and the monotonic run clock, and rebuilds the
  spiker set for the new tier. **The march quickens** ×(1 + 0.06·act), capped
  ×1.3 at act 6 — a MEASURED budget: the stage's landing and fall corridors
  are phase-fragile (×1.4 breaks the no-hit bar at the pit-2 landing and the
  platform-edge falls; the probe sweep is in the issue). **The watches take
  the ledges**: one authored ledge watch joins per act, west to east — act 2
  guards bell 1's platform, act 3 bell 2's, act 4 bell 3's — eight sentries
  by act 4, each pacing directly under a bell. The ledges are authored per
  act tier, seed-independent: law 3 extends to the escalation itself. The
  economy never changes (the armor law is the contract); act 1 is untouched
  (five ground sentries at the old crawl). The walk cycle keeps pace with the
  quickened march (no ice-skating legs), and the restart cries the new act —
  one banner line per tier plus a rising war-horn sting; the HUD's ACT
  readout already counted.
- Slice 4's laws, on top — **the ramp unlocks**: `TIER_TABLES` +
  `tierSpikers(loop)` author the ground watch per escalated tier — act 7
  (×1.36) shortens S2's beat and lengthens S4's (the pair threads the
  jump-landing, the P3 west-edge fall and the pit-2 landing at once), act 8
  (×1.42) pulls S4's east end back (the jump over it misses the last ledge
  watch's band), act 9 (×1.48) threads the act-1 stage as-is — nothing is
  re-authored where the geometry proves it — and the cap tier (act 10+,
  ×1.5) puts the last sentry on the gate itself. Each table was MEASURED at
  its tier's exact march: the phase chaos is real (the same tier breaks at a
  neighbouring multiplier — act 10's table dies at ×1.4), so no table is
  borrowed across tiers (the probe sweep is on #7417). The authoring is
  ground-only and seed-independent (law 3 extends): the ledge watches hold.
  `LOOP_CAP` rises 1.3 → 1.5 — the crawl of 0.5 px/tick becomes 0.75 at the
  cap, legible in the walk cycle — and the act cry learns the new tiers (THE
  NEEDLES MOVE / THEY MOVE FASTER / THE FAST WATCH; the cap tier keeps THEY
  DO NOT TIRE). The economy never changes; acts 1–6 ride the slice-3 stage
  verbatim.
- Slice 5's laws, on top — **the keeper's yard**: crossing the gate (x=744)
  flips the phase to `boss` — the gate SEALS (the knight is clamped at the
  seal, the portcullis drops) and the rampart holds its breath (the spikers
  freeze). The **Gate Keeper** rises at authored x=960 in the fourth ground
  segment, the Keeper's Yard (STAGE_W 768 → 1040). Law 3 extends: the fight
  is authored, never rolled — the colossus paces an authored beat (shell
  930–976, ember 910–970) and its volley is a **pure solution**: each bone's
  parabola is solved to land where the knight STOOD at the release tick
  (Euler-exact against the sim's own integrator, aimed one px below the
  stone so the ground-crossing step is deterministic); the fight spends zero
  randomness. Two forms: the stone shell (5 HP, two bones per 96-tick period)
  shatters under five torch bites and **rises again** as the ember within
  (7 HP, three staggered bones per 68, wider and faster) until the true
  clear — the clear bonus moved with the seal: the FINALE pays it, and the
  act starts over (law 4, untouched). The armor economy **extends into the
  yard, never changes**: bones and body obey the same ledger (strip → mercy
  → death; the shield pops; the holy light freezes). Death in the yard
  re-arms the fight at the gate; the stage keeps its truth. The planner
  grows a boss branch (bone-dodge by predicted landing, body flee, torch
  window on the press edge, wall sense at both gates) and the twelve-act
  zero-hit bar now spans twelve fights — the winnability proof grew a boss.
- Slice 6's laws, on top — **the cap rises ×1.6**: `LOOP_CAP` 1.5 → 1.6, so
  act 10 runs ×1.54 uncapped and act 11+ rides the new cap. The phase chaos is
  the law here: multipliers do not share tables (the probe proved the ×1.54
  table happens to thread ×1.60, but the ×1.60 table dies at ×1.54), so each
  cap tier owns its march — `TIER_TABLES[9]` (act 10, ×1.54) pulls S4's west
  end back 6 px (the old table died on the gate sentry at x≈707: the re-phased
  east approach threads past S5's band at the knight's arrival) and the new
  `TIER_TABLES[10]` (act 11+, ×1.60) pulls S4's lip back 2 px (the old table
  died on S4's west lip itself, at x≈607). Both are the FIRST table that
  proves its act's zero-hit bar at its tier's exact march — a single-bound
  sweep of the patrol bands (the probe sweep is on #7417); the gate sentry
  still paces the gate, the ledges still hold (ground-only authoring), and
  the economy never changes: the armor law is the contract, the rampart just
  marches faster around it. The twelve-act zero-hit bar spans the new ladder
  unchanged, and the act cry is untouched — the cap tier's voice (THEY DO NOT
  TIRE) is the law's, not the multiplier's.
- Slice 7's laws, on top — **the cap rises ×1.66**: `LOOP_CAP` 1.6 → 1.66, so
  act 11 runs ×1.60 uncapped (its table untouched) and act 12+ rides the new
  cap through `TIER_TABLES[11]`. The probe's finding is the slice's whole
  shape: at ×1.66's EXACT march the phase chaos lands permissive — the
  authored needles (S4's west lip back at its authored 600) thread the
  landing corridor that killed the ×1.60 run at x≈607, with the tightest
  margin to a living spiker at 46 px, and the trace repeats across loops
  12/13 and seeds 7/42. The first table that proves the bar at the tier's
  march is the first thing tested — no sweep needed; the cap sentry still
  paces the gate, the ledges still hold (ground-only authoring), and the
  chaos law still holds downward: the ×1.66 table dies at ×1.60 (the probe
  reproduces the known lip contact), so act 11 keeps its own. The twelve-act
  zero-hit bar spans the new ladder unchanged; the act cry is untouched.
- Slice 8's laws, on top — **the cap rises ×1.72**: `LOOP_CAP` 1.66 → 1.72, so
  act 12 runs ×1.66 uncapped (its table untouched) and act 13+ rides the new
  cap through the SAME `TIER_TABLES[11]` — the first cap rise where one table
  serves two marches. The probe tests the existing table first, as the law
  demands: at ×1.72's EXACT march the phase chaos lands permissive again — the
  authored needles thread as-is, zero hits across loops 12–15 and seeds
  1/7/42/2/13/99/2024, the tightest margin to a living spiker at 38.8 px (the
  probe is on #7565). No new table was authored. The transfer law still holds
  downward — the same table dies at ×1.60 (it reproduces the documented lip
  contact at x≈607, tick 432), so act 11 keeps its own — and the cap sentry
  still paces the gate, the ledges still hold (ground-only authoring), the
  economy never changes. The zero-hit bar grows to **thirteen acts** (RUN
  18500, thirteen clears, zero hits), and the restart determinism hash is
  equal across the new ladder.
- Slice 10's laws, on top — **the cap rises ×1.78**: `LOOP_CAP` 1.72 → 1.78, so
  act 13 runs ×1.72 uncapped (its march proven, its table untouched) and act
  14+ rides the new cap through the SAME `TIER_TABLES[11]` — the third
  permissive landing, where one cap table serves THREE marches (act 12 ×1.66,
  act 13 ×1.72, act 14+ ×1.78). The probe tests the existing table first, as
  the law demands: at ×1.78's EXACT march the phase chaos lands permissive
  again — zero hits at loops 13-15 across seeds 1/7/42/2/13/99/2024, the trace
  identical (the seed decorates the gifts, never the march). But the thread is
  MEASURED contact-aware, because the x-margin alone no longer tells the
  story: the planner's jump carries the knight over S3's band at 0.04 px of
  x-alignment with ~51 px of air under him, and the tightest approach in any
  contact window is the ledge watch's band at tick 306 — dy 16.1 px, 2.1 px
  outside the <14 window. The floors pin the thread as PROVEN at this march;
  erosion below them means the next cap rise re-probes (×1.84 is the next
  honest gap, and the permissive streak may well end there). The transfer law
  still holds downward — the cap table dies at ×1.60 on S4's lip (check 30
  reproduces it under a pinned cap) — the cap sentry still paces the gate, the
  ledges still hold (ground-only authoring), the economy never changes, and
  the act cry is untouched (the cap tier's voice, THEY DO NOT TIRE, is the
  law's). The zero-hit bar grows to **fourteen acts** (RUN 19500, fourteen
  clears, zero hits), and the restart determinism hash is equal across the new
  ladder.
- Slice 12's laws, on top — **the cap rises ×1.84**: `LOOP_CAP` 1.78 → 1.84, so
  act 14 runs ×1.78 uncapped (its march proven, its table untouched — the last
  uncapped ride) and act 15+ rides the new cap through `TIER_TABLES[12]` — its
  OWN authored table, the first cap rise where the shared table does NOT
  survive the new march. The probe tests the existing table first, as the law
  demands, and the streak ends there: at ×1.84's EXACT march the phase chaos
  does NOT land permissive — the eroded S3 ground pass (the 0.04 px
  x-alignment) meets the ledge watch's corridor and the knight takes a hit at
  tick 304, x≈432-436, across all seven probe seeds (the probe is on #7638).
  So the tier gets its authoring per the slice-4 law: S2's east end reaches
  +4 px (352-430 → 352-434) — the first jump (S2-triggered) re-phases the
  knight's landing, the second arc's (S3-triggered) watch crossing clears the
  corridor, and the thread is MEASURED contact-aware: the tightest pass in any
  contact window is the gate leaper's band at tick 539 — dy 33.8 px, nearly
  20 px outside the <14 window (the ×1.78 thread eroded to 16.1; this one is
  comfortable). The audit never trips — a clean C0 thread by construction (the
  conservatism law holds). MEASURED downward: the new table rides ×1.60-×1.78
  as-is (audit OFF at ×1.60, zero hits) — the eroded ×1.78 thread and the
  ×1.60 lip death are repairable by re-authoring; the resolver keeps the split
  because [11]'s marches stay pinned at their own authored geometry (check 30's
  transfer law still reproduces [11]'s ×1.60 death). The cap sentry still
  paces the gate, the ledges still hold (ground-only authoring), the economy
  never changes, and the act cry is untouched. The zero-hit bar grows to
  **sixteen acts** (RUN 22500, sixteen clears, zero hits — the new cap inside
  it across two rides: act 16 runs the capped march as-is), and the restart
  determinism hash is equal across the new ladder.
- Slice 13's laws, on top — **the cap rises ×1.90**: `LOOP_CAP` 1.84 → 1.90, so
  act 15 runs ×1.84 uncapped (its march proven, its table untouched — the last
  ×1.84 ride) and act 16+ rides the new cap through `TIER_TABLES[13]` — its OWN
  authored table, because the ×1.84 table does NOT survive the new march. The
  probe tests the existing table first, as the law demands, and the answer is
  no: at ×1.90's EXACT march S3's ground needle grazes the thread — one hit at
  tick 326 (sx 463.7 vs kx 465.5, minDy 0.16), identical across all seven
  probe seeds (the probe is on #7653). So the tier gets its authoring per the
  slice-4 law: S2's east end reaches +4 px again (352-434 → 352-438) — the
  same increment, the same lever: the first (S2-triggered) jump re-phases the
  knight's landing so the second arc's (S3-triggered) watch crossing clears the
  corridor. The thread is MEASURED contact-aware: the tightest pass in any
  contact window is still the gate leaper's fixed-x crouch — dy 33.8 px,
  identical across ×1.72-×1.90, because the leaper's x is fixed and the
  knight's arc and the planner's inputs are march-independent (the cap moves
  the needles, never the knight) — and the audit never trips, a clean C0
  thread by construction (the conservatism law holds). MEASURED downward: the
  new table rides ×1.66-×1.84 as-is (audit ON, zero hits); at ×1.60 the audit
  repairs the thread to a clean clear (clearTick 1300, minDy 44.5 — audit OFF
  takes one hit at minDy 0.6). The resolver keeps the three-way split ([11]
  through loop 13, [12] at loop 14, [13] at loop 15+) because each tier's
  marches stay pinned at their own authored geometry. The cap sentry still
  paces the gate, the ledges still hold (ground-only authoring), the economy
  never changes, and the act cry is untouched. The zero-hit bar HOLDS at
  **sixteen acts** (RUN 22500, sixteen clears, zero hits — the new cap inside
  it on act 16's ride), and the restart determinism hash is equal across the
  new ladder.
- Slice 14's laws, on top — **the cap rises ×1.96**: `LOOP_CAP` 1.90 → 1.96, so
  act 16 runs ×1.90 uncapped (its march proven, its table untouched — the last
  ×1.90 ride) and act 17+ rides the new cap through `TIER_TABLES[14]` — its OWN
  authored table, because the ×1.90 table does NOT survive the new march. The
  probe tests the existing table first, as the law demands, and the answer is
  no: at ×1.96's EXACT march the east ledge watch clips the thread — one hit
  at tick 459 (knight (643.7, 136.9), watch crossing at sx 652.6@142[640-680],
  minDy 5.1), identical across all seven probe seeds (the probe is on #7676).
  So the tier gets its authoring per the slice-4 law: S4's east end reaches
  +4 px (600-664 → 600-668) — the first jump that re-phases NO other watch
  (measured: every other ledge/leaper seat — S2 east, S4 lip 604, S5 west 684,
  and every combination — leaves the tick-459 hit standing; S4 east 668
  threads clean). The thread is MEASURED contact-aware: the tightest pass in
  any contact window is still the gate leaper's fixed-x crouch — dy 33.8 px,
  the floor shared by every proven thread ×1.72-×1.96 — and the audit never
  trips, a clean C0 thread by construction (the conservatism law holds; the
  ×1.96 clip is a RIDE problem, not a repair one). MEASURED downward: the new
  table rides ×1.78-×1.90 as-is (audit ON, zero hits, no audit trips); at
  ×1.72 and ×1.66 the audit repairs the thread to a clean clear (minDy 48.0);
  ×1.60 with the audit OFF dies exactly where [11] pinned its death (tick
  462, x≈647.7, minDy 0.6 — the ledge watch catch). The resolver keeps the
  split ([11] through loop 13, [12] at loop 14, [13] at loop 15, [14] at loop
  16+) because each tier's marches stay pinned at their own authored geometry.
  The cap sentry still paces the gate, the ledges still hold (ground-only
  authoring), the economy never changes, and the act cry is untouched. The
  zero-hit bar HOLDS at **sixteen acts** (RUN 22500, re-measured: sixteen
  clears, zero hits, ledger untouched — act 16 runs ×1.90 on [13] and act 17
  runs ×1.96 on [14], both inside the bar), and the restart determinism hash
  is equal across the new ladder. The streak is measured to END at ×2.02:
  under [14] at the pinned ×2.02 march S3's ground needle clips the knight
  (tick 366, x≈518.1, minDy 10.5, identical across seeds) — the next rise
  authors [15] per the slice-4 law.
- Slice 15's laws, on top — **the cap rises ×2.02**: `LOOP_CAP` 1.96 → 2.02, so
  act 17 runs ×1.96 uncapped (its march proven, its table untouched — the last
  ×1.96 ride) and act 18+ rides the new cap through `TIER_TABLES[15]` — its OWN
  authored table, because the ×1.96 table does NOT survive the new march. The
  probe tests the existing table first, as the law demands, and the answer is
  no: at ×2.02's EXACT march S3's ground needle (476[448-524]) clips the
  knight — one hit at tick 366 (x≈518.1, minDy 10.5), identical across all
  seven probe seeds and both loops; the control never clears. And NO single
  minimal ground jump threads ×2.02 either (120 candidates swept — S2-dodge
  alone still leaves the tick-485 #7 ledge-watch clip, S5-move alone still
  leaves the tick-366 hit; best minDy 10.5): the one-jump story the issue
  assumed does not exist at this cap. The breakthrough is a TWO-jump pair —
  S2's AND S5's east ends each reach +4 px (352-438 → 352-442, 680-744 →
  680-748; 180 winning pairs measured), the slice-4 law's exact increment on
  both ends. The thread is MEASURED contact-aware: the tightest pass in any
  contact window is still the gate leaper's fixed-x crouch — dy 33.8 px, the
  floor shared by every proven thread ×1.72-×2.02 — and the audit never trips,
  a clean C0 thread by construction (the conservatism law holds). MEASURED
  downward: the new table rides ×1.96 and ×1.78-×1.84 as-is (audit ON, zero
  hits, no audit trips); at ×1.90 the gate leaper takes one hit (tick 540,
  minDy 10.5 — MOOT in-game: act 16 rides ×1.90 on [13]); ×1.72/×1.66 the
  audit repairs the thread to a clean clear; ×1.60 with the audit OFF dies on
  the ledge watch's catch (tick 469, minDy 0.6) — the transfer law's floor,
  the same death [11]/[14] pinned. The resolver keeps the split ([11] through
  loop 13, [12] at loop 14, [13] at loop 15, [14] at loop 16, [15] at loop
  17+) because each tier's marches stay pinned at their own authored geometry.
  The cast is identical at loops 17/18 (ledges and leapers cap at 3 each), so
  [15] is valid for act 19+ as-is. The cap sentry still paces the gate, the
  ledges still hold (ground-only authoring), the economy never changes, and
  the act cry is untouched. The zero-hit bar rides the new cap: **acts 18-19
  clear at ×2.02** (seeds 7 and 42, zero hits, ledger untouched, both clear at
  tick 1226 with minDy 33.8 — the audit never trips), on top of the sixteen-act
  RUN 22500 bar (loops ≤ 16 keep their marches and tables byte-identical, so
  the rise cannot reach it).
- Slice 16's laws, on top — **the cap rises ×2.08**: `LOOP_CAP` 2.02 → 2.08, so
  act 18 runs ×2.02 uncapped (its march proven, its table untouched — the last
  ×2.02 ride) and act 19+ rides the new cap through `TIER_TABLES[16]` — its
  OWN authored table, because [15] does NOT survive the new march: at ×2.08's
  EXACT march the east ledge watch (660@142[640-680]) catches the knight —
  one hit at tick 454 (minDy 0.1), identical trace across all seven probe
  seeds and both loops; the control never clears. Unlike ×2.02, the one-jump
  story DOES exist at this cap: 60 single seat-end patches (±2/±4/±6 on either
  end) swept — 13 thread (seven ride [15]'s exact route, clear t1226/minDy
  33.8; six ride a tighter one, t1229/18.5), and 469 of 1440 two-jump pairs
  thread. The winner is the smallest delta of the route-sharers, on the
  slice-4 law's end: S4's east end reaches +2 px (600-668 → 600-670) — the
  increment every prior rise used (slice 14: S4 +4; slice 15: S2 and S5 +4).
  The thread is MEASURED contact-aware: the tightest pass in any contact
  window is still the gate leaper's fixed-x crouch — dy 33.8 px, the floor
  shared by every proven thread — clear at tick 1226, the same route [15]
  proves, and the audit never trips. MEASURED downward: [16] rides ×2.02,
  ×1.96 and ×1.78-×1.84 as-is (audit ON, zero hits); at ×1.90 the gate leaper
  takes one hit (tick 540, minDy 10.5 — MOOT in-game: act 16 rides ×1.90 on
  [13]); ×1.72 the audit repairs the thread (minDy 48.0); ×1.66/×1.60 — audit
  ON or OFF — the ledge watch takes one hit (tick 456/469, minDy 0.1) but the
  act still clears: a SOFTER floor than [15], which died on the same watch at
  ×1.60 audit-OFF. The resolver splits the cap tier again ([15] at loop 17,
  [16] at loop 18+) because each tier's marches stay pinned at their own
  authored geometry; the cast is identical at loops 17/18/19 (eleven spikers —
  ledges and leapers cap at 3 each), so [16] is valid for act 20+ as-is. The
  literal ladder rises to ×2.08 (dx 10.4 — `1 + 0.06·18 === 2.08` bit-for-bit,
  no float tail), loops ≤ 17 stay byte-identical (`loopMult(17) = min(2.02,
  2.08) = 2.02`) so RUN 22500 passes untouched, and the zero-hit bar rides
  the new cap: **acts 19-20 clear at ×2.08** (seed 7 and seed 42, zero hits,
  ledger untouched, both clear at tick 1226 with minDy 33.8 — the audit never
  trips; re-verified natively on the committed table, 14/14 across seven seeds
  × loops 18/19).
- Slice 22's laws, on top — **the cap rises ×2.14, and the first float tail
  the ladder ever carried**: `LOOP_CAP` 2.08 → 2.14, but `1 + 0.06·19 =
  2.1399999999999997` — BELOW the literal — so act 20's `min()` returns the
  TAIL, not the rung: the "×2.14" march IS the tail, and the probes prove
  the tail's exact march (the ladder's own value, pinned to the double).
  Act 19 runs ×2.08 uncapped — its ladder lands on 2.08 exactly
  (`loopMult(18) = min(2.08, 2.14) = 2.08`), its thread stays pinned — and
  act 20+ rides the new cap through `TIER_TABLES[17]`, its OWN authored
  table, because [16] does NOT survive the new marches: at BOTH the tail and
  the literal the east ledge watch (660@142[640-680]) catches the knight —
  one hit at tick 485 (x≈658.5, y≈138.2, minDy 3.8), identical trace
  across all seven probe seeds; the control clears with one hit. For the
  first time in the ladder's history the one-jump story dies AT the cap:
  60 single seat-end patches (±2/±4/±6 on either end, seed 1, loops 19/20)
  swept — three zero-hit RESCUES on S4 (x0+4, x1−4, x1−6: the audit commits
  an escape, C0 hits) and zero clean C0 threads. So the sweep went to
  pairs: 1620 combinations screened audit-OFF on seed 1 (a clean C0 thread
  is exactly an audit-OFF zero-hit clear — the audit's C0 clone returns
  'ok' and never commits, so the traces are identical), 80 clean C0
  candidates, and all 80 pass the full bar (7 seeds × loops 19/20, 14/14,
  audit never trips). The winner is the smallest delta of the
  route-sharing three (clear t1152 on the tail / t1237 on the literal) and
  the only one carrying the slice-4 law's end AND direction on both
  patches: S2's AND S5's east ends each reach +2 px (352-442 → 352-444,
  680-748 → 680-750) — slice 15's shape at slice 16's delta, and the
  widest margin of its family (minDy 48.0 vs the family's 36.2). The
  thread is MEASURED contact-aware: the tightest pass in any contact window
  is dy 48.0 px — the widest margin the sweep has ever produced — and the
  audit never trips: a clean C0 by construction. MEASURED downward: [17]
  rides ×2.08, ×2.02, ×1.96, ×1.90, ×1.84 and ×1.78 as-is (audit ON, zero
  hits, audit never trips); the ×1.96 margin erodes to 15.1 — 1.1 px
  outside the <14 window, eroded but PROVEN; ×1.72 the audit repairs the
  thread (minDy 48.0 — the same repair route [16] found); the floor is
  ×1.66 (the ledge watch 444@138[420-468] catches at tick 298 — two hits,
  the act does not clear) and ×1.60 (one hit at tick 461, the act still
  clears). The resolver splits the cap tier again ([16] at loop 18, [17]
  at loop 19+) because each tier's marches stay pinned at their own
  authored geometry; the cast is identical at loops 19/20 (fourteen spikers —
  five ground, three ledges, three bounds, three shrikes, each capping at
  3), so [17] is valid for act 21+ as-is.
  The literal ladder rises to ×2.14 — loop 19's rung is the tail itself
  (pinned to the exact double 2.1399999999999997; dx 10.7) and loop 20's
  ladder is 2.2, so loop 20+ takes the cap literal exactly (dx 10.7);
  loops ≤ 18 stay byte-identical so RUN 23000 passes untouched (the bar
  ends on loop 16 — act 17's clear lives above the window's edge, as every
  cap rise has). The zero-hit bar rides the new cap: **acts 20-21 clear at
  ×2.14** (seed 7 on the tail, seed 42 on the literal, zero hits, ledger
  untouched, clear at tick 1152 / 1237 with minDy 48.0 — the audit never
  trips; re-verified natively on the committed table, 14/14 across seven
  seeds × loops 19/20).
- Slice 23's laws, on top — **the cap rose ×2.14 → ×2.20, and the rise
  pinned the literal**: loop 20's ladder is 2.2 exactly (1 + 0.06·20 — no
  float tail), so act 20 keeps the tail ([17] at the ×2.14-tail, march
  byte-identical) and act 21+ rides its OWN authored table [18]: S2's,
  S4's AND S5's east ends each reach +2 px (352-444 → 352-446, 670-672,
  750-752) — the slice-4 law's end AND direction on all three, 6 px total,
  slice 22's shape at slice 23's delta. [17] does NOT thread the new march
  (the east ledge watch 660@142[640-680] catches at tick 477 — the control
  clears with one hit), and this is the first rise with NO single patch and
  NO pair: 0 clean C0s of 60 singles, the 1620-pair screen returns 8
  candidates all on ONE route whose stageMin 14.39 sits below the ≥15 floor
  — the sweep went to triples (1548 screened, 242 clean, 16 at ≥15) and the
  winner is the smallest delta of the 48.00 family. The zero-hit bar rides
  the new cap: **acts 21-22 clear at ×2.20** (minDy 48.0, audit never
  trips; re-verified natively on the committed table, 14/14 across seven
  seeds × loops 20/21; act 21's Gate Keeper clears at t1236, act 22's husk
  at t1151 — the parity law's two forms). [18] rides ×2.08/×2.02/×1.96/
  ×1.90 downward clean (36.2/36.4/33.8/36.4); ×1.84 erodes to 14.1 (zero
  hits — PROVEN); ×1.78 the audit repairs; the floor is ×1.72 (one hit, the
  act still clears). The resolver splits again ([17] at loop 19, [18] at
  loop 20+) because each tier's marches stay pinned at their own authored
  geometry; the cast is identical at loops 20/21 (fourteen spikers), so
  [18] is valid for act 22+ as-is. Loops ≤ 19 stay byte-identical so RUN
  23000 passes untouched (the bar ends on loop 16 — act 20's clear lives
  above the window's edge, as every cap rise has). The next honest step is
  ×2.26, UNPROVEN — loop 21's ladder is 2.26 exactly, so act 21 keeps
  ×2.20 on [18] (`min(2.2, 2.26) = 2.2` — the march does not
  move) and act 22+ would ride the literal on its own table [19], which
  must re-probe contact-aware and author its own table per the slice-4 law.
- Slice 24's laws, on top — **the cap rose ×2.20 → ×2.26, and the rise
  pinned the literal again**: loop 21's ladder lands on 1 + 0.06·21 = 2.26
  EXACTLY (no tail), so act 22+ rides the literal 2.26 and act 23+ keeps
  it too (loop 22's ladder is 2.32 — `min(2.32, 2.26) = 2.26`); act 21
  keeps ×2.20 on [18] (`min(2.2, 2.26) = 2.2` — the march does not move,
  loop 20's seven-seed clear is the persistence pin). The literal ladder:
  dx 11.3 from loop 21 (loop 20 keeps ×2.20 — dx 11.0). [18] does NOT
  thread the new march — the east ledge watch 660@142[640-680] catches the
  knight (646.4, 134.2) at tick 473 (watch at x=654, minDy 0.15 — the
  control clears with one hit; identical trace across the probe seeds and
  BOTH loops, the march a pure function of the cap) — and the sweep dies
  again: 0 clean C0s of 60 singles, the 1770-combination pair screen
  returns 35 clean candidates of which 24 are ONE route-sharing family
  (clear t1144, minDy 33.15), and the triple screen (2030 combinations,
  1496 clean) measures all 120 delta-6 triples DEAD — the smallest clean
  delta is 8. The winner is the pair: S4's east end reaches +4 px
  (600-672 → 600-676 — the slice-4 law's exact increment) AND S5's east
  end reaches +2 px (680-752 → 680-754) — delta 6, the family's smallest,
  and the only one carrying the law's END (east) AND direction (outward)
  on both patches. The zero-hit bar rides the new cap: **acts 22-23 clear
  at ×2.26** (minDy 33.15 at the ground needle 384[352-446] — the knight
  passes (385.8, 150.8) against (395.2, 184) at tick 268; the audit never
  trips; re-verified natively on the committed table, 14/14 across seven
  seeds × loops 21/22, plus loop 20's persistence pin on [18], 7/7; act
  22's husk clears at t1144, act 23's Gate Keeper at t1229 — the parity
  law's two forms). [19] rides ×2.20/×2.14/×2.08 downward clean
  (36.38/36.15/36.38); ×2.02/×1.96 take one hit each (MOOT — those
  marches belong to [15]/[16]); ×1.90 the audit repairs (44.5); ×1.84/
  ×1.78 clean (17.67/16.78); the floor is ×1.72 (one hit, minDy 0.15, the
  act still clears). The resolver splits again ([18] at loop 20, [19] at
  loop 21+) because each tier's marches stay pinned at their own authored
  geometry; the cast is identical at loops 21/22 (fourteen spikers), so
  [19] is valid for act 23+ as-is. Loops ≤ 20 stay byte-identical so RUN
  23000 passes untouched (the bar ends on loop 16 — act 22's clear lives
  above the window's edge, as every cap rise has). The next honest step is
  ×2.32, UNPROVEN — loop 22's ladder is 2.32 exactly, so the next rise
  pins the literal too and must re-probe contact-aware and author its own
  table per the slice-4 law.
- Slice 25's laws, on top — **the cap rose ×2.26 → ×2.32, and the rise
  pinned the literal again**: loop 22's ladder lands on 1 + 0.06·22 = 2.32
  EXACTLY (no tail), so act 23+ rides the literal 2.32 and act 24+ keeps
  it too (loop 23's ladder is 2.38 — `min(2.38, 2.32) = 2.32`); act 22
  keeps ×2.26 on [19] (`min(2.26, 2.32) = 2.26` — the march does not move,
  loop 21's seven-seed clear is the persistence pin). The literal ladder:
  dx 11.6 from loop 22 (loop 21 keeps ×2.26 — dx 11.3). [19] does NOT
  thread the new march — the ground needle S4 626[600-676] catches the
  knight (632.9, 184.6) at tick 469 (minDy 0.57 — the control does NOT
  clear: 4 hits, 2 lives spent, it stalls in the yard at t2200; identical
  trace across the probe seeds and BOTH loops, the march a pure function
  of the cap) — and the sweep turns the ladder's history around: 3 clean
  C0s of 60 singles (slice 16's shape — the one-jump story is ALIVE at
  this cap: S4's west end +2, S5's west end −2, S5's east end +2, all at
  minDy 33.15), and the 1770-combination pair screen returns 149 clean
  candidates (delta 4:33, 6:40, 8:50, 10:16, 12:10), every one riding the
  same three fixers. The winner is the smallest delta and the only single
  carrying the law's END (east) AND direction (outward): S5's east end
  reaches +2 px (680-754 → 680-756). The zero-hit bar rides the new cap:
  **acts 23-24 clear at ×2.32** (minDy 33.15 at the ground needle
  384[352-446] — the knight passes (381.8, 150.8) against (391.5, 184) at
  tick 264; the audit never trips; re-verified natively on the committed
  table, 14/14 across seven seeds × loops 22/23, plus loop 21's
  persistence pin on [19], 7/7; act 23's Gate Keeper clears at t1236, act
  24's husk at t1151 — the parity law's two forms). [20] rides
  ×2.26/×2.20/×2.14/×2.08 downward clean (33.15/36.15/33.15/36.38);
  ×2.02/×1.96 take one hit each (MOOT — those marches belong to
  [15]/[14]); ×1.90 the audit repairs (44.5); ×1.84 clean (17.67);
  ×1.78/×1.72/×1.66 take one hit (MOOT — [11]/[10] via the resolver). The
  resolver splits again ([19] at loop 21, [20] at loop 22+) because each
  tier's marches stay pinned at their own authored geometry; the cast is
  identical at loops 22/23 (fourteen spikers), so [20] is valid for act
  24+ as-is. Loops ≤ 21 stay byte-identical so RUN 23000 passes untouched
  (the bar ends on loop 16 — act 23's clear lives above the window's edge,
  as every cap rise has). The next honest step is ×2.38, UNPROVEN — loop
  23's ladder is 2.38 exactly, so the next rise pins the literal too and
  must re-probe contact-aware and author its own table per the slice-4
  law.
- Slice 26's laws, on top — **the cap rose ×2.32 → ×2.38, the rise pinned
  the literal again, and the incumbent table threaded the new march**:
  loop 23's ladder lands on 1 + 0.06·23 = 2.38 EXACTLY (no tail), so act
  24+ rides the literal 2.38 and act 25+ keeps it too (loop 24's ladder
  is 2.44 — `min(2.44, 2.38) = 2.38`); act 23 keeps ×2.32 on [20]
  (`min(2.32, 2.38) = 2.32` — the march does not move, loop 22's
  seven-seed clear is the persistence pin). The literal ladder: dx 11.9
  from loop 23 (loop 22 keeps ×2.32 — dx 11.6). [20] DOES thread the new
  march — the control runs clean 7/7 at loop 23 (t1197, minDy 36.15 at
  the ground needle 385.3[352-446] tick 261, the audit never trips; the
  ×2.32 thread's tightest pass, 33.15 at tick 264 in the same needle
  family, moves to tick 261 and WIDENS) — so NO table [21] was authored
  and the resolver does NOT split (slice 10's precedent: marches sharing
  one proven thread): the first rise in the ladder's history where the
  incumbent table holds. The zero-hit bar rides the new cap: **acts 24-25
  clear at ×2.38** (minDy 36.15; the audit never trips; re-verified
  natively on the committed table, 14/14 across seven seeds × loops
  23/24, plus loop 22's persistence pin on the ×2.32 march, 7/7; act
  24's husk clears at t1197, act 25's Gate Keeper at t1282 — the parity
  law's two forms). [20] rides ×2.32/×2.26/×2.20/×2.14/×2.08 downward
  clean (33.15/33.15/36.15/33.15/36.38); ×2.02/×1.96 take one hit each
  (MOOT — those marches belong to [15]/[14]); ×1.90 the audit repairs
  (44.5); ×1.84 clean (17.67); ×1.78/×1.72/×1.66 take one hit (MOOT —
  [11]/[10] via the resolver); ×1.60 clean (36.38). The cast is
  identical at loops 22-25 (fourteen spikers — ledges/leapers/shrikes
  fully sliced by loop 6), and loopMult caps at the literal for every
  loop 23+, so the one thread covers act 24+ as-is. Loops ≤ 22 stay
  byte-identical so RUN 23000 passes untouched (the bar ends on loop 16
  — act 24's clear lives above the window's edge, as every cap rise
  has). The next honest step is ×2.44, UNPROVEN — loop 24's ladder is
  2.44 exactly, so the next rise pins the literal too and must re-probe
  contact-aware FIRST: slice 26's shape is measure-before-author — split
  only if the shared table does NOT thread.
- Slice 27's laws, on top — **the cap rose ×2.38 → ×2.44, the rise pinned
  the literal again, and the incumbent table did NOT thread the new march —
  the tier split**: loop 24's ladder lands on 1 + 0.06·24 = 2.44 EXACTLY
  (no tail), so act 25+ rides the literal 2.44 and act 26+ keeps it too
  (loop 25's ladder is 2.5 — `min(2.5, 2.44) = 2.44`); act 24 keeps ×2.38
  on [20] (`min(2.38, 2.44) = 2.38` — the march does not move, loop 23's
  seven-seed clear is the persistence pin, t1197/36.15). The literal
  ladder: dx 12.2 from loop 24 (loop 23 keeps ×2.38 — dx 11.9). The
  measurement slice 26 prescribed: [20] does NOT thread the ×2.44 march —
  the ledge watch 674.2@142[640-680] catches the knight mid-jump at tick
  473, dy 4.59 at (663.9, 137.4), identical trace across all seven probe
  seeds (the control never clears); the shrike's 13.58 near-miss inside
  the track window is NOT the hurt — the sky keeps its own clock (slice
  17's law), so at ×2.44 the shrike's trace is byte-identical and it is
  the planner's knight path that moves. The tier gets its OWN authoring
  per the slice-4 law: [21] = [20] with S5's east end reaching +4 px (756
  → 760 — the law's exact increment) paired with S4's east end pulled
  back 2 px (676 → 674 — slice 8's move on the needle under the watch
  that caught the control). The one-jump story is ALIVE at this cap (5
  clean C0s of 60 singles — all five eroded to 0.60, below the ≥15 floor)
  and the 1770-pair screen returns 261 clean candidates (delta 4:7, 6:53,
  8:85, 10:81, 12:35); the winner is the smallest delta carrying the
  law's END (east) and direction (outward). The zero-hit bar rides the
  new cap: **acts 25-26 clear at ×2.44** (minDy 17.46 at the shrike's
  wheel 640.7[620-730] tick 453 — the sky kind is this march's needle;
  the audit never trips; re-verified natively on the committed table,
  14/14 across seven seeds × loops 24/25, plus loop 23's persistence pin
  on the ×2.38 march, 7/7; act 25's Gate Keeper clears at t1235, act
  26's husk at t1150 — the parity law's two forms). [21] rides
  ×2.20/×2.14/×2.08/×2.02/×1.96 downward clean (36.38); ×1.78 clean
  (17.67); ×1.84 the audit repairs (48.0); the hits at
  ×2.38/×2.32/×2.26/×1.90/×1.72/×1.66/×1.60 are MOOT in-game — those
  marches belong to lower tables via the resolver. The cast is identical
  at loops 22-42 (fourteen spikers — shrikes capped at the three
  authored), so the one thread covers act 25+ as-is. Loops ≤ 23 stay
  byte-identical so RUN 23000 passes untouched (the bar ends on loop 16
  — act 25's clear lives above the window's edge, as every cap rise
  has). The next honest step is ×2.50, UNPROVEN — loop 25's ladder is
  2.5 exactly, so that rise pins the literal too and must re-probe
  contact-aware FIRST: slice 27's shape is measure-before-author — split
  only if the shared table does NOT thread.
- Slice 29's laws, on top — **the cap rose ×2.44 → ×2.50, the rise pinned
  the literal again, and the incumbent table did NOT cleanly thread the new
  march — the tier split again**: loop 25's ladder lands on 1 + 0.06·25 =
  2.5 EXACTLY (no tail), so act 26+ rides the literal 2.50; [21] at ×2.50
  clears 7/7 but the S5 ground needle at 752.5 within [680-760] grazes the
  knight at tick 562 (minDy 0.60, below the ≥15 floor), so the tier gets
  its OWN authoring per the slice-4 law: [22] = [21] with S5's east end
  reaching +4 px (760 → 764 — the law's exact increment), {x:704, x0:680,
  x1:764}. The measurement slice 27 prescribed: the 60-single sweep (±2/±4
  /±6 either end of the loop-21 band, loops 25/26, seed 1) returns 7 clean
  threads, ALL on the S5 needle (minDy 17.60) — x0−4, x1−4, x0−6, x1−6,
  x0+4, x1+4, x0+6 — six ride the west end or pull east inward, and the
  winner is the only delta carrying the law's END (east) AND direction
  (outward). The other 47 probes clear-phase-erode to 0.57-6.00; 6 trip the
  audit (i4.x1+2 / i4.x0−2 / i4.x1+6 at dy 33.15; i2.x1−4 0.16, i2.x0+4
  0.55, i2.x0+6 0.16). ONE thread suffices (the slice-25 shape, no pair).
  The resolver SPLITS at loop 25: loops ≤ 24 keep [21] at ×2.44 (`min(2.44,
  2.5) = 2.44` — the march does not move; act 25 keeps ×2.44 on [21],
  loop 24's seven-seed clear is the persistence pin, t1234/17.46) and loop
  25+ rides ×2.50 on its OWN [22]. The literal ladder: dx 12.5 from loop 25
  (loop 24 keeps ×2.44 — dx 12.2; loop 26's ladder is 2.56 — above the cap,
  min() takes 2.5). The zero-hit bar rides the new cap: **acts 26-27 clear
  at ×2.50** (minDy 17.60 at the shrike's wheel 636.2[620-730] tick 448,
  the knight at (630.2, 132.7) — the sky kind is this march's needle; the
  audit never trips; re-verified natively on the committed table, 14/14
  across seven seeds × loops 25/26, plus loop 24's persistence pin on the
  ×2.44 march, 7/7; act 26's husk clears at t1154, act 27's Gate Keeper at
  t1239 — the parity law's two forms). [22] rides ×2.44 clean (17.46),
  ×2.20/×2.14/×2.08/×2.02 clean (36.38), ×1.84 clean (14.10), ×1.78 clean
  (17.67); the hits at ×2.38/×2.32/×2.26/×1.96/×1.90/×1.72/×1.66/×1.60 are
  MOOT in-game — the resolver never sends [22] below loop 25. The cast is
  SEVENTEEN spikers at loops 25-42 (5 ground needles + 3 ledges + 3 leapers
  + 3 shrikes + 3 hunters — hunters ride gs.spikers since slice 28), so the
  one thread covers act 26+ as-is. Loops ≤ 24 stay byte-identical so RUN
  23000 passes untouched (the bar ends on loop 16 — act 26's clear lives
  above the window's edge, as every cap rise has). The next honest step is
  ×2.56, UNPROVEN — loop 26's ladder is 2.56 exactly, so that rise pins the
  literal too and must re-probe contact-aware FIRST: slice 29's shape is
  measure-before-author — split only if the shared table does NOT thread.
- Slice 30's laws, on top — **the cap rose ×2.50 → ×2.56, the rise pinned
  the literal again, and the incumbent table did NOT thread the new march
  NATIVELY — the tier split again**: loop 26's ladder lands on 1 + 0.06·26
  = 2.56 EXACTLY (no tail), so act 27+ rides the literal 2.56; [22] at
  ×2.56 clears 14/14 (hits 0, lives 3) but the AUDIT trips (the default
  plan hits and the escape commits at dy 33.15 — the clear rides the
  repair path, not the native thread), so the tier gets its OWN authoring
  per the slice-4 law: [23] = [22] with S5's east end reaching +2 px (764
  → 766 — slice 25's exact increment, the gate-side law carrier) AND S4's
  east end pulled back 4 px (674 → 670 — slice 8's move), {S4:
  626[600-670], S5: 704[680-766]} — the delta-6 pair in slice 27's shape,
  the pair whose trace differs from either single. The measurement slice
  29 prescribed: the 60-single sweep (±2/±4/±6 either end of the loop-22
  band, loops 26/27, seed 1) returns 5 clean threads — NONE carrying the
  law (the east end moving outward): S4.x0+6, S4.x1−4, S4.x1−6 at 33.15
  (t1281/1196), S5.x0−2 at 17.60 (t1239/1154), S5.x1−6 at 17.60
  (t1262/1177). The 1770-pair screen returns 212 clean candidates, 58
  law-carrying — and EVERY law-carrying pair is a delta-4 route-sharing
  family riding the west-end fixer S5.x0−2 (S1/S2/S3/S4.x1+2 carriers —
  inert, identical trace, or marginal at 17.67): law window-dressing,
  rejected (slice 29's taxonomy: "rides the west end" = non-law). The
  resolver SPLITS at loop 25: loops ≤ 25 keep [22] at ×2.50 (`min(2.5,
  2.56) = 2.5` — the march does not move; act 26 keeps ×2.50 on [22],
  loop 25's seven-seed clear is the persistence pin, t1154/17.60) and
  loop 26+ rides ×2.56 on its OWN [23]. The literal ladder: dx 12.8 from
  loop 26 (loop 25 keeps ×2.50 — dx 12.5; loop 27's ladder is 2.62 —
  above the cap, min() takes 2.56). The zero-hit bar rides the new cap:
  **acts 27-28 clear at ×2.56** (minDy 30.69 constant across all 14 runs
  — the pair's needle geometry is deterministic; the audit never trips;
  re-verified natively on the committed table, 14/14 across seven seeds ×
  loops 26/27, plus loop 25's persistence pin on the ×2.50 march, 7/7;
  act 27's Gate Keeper clears at t1225, act 28's husk at t1140 — the
  parity law's two forms). The candidate-A shape (S4.x1+2 + S5.x0−2 — the
  rejected delta-4 family) ALSO measures 14/14 at 17.67 but is rejected
  on the law: its carrier rides the west end. The cast is SEVENTEEN
  spikers at loops 26-42 (unchanged — hunters capped at the three
  authored), so the one thread covers act 27+ as-is. Loops ≤ 25 stay
  byte-identical so RUN 23000 passes untouched (the bar ends on loop 16 —
  act 27's clear lives above the window's edge, as every cap rise has).
  The next honest step is ×2.62, UNPROVEN — loop 27's ladder is 2.62
  exactly, so that rise pins the literal too and must re-probe
  contact-aware FIRST: slice 30's shape is measure-before-author — split
  only if the shared table does NOT thread natively.
- Slice 31's laws, on top — **the cap rose ×2.56 → ×2.62, the rise pinned
  the literal again, and the incumbent table did NOT thread the new march
  NATIVELY — the tier split again**: loop 27's ladder lands on 1 + 0.06·27
  = 2.62 EXACTLY (no tail), so act 28+ rides the literal 2.62; [23] at
  ×2.62 clears 14/14 (hits 0, lives 3) but the AUDIT trips on every seed
  (the default plan hits and the escape commits at dy 33.15 — the clear
  rides the repair path, not the native thread), so the tier gets its OWN
  authoring per the slice-4 law: [24] = [23] with S5's east end reaching
  +2 px OUTWARD (766 → 768 — slice 30's exact increment, the gate-side
  law carrier, NON-inert: the single trips the audit at t1215/1300) AND
  S4's east end pulled back 2 px (670 → 668 — slice 8's move halved),
  {S4: 626[600-668], S5: 704[680-768]} — the delta-4 pair, the smallest
  delta of the 17 no-audit non-inert law-carrying candidates from the
  1620-pair screen, the pair whose trace differs from either single. The
  measurement slice 30 prescribed: the 60-single sweep (±2/±4/±6 either
  end of the loop-23 band, loops 27/28, seed 1) returns 41 clean C0s —
  only four audit-free (the S4 singles at 15.36) and NONE carrying the
  law; the delta-6 S5.x1+4 family measures wider (33.15) but rides the
  larger delta (slice 27's smallest-delta law); the inert S1/S2/S4.x1+2
  families (15.36, identical traces) are window-dressing, rejected. The
  resolver SPLITS at loop 26: loops ≤ 26 keep [23] at ×2.56 (`min(2.56,
  2.62) = 2.56` — the march does not move; act 27 keeps ×2.56 on [23],
  loop 26's seven-seed clear is the persistence pin, t1225/30.69) and
  loop 27+ rides ×2.62 on its OWN [24]. The literal ladder: dx 13.1 from
  loop 27 (loop 26 keeps ×2.56 — dx 12.8; loop 28's ladder is
  2.6799999999999997 — a FLOAT TAIL below the literal, slice 22's shape,
  so the next rise measures float-exactness FIRST). The zero-hit bar
  rides the new cap: **acts 28-29 clear at ×2.62** (minDy 30.69 constant
  across all 14 runs — the pair's needle geometry is deterministic; the
  audit never trips; re-verified natively on the committed table, 14/14
  across seven seeds × loops 27/28, plus loop 26's persistence pin on
  the ×2.56 march, 7/7; act 28's husk clears at t1140, act 29's Gate
  Keeper at t1225 — the parity law's two forms). [24] rides ×2.56/×2.50
  clean downward (33.15) but ×2.44 takes hits (0/7, minDy 0.57) — MOOT
  in-game, the resolver never sends [24] below loop 27. The cast is
  SEVENTEEN spikers at loops 27-42 (unchanged — hunters capped at the
  three authored), so the one thread covers act 28+ as-is. Loops ≤ 26
  stay byte-identical so RUN 23000 passes untouched (the bar ends on
  loop 16 — act 28's clear lives above the window's edge, as every cap
  rise has). The next honest step is ×2.68, UNPROVEN — loop 28's ladder
  CARRIES THE FLOAT TAIL, so that rise measures float-exactness FIRST,
  then re-probes contact-aware: slice 31's shape is measure-before-author
  — split only if the shared table does NOT thread natively.
- Slice 32's laws, on top — **the arena is the sim's authored truth, and the
  fight does not move**: `yardArena(gs)` (sim.js) is the parity selector —
  odd acts the rampart yard, even acts the crypt under it — and it is
  display-side only. The sim's kinematics are byte-identical on both grounds:
  the same GROUND_Y (190), the same wall stops (756/1028), the same beat
  (804-1004), the same HP economy; armorcheck section 49 pins the parity and
  the selector's seed-independence. What changed is only what the player
  sees — the earth's vault instead of the night — so every proven march,
  thread and clear survives the second arena untouched. The DEV hooks follow
  p2warp's discipline: `warpGate` seats the knight at EXIT_X exactly (the
  atGate idiom) with a 24-tick grace — the spiker loop runs before the gate
  check inside step(), and the fight's own laws keep him safe after the seal.
- Slice 33's laws, on top — **the sky is a domain now: the walk line punishes
  the step too** (#8306 item 2). The hunter (#8142 item 2) already cruised the
  walk line at y 90-102, but its dive committed only on the watch — 60
  straight still ticks — and the planner's longest stand-run is 56, so on the
  march the hunter threatened only campers: a camper is hunted, a walker is
  missed. Slice 33's mover clause closes that: the dive commits on EITHER the
  watch expiring OR the watched knight's next step (watchX >= 0, |dx| >= 0.05
  — the first in-window tick never commits, watchX = -1, so walk-in-and-stop
  is the camper's case and every step of a march is a mover commit). Standing
  still is no longer shelter, and neither is stepping. Whether a dive LANDS is
  the drift math: contact is |dx| < 10, dy < 14, and the dive is solved ONCE
  against the commit position — a steady walker drifts 1.35 x fall ≈ 27 px
  clear (measured: a steady march's dive lands 27.76 px behind — the hunter
  never bites it), while the marches whose rhythm breaks inside a window eat
  the dive (loop 21's band #2: the march slowed to 0.61 px/tick over
  t340-358, ~11 px of drift, eaten at dy 13.26). Measured on the planner
  (loops 19-28, seed 1): the watch path NEVER fires — every march commit is a
  mover commit — and the bites land where the rhythm breaks (hits 1 on loops
  21/24-28, 0 on 19/20/22/23; armor absorbs, no life lost). The bars
  re-baselined: the per-act bar is `clear && lives === 3 && hits <= 1`
  (minDy now reads the NON-hunter kinds only — the hunter's dive clearance
  gets its own minHunter, so the needle floor is never read through a dive),
  and the sixteen-act march bar is `hits <= 2` (RUN 23000, seed 1: clears 16,
  hits 2, lives 3 — both bites hunter dives, dy 13.26). The census plus the
  three clauses (camper, tap-step, steady walker) are pinned by armorcheck
  section 45; the planner stays sky-blind — no new look, the audit's
  clone-and-step simulates the dive for free.
- The pot laws, on top — **pots are a score surface, nothing else**. Four
  smashable pots (x=90, 270, 540, 670) sit on the ground west of the gate
  (the keeper's yard at x≥744 is unreachable — the boss phase clamps `k.x`).
  A pot breaks on **player contact** (the knight walks or jumps into it), not
  on the torch: engine law 1 holds — bells, spikers, the golem and both fiends
  are the only targets in flight, and nothing else in the world is touched by
  the torch. So the torch economy, the planner and the attract timeline stay
  byte-identical. The pots drop **shards only** (`gift: null`): a protective
  gift (spread/shield/invincible) would absorb the exact hits the proven-
  geometry pins measure, and re-authoring those pins to fit pots would violate
  fidelity-beats-provability. Shard-only keeps the knight's physics
  power-independent (`k.vx`/`JUMP_V` never read `gs.power`), so the marches
  stay byte-identical and every pin stays green. The pots consume no `nextRand`
  (the gs.rng stream is untouched), and `stateHash` mixes the pot alive flags
  but not the fx queue. Bells remain the only **item** surface.
- Slice 17's laws, on top — **the fourth kind: THE SHRIKES** (#7753 item 2).
  One authored shrike joins per act from act 2, west to east (law 4's shape,
  law 3's authoring — the bands are literal, seed-independent: 180-280 over
  the first bell, 380-500 over the second, 620-730 over the third), band-locked
  in the **crown band**: the height band the jump arc's apex rides through
  (Euler apex ≈ 132.7, the contact window ±14), so the shrike threatens the
  knight exactly at jump apex — a standing or walking knight passes under it
  safely (|y − 190| ≥ 63 ≥ 14 always; the threat is jump timing, not ground
  presence). The wheel is a pure phase: y = 121 + 6·sin(wheel), the phase
  seeded by the authored x and advancing 0.09 rad/tick — no RNG anywhere, the
  sky is authored. The shrike keeps its own clock: its ground speed (0.9
  px/tick) never scales with the march (the leaper's law), so the band stays
  honest, learnable geometry at every act. The bite law makes the kill the
  climb: the band sits above the ground throw's peak (y≈166 — a ground needle
  can never reach it), so only a jump-throw (peak ≈106) or a platform throw
  (peak ≈124) bites — 350 points, the iron-and-red burst. The bands stay west
  of the gate and clear of the pit apex zones (the pit jumps are
  position-triggered — apex ≈ x 314.5 / 574.5, tier-invariant — and the hold
  law never holds them, so the sky must not cover a forced jump). The planner
  grows `jumpCrossesShrike` — an Euler-exact forward simulation of the arc and
  the wheel, predicted with the sim's OWN four lines (the prediction never
  lies about the sky) — and the skyHold clause holds spiker-triggered jumps
  whose apex rides through a live shrike's corridor; pit jumps never ask.
  `stateHash` mixes the shrike's y and wheel; the yard phase freezes the sky
  like every other foe. RUN rises 22500 → 23000: the hold law costs the run
  ~100 ticks by act 16 (clear#16's transition moved to tick 22451, its clear
  phase completing at 22601 — the window's old edge landed inside the
  sixteenth clear), and the bar is re-calibrated: the same sixteen acts,
  measured contact-aware, zero hits, ledger untouched.
- Slice 18's laws, on top — **the second colossus: THE HUSK** (#7753 item 3).
  The parity law: even acts are capped by the husk (loop 0 = act 1 is the
  established keeper fight; the empty suit joins from act 2), odd acts by the
  Gate Keeper — one gate law, two caps. The husk is ONE form, six torch bites
  (HUSK_HP 6, HUSK_SCORE 1500 paid at the down — the keeper pays 1000 + 2000
  across two forms), and its alphabet is its own: rise → pace → windup →
  charge → recover, plus down (its own state codes; `stateHash` mixes the kind
  FIRST, then the state code and the charge direction). The pace is an
  authored beat (x 804–1004 at speed 0.7 — closer than the keeper's 0.4), and
  the charge clock runs on HUSK_PERIOD 120 ticks of pace between charges. The
  windup is the pauldron-lowering telegraph (HUSK_WINDUP 22 — longer than the
  keeper's 18), and the direction is SOLVED AT THE RELEASE: toward the
  knight's side, pure — the same comparison the planner's law predicts with.
  The charge is the one kinematic the law proves: constant speed (HUSK_CHARGE
  2.8 px/tick) in a straight line to the wall stop (HUSK_WALL_W 756 /
  HUSK_WALL_E 1028 — clear of the sealed gate and the far wall); the only
  escape is the jump. The wall beat (HUSK_RECOVER 34) is beyond the body's
  reach — the contact set is pace/windup/charge, the keeper's own — but not
  beyond the hand: the bite set stays the keeper's (one torch, one bite).
  Enrage (hp ≤ 3) tightens the telegraph (14) and the window (22); the charge
  kinematic never changes. The husk throws NOTHING — bones stay empty through
  its fight, and the down opens the true clear exactly as the keeper's does
  (law 4, untouched). The fight is measured SHORTER than the keeper's (600
  ticks vs 685 — the charge rhythm bites faster than the volley's), so the
  eight husk acts compress the run by 680 ticks: act 17's clear moved from
  23883 to 23202 — RUN 23000 passes untouched, the same sixteen acts, zero
  hits, ledger untouched. The proof is the proof: the charge threads, or the
  bar goes red.
- Slice 19's laws, on top — **the hidden secrets: three niches in the wall**
  (#7753 item 4). The authored set (law 3 extends: `STAGE.secrets` is a
  literal, seed-independent, never rolled): {202,108}, {466,108}, {676,108} —
  each riding a platform, each standing 16–22 px off its bell so the bell
  route stays clean. The pots' contact law carries over whole: the knight's
  body is the hammer (law 1 — nothing in flight ever touches a niche), death
  cannot smash, and the band reads the feet against the niche's base
  (|dy| < 14 → the band (94, 122)). The geometry is what makes them HIDDEN:
  a ground jump apexes at 132.7 — Euler-exact, 190 − Σ(5.7 − 0.27n),
  n=1..21 — clearing the band's lower edge by 10.7 px, while a platform jump
  (tops 144–148, apexes 86.7–90.7) passes straight through. The march is
  every pinned run's spine, and every pinned run walks the knight east over
  every ground x: armorcheck's section 39 samples all three planner runs
  every tick (across the restart, where the wall rebuilds) and not one breaks
  a niche. The reward is the shard cache — +150, three pots' worth — score
  only: no gift, no icon, no rng spent, the seed stream untouched. Stage
  truth: respawn never touches `gs.secrets` (the bells' precedent); the loop
  restart rebuilds the wall whole via makeState. The hash mixes the alive
  flags (a break is sim truth), and publicState counts the sealed ones.
- `planner.js` — the autopilot: defence first (jump spikers inside 34 px, pit
  lips 14 px ahead), score with the torch inside the arc's descent window
  (56–96 px out). It drives the attract demo AND is armorcheck's no-hit bar.
  Slice 2 leaves it untouched — the no-hit proof stays power-free. Slice 3
  adds the **level law**: it reacts only to spikers in its own contact band —
  the same 14 px window the sim's contact rule reads — so a ledge watch it
  cannot reach is no business of a ground runner's pad (no blind jumps).
  Slice 5 adds the **keeper fight**: dodge a bone whose predicted landing (the
  arc re-solved with the sim's own integrator) sits on him, flee the body,
  keep the torch window — the colossus's tall body crosses the same 56–96 px
  band the spikers do — throw on the press edge only (law 2), and sense the
  walls (the sealed gate and the far gate are no exits). Slice 11 extends the
  level law to the bound — a leaper's coil is a live grenade (the jump holds
  unless the landing beat opens), and a bound in the air is a landing spot
  with a clock on it (fled with the same pure-solution solver) — and adds
  **the measured audit**: at the platform-landing decision, candidate
  maneuvers run on clones of the live state through the REAL step()/plan(),
  and the first that reaches the gate clean takes over — but only when the
  default plan would take a hit or die, so a zero-hit act can never trip it.
  Slice 17 adds **the sky hold**: a spiker-triggered jump whose apex rides
  through a live shrike's corridor does not go — the arc is solved against the
  shrike's own clock, Euler-exact (`jumpCrossesShrike`); pit jumps never ask,
  being position-triggered and tier-invariant. Slice 18 adds **the charge
  law**: `planHusk` is the keeper's vocabulary minus the bones (the husk
  throws nothing — there is no landing to sense), and `huskChargeCleared`
  forward-simulates the jump's arc against the husk's charge line — constant
  speed to the wall stop, the stop ending the charge — and fires on the
  FIRST tick whose arc carries the knight over the body band through the
  ENTIRE overlap window (the shrike's hold law is the same prediction run
  backwards). The arc is PURE VERTICAL — the law's pad drops the march's
  default eastward walk, because the sim predicts a constant-x knight (the
  drift once cost a hit per fight — the arc met the husk three px late on
  the descent). The charge speed never changes (enrage tightens the
  telegraph and the window, never the kinematic), so one arc family proves
  every charge.
- `art.js` — the look: 256×224 pixel ink (fillRect + pixel discs only), our
  own 3×5 HUD font, the knight drawn from the feet up (plated vs. the red
  tunic — the peel is legible at a glance), the signature collapse (#7505:
  hitstop tremor → backward stagger → the plates strip mid-fall → the beat
  in the undershorts → fade, all inside the old 72-tick curtain), the
  parallax night
  castle, the camera (`camXOf`) and the HUD (corner-clearance law #2899: the
  top corners stay empty). Slice 2 adds the bells (swaying bronze on stone
  brackets, a glint every 90 ticks), the gifts (fanned torches / shield /
  cross, breathing glow, a hover-pixel once settled), the holy light (a gold
  glow + orbiting sparks behind the knight, blinking out in its last second),
  the shield bubble (a pixel ring over him), and the gift strip on the HUD.
  Slice 3 lets the spiker stand where its y says — the ledge watches pace the
  platforms under their bells — and the walk cycle keeps pace with the
  quickened march. Slice 5 paints the yard: the two-form colossus (the stone
  shell — the wall's own family, older and colder — and the ember within,
  charred stone with cracks of fire), its authored states (rise through the
  stone, the windup's raised bone arm, the rattling break, the revived ember,
  the spent heap), the spun volley bones, the sealed portcullis, the far
  gate, the old bones stuck in the walkway, and the keeper's HP bar under the
  score (top center, and only while the fight is live). Slice 11 paints the
  bound: cold steel, bluer and darker than the needle's grey, in three authored
  poses — the coil's sunk wedge that shivers and GLARES its eye slit in the
  wind-up beats, the arrowhead in the air with the spring legs trailing and
  the spikes streamed back along the arc, and the squash of the landing beat
  with the eye DIMMED (the torch's window, drawn as the vulnerability it is).
  Slice 18 paints the husk: the empty suit in its authored states — the rise
  through the stone at the east end, the DARK slit at pace (nothing home to
  light it), the pauldron-lowering windup with the slit GLARING and a
  one-pixel tremor, the head-down charge with its low deterministic dust
  trail, the slumped wall beat cooling back to dark, and the collapse: a
  crumpled heap of plate, the helm tipped aside, the last red pixel going out
  — plus the husk's HP bar under the score (one form, six bites, the suit's
  own red). Slice 19 paints the niches: the sealed stele (a darker mortar
  panel, a seam frame, a hairline crack, and a glint every 130 ticks — the
  bells' own rhythm, dimmer) and the open alcove (ink interior, chipped sill,
  two cool shard sparks, rubble at the foot) — drawn behind the cast, never
  refilling and never warming: the torch flame stays the only warm light on
  the rampart.
- `sounds.js` — SFX recipes walked by the shell through `AudioController`
  (synthesized at runtime, nothing before the first gesture). Slice 2 adds the
  bell's ring (a struck bronze partial pair), the grab's rise, and the
  shield's pop. Slice 3 adds the act's cry — a rising war horn over a drum
  click — when the restart hands the rampart to the next act. Slice 5 adds
  the yard's voices: the gate's slam, the stone chip of a bite, the shell's
  shatter, the ember's rise, the colossus's fall, and the bone's throw,
  clack and crack. Slice 11 adds the bound's three beats: the coil's wind
  (a low ratchet click), the bound's rise (a short heavy sweep over the
  launch), and the landing's thud — the heaviest footfall on the rampart.
  Slice 18 adds the husk's voices: struck IRON, not stone — the hollow plate
  ring of a bite (a fifth above the keeper's chip, nothing inside to absorb
  it), the charge's grinding sweep under the dust, and the fall: iron hitting
  iron one last time, the only colossus whose fall carries no fire. Slice 19
  adds the niche's voice: secretbreak — a stone-over-mortar crack with two
  cool upper partials; the wall gives, cold.
- `attract.js` — the one-message-at-a-time cycling copy.

Juice (particles, shake, flash, popups — including the strip cry "MY PLATES!"
and one line per gift, and the gift's own settle — `iconland`, #8142 item 4:
the bell's drop and the gift pot's pop land their icon in the gift's colour,
a beat quieter than the pickup that follows) lives in `index.jsx` and never
reaches sim state — the sim emits the event tag, the shell draws it.
Controls: Arrows/d-pad walk and jump (up is the leap), SPACE throws the torch
— the spread rides the same button. The two-player race (slice 21) adds a
second pad on the keyboard alone — P2 walks with A/D, leaps with W, throws
with F, the repo's two-player convention — and never a second touchpad (Jon's
law). The seed decorates the run: the stage is authored, the bell's contents
are seeded, and seed + pads always agree.

**Rival run and the two-player race (#7753 item 6, slices 20–21).** An opt-in
race mode. Jon's multiplayer law: the CPU is the default opponent; a second
human is a desktop keyboard option, never a second touchpad. Press `2` on the
attract — or tap the RIVAL RUN button — and the shell holds a second
`makeGame` on the same seed (the same authored stage) and flies it with
`plan()`, the planner that also flies the attract demo. The rival starts 12 px
behind: a give against a flawless no-hit autopilot, and it keeps the two
knights from spawning on top of each other. Press `3` (slice 21 — keyboard
only, no attract button) for the two-player race: player two takes a same-seed
twin of the stage on the WASD + F pad, at full opacity in green heraldry.
First knight across `EXIT_X` (phase → `boss`) wins the race; a downed knight
loses it where it stands. The verdict resolves inside the loop iteration that
crosses the boundary — the same discipline `finish()` keeps — and a same-tick
double crossing goes to the player; the two-player verdict names the winner,
and the run-back keeps the mode. Both opponents' fx queues drain silently (a
race is not two cabinets); the race reads through nameplates and a live
AHEAD/BEHIND tag. art.js grew the palette hook the opponents ride through:
`paintKnight` takes an optional skin bundle — `RIVAL_SKIN`, cool machine
steel and a blue crest under the ghost's translucency, or `P2_SKIN`, green
plates, tabard and crest. The solo path is byte-identical: no skin is passed,
and the contract, armorcheck's pins and the top-score ledger never see the
race. Slice 32 paints the second arena: `paintWorld` branches on the sim's
`yardArena` — in the crypt the night stops at the vault (earth gradient and
strata, the collapsed ceiling's teeth, the one rib of the vault still whole,
swaying chains, the thread of moon through the collapse's eye, vault water
finding the floor), the face sunken one step warmer (rubble foot, mineral
damp, the buried arches of the room the stone once held), the seal a fallen
lintel with no crest, bone heaps at the wall's foot, the column drum the
fall brought down, and torches east of the gate with the light pools they
cast — all hashed ink, no RNG anywhere.

## Verify

```bash
npm run armorcheck        # 257 laws in plain Node: the economy, the torch arc,
                          # the one-torch law, the fixed sequence, the no-hit
                          # autopilot clear, seed+pads determinism — plus the
                          # slice-2 laws: the bite-and-spend, the settle-and-
                          # grab, the volley/fan/bite, the shield-as-third-
                          # layer chain, invincibility + the pit, death-
                          # revert, loop-restore, the seeded literal orders
                          # (seeds 1 and 42) and a powered determinism run —
                          # plus the slice-3 laws: the measured escalation
                          # ladder, the authored watch order (seed-
                          # independent), THE bar across the escalation
                          # (twelve acts, zero hits, determinism across the
                          # restarts), the restart's loop event, and the
                          # level law in both directions — plus the slice-4
                          # laws: the cap at ×1.5 and the literal ladder
                          # rungs past the old ceiling, the per-tier tables
                          # (literal, seed-independent, ground-only — the
                          # ledges hold), and the twelve-act zero-hit bar
                          # spanning the new ramp — plus the slice-5 laws:
                          # the seal and the rise, the authored beat, the
                          # volley as pure solution (zero randomness spent),
                          # the economy extended into the yard (bone, body,
                          # shield, holy light), the two-form finale on real
                          # bites, death-in-yard re-arming, the hash covering
                          # the keeper, and the twelve-fight zero-hit bar —
                          # plus the death theater: the collapse authored in
                          # order (literal tick marks), the plated pit death
                          # stripping mid-fall, the curtain still at 72 —
                          # plus the slice-6/7/8 laws: the cap ladder at
                          # ×1.72 (literal rungs, dx 8.6), the resolver
                          # (act 12 ×1.66 / act 13+ ×1.72, one cap table
                          # serving both marches), the cap tables literal
                          # and seed-independent, the ×1.72 tier threading
                          # the authored geometry at its exact march, and
                          # the thirteen-act zero-hit bar spanning the
                          # new ramp — plus the slice-10 laws: the cap
                          # ladder at ×1.78 (literal rungs, dx 8.9), the
                          # resolver (one cap table serving THREE marches —
                          # act 12 ×1.66 / act 13 ×1.72 / act 14+ ×1.78),
                          # slice 8's ×1.72 proof pinned the way the
                          # transfer law pins ×1.60, the ×1.78 zero-hit bar
                          # at acts 14-15, the contact-aware thread floor
                          # (every contact-window pass clears the band),
                          # and the fourteen-act zero-hit bar spanning the
                          # new ramp — plus the slice-11 laws: the measured
                          # audit (the ×1.60 transfer death REPAIRED — audit
                          # ON clears it ledger-untouched, the OFF pin keeps
                          # the death geometry at x≈647.7; audit
                          # determinism), the bound's authored beat (coil 42
                          # / leap 36 / recover 26, measured from the sim's
                          # own event stream), the literal bands (every
                          # landing the authored end, seed-independent), one
                          # bite one pop, and the yard freeze — plus the
                          # slice-12/13/14/15/16 laws: the cap ladder at ×2.08
                          # (literal rungs through ×2.08, dx 10.4, the
                          # float-exact landing — 1 + 0.06·18 has no float
                          # tail), the resolver split (act 16 ×1.90 / act 17
                          # ×1.96 / act 18 ×2.02 / act 19+ ×2.08), the per-tier
                          # tables literal and seed-independent, the
                          # contact-aware thread floor at each new march (minDy
                          # 33.8 — the gate leaper's crouch), and the zero-hit
                          # bars spanning the ramp at each new cap (sixteen acts
                          # at RUN 23000 — re-calibrated for the sky, then
                          # passing untouched under the husk's compression —
                          # act 18 at ×2.02, acts 19-20 at ×2.08) — plus the
                          # slice-22 laws: the cap ladder at ×2.14 (act 20
                          # rides the FLOAT TAIL 2.1399999999999997 — pinned
                          # to the exact double; act 21+ the literal — dx
                          # 10.7 both), the resolver split (act 19 ×2.08 on
                          # [16] / act 20+ ×2.14 on [17]), the table literals
                          # and seed-independence (S2's AND S5's east ends
                          # each +2 px), the contact-aware thread floor at
                          # the tail's march (minDy 48.0 — the audit never
                          # trips: the first cap where NO single patch
                          # threads, the pair sweep measured 80 clean
                          # candidates), and the zero-hit bars (acts 20-21 at
                          # ×2.14 — t1152/t1237, 14/14 native) — plus the
                          # slice-23 laws: the cap ladder at ×2.20 (loop
                          # 20's ladder = 2.2 EXACTLY — the rise pins the
                          # literal, dx 11; act 21+ the cap persisting at
                          # ×2.20), the resolver split (act 20 ×2.14-tail
                          # on [17] / act 21+ ×2.20 on [18]), the table
                          # literals and seed-independence (S2's, S4's AND
                          # S5's east ends each +2 px), the contact-aware
                          # thread floor at the literal's march (minDy 48.0
                          # — the audit never trips: the first cap with NO
                          # single patch AND no pair — the triples screen
                          # measured 242 clean candidates, 16 at ≥15), and
                          # the zero-hit bars (acts 21-22 at ×2.20 —
                          # t1236/t1151, 14/14 native) — plus the
                          # slice-24 laws: the cap ladder at ×2.26 (loop
                          # 21's ladder = 2.26 EXACTLY — the rise pins the
                          # literal again, dx 11.3; act 21 keeps ×2.20 —
                          # min(2.2, 2.26) = 2.2, loop 20's seven-seed
                          # clear is the persistence pin), the resolver
                          # split (act 21 ×2.20 on [18] / act 22+ ×2.26 on
                          # [19]), the table literals and seed-
                          # independence (S4's east end +4 px AND S5's +2
                          # px — the 1770-pair screen's 24-route-sharing
                          # family at minDy 33.15; all 120 delta-6 triples
                          # DEAD, the triples screen's smallest clean delta
                          # 8), the contact-aware thread floor at the
                          # literal's march (the audit never trips — a
                          # clean C0 by construction), and the zero-hit
                          # bars (acts 22-23 at ×2.26 — t1144/t1229,
                          # 14/14 native) — plus the
                          # slice-17 laws: the sky joins one per act from act 2
                          # (authored bands, seed-independent), the wheel as
                          # pure phase (hash-for-hash, the seed unspent), the
                          # crown band taking the apex (strip, not shield), the
                          # walkway as safe ground (the sky takes the jump, not
                          # the march), the shrike spending like the needle (the
                          # sky pays 350), the ground throw peaking below the
                          # band, the hold law, the yard hold — the colossus
                          # stills the rampart — and the hash covering the
                          # shrike — plus the slice-18 laws: the parity law
                          # (act 1 the keeper, act 2 the husk, alternating —
                          # authored, never rolled), the husk rising authored at
                          # the east end (six bites), the rise insubstantial,
                          # the 22-tick windup as the telegraph, the charge a
                          # constant 2.8 px/tick line solved toward the knight
                          # (west when he stands west, east when he stands
                          # east), the fight spending no randomness (the seed
                          # stream untouched), the husk throwing NOTHING (the
                          # pattern is body-only), the planner winning it
                          # zero-hit, the charge lethal without the jump law
                          # (the jump IS the dodge — edge-keyed, once per
                          # charge, the arc clearing the body band on every
                          # overlap tick), the torch biting the pace body (one
                          # torch, one bite), the slumped suit still biting
                          # (the recover is the torch window), the charge
                          # taking no bite, the last bite dropping the suit
                          # (1500 paid, the collapse opens), the husk's down
                          # paying the clear, the enrage deltas (the telegraph
                          # 22 → 14, the window → 22, the unhuraged running
                          # its 22), the pace and charge bodies as weapons
                          # (contact strips the armor), the spent recover body,
                          # the hash covering the husk, and the public state
                          # carrying the kind — the HUD reads the second
                          # colossus — plus the slice-19 laws: the authored
                          # niches (literal, seed-independent, west of the
                          # gate, each riding a platform and standing off its
                          # bell), the march never breaking one (three planner
                          # runs sampled every tick, across the restart), the
                          # dead band measured (a ground jump's minDy 24.7
                          # under every niche), the break through the real
                          # contact law (a platform jump, +150, the bells
                          # clean), law 1 (a torch placed dead-center in the
                          # band flies through), the shortcut's refusals (no
                          # rng spent), death keeping the stage truth, the
                          # loop restoring the wall whole, the hash covering
                          # the alive flags, and the public state counting
                          # the sealed ones — plus the slice-32 laws: the
                          # arena selector (yardArena is the sim's authored
                          # parity truth — odd acts the rampart yard, even
                          # acts the crypt under it — and it is seed-
                          # independent), the parity that both arenas are the
                          # SAME floor (GROUND_Y, the wall stops 756/1028 and
                          # the beat 804-1004 ride the shared constants; the
                          # keepers stand at y=190 on both grounds), and the
                          # fight byte-identical under the second sky — the
                          # selector moves only the ink
npm run lint:armoroptional
```

## Honest gaps

- **CLOSED (#8392) — ×2.62+ shipped: slice 31 raised the cap ×2.56 → ×2.62
  and authored [24] — the road here: the permissive streak ended at
  ×2.38; ×2.44 rode
  [21], ×2.50 rode a freshly authored [22] and ×2.56 rode a freshly
  authored [23]** — slice 30's measurement: [22] does NOT thread ×2.56
  NATIVELY (clears 14/14 — hits 0, lives 3 — but the AUDIT trips: the
  default plan hits and the escape commits at dy 33.15, so the clear rides
  the repair path, not the native thread), and the 60-single sweep (±2/±4
  /±6 either end of the loop-22 band, loops 26/27, seed 1) finds 5 clean
  threads — NONE carrying the slice-4 law (the east end moving outward):
  S4.x0+6, S4.x1−4, S4.x1−6 at 33.15, S5.x0−2, S5.x1−6 at 17.60. The
  1770-pair screen's 58 law-carrying pairs are ALL delta-4 route-sharing
  families riding the west-end fixer S5.x0−2 (carriers inert — identical
  trace — or marginal at 17.67): law window-dressing, rejected. The
  winner is the delta-6 pair in slice 27's shape: the gate-side law
  carrier S5.x1+2 (764 → 766, slice 25's exact increment) paired with
  S4's east end pulled back 4 px (674 → 670 — slice 8's move), so [23] =
  [22] with 626[600-670] and 704[680-766]. The tier SPLITS at loop 25:
  loops ≤ 25 keep [22] at ×2.50 (`min(2.5, 2.56) = 2.5` — the persistence
  pin: loop 25's seven-seed clear, 17.60/t1154) and act 27+ rides ×2.56
  on [23] (the bar: 14/14 native across seven seeds × loops 26/27 — act
  27's Gate Keeper t1225, act 28's husk t1140, the parity law's two
  forms; minDy 30.69 constant; the audit never trips). The rise pinned
  the LITERAL again — `1 + 0.06·26` = 2.56 exactly, no float tail. The
  cast at loops 26-42 is SEVENTEEN spikers (unchanged), and loopMult caps
  at the literal for every loop 26+, so the one thread covers act 27+
  as-is. The next rise (×2.62 — the cap's next honest step) must FIRST
  measure float-exactness: loop 27's ladder lands on `1 + 0.06·27` = 2.62
  exactly (NO tail — the rise would pin the literal), but loop 25's
  ladder is 2.5 (below ANY cap ≥ 2.5) and loop 26's is 2.56, so act 27's
  march does NOT move under ×2.62 — `min(2.56, 2.62) = 2.56` — and act
  28+ would ride the literal 2.62 on the shared [23] IF the re-probe says
  it threads natively (slice 30's shape: measure FIRST, author [24] only
  if [23] does NOT thread). The re-probe said [23] does NOT thread: it
  clears 14/14 at ×2.62 (hits 0, lives 3) but the AUDIT trips on every
  seed (dy 33.15 — the repair path), and the 60-single sweep (±2/±4/±6
  either end of the loop-23 band, loops 27/28, seed 1) returns 41 clean
  C0s — only FOUR audit-free (the S4 singles at 15.36), NONE carrying
  the law — while the 1620-pair screen returns 784 clean, 305
  law-carrying, 17 no-audit non-inert: the delta-4 S5.x1+2 family is
  the smallest delta carrying the law (the delta-6 S5.x1+4 family
  measures wider at 33.15 but rides the larger delta — slice 27's
  law; the inert S1/S2/S4.x1+2 families at 15.36 are window-dressing,
  rejected). Slice 31 authored [24] = [23] with the gate-side carrier
  S5.x1+2 (766 → 768 — slice 30's exact increment, NON-inert: the
  single trips the audit at t1215/1300) paired with S4's east end
  pulled back 2 px (670 → 668 — slice 8's move halved): 626[600-668]
  and 704[680-768]. The tier SPLITS at loop 26: loops ≤ 26 keep [23]
  at ×2.56 (the persistence pin: loop 26's seven-seed clear,
  30.69/t1225) and act 28+ rides ×2.62 on [24] — the bar 14/14 native
  across seven seeds × loops 27/28 (act 28's husk t1140, act 29's Gate
  Keeper t1225; minDy 30.69 constant; the audit never trips). The rise
  pinned the LITERAL — `1 + 0.06·27` = 2.62 exactly — but loop 28's
  ladder carries the FLOAT TAIL (2.6799999999999997, below the literal
  — slice 22's shape): the next rise (×2.68) measures float-exactness
  FIRST, then re-probes contact-aware.
- **CLOSED (#8306) — the crypt under the rampart shipped: slice 32 gave the
  even acts their own ground** — the parity law now picks the ground as well
  as the colossus: odd acts the Gate Keeper on the moonlit rampart yard, even
  acts the husk in the crypt under it (earth vault, chains, sunken masonry,
  the fallen-lintel seal). The fight's kinematics are byte-identical — the
  selector is display-side truth and armorcheck §49 proves both arenas are
  the same floor. The original body, for the record: slice 18 gave the second
  boss its seat: odd acts the Gate Keeper, even acts the empty suit (the
  parity law). But both cap the SAME yard — same gate, same stone, same
  clear; the colossi scale in HP and bite economy, not in arena. The bonus
  stage is still owed: the original gives every stage its own ground, and
  ours is one yard for all.
- **CLOSED (#8306) — the sky is a domain: slice 33 gave the walk line its
  second clause** — the shrike (#7753 item 2) took the sky's seat — the bells
  gave the platforms a reason to exist, the watches put them to work, the
  bounds guard the gate approach, and the rampart's stone carries five depths
  of its own (#7772, item 1) — but the sky stayed a band: one wheeling foe per
  act that threatens only at the jump apex, and the hunter that took the walk
  line (#8142 item 2) dived only on the watch, so nothing struck the knight
  who simply walked. Slice 33 (#8306 item 2) gave the walk line its mover
  clause — the dive commits on the watched knight's next step as well as on
  watch expiry — so the vertical dimension is a pressure on the march too:
  standing still is no longer shelter, and neither is stepping. The shelter
  that remains is earned geometry, not immunity: the dive is solved ONCE
  against the commit position, so a steady march drifts clear (measured
  27.76 px, outside the |dx| < 10 contact window) while rhythm breaks inside a
  window eat the dive. The planner stays sky-blind, and armorcheck section 45
  pins the census (loops 19-28: every band commits exactly once, every commit
  a mover commit) and the three clauses by hand. The original body, for the
  record: one wheeling foe per act threatening only at the jump apex; nothing
  striking the knight who simply walks; the vertical dimension reading as a
  timing lesson, not a threat.
- **CLOSED (#8526) — the hidden niches hide gifts: the walkway's second item
  surface.** The original's hidden spots hide items, not just score ("the
  original hides more than bells"), and the niches were the one hidden surface
  that could carry them: the pots stay shards-only because the march
  body-smashes every ground pot (a ground gift would be absorbed by the very
  runs whose proof it would rewrite — the ×1.60 transfer law, the ×1.78
  thread), but a niche lives OFF the proven march by geometry (the contact
  band (94,122) sits in the dead air above a ground jump — apex 132.7,
  Euler-exact; only a deliberate second jump from a platform passes through
  it). #8526 gives each niche a literal AUTHORED gift — west to east, the
  direction of the player's own march: **spread, shield, inv** — that pops out
  of the break on the bells'/pots' own icon economy (drop, settle, pickup —
  one code path for every item surface) beside the +150 shard. The measured
  route: the real jump that breaks the niche also takes the gift hold
  (chest-first, mid-air) — the reward for finding a hidden spot is the gift
  itself, no detour. Every law holds: no `nextRand` draw (the seed stream is
  byte-identical across all three breaks — the bell's draw stays the seed's
  only gift consumer), death takes the gift back like every other (the squire
  re-plates, back to the torch), broken niches stay broken through respawns
  (stage truth), and no proven run ever absorbs one (every pinned march walks
  east clean: no icon banked, no power worn). The pots keep their shards-only
  law (+50, the body is the hammer, the torch never); the bells keep the
  seeded draw. `armorcheck` §39 grows six gates (the authored gift table, the
  real-contact pop for all three niches, the seed-untouched stream,
  death-takes-it-back, the march-ends-clean law) — 267/267, mutant-proved:
  the gift pop disabled → the three gift gates red, restored → green. The
  original body, for the record: the bells are the only item surface; the pots
  and the niches are authored shards-only; no candles; the original hides more
  than bells.
- **CLOSED (#8067 #8142 #8306)** — **The named cast speaks in eight registers** — the polish pass (#8067 item 4)
  gave the cast authored lines on four formerly-silent events, cycled by
  display-layer counters (no RNG, the seed stream untouched): SIR ORRIC's fall
  when the torch goes out (`death`), his cry on the first throw of each act,
  the colossus keeper's dying words (`keeperdown`), and the husk's own lines as
  it falls (`huskdown` — the empty suit that answers everything with silence
  speaks last). The two peaks followed (#8142): the gate's seal and the held
  stage each carry a SIR ORRIC register (`ORRIC_SEAL`, `ORRIC_HOLD`), drawn on
  their own line beneath the wake banner and the clear bonus, cycled by their
  own counters. The sentries answered last (#8306 item 3): they were the one
  named character that died silent, their voice being nothing but the act
  banners — now the ground sentries murmur their own falls (`SENTRY_FALL` on
  `pop`, torch-iron grey) and the sky kind answers in its red-eye red
  (`SHRIKE_FALL` on `shrikedie`), each pushed as a low murmur under the main
  line so a banner never loses its voice. The rival run and P2 share the
  tables — the voice belongs to the cast, not the instance.
- **DISCLAIMER** — **Race runs stay out of the top-score ledger** — deliberate, not a gap: a
  race is a duel, not a score chase, so neither the rival run (#7753 item 6,
  slice 20) nor the two-player race (slice 21 — press `3`, P2 on WASD + F)
  ever writes `topScore`. The CPU is the default opponent and the keyboard is
  the second human's door, per Jon's law; no touchpad follows either.
- **SHIPPED (#8552) — the plates get a readout of their own (scout, SCOUT ARMOR OPTIONAL #7294, slot b):** law 1 makes the armor the health bar ("one hit strips it, the next hit kills; no regen — only a respawn restores the plates"), but the bottom strip carried only the spare helms, the worn gifts and the ACT counter — the knight's own plates, the most dangerous number in the game because the hit after they leave is the drop, were legible only on a 16 px sprite mid-fight, under shake, flash and the mercy blink. #8552 seats a breastplate pip on the strip beside the helms: full steel while the plates are on, an empty frame blinking the suit's red the moment they are not, so the health bar reads at a glance instead of by squinting at the knight. Display-side ink — `armorcheck` imports the sim and the planner and never sees `art.js`, so every gate and every proven march stands untouched.
- **SHIPPED (#12051) — the dead answer the torch (scout round 2, SCOUT ARMOR OPTIONAL #7294, slot e):** the scout played the stage against the original and found the one law ours never learned: here the slain stay slain — a torch-bitten sentry fell and the stone kept it — while Ghosts 'n Goblins keeps answering the march with its dead. #12051 gives the bite an answer: the fall leaves a corpse on the stone (a dark wedge and one pale helm dot, darker than the night, so the rise reads as an answer and not a repaint; the sky's dead leave none — the wind keeps them), and SOUL_TICKS (60) later the soul lands and the sentry stands back up at its fall in its own kind's authored state — the wheel's phase and the hunter's cool re-derived from x exactly as makeGame does (law 3's shape: no roll, no rng) — over a pale wisp burst, a held low tone and a one-pixel shake. Once per act: the second bite is final, the ledger and the score untouched, the soul spends no rng. The rise only goes where the knight is SOUL_GAP (110 px) away — the corpse is a promise, never an ambush under the feet of the one who made it — and that one clause is what keeps the proven thread honest: every planner window is forward (the threat scan, the behind-threat law, the arc and shrike solves) and the measurement's pass-window is ±10 px, so the risen are scenery to the automaton by geometry, not by a skip — the zero-hit bar rides byte-identical (armorcheck 272/272; §50's five gates pin the bite clock, the waiting soul, the rise, the untouched ledger and the final second bite) while the human who lingers, doubles back or dies into a stage that keeps its truth meets the risen walking. The in-game proof: the live-sentry count answers 5 → 4 → 5 with the kills ledger held (slot-e probe, zero pageerrors; corpse and risen captured).
