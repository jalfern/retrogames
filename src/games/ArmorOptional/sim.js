// ARMOR OPTIONAL — sim.js · the two-hit economy, the arcing torch, one fixed stage.
// Pure module: no React, no DOM, no Math.random — every random the SIM consumes
// comes from the seed (and slice 1's stage is a FIXED sequence, so the sim is
// pad-deterministic by construction). Juice lives in index.jsx/art.js only.
//
// The laws (issue #7417, faithful to Ghosts 'n Goblins, Capcom 1985):
//   1. The armor IS the health bar: one hit strips it, the next hit kills.
//      No regen — only a respawn restores the plates.
//   2. The torch arcs (a parabola, spinning) and only ONE is on screen at a
//      time: the next throw waits for the last to land or expire.
//   3. Levels are fixed sequences: this stage's ground, platforms, spiker
//      placements and exit are authored, never rolled.
// Slice 1 scope: move/jump/throw, one stage, one enemy type (the spiker).
// Slice 2 (#7417 law 2b): the power-up drops — the warning bells ring and drop
// the spread shot, the shield and brief invincibility; death reverts to the
// torch. The one-throw cadence law is untouched: the hand still waits for the
// primary; the fan rides along with it.
// Slice 4 (#7417 law 4, unlocked): the ramp outruns the act-1 geometry — the
// tiers past ×1.3 ride per-tier authored ground watches (TIER_TABLES) and the
// cap rises ×1.3 → ×1.5. Measured per tier at its exact march; the ledge
// watches and the economy never change.
// Slice 5 (#7417, the two-form finale): the gate no longer ends the act —
// crossing it SEALS the rampart behind you and opens the KEEPER'S YARD
// (the authored fourth ground segment, 768→1040), where the gate keeper caps
// every act: a stone colossus on an authored beat (law 3 extends — never
// rolled) that lobs bone volleys down pure parabolas aimed at the knight's
// position at the throw (no RNG — the sim spends none for it). Five torch
// bites shatter the shell; it RISES AGAIN as the ember within — seven bites,
// a wider beat, a three-bone fan — and the true clear opens. The armor
// economy is EXTENDED, never changed: bones and body obey the same ledger
// (strip → mercy → death; the shield absorbs; the holy light freezes it).
// Honest gaps (README): more stages, more enemy types, ×1.6+ (unproven — no
// table transfers across the phase chaos).

export const W = 256, H = 224
export const FIXED_DT = 1000 / 60

export const CFG = {
  WALK: 1.35,        // px/tick — the cabinet's knight has no run button
  JUMP_V: -5.7,      // fixed-arc jump impulse (apex ≈ 60 px)
  GRAV: 0.27,        // knight gravity, px/tick²
  GRACE: 96,         // ticks of flashing mercy after the armor strips
  TORCH_VX: 3.1,     // torch throw speed, px/tick (faces the way he looks)
  TORCH_VY: -1.9,    // the arc: thrown slightly up, then gravity wins
  TORCH_G: 0.155,    // torch gravity — lighter than the knight, it floats
  TORCH_LIFE: 200,   // ticks before an orphan torch expires
  SOUL_TICKS: 60,    // scout round 2 (#12051): the soul's arrival after the bite
  SOUL_GAP: 110,     // … and the knight's back: the rise waits until he is this far
  LIVES: 3,
  GROUND_Y: 190,     // top of the rampart walkway
  STAGE_W: 1040,     // three screens of fixed sequence + the keeper's yard
  EXIT_X: 744,       // the gate — slice 5: it SEALS the act and opens the yard
  RESPAWN_X: 24,
  DEATH_TICKS: 72,   // the whole collapse, hitstop to fade — the curtain at 72
  DEATH_HITSTOP: 8,  // the rigid beat: the impact holds before the fall begins
  DEATH_LAND: 24,    // the backward stagger lands (the thud) by this tick
  DEATH_STRIP: 30,   // the plates leave HERE — the signature peel mid-collapse
  DEATH_FADE: 52,    // the fade begins; the beat in the undershorts runs to here
  LAND_TICKS: 8,     // look slice (#7572): the landing beat — knees take the fall
  TURN_TICKS: 7,     // look slice (#7572): the turn beat — a grounded pivot, not a snap
  HURT_TICKS: 12,    // look slice (#7572): the recoil beat when the plates strip
  CLEAR_TICKS: 150,  // the STAGE HELD banner before the loop restarts
  SPIKER_SPEED: 0.5, // the spiker's patrol crawl
  SPIKER_SCORE: 150,
  CLEAR_SCORE: 1000,
  // ---- slice 2: the bells and the gifts ----
  BELL_HIT_W: 10,    // the torch's bite on a bell — half-width
  BELL_HIT_H: 14,    // …and half-height (a ground throw peaks at y≈166 and
                     // can never reach a bell band; only a platform or a
                     // jump-throw can ring one — the attract bar stays pure)
  ICON_POP_V: -1.3,  // the gift pops out of the broken bell
  ICON_G: 0.155,     // it falls as light as the torch
  ICON_PICK_DX: 9,   // the grab window — the knight's body width
  ICON_PICK_DY: 12,  // …against his chest (k.y - 10)
  SHIELD_GRACE: 32,  // mercy after a shield pop — one contact never chains
                     // into a strip (the pop IS the hit's whole cost)
  INV_TICKS: 360,    // brief invincibility: six seconds of holy light
  FAN_UP: 1.05,      // the spread fan: the steeper torch rides TORCH_VY - FAN_UP
  FAN_FLAT: 0.75,    // …the flatter one rides TORCH_VY + FAN_FLAT
  // ---- the polish pass: the pots — the walkway's second item surface ----
  POT_H: 14,         // the pot stands this tall on the walkway (art + the pop)
  POT_HIT_W: 9,      // the contact-break half-width — the knight's body is the
                     // hammer (law 1: nothing in flight ever touches a pot)
  POT_HIT_H: 14,     // …and the vertical band reads the same datum the contact
                     // law reads: the pot's base against the knight's feet
  POT_SCORE: 50,     // a shard pot pays this; a gift pot pays the gift
  // ---- slice 19: the hidden secrets — niches in the wall, off the march path ----
  SECRET_HIT_W: 9,   // the same contact law the pots read: the knight's body is
                     // the hammer (law 1 — nothing in flight touches a niche)
  SECRET_HIT_H: 14,  // the niche's base against the knight's feet — the datum the
                     // contact law reads: the band is (94, 122). A ground jump
                     // apexes at 132.7 (clears the edge by 10.7 px, never
                     // touching); a platform jump (tops 144–148, apexes
                     // 86.7–90.7) passes straight through — only a deliberate
                     // second jump from a platform breaks one
  SECRET_SCORE: 150, // the shard cache — three pots' worth; score-only, the pots
                     // precedent (no gift, no icon, no rng spent)
  // ---- slice 3: the loop escalation — law 4: "clear it once and it starts over, harder" ----
  LOOP_STEP: 0.06,   // the march quickens ×(1 + STEP·act)…
  LOOP_CAP: 2.62,    // …capped at ×2.62 from act 28 — act 28 rides the LITERAL
                     // (Slice 31 below: no tail this rise either — loop 27's
                     // ladder lands on 2.62 exactly — but [23] does NOT thread
                     // the new march NATIVELY (measured: it clears 14/14 at
                     // ×2.62 — hits 0, lives 3 — but the AUDIT trips on every
                     // seed: the default plan hits and the escape commits at
                     // dy 33.15, so the clear rides the repair path, not the
                     // native thread; the bar requires the audit never to
                     // trip), so the tier got its OWN authored table [24]:
                     // S5's east end reaches +2 px outward (766 → 768 — the
                     // gate-side law carrier, slice 30's exact increment)
                     // paired with S4's east end pulled back 2 px (670 → 668 —
                     // slice 8's move halved; the delta-4 pair — the smallest
                     // delta of the 17 no-audit law-carrying candidates, slice
                     // 27's shape, the carrier non-inert); the resolver splits
                     // at loop 26 — act 27 keeps ×2.56 on [23] (min(2.56, 2.62)
                     // = 2.56, the march byte-identical — the persistence pin,
                     // 7/7 at t1225/30.69) and act 28+ rides ×2.62 on [24]
                     // (14/14 native, minDy 30.69 constant, the audit never
                     // trips; parity act 28's husk t1140 / act 29's Gate
                     // Keeper t1225); act 26 still rides the literal 2.50 on
                     // [22] — min(2.5, 2.62) = 2.5, the rise leaves that ride
                     // untouched (Slice 29). The NEXT rise ×2.68 = 1 + 0.06·28
                     // CARRIES A FLOAT TAIL (2.6799999999999997, below the
                     // literal — slice 22's shape): measure float-exactness
                     // FIRST, then re-probe contact-aware.
                     // Slice 29 rides ×2.50 on [22] (the tier's fourth march).
                     // Slice 4 unlocked it (×1.5); slice 6
                     // raised it (×1.6); slice 7 raised it again (×1.66); slice
                     // 8 raised it once more (×1.72); slice 10 raised it again:
                     // act 13 runs ×1.72 uncapped and act 14+ rides the new cap
                     // through the SAME cap table — the third permissive landing
                     // (×1.66, ×1.72 and ×1.78 all thread TIER_TABLES[11] as-is;
                     // the probe is on #7417). MEASURED: the zero-hit bar is
                     // clean at ×1.54 through ×1.78. The ×1.78 thread is eroded
                     // but PROVEN: the ground pass is a 0.04 px x-alignment over
                     // ~51 px of air, and the tightest approach clips 2.1 px past
                     // the ledge watch's band (dy 16.1 against the <14 window) —
                     // so ×1.84+ must re-probe contact-aware; the permissive
                     // streak may well end there. Slice 12 raised it again: act
                     // 14 runs ×1.78 uncapped and act 15+ rides ×1.84 — and the
                     // shared cap table does NOT thread the new march (measured:
                     // one hit at tick 304, x≈432-436 — the eroded S3 ground
                     // pass meets the ledge watch's corridor across the probe
                     // seeds; the probe is on #7638), so the tier got its OWN
                     // authoring per the slice-4 law (TIER_TABLES[12]: S2's east
                     // end reaches +4 px). The new table threads ×1.84's exact
                     // march contact-aware — minDy 33.8 at the gate leaper's
                     // window, the audit never trips (a clean C0 thread) — and
                     // rides every march downward as-is (×1.60-×1.78 measured,
                     // audit OFF at ×1.60): the eroded ×1.78 thread and the
                     // ×1.60 lip death are repairable by re-authoring; the
                     // resolver keeps the split because [11]'s marches stay
                     // pinned at their own authored geometry. The transfer law
                     // holds downward for the cap table: [11] dies at ×1.60
                     // (measured x≈647.7 — slice 11's bound moved the lip death
                     // to the ledge watch's catch; the pin is check 30, audit
                     // law OFF). Slice 13 raised it again: act 15 runs ×1.84
                     // uncapped and act 16+ rides ×1.90 — and TIER_TABLES[12]
                     // does NOT thread the new march (measured: one hit at tick
                     // 326, x≈464 on S3's ground needle across all seven probe
                     // seeds; the probe is on #7653), so the cap rose through
                     // its OWN authored table (TIER_TABLES[13]: S2's east end
                     // reaches +4 px again — 352-434 → 352-438, the slice-4
                     // law's exact increment). The new table threads ×1.90's
                     // exact march contact-aware (minDy measured below; the
                     // audit never trips) and rides ×1.66-×1.84 downward as-is;
                     // the resolver keeps the split because [12]'s marches stay
                     // pinned at their own authored geometry. Slice 14 raised it
                     // again: act 16 runs ×1.90 uncapped and act 17+ rides ×1.96
                     // — and TIER_TABLES[13] does NOT thread the new march
                     // (measured: the east ledge watch 660@142[640-680] clips
                     // the knight at tick 459, x≈652.6 against his (643.7,
                     // 136.9) arc — minDy 5.1 inside the <14 window; the probe
                     // is on #7676), so the cap rose through its OWN authored
                     // table (TIER_TABLES[14]: S4's east end reaches +4 px —
                     // 600-664 → 600-668, the slice-4 law's exact increment;
                     // the S2-east increments that carried slices 12-13 do NOT
                     // re-phase this clip — measured). The new table threads
                     // ×1.96's exact march contact-aware (minDy 33.8 at the
                     // gate leaper's crouch, the audit never trips) and rides
                     // ×1.78-×1.90 downward as-is; at ×1.72/×1.66 the audit
                     // repairs the thread, and at ×1.60 audit OFF the table
                     // dies on the ledge watch's catch (tick 462, x≈647.7) —
                     // the transfer law's floor. Act 16 keeps ×1.90 on [13] —
                     // the resolver keeps the split because [13]'s march stays
                     // pinned at its own authored geometry. Slice 15 raised it
                     // again: act 17 runs ×1.96 uncapped and act 18+ rides
                     // ×2.02 — and TIER_TABLES[14] does NOT thread the new
                     // march (measured: S3's ground needle 476[448-524] clips
                     // the knight at tick 366, x≈518.1, minDy 10.5 — identical
                     // across all seven probe seeds; the control never clears),
                     // and NO single minimal ground jump threads ×2.02 (120
                     // candidates swept, max minDy 10.5 — the one-jump story
                     // the issue assumed does not exist at this cap). The
                     // breakthrough is a TWO-jump pair (180 winning pairs
                     // measured): S2's east end reaches +4 px (352-438 →
                     // 352-442) AND S5's east end reaches +4 px (680-744 →
                     // 680-748) — the slice-4 law's exact increment on both
                     // ends; S2-dodge alone leaves the tick-485 #7 ledge-watch
                     // clip, S5-move alone leaves the tick-366 hit. The new
                     // table threads ×2.02's exact march contact-aware (minDy
                     // 33.8 at the gate leaper's crouch — the shared floor of
                     // every proven thread; clear at tick 1226; the audit never
                     // trips) across seeds 1/7/42/2/13/99/2024 and act 19, and
                     // rides ×1.96 and ×1.78-×1.84 downward as-is; at ×1.90 the
                     // gate leaper takes one hit (tick 540, minDy 10.5 — MOOT
                     // in-game: act 16 rides ×1.90 on [13]); at ×1.72/×1.66 the
                     // audit repairs the thread, and at ×1.60 audit OFF the
                     // table dies on the ledge watch's catch (tick 469, minDy
                     // 0.6) — the transfer law's floor. Act 17 keeps ×1.96 on
                     // [14] — the resolver keeps the split because [14]'s march
                     // stays pinned at its own authored geometry. Slice 16
                     // raised it again: act 18 runs ×2.02 uncapped and act
                     // 19+ rides ×2.08 — and TIER_TABLES[15] does NOT thread
                     // the new march (measured: the east ledge watch
                     // 660@142[640-680] catches the knight at tick 454,
                     // minDy 0.1 — identical across all seven probe seeds and
                     // both loops; the control never clears), so the cap rose
                     // through its OWN authored table (TIER_TABLES[16]: S4's
                     // east end reaches +2 px — 600-668 → 600-670, the
                     // smallest delta of the 13 threads the 60-patch sweep
                     // measured; the one-jump story DOES exist at this cap —
                     // 13 of 60 singles and 469 of 1440 pairs pass, unlike
                     // ×2.02 where no single jump threaded). The new table
                     // threads ×2.08's exact march contact-aware (minDy 33.8
                     // at the gate leaper's crouch — the shared floor of
                     // every proven thread; clear at tick 1226, the same
                     // route [15] proves; the audit never trips) across seeds
                     // 1/7/42/2/13/99/2024 and both loops, and rides
                     // ×2.02/×1.96/×1.84/×1.78 downward clean; at ×1.90 the
                     // gate leaper takes one hit (tick 540, minDy 10.5 — MOOT
                     // in-game: act 16 rides ×1.90 on [13]); at ×1.72 the
                     // audit repairs the thread, and at ×1.66/×1.60 the ledge
                     // watch takes one hit (tick 456/469, minDy 0.1) but the
                     // act still clears — a softer floor than [15], which
                     // died at ×1.60. Act 18 keeps ×2.02 on [15] — the
                     // resolver keeps the split because [15]'s march stays
                     // pinned at its own authored geometry. Slice 22 raised it
                     // again: act 19 runs ×2.08 (loop 18's ladder lands on
                     // 2.08 exactly — the min() keeps the old cap literal) and
                     // act 20+ rides ×2.14 — and this rise carries a FLOAT
                     // TAIL the ladder had never carried before: 1 + 0.06·19 =
                     // 2.1399999999999997, BELOW the literal 2.14, so act 20's
                     // min() returns the tail, not the rung — the "×2.14"
                     // march IS the tail, and the probes prove the tail's
                     // exact march (loop 20's ladder is 2.2, so act 21+ rides
                     // the literal). And TIER_TABLES[16] does NOT thread the
                     // new marches (measured: the east ledge watch
                     // 660@142[640-680] catches the knight at tick 485,
                     // x≈658.5 y≈138.2, minDy 3.8 — identical trace across all
                     // seven probe seeds and BOTH marches; the control clears
                     // with one hit). NO single seat-end patch threads it
                     // clean: the 60-patch sweep (±2/±4/±6 on either end, seed
                     // 1, loops 19/20) finds three zero-hit RESCUES on S4
                     // (x0+4, x1−4, x1−6 — the audit commits an escape; C0
                     // hits) and zero clean C0 threads, so the sweep went to
                     // pairs: 1620 combinations screened audit-OFF on seed 1,
                     // 80 clean C0 candidates, and all 80 pass the full bar (7
                     // seeds × loops 19/20, 14/14, audit never trips). The
                     // winner is the smallest delta of the route-sharing three
                     // (clear 1152 on the tail / 1237 on the literal) and the
                     // only one carrying the slice-4 law's end AND direction
                     // on both patches: S2's AND S5's east ends each reach
                     // +2 px (352-442 → 352-444, 680-748 → 680-750) — slice
                     // 15's shape at slice 16's delta, and the widest margin
                     // of its family (minDy 48.0 vs the family's 36.2). The
                     // new table threads the ×2.14 tier's marches contact-aware
                     // (minDy 48.0 — the audit never trips, a clean C0 across
                     // seeds 1/7/42/2/13/99/2024 and both loops) and rides
                     // ×2.08/×2.02/×1.96/×1.90/×1.84/×1.78 downward clean
                     // (audit never trips; the ×1.96 margin erodes to 15.1 —
                     // 1.1 px outside the <14 window, eroded but PROVEN); at
                     // ×1.72 the audit repairs the thread (minDy 48.0 — the
                     // same repair route [16] found); the floor is ×1.66 (the
                     // ledge watch 444@138[420-468] catches at tick 298 — two
                     // hits, the act does not clear) and ×1.60 (one hit at
                     // tick 461, the act still clears). Act 19 keeps ×2.08 on
                     // [16] — the resolver keeps the split because [16]'s
                     // march stays pinned at its own authored geometry.
                     // Slice 23 raised it again: act 20 keeps the FLOAT TAIL
                     // on [17] (1 + 0.06·19 = 2.1399999999999997 — the rise
                     // leaves the ride untouched: min(tail, 2.2) = tail) and
                     // act 21+ rides ×2.20 — and this rise carries NO tail:
                     // loop 20's ladder lands on 1 + 0.06·20 = 2.2 EXACTLY,
                     // so the cap pins the literal and the new march IS the
                     // literal 2.2 (loop 21's ladder is 2.26 exactly, above
                     // the cap — act 22+'s min() takes the cap literal).
                     // TIER_TABLES[17] does NOT thread the literal march
                     // (measured: the east ledge watch 660@142[640-680]
                     // catches the knight at tick 477, x≈663.5 y≈142.0,
                     // minDy 5.2 — the control clears with one hit; the trace
                     // is identical across the probe seeds — the march is a
                     // pure function of the cap). NO single seat-end patch
                     // threads clean at this cap either (the 60-patch sweep,
                     // seed 1, loop 20: zero clean C0 threads — the one-jump
                     // story stays dead), and the 1620-combination pair
                     // screen finds only 8 clean C0 candidates — all eight
                     // the SAME route (the fixer is S4's east end +2), and
                     // the stage margin erodes to 14.39 at the shrike's wheel
                     // (tick 507) — 0.39 px outside the <14 window but BELOW
                     // the ≥15 floor every proven thread holds, with a 0.6
                     // frozen-yard proximity on top. The sweep went to
                     // triples containing the fixer: 1548 combinations, 242
                     // clean, 16 at or above the floor — and the winner is
                     // slice 22's own shape with S4's east end added: S2's,
                     // S4's AND S5's east ends each reach +2 px (352-444 →
                     // 352-446, 600-670 → 600-672, 680-750 → 680-752) — the
                     // slice-4 law's end AND direction on all three patches,
                     // the smallest delta of the route-sharing five (6 px),
                     // and the widest margin of its family (minDy 48.0 — and
                     // the pairs' frozen-yard proximity is GONE: nothing
                     // rides within 10 px of the knight in the yard at all).
                     // The new table threads the literal 2.2's exact march
                     // contact-aware (minDy 48.0, clear at tick 1236 on act
                     // 21's Gate Keeper / 1151 on act 22's husk — the parity
                     // law's two forms; the audit never trips, a clean C0
                     // across seeds 1/7/42/2/13/99/2024 and both loops,
                     // 14/14) and rides ×2.08/×2.02/×1.96/×1.90 downward
                     // clean; ×1.84 erodes to 14.1 (0.1 px outside the <14
                     // window — eroded but PROVEN, zero hits); ×1.78 the
                     // audit repairs the thread (minDy 44.5); the floor is
                     // ×1.72 (one hit at minDy 0.1 — the act still clears,
                     // the ledger takes the hit). Act 20 keeps the tail on
                     // [17] — the resolver keeps the split because each
                     // tier's marches stay pinned at their own authored
                     // geometry. The cast is identical at loops 20/21
                     // (fourteen spikers — ledges, leapers and shrikes cap
                     // at 3 each), so [18] is valid for act 22+ as-is.
                     // Slice 24 raised it again: act 21 keeps the literal 2.2
                     // on [18] (loop 20's ladder lands on 2.2 exactly —
                     // min(2.2, 2.26) = 2.2, the rise leaves the ride
                     // untouched) and act 22+ rides ×2.26 — and this rise
                     // carries NO tail either: loop 21's ladder lands on
                     // 1 + 0.06·21 = 2.26 EXACTLY, so the cap pins the
                     // literal and the new march IS the literal 2.26 (loop
                     // 22's ladder is 2.32, above the cap — act 23+'s min()
                     // takes the cap literal). TIER_TABLES[18] does NOT
                     // thread the literal march (measured: the east ledge
                     // watch catches the knight (646.4, 134.2) at tick 473 —
                     // x=654 y=142, minDy 0.15, identical trace across all
                     // seven probe seeds and BOTH marches; the control clears
                     // with one hit — the same family as [17]'s ×2.20 failure
                     // at tick 477). NO single seat-end patch threads clean at
                     // this cap either (the 60-patch sweep, seed 1, loop 21:
                     // zero clean C0 threads — the one-jump story stays dead;
                     // the S4 patches move the failure to tick 1150+ at minDy
                     // ~5.1), and the 1770-combination pair screen finds 35
                     // clean C0 candidates — 24 of them ONE route-sharing
                     // family (clear 1144, minDy 33.15: three S4 seat-end
                     // patches against the same eight S5 patches). The triple
                     // screen extended the 35 clean pairs (2030 combinations,
                     // 1496 clean, 1092 at the floor — the smallest clean
                     // delta is 8: no delta-6 triple contains a clean pair),
                     // and all 120 delta-6 triples (+2 on three seat-ends —
                     // the only shape [18] itself carries) measure DEAD at
                     // this cap. The winner is the smallest delta of the
                     // route-sharing pairs and the only one carrying the
                     // slice-4 law's END (east) AND direction (outward) on
                     // both patches: S4's east end reaches +4 px (600-672 →
                     // 600-676 — the law's exact increment) AND S5's east end
                     // reaches +2 px (680-752 → 680-754) — delta 6 px. The
                     // new table threads the literal 2.26's exact march
                     // contact-aware (minDy 33.15 at the ground needle
                     // 384[352-446] — the knight passes (385.8, 150.8)
                     // against (395.2, 184) at tick 268; clear at tick 1144
                     // on act 22's husk / 1229 on act 23's Gate Keeper — the
                     // parity law's two forms; the audit never trips, a clean
                     // C0 across seeds 1/7/42/2/13/99/2024 and both loops,
                     // 21/21 with loop 20's persistence pin on [18]
                     // untouched) and rides ×2.20/×2.14/×2.08 downward clean
                     // (36.38/36.15/36.38); ×2.02/×1.96 take one hit each
                     // (MOOT in-game: those marches belong to [15]/[16] via
                     // the resolver — no table is borrowed across marches);
                     // ×1.90 the audit repairs (minDy 44.5); ×1.84/×1.78 ride
                     // clean (17.67/16.78 — both above the ≥15 floor); the
                     // floor is ×1.72 (one hit, minDy 0.15 — the act still
                     // clears, the ledger takes the hit). Act 21 keeps the
                     // literal 2.2 on [18] — the resolver keeps the split
                     // because each tier's marches stay pinned at their own
                     // authored geometry. The cast is identical at loops
                     // 21/22 (fourteen spikers — ledges, leapers and shrikes
                     // cap at 3 each), so [19] is valid for act 23+ as-is.
                     // Slice 25 raised it again: act 22 keeps the literal
                     // 2.26 on [19] (loop 21's ladder lands on 2.26 exactly
                     // — min(2.26, 2.32) = 2.26, the rise leaves the ride
                     // untouched) and act 23+ rides ×2.32 — and this rise
                     // carries NO tail either: loop 22's ladder lands on
                     // 1 + 0.06·22 = 2.32 EXACTLY, so the cap pins the
                     // literal and the new march IS the literal 2.32 (loop
                     // 23's ladder is 2.38, above the cap — act 24+'s min()
                     // takes the cap literal). TIER_TABLES[19] does NOT
                     // thread the literal march (measured: the ground needle
                     // S4 626[600-676] catches the knight (632.9, 184.6) at
                     // tick 469 — minDy 0.57, identical trace across all
                     // seven probe seeds; the control does not clear — 4
                     // hits, 2 lives spent, it stalls in the yard at t2200).
                     // The one-jump story is ALIVE at this cap (slice 16's
                     // shape): 3 clean C0s of 60 single patches, all at
                     // minDy 33.15 — S4's west end +2, S5's west end −2 and
                     // S5's east end +2 — and the 1770-combination pair
                     // screen finds 149 clean C0 candidates (delta 4:33,
                     // 6:40, 8:50, 10:16, 12:10), every one riding the same
                     // three fixers. The winner is the smallest delta and
                     // the only single carrying the slice-4 law's END (east)
                     // AND direction (outward): S5's east end reaches +2 px
                     // (680-754 → 680-756). The new table threads the
                     // literal 2.32's exact march contact-aware (minDy 33.15
                     // at the ground needle 384[352-446] — the knight passes
                     // (381.8, 150.8) against (391.5, 184) at tick 264;
                     // clear at tick 1236 on act 23's Gate Keeper / 1151 on
                     // act 24's husk — the parity law's two forms; the audit
                     // never trips, a clean C0 across seeds
                     // 1/7/42/2/13/99/2024 and both loops, 14/14) and rides
                     // ×2.26/×2.20/×2.14/×2.08 downward clean
                     // (33.15/36.15/33.15/36.38); ×2.02/×1.96 take one hit
                     // each (MOOT in-game: those marches belong to
                     // [15]/[14] via the resolver — no table is borrowed
                     // across marches); ×1.90 the audit repairs (minDy
                     // 44.5); ×1.84 rides clean (17.67); ×1.78/×1.72/×1.66
                     // take one hit each (MOOT — those marches belong to
                     // [11]/[10] via the resolver). Act 22 keeps the literal
                     // 2.26 on [19] — the resolver keeps the split because
                     // each tier's marches stay pinned at their own authored
                     // geometry. The cast is identical at loops 22/23
                     // (fourteen spikers — ledges, leapers and shrikes cap
                     // at 3 each), so [20] is valid for act 24+ as-is.
   // ---- slice 11: the planner's measured audit (planner.js) ----
   PLANNER_AUDIT: true, // the second look: a jump that lands the knight on a
                        // platform is re-run on clones of the live state
                        // through the REAL step()/plan(), and a maneuver that
                        // measurably reaches the gate takes over the one that
                        // measurably dies. Conservative by construction: a
                        // rescue is committed only when the default plan would
                        // take a HIT or die inside the window — a zero-hit act
                        // can never trip it, so every passing thread is
                        // untouched. Checks pin it both ways: OFF re-pins the
                        // transfer law's death geometry (check 30), ON proves
                        // the rescue (slice 11's section).
  // ---- slice 5: the gate keeper and the two-form finale ----
  KEEPER_X: 960,     // where the colossus rises — authored, never rolled
  KEEPER_HP: 5,      // the stone shell: five torch bites
  EMBER_HP: 7,       // …and the ember within: seven — the finale is longer
  KEEPER_SCORE: 1000,
  EMBER_SCORE: 2000,
  KEEPER_BEAT: { x0: 930, x1: 976 },   // the shell's authored beat (law 3) —
  EMBER_BEAT: { x0: 910, x1: 970 },    // …the ember paces wider…
  KEEPER_SPEED: 0.4,
  EMBER_SPEED: 0.65,                    // …and faster
  VOLLEY_PERIOD: 96,
  EMBER_PERIOD: 68,
  RISE_TICKS: 40,    // the rise / shatter / re-rise beats — the colossus is
  BREAK_TICKS: 50,   // insubstantial through them (no contact, no bite)
  REVIVE_TICKS: 40,
  DOWN_TICKS: 60,
  WINDUP_TICKS: 18,  // the throw's telegraph — the one move the knight gets
  RECOVER_TICKS: 20,
  BONE_G: 0.19,      // bones fall heavier than torches…
  BONE_VX: 1.7,      // …the volley's base lob speed (arcs solve per bone)
  // ---- slice 11: the leaper — a third kind of foe (the depth gap) ----
  LEAPER_SCORE: 250, // the bound is worth more than the crawl
  LEAP_CROUCH: 42,   // the coil — the telegraph before every bound
  LEAP_AIR: 36,      // ticks of air per bound — the arc is solved to it
  LEAP_G: 0.25,      // the leaper's gravity: heavier than a torch, lighter than a bone
  LEAP_RECOVER: 26,  // the landing beat — vulnerable, the torch's window
  // ---- slice 17: the shrike — the fourth kind, the sky kind (#7753 item 2) ----
  // The crown band: the jump arc's apex rides through it (Euler apex ≈ 132.7,
  // the contact window ±14), so the shrike threatens the knight exactly at
  // jump apex — the vertical threat dimension the cast lacked. A standing or
  // walking knight passes under it safely (|y − 190| ≥ 14 always): the threat
  // is jump timing, not ground presence. The band also sits above the ground
  // throw's peak (y≈166) — only a jump-throw or a platform throw can bite it:
  // the kill is the climb.
  SHRIKE_SCORE: 350, // the bound is worth more than the crawl; the sky, more than both
  SHRIKE_VX: 0.9,    // the wheel's ground speed — its own clock, never ×mult (the leaper's law)
  SHRIKE_Y: 121,     // the crown band's base altitude
  SHRIKE_WHEEL: 6,   // the wheel's amplitude — ±6 px around the base (y ∈ 115-127)
  SHRIKE_WSTEP: 0.09,// the wheel's phase step (rad/tick) — pure, no RNG anywhere
  // ---- slice 28: the hunter — the fifth kind, the walk-line diver (#8142 item 2) ----
  // The shrike owns the jump apex; the hunter owns the WALK LINE. It cruises
  // above everything the knight can reach by jumping from the ground (crown
  // band 115-127, ground-jump apex ≈ 129.8) at y 90-102. The sky is a DOMAIN
  // over the walk line (#8306 item 2): the hunter WATCHES a grounded knight
  // under it and commits against TWO knights — the CAMPER (stood STILL inside
  // the window for HUNTER_WATCH straight ticks) and the MOVER (moved this
  // tick, watched since the last tick inside the window). The dive itself is
  // a PURE SOLUTION like the leaper's bound — solved ONCE against the
  // knight's position at commit and flown Euler-exact, no tracking, no RNG
  // (law 3) — so the two commits land differently: the camper's dive lands ON
  // him; the steady walker's dive lands in his PAST (WALK 1.35 px/tick drifts
  // ≥ 24 px clear of the impact by touchdown — the walker survives by keeping
  // rhythm). Break rhythm inside the window — tap, stop, reverse-then-stand —
  // and the dive takes you. The sky pressures the walk line at every cool
  // cycle: standing still is the mistake, and so is breaking stride.
  HUNTER_SCORE: 300,  // between the bound (250) and the crown (350)
  HUNTER_VX: 1.1,     // the cruise's ground speed — its own clock, never ×mult
  HUNTER_Y: 96,       // the cruise datum — above the crown band and both jump apexes
  HUNTER_WHEEL: 6,    // the wheel's amplitude (y ∈ 90-102)
  HUNTER_WSTEP: 0.07, // the wheel's phase step (rad/tick) — pure, no RNG anywhere
  HUNTER_TRIGGER: 40, // the |dx| window the watch counts inside
  HUNTER_WATCH: 60,   // straight still ticks under the window before the CAMPER
                      //   commit — above the planner's longest stand-run (56,
                      //   measured on acts 5/10/12), so the bar checks stay
                      //   honest; a real camper standing a full second still
                      //   eats the dive. The MOVER commit (#8306) needs no
                      //   watch — it fires on the first moved tick in-window
  HUNTER_DVY: 4.4,    // the dive's fall speed px/tick (the shrike's plunge is 3.6)
  HUNTER_COOL: 90,    // ticks before it will commit again
  HUNTER_STRIKE: 6,   // the hover beat at the walk line — the torch's window
  // ---- slice 18: the husk — the second colossus (#7753 item 3) ----
  // The parity law: even acts are capped by the husk, odd acts by the Gate
  // Keeper (act 1 keeps its established first fight; loop 0 = act 1). The
  // keeper denies SPACE — volleys land where the knight stood, the dodge is
  // horizontal; the husk denies the LINE: it paces an authored beat, lowers
  // its pauldrons, and CHARGES in a straight line at constant speed — the
  // sealed yard leaves one escape, the jump. The charge speed never changes
  // (enrage tightens the telegraph and the window, never the kinematic — the
  // planner's law proves one arc family). The husk throws nothing: its fight
  // is body-only, gs.bones stays empty through it.
  HUSK_X: 1004,      // where the empty suit rises — the east end, authored
  HUSK_HP: 6,        // six torch bites — one form, no shell/ember split
  HUSK_SCORE: 1500,  // paid at the down (the keeper pays 1000 + 2000 across two)
  HUSK_BEAT: { x0: 804, x1: 1004 }, // the pace beat — the west edge stands 60 px
                                    // clear of the sealed gate: the knight at the
                                    // gate is never inside the pace's body reach
  HUSK_SPEED: 0.7,   // the pace — the keeper's 0.4, the ember's 0.65: closer
  HUSK_PERIOD: 120,  // ticks of pace between charges
  HUSK_WINDUP: 22,   // the pauldron-lowering telegraph — longer than the keeper's 18
  HUSK_CHARGE: 2.8,  // the charge's constant speed — the one kinematic the law proves
  HUSK_RECOVER: 34,  // the wall beat — the torch's window (the body's is spent)
  HUSK_WALL_W: 756,  // the charge's west stop — 12 px clear of the sealed gate
  HUSK_WALL_E: 1028, // …and east stop, clear of the far wall
  HUSK_ENRAGE_HP: 3, // at three bites left the suit tightens…
  HUSK_WINDUP_ENRAGED: 14, // …the telegraph shortens…
  HUSK_RECOVER_ENRAGED: 22, // …and the window shrinks with it
}

// Slice 32: the second arena (#8306 item 1) — the parity law's second form.
// The original gives every stage its own ground (forest, graveyard, the
// underground); ours was one yard for all acts — both colossi capped the
// SAME yard, scaling in HP and bite economy, not in arena. Now the parity
// law picks the ground as well as the colossus: odd acts the Gate Keeper
// caps the knight on the moonlit rampart yard ('rampart'), even acts the
// husk caps him in the crypt under the rampart ('crypt'). Authored (law 3
// extends: a pure function of the parity law, never rolled, seed-
// independent) and DISPLAY-SIDE ONLY: both arenas are the same honest
// stone — the same floor at GROUND_Y, the same wall stops, the same pace
// beat, the same charge kinematics — so every pinned march, every bar and
// every parity measurement holds by construction, and the seed stream is
// untouched (the selector adds no state and rides no hash). The sim owns
// the truth of which ground the fight takes place on; art.js paints it.
export function yardArena(gs) {
  return gs.phase === 'boss' && gs.keeper && gs.keeper.kind === 'husk' ? 'crypt' : 'rampart'
}

// The fixed sequence — authored, never rolled (law 3). Ground segments with
// two pits between them; three platforms; five spikers on bounded patrols.
export const STAGE = {
  ground: [
    { x0: 0, x1: 300 },
    { x0: 336, x1: 560 },
    { x0: 592, x1: 768 },
    // Slice 5: the keeper's yard beyond the gate — authored ground, solid to
    // the far gate (no pit: the finale is fought on honest stone). Law 3
    // extends: the yard is a fixed sequence too, never rolled.
    { x0: 768, x1: 1040 },
  ],
  pits: [
    { x0: 300, x1: 336 },
    { x0: 560, x1: 592 },
  ],
  platforms: [
    { x: 196, y: 148, w: 52 },
    { x: 416, y: 144, w: 56 },
    { x: 636, y: 148, w: 48 },
  ],
  spikers: [
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 664 },
    { x: 704, x0: 680, x1: 736 },
  ],
  // The stage's item surface (law 3 extends): three iron warning bells on
  // stone brackets, authored above the three platforms — 28 px over each
  // ledge. Ring one with the torch and it drops a gift; the contents ride
  // the seed (the stage stays fixed, the decoration is seeded).
  bells: [
    { x: 222, y: 120 },
    { x: 444, y: 116 },
    { x: 660, y: 120 },
  ],
  // The polish pass: a hidden SECOND surface on the walkway — four clay pots,
  // AUTHORED per position (law 3 extends: never rolled). The knight's body is
  // the hammer (law 1 keeps the torch's bite pure — nothing in flight ever
  // touches a pot), so the smash never rides the torch economy. Contents are
  // AUTHORED shards-only, and that is a law, not a shyness: the march path is
  // PROVEN geometry. Every pinned march (the RUN bars, the ×1.60 transfer law,
  // the ×1.78 measured thread) walks the knight east over every ground x, so a
  // gift pot here would be smashed by those very runs — and a protective gift
  // (shield/inv) absorbs or prevents the exact hit those pins measure, while
  // 'spread' would rewrite the torch physics the planner threads. The shards
  // are invisible to all of it: no survivability change, no icon physics, no
  // RNG spent — the seed stream is untouched and the march stays byte-identical.
  // So the pots are a SCORE surface (the bells stay the only ITEM surface); the
  // reward for finding them is the shard bonus + the break, not a power. All
  // four sit west of the gate: the boss phase clamps k.x ≥ EXIT_X, so east of
  // the seal nothing here is reachable (the yard gets no pots).
  pots: [
    { x: 90, gift: null },      // the teach: the first pot, straight on the path
    { x: 270, gift: null },     // before the first pit
    { x: 540, gift: null },     // before the second pit
    { x: 670, gift: null },     // under the last platform (ground-reachable)
  ],
  // Slice 19: the hidden secrets — three niches AUTHORED into the wall face
  // above the three platforms (law 3 extends: literal, seed-independent), each
  // offset from its bell so the bell route stays clean. They live OFF the
  // proven march path by geometry: the contact band is (94, 122) — a ground
  // jump apexes at 132.7 feet (Euler-exact: 190 − Σ(5.7 − 0.27n), n=1..21),
  // clearing the band's lower edge by 10.7 px, never touching; a platform
  // jump (tops 144–148, apexes 86.7–90.7) passes straight through. The
  // march — every pinned run walks the knight east over every ground x — can
  // never break one; only a deliberate second jump from a platform can. All
  // three sit west of the gate (the boss phase clamps k.x ≥ EXIT_X).
  // #8526: the niches are the walkway's second ITEM surface — the original's
  // hidden spots hide gifts, not just score. Each hides a literal AUTHORED
  // gift (law 3 extends: never rolled, no nextRand draw — the seed stream is
  // untouched), west to east, the direction of the player's own march:
  // spread, shield, inv. The break pops it on the bells'/pots' own icon
  // economy beside the +150 shard. The off-march proof is what keeps it
  // safe: no pinned run ever breaks a niche (armorcheck §39.4), so no proven
  // run ever absorbs a gift. The pots stay shards-only by the same law —
  // the march body-smashes every ground pot, so a ground gift would be
  // absorbed by the very runs whose proof it would rewrite.
  secrets: [
    { x: 202, y: 108, gift: 'spread' },  // above the first platform, west of bell 1 (Δ20)
    { x: 466, y: 108, gift: 'shield' },  // above the middle, east of bell 2 (Δ22 — it hangs low)
    { x: 676, y: 108, gift: 'inv' },     // above the last platform, east of bell 3 (Δ16)
  ],
  // The second watch (law 4): one authored ledge watch joins per act, west to
  // east — the direction of the player's own march. Each paces directly under
  // a warning bell, so the bell route — the game's risk-and-reward core — is
  // guarded act by act. y is the spiker's body level (platform top − 6), the
  // same datum the contact law reads; the patrols inset 4 px from the ledge.
  ledges: [
    { x: 222, y: 142, x0: 200, x1: 244 }, // act 2 — the first platform (bell 1)
    { x: 444, y: 138, x0: 420, x1: 468 }, // act 3 — the middle (bell 2)
    { x: 660, y: 142, x0: 640, x1: 680 }, // act 4 — the last (bell 3)
  ],
  // Slice 11: the third kind of foe — the LEAPERS. Band-locked, authored west
  // to east, one joins per act from act 2 (the ledge watches' shape, law 4's
  // escalation, law 3's authoring — seed-independent). Each owns a band and
  // bounds end to end across it: the coil, a pure-solution arc to the far end,
  // the landing beat. The bands stay off the pit lips and clear of the gate.
  leapers: [
    { x: 230, x0: 200, x1: 280 }, // act 2 — segment one, east of the first crawl
    { x: 484, x0: 450, x1: 524 }, // act 3 — segment two, over the middle crawl
    { x: 698, x0: 668, x1: 734 }, // act 4 — the gate approach, the gauntlet
  ],
  // Slice 17: the fourth kind — THE SHRIKES. Band-locked in the sky, authored
  // west to east, one joins per act from act 2 (the ledge watches' and the
  // leapers' shape, law 4's escalation, law 3's authoring — seed-independent).
  // Each wheels across its band around its base altitude — the crown band the
  // jump arc's apex rides through. The bands stay west of the gate and clear
  // of the pit apex zones (the pit jumps are position-triggered — apex ≈ x
  // 314.5 / 574.5, tier-invariant — and the hold law never holds them, so the
  // sky must not cover a forced jump; the sixteen-act bar measures it).
  shrikes: [
    { x: 230, x0: 180, x1: 280 }, // act 2 — the west sky, over the first bell
    { x: 440, x0: 380, x1: 500 }, // act 3 — the middle sky, over the second bell
    { x: 675, x0: 620, x1: 730 }, // act 4 — the east sky, over the third bell
  ],
  // Slice 28: the fifth kind — THE HUNTERS. Band-locked in the HIGH sky,
  // authored west to east, one joins per act from act 2 (the leapers', the
  // shrikes' and the ledge watches' shape — law 4's escalation, law 3's
  // authoring — seed-independent). Each cruises above the crown band and
  // dives at the walk line. The bands stay west of the gate, clear of the pit
  // lips and the pit apex zones (apex ≈ x 314.5 / 574.5), and off every
  // platform — a platform jump may only reach a band by drifting into it, and
  // the audit's clone-and-step measures that.
  hunters: [
    { x: 128, x0: 92, x1: 165 },  // act 2 — the west walk, before the first crawl
    { x: 372, x0: 345, x1: 400 }, // act 3 — between the first pit and bell 2's platform
    { x: 508, x0: 480, x1: 535 }, // act 4 — between bell 2's platform and the second pit
  ],
}

// Slice 4's law: the acts where the march outruns the act-1 geometry (×1.36+)
// ride ground watches re-authored PER TIER — the needles thread at speed (law
// 3 extends to the escalation itself: authored per tier, never rolled,
// seed-independent). MEASURED, not guessed: each table is the first that
// proves its act's zero-hit bar at its tier's EXACT march — the phase chaos
// (loop 8 threads ×1.48 but breaks ×1.4) means no table is borrowed across
// tiers (the probe sweep is on #7417). Loop 8's act threads the act-1 stage
// as-is, so nothing is re-authored there. The ledge watches are untouched by
// every tier — ground-only authoring proved it. Slice 6 raised the cap (×1.6):
// act 10's table re-authors S4's west end (+6 px) and a new ×1.60 cap table
// (slot 10) pulls the lip back (+2 px) — each measured at its tier's EXACT
// march; the probe proved no table transfers across the two.
export const TIER_TABLES = {
  6: [ // act 7 — ×1.36: S2's beat shortens, S4's lengthens — the pair threads
       // the S2 jump-landing, the P3 west-edge fall and the pit-2 landing
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 422 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 672 },
    { x: 704, x0: 680, x1: 736 },
  ],
  7: [ // act 8 — ×1.42: S4's east end pulls back — the jump over it misses
       // the last ledge watch's band (ground-only; no ledge move needed)
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 656 },
    { x: 704, x0: 680, x1: 736 },
  ],
  // loop 8 (act 9, ×1.48): the act-1 stage threads as-is — no table.
  9: [ // act 10 — ×1.54 (slice 6): S4's west end pulls back 6 px — the east
       // approach re-phases and the passage threads past the gate sentry's
       // band (the old table dies on S5 at x≈707, tick ~506)
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 606, x1: 664 },
    { x: 704, x0: 680, x1: 744 },
  ],
  10: [ // act 11 — ×1.60 (slice 6): S4's lip pulls back 2 px (the old table
        // dies on S4's west lip at x≈607); the last sentry still paces the gate
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 602, x1: 664 },
    { x: 704, x0: 680, x1: 744 },
  ],
  11: [ // act 12+ — the cap tier (×1.66, slice 7): MEASURED, not guessed —
        // at ×1.66's exact march the AUTHORED needles thread as-is (the
        // ×1.60 lip contact at x≈607 re-phases out of the landing corridor;
        // the trace's tightest margin to a living spiker is 46 px). The only
        // authoring is the cap sentry's gate band — every cap tier's shape.
        // The ×1.60 table does NOT transfer down (it dies here at ×1.60);
        // the ×1.66 table rides its own march (the probe sweep is on #7417).
        // Slice 8: the same table rides ×1.72 as-is (act 13+) — the chaos
        // lands permissive there too: zero hits at loops 12-15 across seeds
        // 1/7/42/2/13/99/2024, tightest margin 38.8 px (the probe is on
        // #7565). It still dies at ×1.60 (x≈607, tick 432) — the transfer
        // law holds downward; upward the ×1.60 table also threads ×1.72, so
        // this table stays because it is PROVEN at its marches, not because
        // the others are forbidden. Slice 10: the same table rides ×1.78
        // as-is (act 14+) — the third permissive landing, zero hits at loops
        // 13-15 across the probe seeds; the thread eroded to a vertical pass
        // (0.04 px of x-alignment over S3 with ~51 px of air; the tightest
        // approach clips 2.1 px past the ledge watch's band — dy 16.1 vs the
        // <14 window), so the next rise re-probes contact-aware.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 664 },
    { x: 704, x0: 680, x1: 744 },
  ],
  12: [ // act 15+ — the ×1.84 cap tier (slice 12): the shared cap table does
         // NOT thread ×1.84's exact march (measured: the eroded S3 ground pass
         // meets the ledge watch's corridor — one hit at tick 304, x≈432-436,
         // across the probe seeds; the probe is on #7638), so the tier got its
         // OWN authoring per the slice-4 law: S2's east end reaches +4 px
         // (352-430 → 352-434) — the first jump re-phases the second arc's
         // watch crossing clear of the corridor (minDy 33.8 at the gate
         // leaper's window, tick 539; the audit never trips — a clean C0
         // thread). MEASURED downward too: the table rides ×1.60-×1.78 as-is
         // (audit OFF at ×1.60) — the eroded ×1.78 thread and the ×1.60 lip
         // death are repairable by re-authoring; the resolver keeps the split
         // because [11]'s marches stay pinned at their own geometry.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 434 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 664 },
    { x: 704, x0: 680, x1: 744 },
  ],
  13: [ // act 16+ — the ×1.90 cap tier (slice 13): TIER_TABLES[12] does NOT
        // thread ×1.90's exact march (measured: one hit at tick 326, x≈463.7
        // — S3's ground needle meets the knight across all seven probe seeds,
        // identical trace every seed; the probe is on #7653), so the tier got
        // its OWN authoring per the slice-4 law: S2's east end reaches +4 px
        // again (352-434 → 352-438) — the first jump re-phases the second
        // arc's watch crossing clear of the corridor. MEASURED: the table
        // threads ×1.90's exact march contact-aware (the audit never trips)
        // and rides ×1.66-×1.84 downward as-is; at ×1.60 the audit repairs
        // the thread to a clean clear.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 438 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 664 },
    { x: 704, x0: 680, x1: 744 },
  ],
  14: [ // act 17+ — the ×1.96 cap tier (slice 14): TIER_TABLES[13] does NOT
        // thread ×1.96's exact march (measured: the east ledge watch
        // 660@142[640-680] clips the knight's platform arc at tick 459,
        // x≈652.6 against his (643.7, 136.9) — minDy 5.1 inside the <14
        // window, identical across all seven probe seeds; the probe is on
        // #7676), so the tier got its OWN authoring per the slice-4 law:
        // S4's east end reaches +4 px (600-664 → 600-668) — the ground needle
        // the knight leaps before the east platform re-phases the platform
        // arc clear of the watch's band (the S2-east increments that carried
        // slices 12-13 do NOT re-phase this clip — measured: they leave the
        // tick-459 hit standing). MEASURED: the table threads ×1.96's exact
        // march contact-aware (minDy 33.8 at the gate leaper's crouch — the
        // same floor as every proven thread; the audit never trips, a clean
        // C0 across seeds 1/7/42/2/13/99/2024 and act 18) and rides
        // ×1.78-×1.90 downward as-is; at ×1.72/×1.66 the audit repairs the
        // thread to a clean clear, and at ×1.60 with the audit OFF the table
        // dies on the ledge watch's catch (tick 462, x≈647.7, minDy 0.6) —
        // the transfer law's floor, the same death [11] pinned there.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 438 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 668 },
    { x: 704, x0: 680, x1: 744 },
  ],
  15: [ // act 18+ — the ×2.02 cap tier (slice 15): TIER_TABLES[14] does NOT
        // thread ×2.02's exact march (measured: S3's ground needle
        // 476[448-524] clips the knight at tick 366, x≈518.1, minDy 10.5 —
        // identical across all seven probe seeds and both loops; the control
        // never clears), and NO single minimal ground jump threads ×2.02
        // (120 candidates swept, max minDy 10.5 — the one-jump story the
        // issue assumed does not exist at this cap). The breakthrough is a
        // TWO-jump pair (180 winning pairs measured): S2's east end reaches
        // +4 px (352-438 → 352-442) AND S5's east end reaches +4 px (680-744
        // → 680-748) — the slice-4 law's exact increment on both ends; S2-
        // dodge alone leaves the tick-485 #7 ledge-watch clip, S5-move alone
        // leaves the tick-366 hit. MEASURED: the table threads ×2.02's exact
        // march contact-aware (minDy 33.8 at the gate leaper's crouch — the
        // shared floor of every proven thread; clear at tick 1226; the audit
        // never trips, a clean C0 across seeds 1/7/42/2/13/99/2024 and act
        // 19) and rides ×1.96 and ×1.78-×1.84 downward as-is; at ×1.90 the
        // gate leaper takes one hit (tick 540, minDy 10.5 — MOOT in-game:
        // act 16 rides ×1.90 on [13]); at ×1.72/×1.66 the audit repairs the
        // thread, and at ×1.60 with the audit OFF the table dies on the ledge
        // watch's catch (tick 469, minDy 0.6) — the transfer law's floor, the
        // same death [11]/[14] pinned there. The cast is identical at loops
        // 17/18 (ledges and leapers cap at 3 each), so [15] is valid for act
        // 19+ as-is.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 442 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 668 },
    { x: 704, x0: 680, x1: 748 },
  ],
  16: [ // act 19+ — the ×2.08 cap tier (slice 16): TIER_TABLES[15] does NOT
        // thread ×2.08's exact march (measured: the east ledge watch
        // 660@142[640-680] catches the knight at tick 454, minDy 0.1 —
        // identical across all seven probe seeds and both loops; the control
        // never clears). The 60-patch sweep (5 spikers × x0/x1 × ±2/±4/±6,
        // seed 1) measured 13 threads and 469 of 1440 two-jump pairs — the
        // one-jump story DOES exist at this cap, unlike ×2.02 where no single
        // jump threaded. All 13 pass the full bar (7 probe seeds × loops
        // 18/19, 14/14 each): seven ride [15]'s exact route (clear tick 1226,
        // minDy 33.8 — the gate leaper's crouch floor, the shared floor of
        // every proven thread) by moving S4's ends (west −2/−4/−6 or east
        // +2/+4/+6) or S3's west end (+6); the other six (S2's ends) ride a
        // tighter route (clear 1229, minDy 18.5). The winner is the smallest
        // delta: S4's east end reaches +2 px (600-668 → 600-670). MEASURED:
        // the table threads ×2.08's exact march contact-aware (minDy 33.8 at
        // the gate leaper's crouch; clear at tick 1226; the audit never trips,
        // a clean C0 across seeds 1/7/42/2/13/99/2024 and act 20) and rides
        // ×2.02/×1.96/×1.84/×1.78 downward clean; at ×1.90 the gate leaper
        // takes one hit (tick 540, minDy 10.5 — MOOT in-game: act 16 rides
        // ×1.90 on [13]); at ×1.72 the audit repairs the thread (minDy 48.0),
        // and at ×1.66/×1.60 the ledge watch takes one hit (tick 456/469,
        // minDy 0.1) but the act still clears — a softer floor than [15],
        // which died on the same watch at ×1.60. The cast is identical at
        // loops 18/19 (ledges and leapers cap at 3 each), so [16] is valid
        // for act 20+ as-is.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 442 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 670 },
    { x: 704, x0: 680, x1: 748 },
  ],
  17: [ // act 20+ — the ×2.14 cap tier (slice 22): TIER_TABLES[16] does NOT
        // thread the new marches (measured: the east ledge watch
        // 660@142[640-680] catches the knight at tick 485, x≈658.5 y≈138.2,
        // minDy 3.8 — identical across all seven probe seeds and BOTH
        // marches, the float tail 2.1399999999999997 and the literal 2.14;
        // the control clears with one hit). NO single seat-end patch threads
        // clean at this cap: the 60-patch sweep finds three zero-hit RESCUES
        // on S4 (x0+4, x1−4, x1−6 — the audit commits an escape, C0 hits) and
        // zero clean C0 threads, so the table is a TWO-jump pair — S2's AND
        // S5's east ends each reach +2 px (352-442 → 352-444, 680-748 →
        // 680-750): the slice-4 law's end AND direction on both patches, the
        // smallest delta of the route-sharing three (clear 1152 on the tail /
        // 1237 on the literal), and the widest margin of its family (minDy
        // 48.0 — the 1620-combination pair screen found 80 clean C0
        // candidates and all 80 pass the full bar; the winner is the law's
        // shape). The cast is identical at loops 19/20 (fourteen spikers —
        // ledges, leapers and shrikes cap at 3 each), so [17] is valid for
        // act 21+ as-is.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 444 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 670 },
    { x: 704, x0: 680, x1: 750 },
  ],
  18: [ // act 21+ — the ×2.20 cap tier (slice 23): TIER_TABLES[17] does NOT
        // thread the LITERAL march (measured: the east ledge watch
        // 660@142[640-680] catches the knight at tick 477, x≈663.5 y≈142.0,
        // minDy 5.2 — the control clears with one hit; the trace is identical
        // across the probe seeds — the march is a pure function of the cap).
        // NO single seat-end patch threads clean at this cap (the 60-patch
        // sweep, seed 1, loop 20: zero clean C0 threads — the one-jump story
        // stays dead), and the 1620-combination pair screen finds only 8
        // clean C0 candidates — all eight the SAME route (the fixer: S4's
        // east end +2), and the stage margin erodes to 14.39 at the shrike's
        // wheel (tick 507) — outside the <14 window but BELOW the ≥15 floor
        // every proven thread holds, with a 0.6 frozen-yard proximity on top.
        // The sweep went to triples containing the fixer: 1548 combinations,
        // 242 clean, 16 at or above the floor — and the winner is slice 22's
        // own shape with S4's east end added: S2's, S4's AND S5's east ends
        // each reach +2 px (352-444 → 352-446, 600-670 → 600-672, 680-750 →
        // 680-752) — the slice-4 law's end AND direction on all three patches,
        // the smallest delta of the route-sharing five (6 px), and the widest
        // margin of its family (minDy 48.0 — and the pairs' frozen-yard
        // proximity is GONE). The table threads the literal 2.2's exact march
        // contact-aware (minDy 48.0, clear t1236 on act 21's Gate Keeper /
        // t1151 on act 22's husk — the parity law's two forms; the audit never
        // trips, a clean C0 across seeds 1/7/42/2/13/99/2024 and both loops,
        // 14/14) and rides ×2.08/×2.02/×1.96/×1.90 downward clean; ×1.84
        // erodes to 14.1 (0.1 px outside the window — eroded but PROVEN, zero
        // hits); ×1.78 the audit repairs (minDy 44.5); the floor is ×1.72 (one
        // hit, the act still clears). The cast is identical at loops 20/21
        // (fourteen spikers), so [18] is valid for act 22+ as-is.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 672 },
    { x: 704, x0: 680, x1: 752 },
  ],
  19: [ // act 22+ — the ×2.26 cap tier (slice 24): TIER_TABLES[18] does NOT
        // thread the LITERAL march (measured: the east ledge watch catches the knight
        // (646.4, 134.2) at tick 473 — x=654 y=142, minDy 0.15, identical trace across
        // all seven probe seeds and both marches; the control clears with one hit — the
        // same family as [17]'s ×2.20 failure at tick 477). NO single seat-end patch
        // threads clean at this cap (the 60-patch sweep, seed 1, loop 21: zero clean C0
        // threads — the one-jump story stays dead), and the 1770-combination pair screen
        // finds 35 clean C0 candidates — 24 of them ONE route-sharing family (clear
        // 1144, minDy 33.15). The triple screen's smallest clean delta is 8 and all 120
        // delta-6 triples measure DEAD — the winner is the pair: S4's east end +4 px
        // (600-672 → 600-676 — the slice-4 law's exact increment) AND S5's east end +2
        // px (680-752 → 680-754), the law's end AND direction on both, delta 6 px. The
        // table threads the literal 2.26's exact march contact-aware (minDy 33.15 at
        // the ground needle 384[352-446]; clear t1144 on act 22's husk / t1229 on act
        // 23's Gate Keeper — the parity law's two forms; the audit never trips, a clean
        // C0 across seeds 1/7/42/2/13/99/2024 and both loops, 21/21 with loop 20's
        // persistence pin on [18] untouched) and rides ×2.20/×2.14/×2.08 downward clean;
        // ×2.02/×1.96 take one hit (moot in-game — those marches belong to [15]/[16]);
        // ×1.90 the audit repairs (minDy 44.5); ×1.84/×1.78 clean (17.67/16.78); the
        // floor is ×1.72 (one hit, minDy 0.15). The cast is identical at loops 21/22
        // (fourteen spikers), so [19] is valid for act 23+ as-is.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 676 },
    { x: 704, x0: 680, x1: 754 },
  ],
  20: [ // act 23+ — the ×2.32 cap tier (slice 25): TIER_TABLES[19] does NOT
        // thread the LITERAL march (measured: the ground needle S4
        // 626[600-676] catches the knight (632.9, 184.6) at tick 469 —
        // minDy 0.57, identical trace across all seven probe seeds; the
        // control does not clear — 4 hits, 2 lives spent, it stalls in the
        // yard at t2200). The one-jump story is ALIVE at this cap (slice
        // 16's shape): 3 clean C0s of 60 single patches, all at minDy
        // 33.15 — S4's west end +2, S5's west end −2 and S5's east end +2
        // — and the 1770-combination pair screen finds 149 clean C0
        // candidates (delta 4:33, 6:40, 8:50, 10:16, 12:10), every one
        // riding the same three fixers. The winner is the smallest delta
        // and the only single carrying the slice-4 law's END (east) AND
        // direction (outward): S5's east end reaches +2 px (680-754 →
        // 680-756). The table threads the literal 2.32's exact march
        // contact-aware (minDy 33.15 at the ground needle 384[352-446] —
        // the knight passes (381.8, 150.8) against (391.5, 184) at tick
        // 264; clear t1236 on act 23's Gate Keeper / t1151 on act 24's
        // husk — the parity law's two forms; the audit never trips, a
        // clean C0 across seeds 1/7/42/2/13/99/2024 and both loops, 14/14
        // with loop 21's persistence pin on [19] untouched) and rides
        // ×2.26/×2.20/×2.14/×2.08 downward clean (33.15/36.15/33.15/36.38);
        // ×2.02/×1.96/×1.78/×1.72/×1.66 take one hit each (MOOT in-game —
        // those marches belong to lower tables via the resolver); ×1.90 the
        // audit repairs (minDy 44.5); ×1.84 rides clean (17.67). The cast
        // is identical at loops 22/23 (fourteen spikers), so [20] is valid
        // for act 24+ as-is. Slice 26: [20] ALSO threads the literal ×2.38
        // march AS-IS — the control runs clean 7/7 at loop 23 (t1197, minDy
        // 36.15 at the ground needle 385.3[352-446] at tick 261 — the audit
        // never trips; the ×2.32 thread's tightest pass, 33.15 at tick 264
        // in the same needle family, moves to tick 261 and WIDENS to 36.15).
        // So act 23 keeps ×2.32 on [20] (persistence — min(2.32, 2.38) =
        // 2.32, the march byte-identical) and act 24+ rides ×2.38 on the
        // SAME table — two marches, one proven thread (slice 10's shape),
        // no split. Slice 27: [20] does NOT thread the literal ×2.44 march
        // (measured: the ledge watch 674.2@142[640-680] catches the knight
        // mid-jump at tick 473 — dy 4.59, identical trace across all seven
        // probe seeds; the control never clears), so act 25+ got its OWN
        // table [21] and the resolver splits at loop 24; act 24 keeps ×2.38
        // on [20] (persistence — min(2.38, 2.44) = 2.38, the march
        // byte-identical, the 7/7 pin at t1197/36.15).
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 676 },
    { x: 704, x0: 680, x1: 756 },
  ],
  21: [ // act 25+ — the ×2.44 cap tier (slice 27): TIER_TABLES[20] does NOT
        // thread the LITERAL march (measured: the ledge watch 674.2@142[640-680]
        // catches the knight mid-jump at tick 473 — dy 4.59 at (663.9,
        // 137.4), identical trace across all seven probe seeds; the control
        // never clears. The shrike's 13.58 near-miss inside the track window
        // is NOT the hurt — the sky keeps its own clock (slice 17's law), so
        // at ×2.44 the shrike's trace is byte-identical and it is the
        // planner's knight path that moves: the faster ground march
        // re-phases the jumps, and the ledge watch — march-scaled crawl,
        // authored band — meets the knight's apex). The one-jump story is
        // ALIVE at this cap (5 clean C0s of 60 single patches — all five
        // eroded to 0.60, below the ≥15 floor), and the 1770-combination
        // pair screen returns 261 clean candidates (delta 4:7, 6:53, 8:85,
        // 10:81, 12:35). The winner is the smallest delta that carries the
        // slice-4 law's END (east) AND direction (outward): S5's east end
        // reaches +4 px (756 → 760) — the law's exact increment (slice 15's
        // pair shape) — paired with S4's east end pulled back 2 px (676 →
        // 674, slice 8's move on the needle under the ledge watch that
        // caught the control — the jump over it re-phases away from the
        // watch's band). The table threads the literal 2.44's exact march
        // contact-aware (minDy 17.46 — the audit never trips; 14/14 native
        // on the committed table, seven seeds × loops 24/25; parity act 25's
        // Gate Keeper t1235 / act 26's husk t1150 — the parity law's two
        // forms) and act 24 keeps ×2.38 on [20] untouched (min(2.38, 2.44) =
        // 2.38 — the persistence pin, 7/7 at t1197/36.15). The cast is
        // identical at loops 22-42 (fourteen spikers — ledges/leapers/
        // shrikes fully sliced by loop 6, shrikes capped at the three
        // authored), so the one thread covers act 25+ as-is.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 674 },
    { x: 704, x0: 680, x1: 760 },
  ],
  22: [ // act 26+ — the ×2.50 cap tier (slice 29): TIER_TABLES[21] does NOT
        // thread the LITERAL march (measured: [21] clears 7/7 at ×2.50 — hits
        // 0, lives 3 — but the S5 ground needle 752.5[680-760] GRAZES the
        // knight at tick 562, dy 0.60, identical trace across all seven probe
        // seeds; below the ≥15 bar floor, the same erosion slice 27 rejected
        // at ×2.44). The 60-patch single screen (±2/±4/±6 on either end, seed
        // 1, loops 25/26) returns 7 clean candidates — ALL of them S5 patches
        // at |Δ| ∈ {4, 6}, minDy 17.60 — and the ±2 class either trips the
        // audit (S5.x1+2, dy 33.15) or erodes to 6.00/0.60. The winner is the
        // smallest delta carrying the slice-4 law's END (east) AND direction
        // (outward): S5's east end reaches +4 px (760 → 764) — the law's exact
        // increment, the same move slice 27 made one tier earlier ([20] →
        // [21]: 756 → 760). This rise needs NO pair: the single thread
        // suffices (slice 25's shape). Measured: 14/14 native, minDy 17.60,
        // the audit never trips; parity act 26's husk t1154 (even) / act 27's
        // Gate Keeper t1239 (odd). The cast is identical at loops 25-42
        // (seventeen spikers — hunters capped at the three authored), so the
        // one thread covers act 26+ as-is. Downward: [22] rides ×2.44 clean
        // (17.46); ×2.20/×2.14/×2.08/×2.02 clean (36.38); ×1.84 clean
        // (14.10); ×1.78 clean (17.67); the hits at ×2.38/×2.32/×2.26/×1.96/
        // ×1.90/×1.72/×1.66/×1.60 are MOOT in-game — those marches belong to
        // lower tables via the resolver. The streak's next step (×2.56 = 1 +
        // 0.06·26) is UNPROVEN: loop 26's ladder lands on 2.56 EXACTLY (no
        // tail), so that rise pins the literal too — act 26 keeps ×2.50 on
        // [22] and act 27+ would ride the literal 2.56; the next rise must
        // re-probe contact-aware FIRST (slice 29's measurement: the shared
        // table clears but does NOT thread — split only on the measurement).
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 674 },
    { x: 704, x0: 680, x1: 764 },
  ],
  23: [ // act 27+ — the ×2.56 cap tier (slice 30): TIER_TABLES[22] does NOT
        // thread the LITERAL march NATIVELY (measured: [22] clears 14/14 at
        // ×2.56 — hits 0, lives 3 — but the AUDIT trips: the default plan
        // hits and the escape commits at dy 33.15, so the clear rides the
        // repair path, not the native thread; the bar requires the audit
        // never to trip, the same law slice 29's erosion test reads). The
        // 60-sweep of single-knob probes (±2/±4/±6 either end, seed 1, loops
        // 26/27) returns 5 clean candidates — S4.x0+6, S4.x1−4, S4.x1−6 at
        // 33.15 (t1281/1196), S5.x0−2 at 17.60 (t1239/1154), S5.x1−6 at
        // 17.60 (t1262/1177) — and NONE carries the slice-4 law (the east
        // end x1 moving outward): four ride the west end or pull east
        // inward. The 1770-pair screen's 58 law-carrying pairs are ALL
        // delta-4 route-sharing families riding the west-end fixer S5.x0−2
        // (S1/S2/S3/S4.x1+2 carriers) — the carriers are inert (identical
        // trace) or marginal (S4: 17.67): law window-dressing, rejected
        // (slice 29's taxonomy: "rides the west end" = non-law). The winner
        // is the delta-6 pair in slice 27's shape: the gate-side law carrier
        // S5.x1+2 (764 → 766 — the east end reaching OUTWARD, slice 25's
        // exact increment) paired with S4's east end pulled back 4 px
        // (674 → 670 — slice 8's move on the needle), the pair whose trace
        // differs from either single. Measured: 14/14 native (7 seeds ×
        // loops 26/27), minDy 30.69 constant, the audit never trips; parity
        // act 27's Gate Keeper t1225 (odd) / act 28's husk t1140 (even). The
        // candidate-A
        // shape (S4.x1+2 + S5.x0−2 — the rejected delta-4 family) ALSO
        // measures 14/14 at 17.67 but is rejected on the law: its carrier
        // rides the west end. The cast is identical at loops 26-42
        // (seventeen spikers — hunters capped at the three authored), so the
        // one thread covers act 27+ as-is. The streak's next step (×2.62 =
        // 1 + 0.06·27) is UNPROVEN: loop 27's ladder lands on 2.62 EXACTLY
        // (no tail), so that rise pins the literal too — re-probe
        // contact-aware FIRST (slice 30's measurement: the shared table
        // clears but the audit trips — split only on the measurement).
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 670 },
    { x: 704, x0: 680, x1: 766 },
  ],
  24: [ // act 28+ — the ×2.62 cap tier (slice 31): TIER_TABLES[23] does NOT
        // thread the LITERAL march NATIVELY (measured: [23] clears 14/14 at
        // ×2.62 — hits 0, lives 3 — but the AUDIT trips on every seed: the
        // default plan hits and the escape commits at dy 33.15, so the clear
        // rides the repair path, not the native thread; the bar requires the
        // audit never to trip — slice 30's own measurement shape). The 60-sweep
        // of single-knob probes (±2/±4/±6 either end, seed 1, loops 27/28)
        // returns 41 clean C0s — but only FOUR are audit-free (S4.x0+2,
        // S4.x0+4, S4.x1−2, S4.x1−4 at 15.36, t1140/1225) and NONE carries
        // the slice-4 law (the east end x1 moving outward): the audit-free
        // singles ride the west end or pull east inward. The 1620-pair screen
        // (same-edge pairs skipped — a net move the singles already cover)
        // returns 784 clean C0s, 305 law-carrying, 17 no-audit and non-inert:
        // the delta-4 family S5.x1+2 + S4.x0+2 / S5.x1+2 + S4.x1−2 (30.69,
        // t1140/1225) is the smallest delta carrying the law; the delta-6
        // S5.x1+4 family measures a wider 33.15 but rides the larger delta
        // (slice 27's "smallest delta" law); the inert S1/S2/S4.x1+2-on-the-
        // S4-fixer families (15.36, identical traces) are window-dressing,
        // rejected (slice 30's taxonomy). The winner is the delta-4 pair in
        // slice 30's shape: the gate-side law carrier S5.x1+2 (766 → 768 —
        // the east end reaching OUTWARD, slice 30's exact increment) paired
        // with S4's east end pulled back 2 px (670 → 668 — slice 8's move
        // halved, the same seat and edge as slice 30's partner) — the carrier
        // non-inert (the single S5.x1+2 trips the audit at t1215/1300; the
        // pair's trace differs from either single). Measured: 14/14 native
        // (7 seeds × loops 27/28), minDy 30.69 constant, the audit never
        // trips; parity act 28's husk t1140 (even) / act 29's Gate Keeper
        // t1225 (odd). The cast is identical at loops 27-42 (seventeen
        // spikers — hunters capped at the three authored), so the one thread
        // covers act 28+ as-is. MEASURED downward (MOOT in-game: the resolver
        // never sends [24] below loop 27): ×2.56 and ×2.50 clean 7/7 (33.15),
        // the floor ×2.44 takes hits (0/7 clear, minDy 0.57). The streak's
        // next step (×2.68 = 1 + 0.06·28) CARRIES A FLOAT TAIL
        // (2.6799999999999997 — below the literal, slice 22's shape): measure
        // float-exactness FIRST, then re-probe contact-aware — slice 31's
        // shape: measure before authoring, split only on the measurement.
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 446 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 668 },
    { x: 704, x0: 680, x1: 768 },
  ],
}

// The tier's ground watch set, or null when the act-1 stage threads as-is
// (acts 1–6, and act 9 — the geometry proves them, so nothing is re-authored).
// Slice 7 splits the cap tier again: act 11 (×1.60) and act 12+ (×1.66) each
// own their march — no table is borrowed across the two (the probe proved it).
// Slice 8 rides the cap table through the new cap: act 12 (×1.66) and act
// 13+ (×1.72) share TIER_TABLES[11] — measured at both marches (the probe is
// on #7565), so the cap tier keeps one table where the geometry proves one
// is enough. Slice 10 rides it through ×1.78 too: act 13 (×1.72) and act
// 14+ (×1.78) join the same table — three marches, one proven thread. Slice
// 12 splits it again: the shared table does NOT thread ×1.84 (measured — the
// probe is on #7638), so act 14 (×1.78) keeps the proven table and act 15+
// (×1.84) rides its OWN authored one. Slice 13 splits it again: [12] does NOT
// thread ×1.90 (measured — the probe is on #7653), so act 15 (×1.84) keeps
// its table and act 16+ (×1.90) rides its OWN authored one. Slice 14 splits it
// again: [13] does NOT thread ×1.96 (measured — the east ledge watch clips the
// knight at tick 459; the probe is on #7676), so act 16 (×1.90) keeps [13] and
// act 17 (×1.96) rides its OWN authored one. Slice 15 splits it again: [14]
// does NOT thread ×2.02 (measured — S3's ground needle clips at tick 366, and
// no single minimal ground jump threads the cap), so act 17 (×1.96) keeps [14]
// and act 18+ (×2.02) rides its OWN authored one — each march on the geometry
// measured at its exact march, contact-aware. Slice 16 splits it again: [15]
// does NOT thread ×2.08 (measured — the east ledge watch catches at tick 454
// across all seven probe seeds; 13 of 60 single patches and 469 of 1440 pairs
// thread, so the one-jump story exists at this cap), so act 18 (×2.02) keeps
// [15] and act 19+ (×2.08) rides its OWN authored one, measured at its exact
// march, contact-aware. Slice 22 splits it again: [16] does NOT thread ×2.14
// (measured — the east ledge watch catches at tick 485 on BOTH the float tail
// and the literal; no single patch threads clean at this cap), so act 19
// (×2.08) keeps [16] and act 20+ rides its OWN authored one — the two-jump
// pair S2's + S5's east ends each +2 px, measured at the tail's exact march.
// Slice 23 splits it again: [17] does NOT thread the literal ×2.20 march
// (measured — the east ledge watch catches at tick 477; the control clears
// with one hit; no single patch threads clean, and the pair screen's eight
// clean C0 candidates all erode below the ≥15 floor), so act 20 (the FLOAT
// TAIL) keeps [17] and act 21+ rides its OWN authored one — the three-patch
// family S2's + S4's + S5's east ends each +2 px, measured at the literal's
// exact march.
// Slice 24 splits it again: [18] does NOT thread the literal ×2.26 march
// (measured — the east ledge watch catches at tick 473 on both marches; the
// control clears with one hit; no single patch threads clean, the triple
// screen's smallest delta is 8 and all 120 delta-6 triples are dead), so act
// 21 (the literal 2.2 — min(2.2, 2.26) leaves the ride untouched) keeps [18]
// and act 22+ rides its OWN authored one — the pair S4's east end +4 px AND
// S5's east end +2 px, measured at the literal's exact march.
// Slice 25 splits it again: [19] does NOT thread the literal ×2.32 march
// (measured — the ground needle S4 626[600-676] catches the knight at tick
// 469, minDy 0.57, identical trace across all seven probe seeds; the control
// stalls in the yard at t2200), and the one-jump story is ALIVE at this cap
// (3 clean C0s of 60 singles — slice 16's shape; the 1770-pair screen finds
// 149 clean candidates riding the same three fixers), so act 22 (the literal
// 2.26 — min(2.26, 2.32) leaves the ride untouched) keeps [19] and act 23+
// rides its OWN authored one — the single patch S5's east end +2 px, measured
// at the literal's exact march.
// Slice 26 does NOT split it again: [20] DOES thread the literal ×2.38 march
// (measured — the control runs clean 7/7 at loop 23, t1197, minDy 36.15 at
// the ground needle 385.3[352-446] tick 261, the audit never trips; the
// ×2.32 thread's tightest pass — 33.15 at tick 264, the same needle family —
// moves to tick 261 and WIDENS), so act 23 keeps ×2.32 on [20] (min(2.32,
// 2.38) = 2.32 — the march does not move; loop 22's seven-seed clear is the
// persistence pin) and act 24+ rides ×2.38 on the SAME table — two marches,
// one proven thread (slice 10's shape). The cast is identical at loops
// 22-25 (fourteen spikers — ledges/leapers/shrikes fully sliced by loop 6)
// and loopMult caps at the literal for EVERY loop 23+, so the one thread
// covers act 24+ as-is.
// Slice 27 splits it again: [20] does NOT thread the literal ×2.44 march
// (measured — the ledge watch 674.2@142[640-680] catches the knight
// mid-jump at tick 473, dy 4.59 at (663.9, 137.4), identical trace across
// all seven probe seeds; the control never clears. The shrike's 13.58
// near-miss is NOT the hurt — the sky keeps its own clock (slice 17's law),
// so at ×2.44 the shrike's trace is byte-identical and it is the planner's
// knight path that moves: the faster ground march re-phases the jumps, and
// the ledge watch — march-scaled crawl, authored band — meets the knight's
// apex). The one-jump story is ALIVE at this cap (5 clean C0s of 60 single
// patches — all five eroded to 0.60, below the ≥15 floor), and the
// 1770-combination pair screen returns 261 clean candidates (delta 4:7,
// 6:53, 8:85, 10:81, 12:35). The winner is the smallest delta that carries
// the slice-4 law's END (east) AND direction (outward): S5's east end
// reaches +4 px — the law's exact increment — paired with S4's east end
// pulled back 2 px (slice 8's move on the needle under the watch that
// caught the control). So act 24 (the literal 2.38 — min(2.38, 2.44) =
// 2.38 leaves the ride untouched, the persistence pin 7/7 at t1197/36.15)
// keeps [20] and act 25+ rides its OWN authored one — measured at the
// literal's exact march, contact-aware (minDy 17.46, the audit never trips;
// 14/14 native, parity act 25's Gate Keeper t1235 / act 26's husk t1150).
// The cast is identical at loops 22-42 (fourteen spikers — shrikes capped
// at the three authored), so the one thread covers act 25+ as-is.
export function tierSpikers(loop) {
  if (loop <= 5) return null
  if (loop === 6) return TIER_TABLES[6]
  if (loop === 7) return TIER_TABLES[7]
  if (loop === 8) return null
  if (loop === 9) return TIER_TABLES[9]
  if (loop === 10) return TIER_TABLES[10]
  if (loop <= 13) return TIER_TABLES[11] // the cap tier's proven marches —
                                         // act 12 at ×1.66, act 13 at ×1.72,
                                         // act 14 at ×1.78 (slice 10)
  if (loop === 14) return TIER_TABLES[12] // act 15 rides ×1.84 through its
                                          // own table (slice 12) — authored
                                          // at its exact march, measured
                                          // contact-aware
  if (loop === 15) return TIER_TABLES[13] // act 16 rides ×1.90 through its
                                          // own table (slice 13) — [12] does
                                          // not thread the new march
                                          // (measured)
  if (loop === 16) return TIER_TABLES[14] // act 17 rides ×1.96 through its
                                          // own table (slice 14) — [13] does
                                          // not thread the new march
                                          // (measured: the east ledge watch
                                          // clips at tick 459)
  if (loop === 17) return TIER_TABLES[15] // act 18 rides ×2.02 through its
                                          // own table (slice 15) — [14] does
                                          // not thread the new march (measured:
                                          // S3's ground needle clips at tick
                                          // 366; no single jump threads ×2.02)
  if (loop === 18) return TIER_TABLES[16] // act 19 rides ×2.08 through its
                                          // own table (slice 16) — [15] does
                                          // not thread the ×2.08 march (the
                                          // east ledge watch catches at tick
                                          // 454); act 19's ladder lands on
                                          // 2.08 exactly, so the cap rise
                                          // leaves this ride untouched
  if (loop === 19) return TIER_TABLES[17] // act 20 keeps the FLOAT TAIL's march
                                          // (1 + 0.06·19 = 2.1399999999999997)
                                          // on [17] — the cap rise leaves the
                                          // ride untouched: min(tail, 2.2) =
                                          // tail (slice 23; slice 22's pair)
  if (loop === 20) return TIER_TABLES[18] // act 21 keeps the literal 2.2's march
                                          // on [18] — min(2.2, 2.26) = 2.2, the
                                          // cap rise leaves the ride untouched
                                          // (slice 24)
  if (loop === 21) return TIER_TABLES[19] // act 22 keeps the literal 2.26's march
                                          // on [19] — min(2.26, 2.32) = 2.26, the
                                          // cap rise leaves the ride untouched
                                          // (slice 25)
  if (loop === 22) return TIER_TABLES[20] // act 23 keeps the literal 2.32's march
                                          // on [20] — min(2.32, 2.44) = 2.32, the
                                          // cap rise leaves the ride untouched
                                          // (slice 25/27)
  if (loop === 23) return TIER_TABLES[20] // act 24 keeps the literal ×2.38's march
                                          // on [20] — min(2.38, 2.44) = 2.38, the
                                          // rise leaves the ride untouched
                                          // (slice 27; slice 26's thread stays
                                          // pinned — 7/7 at t1197/36.15)
  if (loop === 24) return TIER_TABLES[21] // loops ≤ 24 keep the ×2.44 ceiling's
                                          // table byte-identical: min(2.44, 2.5)
                                          // = 2.44 exactly, and loops 22-24's
                                          // seats measured 7/7 clean on [21]
                                          // under the raised cap (seed 1:
                                          // minDy 17.46, t1234) — the slice-29
                                          // bar's loop-24 persistence pin
  if (loop === 25) return TIER_TABLES[22] // act 26 keeps the literal ×2.50's
                                          // march on [22] — min(2.5, 2.56) =
                                          // 2.5 exactly, the cap rise leaves
                                          // the ride untouched: the slice-30
                                          // bar's loop-25 persistence pin
                                          // (7/7 clean, minDy 17.60, t1154,
                                          // the audit never trips)
   // SLICE 29 · THE CAP TIER'S FOURTH MARCH — LOOP 25+ ×2.50 RIDES ITS OWN [22].
   //   ×2.50 = 1 + 0.06·25 EXACTLY (the float-exactness pin; loop 24's
   //   min(2.44, 2.5) = 2.44 stays, so loops ≤ 24 keep [21] byte-identical).
   //   WHY A NEW TABLE AND NOT A WIDENED [21]: the seed-1 sweep of 60 single-
   //   knob probes (±2/±4/±6 either end of the loop-21 band, loops 25/26)
   //   found 7 clean threads, ALL on the S5 needle (minDy 17.60): x0−4, x1−4,
   //   x0−6, x1−6, x0+4, x1+4, x0+6. Six of them ride the west end or pull
   //   east inward; only x1+4 (S5.x1 760 → 764, +4) carries the law's END
   //   (east) AND direction (outward) — the slice-4 law winner — so
   //   [22] = {x:704, x0:680, x1:764}. The other 47 probes all clear-phase-
   //   erode to 0.57-6.00, and 6 trip the audit (i4.x1+2 / i4.x0−2 / i4.x1+6
   //   at dy 33.15; i2.x1−4 0.16, i2.x0+4 0.55, i2.x0+6 0.16). ONE thread
   //   suffices — the slice-25 shape, no pair. The cast at loops 25-42 is
   //   SEVENTEEN spikers (5 ground needles + 3 ledges + 3 leapers + 3 shrikes
   //   + 3 hunters — hunters ride gs.spikers since slice 28); 7/7 clean at
   //   loops 25/26, minDy 17.60, the audit never trips, and the parity law
   //   holds (t1154 act 26 even → husk, t1239 act 27 odd → Gate Keeper).
   //   DOWNWARD, [22] measured clean at ×2.44 (17.46), ×2.20/×2.14/×2.08/
   //   ×2.02 (36.38) and ×1.84/×1.78 (14.10/17.67) — MOOT in-game: the
   //   resolver never sends [22] below loop 25. The NEXT rise, ×2.56 =
   //   1 + 0.06·26 exactly, is UNPROVEN — re-probe contact-aware before any
   //   table is written.
   // SLICE 30 · THE CAP TIER'S FIFTH MARCH — LOOP 26+ ×2.56 RIDES ITS OWN [23].
   //   ×2.56 = 1 + 0.06·26 EXACTLY (the float-exactness pin; loop 25's
   //   min(2.5, 2.56) = 2.5 stays, so loops ≤ 25 keep [22] byte-identical —
   //   the persistence pin above). WHY A NEW TABLE AND NOT A RAISED [22]:
   //   [22] does NOT thread ×2.56 NATIVELY (measured: it clears 14/14 —
   //   hits 0, lives 3 — but the AUDIT trips: the default plan hits and the
   //   escape commits at dy 33.15, so the clear rides the repair path). The
   //   seed-1 sweep of 60 single-knob probes (±2/±4/±6 either end, loops
   //   26/27) returns 5 clean candidates — S4.x0+6, S4.x1−4, S4.x1−6 at
   //   33.15, S5.x0−2, S5.x1−6 at 17.60 — NONE carrying the slice-4 law
   //   (the east end moving outward); the 1770-pair screen's 58 law-carrying
   //   pairs are ALL delta-4 route-sharing families riding the west-end
   //   fixer S5.x0−2 (carriers inert — identical trace — or marginal at
   //   17.67): law window-dressing, rejected (slice 29's taxonomy). The
   //   winner is the delta-6 pair in slice 27's shape: the gate-side law
   //   carrier S5.x1+2 (764 → 766 — the east end reaching OUTWARD, slice
   //   25's exact increment) paired with S4's east end pulled back 4 px
   //   (674 → 670 — slice 8's move), the pair whose trace differs from
   //   either single. The cast at loops 26-42 is SEVENTEEN spikers; 14/14
   //   native (7 seeds × loops 26/27), minDy 30.69 constant, the audit
   //   never trips, and the parity law holds (act 27's Gate Keeper t1225 /
   //   act 28's husk t1140). The candidate-A shape (S4.x1+2 + S5.x0−2 — the
   //   rejected delta-4 family) ALSO measures 14/14 at 17.67 but is
   //   rejected on the law: its carrier rides the west end. The NEXT rise,
   //   ×2.62 = 1 + 0.06·27 exactly, is UNPROVEN — re-probe contact-aware
   //   before any table is written.
  if (loop === 26) return TIER_TABLES[23] // act 27 keeps the literal ×2.56's
                                          // march on [23] — min(2.56, 2.62) =
                                          // 2.56 exactly, the cap rise leaves
                                          // the ride untouched (slice 31; the
                                          // persistence pin, 7/7 at
                                          // t1225/30.69, the audit never trips)
   // SLICE 31 · THE CAP TIER'S SIXTH MARCH — LOOP 27+ ×2.62 RIDES ITS OWN [24].
   //   ×2.62 = 1 + 0.06·27 EXACTLY (the float-exactness pin; loop 26's
   //   min(2.56, 2.62) = 2.56 stays, so loop 26 keeps [23] byte-identical —
   //   the persistence pin above). WHY A NEW TABLE AND NOT A RAISED [23]:
   //   [23] does NOT thread ×2.62 NATIVELY (measured: it clears 14/14 — hits
   //   0, lives 3 — but the AUDIT trips on every seed at dy 33.15, so the
   //   clear rides the repair path). The 60-sweep's 41 clean C0s are only
   //   four audit-free (the S4 singles, 15.36) and none carries the law; the
   //   pair screen's 17 no-audit non-inert law candidates put the delta-4
   //   S5.x1+2 family on top — the winner S5.x1+2 (766 → 768, the gate-side
   //   carrier, slice 30's exact increment) + S4.x1−2 (670 → 668, slice 8's
   //   move halved). 14/14 native (7 seeds × loops 27/28), minDy 30.69, the
   //   audit never trips; parity act 28's husk t1140 / act 29's Gate Keeper
   //   t1225. The cast is identical at loops 27-42 (seventeen spikers), so
   //   the one thread covers act 28+ as-is. The NEXT rise ×2.68 CARRIES A
   //   FLOAT TAIL (2.6799999999999997): measure float-exactness FIRST.
   return TIER_TABLES[24]                  // act 28+ rides the cap tier — and
                                         // slice 27 splits the tier: [20] does
                                         // NOT thread the literal ×2.44 march
                                         // (measured — the ledge watch catches
                                         // the knight mid-jump at tick 473, dy
                                         // 4.59 at 674.2@142[640-680], identical
                                         // trace across all seven probe seeds;
                                         // the sky keeps its own clock, so it
                                         // is the planner's knight path that
                                         // moves), so act 25+ rides its OWN
                                         // authored table: [21] = [20] with S5's
                                         // east end reaching +4 px (756 → 760 —
                                         // the slice-4 law's exact increment,
                                         // the gate-side end) paired with S4's
                                         // east end pulled back 2 px (676 → 674
                                         // — slice 8's move on the needle under
                                         // the watch that caught the control).
                                         // The winner is the smallest delta that
                                         // carries the law's END (east) and
                                         // direction (outward): the 261 clean
                                         // pairs' delta-4 class carries no
                                         // law-shape carrier (slice 25's shape
                                         // is decisive), and the delta-8
                                         // 33.15 alternative loses to the
                                         // smallest delta (slice 25 chose the
                                         // +2 single over wider margins).
                                         // Measured: 14/14 native, minDy 17.46,
                                         // the audit never trips; parity act
                                         // 25's Gate Keeper t1235 / act 26's
                                         // husk t1150. The cast is identical at
                                         // loops 22-42 (fourteen spikers), so
                                         // the one thread covers act 25+ as-is.
                                         // The ×2.32 tier itself (slice 25):
                                         // loop 22's ladder lands on 2.32
                                         // EXACTLY (no tail), so the march IS
                                         // the literal, through its OWN authored
                                         // table: [19] does not thread it
                                         // (measured: the ground needle S4
                                         // catches at tick 469, minDy 0.57 —
                                         // identical trace across all seven
                                         // probe seeds; the control stalls in
                                         // the yard at t2200). The one-jump
                                         // story is ALIVE at this cap (3 clean
                                         // C0s of 60 — slice 16's shape) and the
                                         // winner is the law's shape: S5's
                                         // east end reaches +2 px
                                         // (680-754 → 680-756)
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

// Law 4's march: the act number IS the difficulty. ×(1 + STEP·loop), capped —
// a pure function of gs.loop, which stateHash already mixes, so the whole
// escalation rides the hash without a new field. The economy never changes:
// the armor law is the contract; the rampart hardens around it.
export function loopMult(loop) {
  return Math.min(1 + CFG.LOOP_STEP * loop, CFG.LOOP_CAP)
}

// The three gifts, in the order the issue names them (law 2b). A bell's drop
// draws one by the sim's own xorshift — seed + pads stay deterministic, and
// the seed finally decorates the RUN, not just the art.
export const ICON_TYPES = ['spread', 'shield', 'inv']

// The sim's own seed: mulberry32 — a small seed (1, the attract demo's) would
// starve xorshift32 for dozens of draws (the state stays tiny, the first gift
// is always the first type). This mixes every bit per draw, so the bell's
// gift is genuinely seeded and seed + pads stay deterministic.
function nextRand(gs) {
  gs.rng = (gs.rng + 0x6d2b79f5) >>> 0
  let x = gs.rng
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 7)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

// Every surface top at x that the feet can land on: the ground segment when x
// is over walkway, plus any platform covering x. Empty over a pit.
export function surfacesAt(gs, x) {
  const tops = []
  for (const p of STAGE.platforms) {
    if (x >= p.x && x <= p.x + p.w) tops.push(p.y)
  }
  for (const g of STAGE.ground) {
    if (x >= g.x0 && x <= g.x1) tops.push(CFG.GROUND_Y)
  }
  return tops
}

// The top of whatever the knight stands on at x (null over a pit) — the
// highest surface, for the torch's landing test and the planner's eyes.
export function groundTopAt(gs, x) {
  const tops = surfacesAt(gs, x)
  return tops.length ? Math.min(...tops) : null
}

import { makeKnightAnim, resetKnightAnim, stepKnightAnim } from './anim.js'

export function makeGame(opts = {}) {
  const seed = opts.seed >>> 0 || 1
  const loop = opts.loop >>> 0 || 0
  const gs = {
    seed,
    tick: 0,
    score: 0,
    lives: CFG.LIVES,
    loop,                  // the act's number — the escalation rides it (law 4)
    phase: 'play',         // play | clear | over
    phaseT: 0,
    hitsTaken: 0,          // the economy's ledger — armorcheck pins it
    throws: 0,
    kills: 0,
    k: {
      x: CFG.RESPAWN_X, y: CFG.GROUND_Y, vx: 0, vy: 0,
      facing: 1, onGround: true,
      armor: 1,            // 1 = the plates, 0 = the undershorts
      grace: 0,            // mercy ticks after a strip
      pose: 'run',         // run | idle | jump | fall | land | turn | hurt | throw | dead
      animT: 0,
      throwT: 0,
      landT: 0,            // look slice: the beat timers — feel, never rules
      turnT: 0,
      hurtT: 0,
      anim: makeKnightAnim(), // the rig + the sash ribbon (anim.js) — plain data
      dead: false,
      deadT: 0,
      deadArmor: false,   // died WITH the plates on — the collapse strips him
    },
    torch: null,           // ONE at a time — law 2
    fan: [],               // the spread fan's extra torches ride the volley
    power: { spread: false, shield: false, invT: 0 }, // the gifts — death reverts
    bells: STAGE.bells.map((b) => ({ x: b.x, y: b.y, alive: true })),
    pots: STAGE.pots.map((p) => ({ x: p.x, y: CFG.GROUND_Y, gift: p.gift, alive: true })),
    secrets: STAGE.secrets.map((s) => ({ x: s.x, y: s.y, gift: s.gift, alive: true })),
    icons: [],             // dropped gifts: falling, settled, or taken
    bones: [],             // slice 5: the keeper's bone volley — pure arcs, no RNG
    keeper: null,          // slice 5: the colossus that caps the act — see stepKeeper
    rng: seed,             // mulberry32 state — the bell's gift rides the seed
    spikers: [
      // slice 4: the escalated tiers (×1.36+) ride their per-tier authored
      // ground watch; acts 1–6 and act 9 ride the act-1 stage verbatim
      ...(tierSpikers(loop) || STAGE.spikers).map((s) => ({
        x: s.x, x0: s.x0, x1: s.x1, dir: 1, alive: true, animT: (s.x * 7) % 60,
      })),
      // the second watch joins from act 2 — one authored ledge per act, west
      // to east (law 4). Fixed per act tier, never rolled: law 3 extends.
      // Slice 4 re-authored the GROUND watch only — the ledges hold.
      ...STAGE.ledges.slice(0, Math.min(loop, STAGE.ledges.length)).map((s) => ({
        x: s.x, x0: s.x0, x1: s.x1, y: s.y, dir: 1, alive: true, animT: (s.x * 7) % 60,
      })),
      // slice 11: the third kind joins one per act, west to east (law 4's
      // shape; law 3's authoring — the bands are literal, seed-independent).
      ...STAGE.leapers.slice(0, Math.min(loop, STAGE.leapers.length)).map((s) => ({
        kind: 'leaper', x: s.x, x0: s.x0, x1: s.x1, dir: 1, alive: true,
        st: 'crouch', stT: 0, y: CFG.GROUND_Y - 6, vx: 0, vy: 0,
        animT: (s.x * 7) % 60,
      })),
      // slice 17: the fourth kind joins one per act, west to east (law 4's
      // shape; law 3's authoring — the bands are literal, seed-independent).
      // The wheel's phase is a pure function of the authored x — never rolled.
      ...STAGE.shrikes.slice(0, Math.min(loop, STAGE.shrikes.length)).map((s) => ({
        kind: 'shrike', x: s.x, x0: s.x0, x1: s.x1, dir: 1, alive: true,
        y: CFG.SHRIKE_Y, wheel: (s.x * 3) % (Math.PI * 2),
        animT: (s.x * 7) % 60,
      })),
      // slice 28: the fifth kind joins one per act, west to east (law 4's
      // shape; law 3's authoring — the bands are literal, seed-independent).
      // The wheel's phase and the opening cooldown are pure functions of the
      // authored x — never rolled (the shrike's precedent).
      ...STAGE.hunters.slice(0, Math.min(loop, STAGE.hunters.length)).map((s) => ({
        kind: 'hunter', x: s.x, x0: s.x0, x1: s.x1, dir: 1, alive: true,
        y: CFG.HUNTER_Y, wheel: (s.x * 5) % (Math.PI * 2),
        st: 'cruise', stT: 0, dvx: 0, cool: (s.x * 11) % CFG.HUNTER_COOL,
        watch: 0, watchX: -1,
        animT: (s.x * 7) % 60,
      })),
    ],
    prev: { up: false, b: false },
    fx: [],                // sim-side event queue (juice drains it; trace-excluded)
  }
  return gs
}

function edge(gs, key, inp) {
  const held = !!inp[key]
  const pressed = held && !gs.prev[key]
  gs.prev[key] = held
  return pressed
}

function die(gs, cause) {
  const k = gs.k
  if (k.dead) return
  k.dead = true
  k.pose = 'dead'
  k.deadT = 0
  // the signature (#7505): a collapse that still wears its plates strips them
  // mid-fall — the peel is the death's own voice, not the economy's
  k.deadArmor = k.armor === 1
  k.vx = 0
  k.vy = 0
  gs.fx.push({ t: 'death', cause, x: k.x, y: k.y })
}

// THE economy: one hit strips the plates and is never lethal; the next one
// (after the mercy) is. A pit is an exception the cabinet also makes — the
// drop kills whatever it is wearing (invincibility is not worn: it never
// saves from the drop). Slice 2 adds the two layers above the plates: the
// holy light freezes the ledger entirely, and the shield takes one hit for
// the armor — pops, plates stay, and a short mercy keeps one contact from
// chaining into a strip.
function hurt(gs) {
  const k = gs.k
  // slice 5: the economy is EXTENDED into the yard — the keeper's bones and
  // body obey the very same ledger (strip → mercy → death; shield; holy
  // light). Only the interstitial phases (clear/over) stay outside it.
  if (k.grace > 0 || k.dead || (gs.phase !== 'play' && gs.phase !== 'boss')) return
  if (gs.power.invT > 0) return
  if (gs.power.shield) {
    gs.power.shield = false
    k.grace = CFG.SHIELD_GRACE
    gs.fx.push({ t: 'shieldpop', x: k.x, y: k.y })
    return
  }
  gs.hitsTaken++
  if (k.armor === 1) {
    k.armor = 0
    k.grace = CFG.GRACE
    k.hurtT = CFG.HURT_TICKS
    gs.fx.push({ t: 'strip', x: k.x, y: k.y })
  } else {
    die(gs, 'hit')
  }
}

function respawn(gs) {
  const k = gs.k
  gs.lives--
  if (gs.lives <= 0) {
    gs.phase = 'over'
    gs.phaseT = 0
    return
  }
  k.x = CFG.RESPAWN_X
  k.y = CFG.GROUND_Y
  k.vx = 0
  k.vy = 0
  k.facing = 1
  k.onGround = true
  k.armor = 1             // the squire re-plates you — the ONLY restoration
  k.grace = 48
  k.pose = 'run'
  k.dead = false
  k.deadT = 0
  k.deadArmor = false
  k.landT = 0
  k.turnT = 0
  k.hurtT = 0
  resetKnightAnim(k) // the ribbon re-seeds at the spawn waist — never a snap across the map
  gs.torch = null
  gs.fan = []
  // death reverts to the torch (the cabinet's law): every gift is lost with
  // the life that carried it — the bells stay broken, the stage keeps its truth
  gs.power.spread = false
  gs.power.shield = false
  gs.power.invT = 0
  // the yard resets with the life (slice 5): die inside the keeper's arena
  // and the fight re-arms at the gate — the colossus stands whole again,
  // the bones vanish, the seal lifts, and the watch resumes its march.
  if (gs.phase === 'boss') {
    gs.phase = 'play'
    gs.phaseT = 0
    gs.keeper = null
    gs.bones = []
  }
}

// One projectile's tick — the primary torch and the fan's extra torches share
// this whole law: gravity TORCH_G, the one-way landing (the feet cross a top
// from above), expiry (TORCH_LIFE or off-stage), and the bite: ONE spiker or
// ONE bell, then spent. Slice 1's torch block was this exact sequence; the
// fan rides it so "one torch, one bite" extends to the environment. Returns
// 'flying' or 'spent' (the fx it pushed is the caller's only concern).
function advanceShot(gs, t) {
  const oldY = t.y
  t.t++
  t.vy += CFG.TORCH_G
  t.x += t.vx
  t.y += t.vy
  t.spin += 0.42
  // the same one-way law: it lands where the feet cross a top from above
  let landY = null
  if (t.vy > 0) {
    for (const top of surfacesAt(gs, t.x)) {
      if (oldY <= top + 0.001 && t.y >= top) { landY = top; break }
    }
  }
  const expired = t.t >= CFG.TORCH_LIFE || t.x < -8 || t.x > CFG.STAGE_W + 8
  if (landY !== null || expired) {
    if (landY !== null) gs.fx.push({ t: 'torchland', x: t.x, y: landY })
    return 'spent'
  }
  // the torch bites one spiker and is spent — the shrike included (slice 17:
  // the band sits above the ground throw's peak, so the bite is the climb's
  // reward) and the hunter too (slice 28: the high sky, more than all — one
  // torch, one bite, the same law for every kind)
  for (const s of gs.spikers) {
    if (!s.alive) continue
    if (Math.abs(t.x - s.x) < 9 && Math.abs(t.y - (s.y ?? CFG.GROUND_Y - 6)) < 10) {
      s.alive = false
      // scout round 2 (#12051): the dead answer the torch — the soul's clock
      // starts at the bite and the corpse lies until it lands
      s.reviveT = CFG.SOUL_TICKS
      s.deadX = s.x
      s.deadY = s.y ?? CFG.GROUND_Y - 6
      gs.score += s.kind === 'leaper' ? CFG.LEAPER_SCORE
        : s.kind === 'shrike' ? CFG.SHRIKE_SCORE
        : s.kind === 'hunter' ? CFG.HUNTER_SCORE : CFG.SPIKER_SCORE
      gs.kills++
      gs.fx.push({ t: s.kind === 'shrike' ? 'shrikedie' : 'pop', x: s.x, y: s.y ?? CFG.GROUND_Y - 6 })
      return 'spent'
    }
  }
  // …or bites the keeper (slice 5) and is spent — one torch, one bite. The
  // colossus is substantial only while it paces, winds up or recovers; the
  // interstitial beats (rise, shatter, re-rise, down) are beyond the hand.
  const kp = gs.keeper
  if (kp && kp.kind !== 'husk' && (kp.state === 'pace' || kp.state === 'windup' || kp.state === 'recover')) {
    if (Math.abs(t.x - kp.x) < 13 && Math.abs(t.y - (kp.y - 16)) < 18) {
      kp.hp--
      gs.fx.push({ t: 'keeperhit', x: kp.x, y: kp.y - 16 })
      if (kp.hp <= 0) {
        if (kp.form === 1) {
          // the shell breaks — THE two-form finale begins: it rises again
          gs.score += CFG.KEEPER_SCORE
          kp.state = 'break'
          kp.stateT = 0
          gs.fx.push({ t: 'keeperbreak', x: kp.x, y: kp.y })
        } else {
          // the ember is spent — the true clear opens (the bonus rides it)
          gs.score += CFG.EMBER_SCORE
          kp.state = 'down'
          kp.stateT = 0
          gs.fx.push({ t: 'keeperdown', x: kp.x, y: kp.y })
        }
      }
      return 'spent'
    }
  }
  // …or bites the husk (slice 18) and is spent — one torch, one bite, the
  // same law for every kind. The empty suit is substantial while it paces,
  // winds up or recovers (the charge is the knight's own dodge; the slumped
  // wall beat is beyond the body's reach but not the hand's — the bite
  // window stays the window).
  if (kp && kp.kind === 'husk' && (kp.state === 'pace' || kp.state === 'windup' || kp.state === 'recover')) {
    if (Math.abs(t.x - kp.x) < 13 && Math.abs(t.y - (kp.y - 16)) < 18) {
      kp.hp--
      gs.fx.push({ t: 'huskhit', x: kp.x, y: kp.y - 16 })
      if (kp.hp <= 0) {
        // the suit collapses — the true clear opens (the bonus rides it)
        gs.score += CFG.HUSK_SCORE
        kp.state = 'down'
        kp.stateT = 0
        gs.fx.push({ t: 'huskdown', x: kp.x, y: kp.y })
      }
      return 'spent'
    }
  }
  // …or rings one bell and is spent — the bell drops its gift
  for (const b of gs.bells) {
    if (!b.alive) continue
    if (Math.abs(t.x - b.x) < CFG.BELL_HIT_W && Math.abs(t.y - b.y) < CFG.BELL_HIT_H) {
      b.alive = false
      gs.fx.push({ t: 'bellbreak', x: b.x, y: b.y })
      dropIcon(gs, b)
      return 'spent'
    }
  }
  return 'flying'
}

// The bell's gift: one icon, drawn by the sim's own seed, popped out of the
// broken bell. It falls as light as the torch, lands on whatever surface is
// below (one-way law), and is spent when taken. An icon lost down a pit is
// gone for the act — the authored bells sit over platforms today, but the law
// holds for any stage a future slice authors.
function dropIcon(gs, bell) {
  const type = ICON_TYPES[(nextRand(gs) * ICON_TYPES.length) | 0]
  gs.icons.push({ type, x: bell.x, y: bell.y + 6, vx: 0, vy: CFG.ICON_POP_V, settled: false, taken: false })
}

// The gift takes hold: spread rides every throw until death; the shield is
// one hit deep; the holy light is brief. Re-collecting refreshes, never stacks.
export function grantPower(gs, type) {
  if (type === 'spread') gs.power.spread = true
  else if (type === 'shield') gs.power.shield = true
  else if (type === 'inv') gs.power.invT = CFG.INV_TICKS
}

// Ring bell i through the sim's own laws (the DEV panel and the harness's
// shortcut — a real torch throw is the proof; this is the convenience).
export function ringBellAt(gs, i) {
  const b = gs.bells[i]
  if (!b || !b.alive) return false
  b.alive = false
  gs.fx.push({ t: 'bellbreak', x: b.x, y: b.y })
  dropIcon(gs, b)
  return true
}

// The pot's contents: authored per position, never rolled (law 3 extends —
// and the seed stream is untouched: no nextRand call, so every existing pin
// holds). A gift pot pops its gift out of the rim on the bells' own pop; a
// shard pot pays score. The gift rides the icon economy (drop, settle,
// pickup) — one code path for both item surfaces.
function smashPot(gs, pot) {
  pot.alive = false
  gs.fx.push({ t: 'potbreak', x: pot.x, y: pot.y })
  if (pot.gift) {
    gs.icons.push({ type: pot.gift, x: pot.x, y: pot.y - CFG.POT_H - 2, vx: 0, vy: CFG.ICON_POP_V, settled: false, taken: false })
  } else {
    gs.score += CFG.POT_SCORE
  }
}

// Smash pot i through the sim's own laws (the DEV panel and the harness's
// shortcut — a real walk-in is the proof; this is the convenience).
export function smashPotAt(gs, i) {
  const p = gs.pots[i]
  if (!p || !p.alive) return false
  smashPot(gs, p)
  return true
}

// The secret's contents: the shard cache — score only, never rolled, and the
// seed stream is never spent (law 3: no nextRand call, so every pin holds).
// #8526: the niches are the second ITEM surface — the break pays the +150
// shard AND pops the niche's authored gift on the bells'/pots' own icon
// economy (drop, settle, pickup — one code path for every item surface). The
// gift is a per-position literal: no nextRand draw, the seed stream untouched
// (the niche law "literal, seed-independent" holds), and death takes it back
// like every other gift — the icon economy's own law.
function smashSecret(gs, secret) {
  secret.alive = false
  gs.fx.push({ t: 'secretbreak', x: secret.x, y: secret.y })
  gs.score += CFG.SECRET_SCORE
  if (secret.gift) {
    gs.icons.push({ type: secret.gift, x: secret.x, y: secret.y, vx: 0, vy: CFG.ICON_POP_V, settled: false, taken: false })
  }
}

// Break secret i through the sim's own laws (the DEV panel and the harness's
// shortcut — a real platform jump is the proof; this is the convenience).
export function smashSecretAt(gs, i) {
  const s = gs.secrets[i]
  if (!s || !s.alive) return false
  smashSecret(gs, s)
  return true
}

// ---- slice 5: the keeper's yard ----
// The colossus that caps every act. Its beat is authored (law 3 extends —
// never rolled) and its volley is a pure solution, not a roll: each bone's
// arc is solved to land where the knight STOOD at the release, and the
// staggered flight times make the fan a wall at one spot — one decisive move
// is the whole dodge. The sim spends no randomness for it: seed + pads own
// every byte. Euler-exact: the solver mirrors the integrator's own sum.
function throwVolley(gs) {
  const kp = gs.keeper
  const k = gs.k
  if (k.dead) return
  const handY = kp.y - 30
  const dx = k.x - kp.x
  const flights = kp.form === 1 ? [60, 50] : [64, 56, 48]
  for (const T of flights) {
    const t = Math.max(30, Math.min(90, T))
    const x0 = kp.x + Math.sign(dx || 1) * 8
    const vx = (k.x - x0) / t
    // aim ONE px below the stone: the Euler crossing (y >= GROUND_Y) then
    // lands on the solved step itself — deterministic, no float coin-flip
    const vy = (CFG.GROUND_Y + 1 - handY - (CFG.BONE_G * t * (t + 1)) / 2) / t
    gs.bones.push({ x: x0, y: handY, vx, vy, spin: 0, t: 0 })
  }
  gs.fx.push({ t: 'bonethrow', x: kp.x, y: handY })
}

// The keeper's state as a number — stateHash mixes sim truth only.
const KEEPER_STATE_CODES = { rise: 0, pace: 1, windup: 2, recover: 3, break: 4, revive: 5, down: 6 }
// Slice 18: the husk's own alphabet — the charge has no keeper analogue.
const HUSK_STATE_CODES = { rise: 0, pace: 1, windup: 2, charge: 3, recover: 4, down: 5 }
const LEAP_STATE_CODES = { crouch: 0, leap: 1, recover: 2 } // slice 11: the bound's states
const HUNTER_STATE_CODES = { cruise: 0, dive: 1, strike: 2, climb: 3 } // slice 28: the diver's

function stepKeeper(gs) {
  const kp = gs.keeper
  const k = gs.k
  kp.stateT++
  switch (kp.state) {
    case 'rise':
      if (kp.stateT >= CFG.RISE_TICKS) { kp.state = 'pace'; kp.stateT = 0; kp.volleyT = CFG.WINDUP_TICKS }
      break
    case 'pace':
      kp.x += kp.speed * kp.dir
      if (kp.x <= kp.beat.x0) { kp.x = kp.beat.x0; kp.dir = 1 }
      if (kp.x >= kp.beat.x1) { kp.x = kp.beat.x1; kp.dir = -1 }
      kp.volleyT--
      if (kp.volleyT <= 0) { kp.state = 'windup'; kp.stateT = 0 }
      break
    case 'windup':
      if (kp.stateT >= CFG.WINDUP_TICKS) { throwVolley(gs); kp.state = 'recover'; kp.stateT = 0 }
      break
    case 'recover':
      if (kp.stateT >= CFG.RECOVER_TICKS) { kp.state = 'pace'; kp.stateT = 0; kp.volleyT = kp.period }
      break
    case 'break':
      // THE two-form finale: the shell breaks — and RISES AGAIN (the ember
      // within paces wider, faster, and throws the three-bone fan)
      if (kp.stateT >= CFG.BREAK_TICKS) {
        kp.form = 2
        kp.hp = CFG.EMBER_HP
        kp.beat = CFG.EMBER_BEAT
        kp.speed = CFG.EMBER_SPEED
        kp.period = CFG.EMBER_PERIOD
        kp.state = 'revive'
        kp.stateT = 0
        gs.fx.push({ t: 'revive', x: kp.x, y: kp.y })
      }
      break
    case 'revive':
      if (kp.stateT >= CFG.REVIVE_TICKS) { kp.state = 'pace'; kp.stateT = 0; kp.volleyT = CFG.WINDUP_TICKS }
      break
    case 'down':
      // the ember is spent — the true clear opens: the act starts over,
      // harder (law 4, untouched), and the finale pays the clear bonus.
      if (kp.stateT >= CFG.DOWN_TICKS) {
        gs.score += CFG.CLEAR_SCORE
        gs.bones = []
        gs.phase = 'clear'
        gs.phaseT = 0
        gs.fx.push({ t: 'finale', x: kp.x, y: kp.y })
      }
      break
  }
  // body contact — substantial only while it paces, winds up or recovers
  if (!k.dead && (kp.state === 'pace' || kp.state === 'windup' || kp.state === 'recover') &&
      Math.abs(kp.x - k.x) < 12 && Math.abs(k.y - (kp.y - 8)) < 22) {
    hurt(gs)
  }
}

// ---- slice 18: the husk's yard ----
// The second colossus: an empty suit of armour that denies the LINE instead of
// space. It paces an authored beat, drops its pauldrons (the windup — the
// telegraph, longer than the keeper's), then CHARGES in a straight line at
// constant speed toward the knight's side — the direction solved at the
// release (pure, law 3's shape: no roll, no rng spent). The charge sweeps the
// sealed yard to its wall stop; the only escape is the jump (the planner's
// charge law, Euler-exact against this file's own integrator). The husk
// throws NOTHING — bones stay empty through its fight. The slumped wall beat
// (recover) is beyond the body's reach — the contact set is pace/windup/
// charge — but not beyond the hand: the bite set stays the keeper's (the
// window is the window, one torch one bite). Enrage (hp ≤ 3) tightens the
// telegraph and the window; the charge kinematic never changes.
function stepHusk(gs) {
  const kp = gs.keeper
  const k = gs.k
  kp.stateT++
  const enraged = kp.hp <= CFG.HUSK_ENRAGE_HP
  switch (kp.state) {
    case 'rise':
      if (kp.stateT >= CFG.RISE_TICKS) { kp.state = 'pace'; kp.stateT = 0; kp.chargeT = CFG.HUSK_WINDUP }
      break
    case 'pace':
      kp.x += kp.speed * kp.dir
      if (kp.x <= kp.beat.x0) { kp.x = kp.beat.x0; kp.dir = 1 }
      if (kp.x >= kp.beat.x1) { kp.x = kp.beat.x1; kp.dir = -1 }
      kp.chargeT--
      if (kp.chargeT <= 0) { kp.state = 'windup'; kp.stateT = 0 }
      break
    case 'windup': {
      const windup = enraged ? CFG.HUSK_WINDUP_ENRAGED : CFG.HUSK_WINDUP
      if (kp.stateT >= windup) {
        // the direction is solved at the release — toward the knight's side,
        // pure: the same comparison the planner's law predicts with
        kp.chargeDir = k.x >= kp.x ? 1 : -1
        kp.state = 'charge'
        kp.stateT = 0
        gs.fx.push({ t: 'huskcharge', x: kp.x, y: kp.y })
      }
      break
    }
    case 'charge': {
      kp.x += kp.chargeDir * CFG.HUSK_CHARGE
      const wall = kp.chargeDir > 0 ? CFG.HUSK_WALL_E : CFG.HUSK_WALL_W
      if ((kp.chargeDir > 0 && kp.x >= wall) || (kp.chargeDir < 0 && kp.x <= wall)) {
        kp.x = wall
        kp.state = 'recover'
        kp.stateT = 0
      }
      break
    }
    case 'recover': {
      const recover = enraged ? CFG.HUSK_RECOVER_ENRAGED : CFG.HUSK_RECOVER
      if (kp.stateT >= recover) {
        // the suit turns off the wall it hit and paces back into its beat
        kp.dir = -kp.chargeDir
        kp.state = 'pace'
        kp.stateT = 0
        kp.chargeT = CFG.HUSK_PERIOD
      }
      break
    }
    case 'down':
      // the empty suit collapses — the true clear opens (the bonus rides it),
      // exactly as the keeper's down does (law 4, untouched)
      if (kp.stateT >= CFG.DOWN_TICKS) {
        gs.score += CFG.CLEAR_SCORE
        gs.bones = []
        gs.phase = 'clear'
        gs.phaseT = 0
        gs.fx.push({ t: 'finale', x: kp.x, y: kp.y })
      }
      break
  }
  // body contact — the moving body is the weapon (pace/windup/charge); the
  // slumped wall beat is spent (recover is out — the bite window is safe
  // ground). Same ledger as everything else: hurt() strips the armor.
  if (!k.dead && (kp.state === 'pace' || kp.state === 'windup' || kp.state === 'charge') &&
      Math.abs(kp.x - k.x) < 12 && Math.abs(k.y - (kp.y - 8)) < 22) {
    hurt(gs)
  }
}

// The volley's bones: heavier than torches (BONE_G), spun, and spent on the
// knight's body (the economy's own ledger) or on the yard stone.
function stepBones(gs) {
  const k = gs.k
  for (const b of gs.bones) {
    const oldY = b.y
    b.t++
    b.vy += CFG.BONE_G
    b.x += b.vx
    b.y += b.vy
    b.spin += 0.3
    if (!k.dead && Math.abs(b.x - k.x) < 9 && Math.abs(b.y - (k.y - 10)) < 14) {
      hurt(gs)
      b.dead = true
      gs.fx.push({ t: 'bonehit', x: b.x, y: b.y })
      continue
    }
    if (b.vy > 0 && oldY <= CFG.GROUND_Y && b.y >= CFG.GROUND_Y) {
      b.dead = true
      gs.fx.push({ t: 'boneland', x: b.x, y: CFG.GROUND_Y })
      continue
    }
    if (b.t >= 240 || b.x < -8 || b.x > CFG.STAGE_W + 8) b.dead = true
  }
  gs.bones = gs.bones.filter((b) => !b.dead)
}

// Slice 11: the leaper's beat — authored, never rolled (law 3). The coil
// (LEAP_CROUCH) is the telegraph; the bound is a PURE SOLUTION (the keeper's
// volley's shape): the arc is solved to land exactly on the far end of the
// band, Euler-exact against this file's own integrator (vy += G, then the
// positions move), zero randomness spent. The landing beat (LEAP_RECOVER) is
// the vulnerable window — the torch's. The march does not quicken the bound:
// the leaper keeps its own clock (law 4's shape — the rampart hurries around
// it; the foe itself is authored).
function stepLeaperBeat(gs, s) {
  s.stT++
  const gy = CFG.GROUND_Y - 6
  if (s.st === 'crouch') {
    s.y = gy
    if (s.stT >= CFG.LEAP_CROUCH) {
      // launch: the far end of the band is the target — pure solution
      const target = s.dir > 0 ? s.x1 : s.x0
      s.st = 'leap'
      s.stT = 0
      s.vx = (target - s.x) / CFG.LEAP_AIR
      s.vy = -CFG.LEAP_G * (CFG.LEAP_AIR + 1) / 2 // Euler-exact return to gy
      gs.fx.push({ t: 'leap', x: s.x, y: s.y })
    }
    return
  }
  if (s.st === 'leap') {
    s.vy += CFG.LEAP_G
    s.x += s.vx
    s.y += s.vy
    if (s.vy > 0 && s.y >= gy) {
      // landed on the authored end — the bands stay literal
      s.x = s.dir > 0 ? s.x1 : s.x0
      s.y = gy
      s.st = 'recover'
      s.stT = 0
      s.vx = 0
      s.vy = 0
      s.dir = -s.dir
      gs.fx.push({ t: 'leapland', x: s.x, y: s.y })
    }
    return
  }
  // recover — the landing beat; then the coil again
  s.y = gy
  if (s.stT >= CFG.LEAP_RECOVER) {
    s.st = 'crouch'
    s.stT = 0
    gs.fx.push({ t: 'coil', x: s.x, y: s.y })
  }
}

// Slice 17: the shrike keeps its own clock — the leaper's law. The band
// patrol is the spiker's crawl shape (the bounce at the authored ends); the
// wheel is a pure phase around the base altitude: y = base + amp·sin(phase),
// the phase advancing SHRIKE_WSTEP per tick. No RNG anywhere — the sky is
// authored, and the planner predicts it Euler-exact with the same four lines
// (the prediction never lies about the sky).
function stepShrike(gs, s) {
  s.x += CFG.SHRIKE_VX * s.dir
  if (s.x <= s.x0) { s.x = s.x0; s.dir = 1 }
  if (s.x >= s.x1) { s.x = s.x1; s.dir = -1 }
  s.wheel += CFG.SHRIKE_WSTEP
  s.y = CFG.SHRIKE_Y + CFG.SHRIKE_WHEEL * Math.sin(s.wheel)
}

// Slice 28: the hunter keeps its own clock — the shrike's law. The cruise is
// the shrike's patrol shape (the bounce at the authored ends) one band higher;
// the dive is the leaper's pure-solution shape solved against the KNIGHT: the
// horizontal speed is solved once at commit so the diver arrives at the
// knight's position at commit exactly when the fall completes, then flown
// Euler-exact — no tracking, no second thought, zero randomness spent (law 3).
// Sky-as-domain (#8306 item 2): the commit reads TWO knights. The CAMPER —
// one who has stood still under it for HUNTER_WATCH straight ticks — gets the
// dive solved onto his position: the strike lands. The MOVER — one who moved
// this tick, watched since the last tick inside the window — gets the same
// pure solution against his position at commit: the dive lands in his PAST,
// and a steady walker (WALK 1.35 px/tick) out-drifts it (≥24px by touchdown),
// so the walk is no longer safe ground by default — it is safe only while the
// rhythm holds. Tap, stop or reverse-then-stand inside the window and the
// dive takes you. The counter is the KNIGHT's immobility, not the hunter's
// patience: it resets the instant the knight moves, leaves the ground, or
// leaves the window, and it rides the hash (it is future truth — it decides
// when the next CAMPER commit can fire). The strike beat is the hover at the
// walk line; the climb goes straight home and the wheel resumes where the
// phase left it.
function stepHunter(gs, s) {
  if (s.cool > 0) s.cool--
  if (s.st === 'cruise') {
    s.x += CFG.HUNTER_VX * s.dir
    if (s.x <= s.x0) { s.x = s.x0; s.dir = 1 }
    if (s.x >= s.x1) { s.x = s.x1; s.dir = -1 }
    s.wheel += CFG.HUNTER_WSTEP
    s.y = CFG.HUNTER_Y + CFG.HUNTER_WHEEL * Math.sin(s.wheel)
    const k = gs.k
    // the watch: a grounded knight ON THE WALK LINE — the ground itself,
    // platform tops don't count — inside the window. Still = its x hasn't
    // moved since the last watched tick. The camper commit rides the expired
    // watch; the mover commit (#8306) rides the first moved tick inside the
    // window (watched since the last tick — the first in-window tick never
    // commits, so a knight who walks in and stops is the camper's case, not
    // the mover's). Both are pure solutions, solved once against THIS
    // instant's position, never tracked.
    const inWin = !k.dead && k.onGround && k.y >= CFG.GROUND_Y - 0.5
        && Math.abs(k.x - s.x) < CFG.HUNTER_TRIGGER
    const still = inWin && s.watchX >= 0 && Math.abs(k.x - s.watchX) < 0.05
    const mover = inWin && s.watchX >= 0 && !still
    s.watch = still ? s.watch + 1 : 0
    s.watchX = inWin ? k.x : -1
    if (inWin && s.cool <= 0 && (s.watch >= CFG.HUNTER_WATCH || mover)) {
      s.st = 'dive'
      s.stT = 0
      s.watch = 0
      s.watchX = -1
      const fall = (CFG.GROUND_Y - 8 - s.y) / CFG.HUNTER_DVY
      s.dvx = (k.x - s.x) / fall
    }
    return
  }
  if (s.st === 'dive') {
    s.stT++
    s.x += s.dvx
    s.y += CFG.HUNTER_DVY
    if (s.y >= CFG.GROUND_Y - 8) {
      // touchdown at the walk line — the strike altitude, beak down
      s.y = CFG.GROUND_Y - 8
      s.st = 'strike'
      s.stT = 0
    }
    return
  }
  if (s.st === 'strike') {
    s.stT++ // the hover beat — the vulnerable window, the torch's
    if (s.stT >= CFG.HUNTER_STRIKE) { s.st = 'climb'; s.stT = 0 }
    return
  }
  // climb — straight home; the wheel resumes where the phase left it
  s.stT++
  s.y -= CFG.HUNTER_DVY
  const base = CFG.HUNTER_Y + CFG.HUNTER_WHEEL * Math.sin(s.wheel)
  if (s.y <= base) {
    s.y = base
    s.st = 'cruise'
    s.stT = 0
    s.cool = CFG.HUNTER_COOL
  }
}

// Scout round 2 (#12051): the soul's landing — the spiker stands back up at
// its fall, in its own kind's authored state (the wheel's phase and the
// hunter's cool re-derive from x exactly as makeGame does: law 3's shape, no
// roll, no rng). The rise only goes where the knight has moved on (SOUL_GAP —
// the caller's law): every planner window is forward and the measurement's
// pass-window is ±10 px, so the proven thread never meets a risen sentry;
// the human who lingers or doubles back does. Once per act: the second bite
// is final, the ledger and the score untouched.
function reviveSpiker(gs, s) {
  s.revived = true
  s.alive = true
  s.reviveT = 0
  s.x = s.deadX
  s.animT = 0
  if (s.kind === 'leaper') {
    s.st = 'crouch'; s.stT = 0; s.y = CFG.GROUND_Y - 6; s.vx = 0; s.vy = 0
  } else if (s.kind === 'shrike') {
    s.y = CFG.SHRIKE_Y; s.wheel = (s.x * 3) % (Math.PI * 2)
  } else if (s.kind === 'hunter') {
    s.y = CFG.HUNTER_Y; s.wheel = (s.x * 5) % (Math.PI * 2)
    s.st = 'cruise'; s.stT = 0; s.dvx = 0; s.cool = (s.x * 11) % CFG.HUNTER_COOL
    s.watch = 0; s.watchX = -1
  }
  gs.fx.push({ t: 'soulrise', x: s.x, y: s.y ?? CFG.GROUND_Y - 6 })
}

export function step(gs, input = {}) {
  gs.tick++
  const k = gs.k

  if (gs.phase === 'clear') {
    gs.phaseT++
    if (gs.phaseT >= CFG.CLEAR_TICKS) {
      // The act starts over — harder (law 4). The run clock survives the
      // restart: tick is monotonic for the whole run, so replays and hashes
      // never see it rewind (armorcheck's probe caught the rewind). The fresh
      // act rebuilds its spiker set for the new tier — the quicker march and
      // the ledge watch are authored per act, seed-independent (law 3 holds).
      gs.loop++
      const keep = { score: gs.score, lives: gs.lives, loop: gs.loop, tick: gs.tick, hitsTaken: gs.hitsTaken, throws: gs.throws, kills: gs.kills, rng: gs.rng }
      const fresh = makeGame({ seed: gs.seed, loop: gs.loop })
      Object.assign(gs, fresh, keep)
      gs.phase = 'play'
      // law 4's voice: the shell drains this into the act's banner + sting
      gs.fx.push({ t: 'loop', loop: gs.loop })
    }
    return
  }
  if (gs.phase === 'over') {
    gs.phaseT++
    return
  }

  // ---- the knight ----
  if (k.dead) {
    // THE collapse (#7505), authored inside the old 72-tick curtain: the
    // stagger lands with a thud, the plates leave at the STRIP mark (the
    // signature peel — only when he died wearing them), then the beat in the
    // undershorts and the fade. The field is frozen here anyway; the world
    // never learns the knight is theater.
    if (k.deadT === CFG.DEATH_LAND) gs.fx.push({ t: 'deathland', x: k.x, y: k.y })
    if (k.deadT === CFG.DEATH_STRIP && k.deadArmor && k.armor === 1) {
      k.armor = 0
      gs.fx.push({ t: 'deathstrip', x: k.x, y: k.y })
    }
    k.deadT++
    if (k.deadT >= CFG.DEATH_TICKS) respawn(gs)
    return
  }

  const left = !!input.left, right = !!input.right
  const jump = edge(gs, 'up', input)
  const throwB = edge(gs, 'b', input)

  k.vx = (right ? CFG.WALK : 0) - (left ? CFG.WALK : 0)
  if (k.vx !== 0) {
    const nf = k.vx > 0 ? 1 : -1
    // the turn beat: a grounded pivot reads as a decision, a snap reads as a bug
    if (nf !== k.facing && k.onGround) k.turnT = CFG.TURN_TICKS
    k.facing = nf
  }

  if (jump && k.onGround) {
    k.vy = CFG.JUMP_V
    k.onGround = false
    gs.fx.push({ t: 'jump', x: k.x, y: k.y })
  }

  // The torch (law 2): one on screen; the throw waits for the last to land.
  // The spread gift rides the volley: two fan torches open with the primary,
  // same physics, same bite — the cadence law still keys on the primary alone.
  if (throwB && !gs.torch) {
    gs.torch = {
      x: k.x + k.facing * 7, y: k.y - 12,
      vx: CFG.TORCH_VX * k.facing, vy: CFG.TORCH_VY,
      spin: 0, t: 0,
    }
    if (gs.power.spread) {
      gs.fan.push(
        { x: k.x + k.facing * 7, y: k.y - 12, vx: CFG.TORCH_VX * k.facing, vy: CFG.TORCH_VY - CFG.FAN_UP, spin: 0.7, t: 0 },
        { x: k.x + k.facing * 7, y: k.y - 12, vx: CFG.TORCH_VX * k.facing, vy: CFG.TORCH_VY + CFG.FAN_FLAT, spin: -0.7, t: 0 },
      )
    }
    gs.throws++
    k.pose = 'throw'
    k.throwT = 12
    gs.fx.push({ t: 'throw', x: k.x, y: k.y })
  }
  if (k.throwT > 0) {
    k.throwT--
    if (k.throwT === 0) k.pose = k.onGround ? 'run' : 'jump'
  }

  // gravity + integrate
  const oldY = k.y
  k.vy += CFG.GRAV
  k.x = clamp(k.x + k.vx, 4, CFG.STAGE_W - 4)
  k.y += k.vy

  // One-way surfaces: land only when the feet CROSS a top from above — jump
  // up through a platform, walk under one, fall off its edge (law: the fixed
  // sequence is terrain, not a trap).
  let landedOn = null
  if (k.vy >= 0) {
    for (const top of surfacesAt(gs, k.x)) {
      if (oldY <= top + 0.001 && k.y >= top) { landedOn = top; break }
    }
  }
  if (landedOn !== null) {
    if (!k.onGround) k.landT = CFG.LAND_TICKS
    k.y = landedOn
    k.vy = 0
    k.onGround = true
  } else {
    k.onGround = false
  }

  // the pit: the drop kills whatever it is wearing
  if (k.y > CFG.GROUND_Y + 24 && groundTopAt(gs, k.x) === null) {
    die(gs, 'pit')
  }
  if (k.y > H + 40) die(gs, 'pit')

  if (!k.dead) {
    if (k.pose !== 'throw' && k.pose !== 'dead') {
      k.pose = !k.onGround ? (k.vy < 0 ? 'jump' : 'fall') : k.vx !== 0 ? 'run' : 'idle'
    }
    // the look beats ride on top of the state pose (the reference's precedence):
    // a recoil outranks the gait, the landing beat outranks the turn beat.
    if (k.landT > 0) k.landT--
    if (k.turnT > 0) k.turnT--
    if (k.hurtT > 0) k.hurtT--
    if (k.pose !== 'throw' && k.pose !== 'dead') {
      if (k.hurtT > 0) k.pose = 'hurt'
      else if (k.landT > 0 && k.onGround) k.pose = 'land'
      else if (k.turnT > 0 && k.onGround) k.pose = 'turn'
    }
    k.animT++
    if (k.grace > 0) k.grace--
    if (gs.power.invT > 0) gs.power.invT--
  }
  stepKnightAnim(k, gs.tick) // the rig crossfades and the ribbon settles — even mid-collapse

  // ---- the torch ----
  const t = gs.torch
  if (t && advanceShot(gs, t) === 'spent') gs.torch = null

  // ---- the fan (spread shot): the volley's extra torches, same law ----
  if (gs.fan.length) {
    for (const f of gs.fan) {
      if (advanceShot(gs, f) === 'spent') f.dead = true
    }
    gs.fan = gs.fan.filter((f) => !f.dead)
  }

  // ---- the spikers ----
  // slice 5: in the yard the watch holds its breath — the colossus stills
  // the rampart, and the fight is the keeper's alone.
  const mult = loopMult(gs.loop)
  for (const s of gs.spikers) {
    if (gs.phase !== 'play') continue
    if (!s.alive) {
      // Scout round 2 (#12051): the original's signature cruelty — the slain
      // do not stay slain. The soul lands SOUL_TICKS after the bite, but it
      // waits for the knight's back: the rise only goes where the knight is
      // SOUL_GAP away, so the corpse is a promise, never an ambush under the
      // feet of the one who made it. Once per act, never rolled.
      if (s.reviveT > 0) s.reviveT--
      if (s.reviveT === 0 && !s.revived && Math.abs(gs.k.x - s.deadX) > CFG.SOUL_GAP) {
        reviveSpiker(gs, s)
      }
      continue
    }
    s.animT += mult // the legs keep pace with the march — no ice-skating (law 4)
    if (s.kind === 'leaper') {
      stepLeaperBeat(gs, s) // slice 11: the bound keeps its own clock
    } else if (s.kind === 'shrike') {
      stepShrike(gs, s) // slice 17: the sky keeps its own clock too
    } else if (s.kind === 'hunter') {
      stepHunter(gs, s) // slice 28: the diver keeps its own clock too
    } else {
      s.x += CFG.SPIKER_SPEED * mult * s.dir
      if (s.x <= s.x0) { s.x = s.x0; s.dir = 1 }
      if (s.x >= s.x1) { s.x = s.x1; s.dir = -1 }
    }
    // contact: the walkway's width — one overlap window per approach
    if (!k.dead && Math.abs(s.x - k.x) < 10 && Math.abs((s.y ?? CFG.GROUND_Y - 6) - k.y) < 14) {
      hurt(gs)
    }
  }

  // ---- slice 5: the keeper's yard ---- (slice 18: the husk's yard too —
  // the kind picks the state machine; the seal is the same law for both)
  if (gs.phase === 'boss') {
    if (gs.keeper.kind === 'husk') stepHusk(gs)
    else stepKeeper(gs)
    stepBones(gs)
    // the gate is SEALED behind the knight — the yard is the whole world
    if (k.x < CFG.EXIT_X) k.x = CFG.EXIT_X
  }

  // ---- the dropped gifts: fall, settle, or vanish down a pit ----
  for (const ic of gs.icons) {
    if (ic.settled || ic.taken || ic.lost) continue
    const oldIy = ic.y
    ic.vy += CFG.ICON_G
    ic.y += ic.vy
    if (ic.vy > 0) {
      for (const top of surfacesAt(gs, ic.x)) {
        if (oldIy <= top + 0.001 && ic.y >= top) {
          ic.y = top; ic.settled = true
          // the settle speaks (#8142 item 4): the gift's own type rides the fx
          // — the drop's last beat, drained by the shell like every other
          // juice. No nextRand: the seed stream is untouched, and fx never
          // rides the hash, so every existing pin holds.
          gs.fx.push({ t: 'iconland', type: ic.type, x: ic.x, y: ic.y })
          break
        }
      }
    }
    if ((ic.y > CFG.GROUND_Y + 24 && groundTopAt(gs, ic.x) === null) || ic.y > H + 40) ic.lost = true
  }
  // the grab: walking or jumping into a gift takes it — death cannot
  if (!k.dead) {
    for (const ic of gs.icons) {
      if (ic.taken || ic.lost) continue
      if (Math.abs(ic.x - k.x) < CFG.ICON_PICK_DX && Math.abs(ic.y - (k.y - 10)) < CFG.ICON_PICK_DY) {
        ic.taken = true
        grantPower(gs, ic.type)
        gs.fx.push({ t: 'pickup', type: ic.type, x: ic.x, y: ic.y })
      }
    }
  }
  gs.icons = gs.icons.filter((ic) => !ic.taken && !ic.lost)

  // ---- the pots (polish pass): the knight's body is the hammer. Law 1 keeps
  // the torch's bite pure — nothing in flight ever touches a pot — so only
  // contact breaks one, and death cannot smash. The vertical band reads the
  // same datum the contact law reads (the pot's base against the knight's
  // feet), so a jump arcs clean over a pot: the walkway keeps its rhythm.
  if (!k.dead) {
    for (const p of gs.pots) {
      if (!p.alive) continue
      if (Math.abs(p.x - k.x) < CFG.POT_HIT_W && Math.abs(p.y - k.y) < CFG.POT_HIT_H) smashPot(gs, p)
    }
  }

  // ---- the secrets (slice 19): the same law the pots read — the knight's
  // body is the hammer, death cannot smash, and the band reads the feet against
  // the niche's base. The geometry keeps them off the march path: a ground
  // jump never reaches the band (apex 132.7 vs edge 122), only a platform jump
  // passes through it — the off-path proof rides armorcheck's section 39.
  if (!k.dead) {
    for (const s of gs.secrets) {
      if (!s.alive) continue
      if (Math.abs(s.x - k.x) < CFG.SECRET_HIT_W && Math.abs(s.y - k.y) < CFG.SECRET_HIT_H) smashSecret(gs, s)
    }
  }

  // ---- the gate (slice 5) ---- crossing it SEALS the act behind you and
  // the keeper's yard opens beyond: the colossus that caps every act rises
  // to meet you. The clear bonus moved with the seal — the FINALE pays it.
  if (k.x >= CFG.EXIT_X && gs.phase === 'play') {
    gs.phase = 'boss'
    gs.phaseT = 0
    // slice 18: the parity law — even acts are capped by the husk, odd acts
    // by the Gate Keeper (loop 0 = act 1: the first fight is the established
    // one; the second act introduces the empty suit)
    if (gs.loop % 2 === 1) {
      gs.keeper = {
        kind: 'husk', form: 1, hp: CFG.HUSK_HP, x: CFG.HUSK_X, y: CFG.GROUND_Y, dir: -1,
        beat: CFG.HUSK_BEAT, speed: CFG.HUSK_SPEED, chargeT: 0, chargeDir: -1,
        state: 'rise', stateT: 0,
      }
    } else {
      gs.keeper = {
        kind: 'keeper', form: 1, hp: CFG.KEEPER_HP, x: CFG.KEEPER_X, y: CFG.GROUND_Y, dir: -1,
        beat: CFG.KEEPER_BEAT, speed: CFG.KEEPER_SPEED, period: CFG.VOLLEY_PERIOD,
        state: 'rise', stateT: 0, volleyT: 0,
      }
    }
    gs.fx.push({ t: 'gate', x: k.x, y: k.y })
  }
}

// The run's hash — sim truth only (fx excluded; it is juice the shell drains).
export function stateHash(gs) {
  let h = 2166136261
  const mix = (v) => {
    h ^= Math.round(v * 1000) | 0
    h = Math.imul(h, 16777619) >>> 0
  }
  mix(gs.tick); mix(gs.score); mix(gs.lives); mix(gs.loop); mix(gs.hitsTaken)
  mix(gs.phase === 'play' ? 0 : gs.phase === 'clear' ? 1 : gs.phase === 'over' ? 2 : 3)
  const k = gs.k
  mix(k.x); mix(k.y); mix(k.vx); mix(k.vy); mix(k.armor); mix(k.grace); mix(k.dead ? 1 : 0)
  const t = gs.torch
  mix(t ? t.x : -999); mix(t ? t.y : -999); mix(t ? t.vx : 0); mix(t ? t.vy : 0)
  for (const s of gs.spikers) {
    mix(s.x); mix(s.alive ? 1 : 0)
    // scout round 2: the soul's clock and the once-per-act flag are sim truth
    mix(s.reviveT || 0); mix(s.revived ? 1 : 0)
    // slice 11: the bound's truth rides the hash — air, state, clock
    if (s.kind === 'leaper') { mix(s.y); mix(LEAP_STATE_CODES[s.st]); mix(s.stT) }
    // slice 17: the shrike's truth rides the hash too — the wheel's phase and
    // the altitude (the sky is sim truth like the bound's arc)
    if (s.kind === 'shrike') { mix(s.y); mix(s.wheel) }
    // slice 28: the diver's truth rides the hash too — state, the committed
    // dive vector (it is not derivable from the live state), the wheel, the
    // cooldown, the beat clock and the watch (it decides when the next commit
    // can fire — future truth, the watchX memory rides with it)
    if (s.kind === 'hunter') {
      mix(s.y); mix(s.wheel); mix(HUNTER_STATE_CODES[s.st])
      mix(s.dvx); mix(s.cool); mix(s.stT)
      mix(s.watch); mix(s.watchX)
    }
  }
  // slice 2's truth: the seed state, the gifts, the bells, the drops, the fan
  mix(gs.rng)
  mix(gs.power.spread ? 1 : 0); mix(gs.power.shield ? 1 : 0); mix(gs.power.invT)
  for (const b of gs.bells) mix(b.alive ? 1 : 0)
  // the pots ride the hash too (polish pass) — their alive flags are sim truth
  for (const p of gs.pots) mix(p.alive ? 1 : 0)
  // the secrets ride the hash too (slice 19) — their alive flags are stage
  // truth, the pots' precedent
  for (const s of gs.secrets) mix(s.alive ? 1 : 0)
  for (const ic of gs.icons) { mix(ICON_TYPES.indexOf(ic.type)); mix(ic.x); mix(ic.y) }
  for (const f of gs.fan) { mix(f.x); mix(f.y); mix(f.vx); mix(f.vy) }
  // slice 5's truth: the keeper and the volley ride the hash — slice 18: the
  // KIND rides first (the husk's states are its own alphabet), and the
  // committed charge direction is sim truth (the windup solved it against the
  // knight's position; it is not derivable from the live state)
  const kp = gs.keeper
  mix(kp ? (kp.kind === 'husk' ? 1 : 0) : -1)
  mix(kp ? kp.form : 0); mix(kp ? kp.hp : -1); mix(kp ? kp.x : -999)
  mix(kp ? (kp.kind === 'husk' ? HUSK_STATE_CODES[kp.state] : KEEPER_STATE_CODES[kp.state]) : -1)
  mix(kp ? kp.stateT : 0)
  mix(kp && kp.kind === 'husk' ? kp.chargeDir : 0)
  for (const b of gs.bones) { mix(b.x); mix(b.y); mix(b.vx); mix(b.vy) }
  return h >>> 0
}

// Plain-JSON state for the contract (tick, score, done required).
export function publicState(gs) {
  return {
    tick: gs.tick,
    score: gs.score,
    done: gs.phase === 'over',
    lives: gs.lives,
    loop: gs.loop,
    armor: gs.k.armor,
    grace: gs.k.grace,
    dead: gs.k.dead,
    hitsTaken: gs.hitsTaken,
    throws: gs.throws,
    kills: gs.kills,
    torch: gs.torch ? { x: gs.torch.x, y: gs.torch.y, vx: gs.torch.vx, vy: gs.torch.vy } : null,
    spread: gs.power.spread,
    shield: gs.power.shield,
    invT: gs.power.invT,
    bells: gs.bells.filter((b) => b.alive).length,
    pots: gs.pots.filter((p) => p.alive).length,
    secrets: gs.secrets.filter((s) => s.alive).length,
    icons: gs.icons.map((ic) => ic.type),
    fan: gs.fan.length,
    keeper: gs.keeper
      ? {
          kind: gs.keeper.kind,
          form: gs.keeper.form,
          hp: gs.keeper.hp,
          maxHp: gs.keeper.kind === 'husk'
            ? CFG.HUSK_HP
            : gs.keeper.form === 1 ? CFG.KEEPER_HP : CFG.EMBER_HP,
          x: gs.keeper.x,
          state: gs.keeper.state,
        }
      : null,
    bones: gs.bones.length,
    phase: gs.phase,
    x: gs.k.x, y: gs.k.y,
    seed: gs.seed,
    hash: stateHash(gs),
  }
}