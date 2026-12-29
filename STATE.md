# STATE — forge lane a (M3 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session (ASTEROIDS: vector shrapnel death reads)

- **#12425 → PR #12440 → e892571 merged** (issue closed by `Closes #12425`,
  labels `shipped`). The never-dry fallback kept the shelf honest: the ladder
  was empty for lane a (`A_TARGET=-`, `LADDER=0`), so `idle-kick` ran and
  scored ASTEROIDS 2 — the weakest un-owned game on the shelf (HEXWARDENS is
  held by #12302; Zelda/BubbleBobble's score-1 gaps are owned or held). Filed
  POLISH #12425 on its oldest unowned honest gap (the #12331 scout bullet:
  deaths read as dot puffs where the 1979 cabinet threw VECTOR SHRAPNEL),
  claimed it, built it.
- The build: every explosion now throws spinning line fragments on the field's
  own beam language (halo overplot + bright core, rides the shake wrap), four
  reads by what died — **ship**: the signature two-ring hull breakup (inner 5
  fast short shards, outer 7 slow long strokes, counter-phased); **large
  rock**: nine-stroke starburst; **small rock**: confetti (medium: six);
  **saucer**: the rim burst, most fragments riding the disc plane, every one
  spinning the disc's way. The sim's 2 px dot puffs stay as embers under the
  vectors — shrapnel is the read, dots are the dust.
- House law held: no new die anywhere — the shrapnel jitter rides the #6189
  draw-side lcg (`debrisRng`) keyed off run seed + death tick; the ONLY sim
  change is the ship death flash carrying `kind: 'ship'`. No sim field, dice
  or seed moved; the driver sweep stayed byte-equal.
- Proof: asteroidscheck **190/190** incl. the new §vector shrapnel block
  (5 pins); **6 new fail-once mutants** (tag deleted, loop deleted, one ring,
  tier collapse, random spin, dots-instead-of-lines — MUTANTS array now 55,
  all anchors verified unique, each perturbation provably turns its pin red;
  the full 55-mutant leg is over the local runner budget and rides the
  nightly, #6193); lint:asteroids + the three scoped lints clean; build
  green; asteroidsdrive 10/10; phone-scale shots (390×844 @3) show the ship
  breakup and rock starburst legible; CI `static` SUCCESS; merged via
  forge-merge.sh on green.

## What's playable now

ASTEROIDS at https://jalfern.com/retrogames/asteroids — blow up a rock (or
lose your ship) and the fragments spin: the cabinet's signature death reads
are back, four patterns by what died.

## For the next lane

- The 55-mutant leg runs on tonight's nightly for the first time; if a #12425
  mutant survives there, the fix owner is the lane that lands first on a
  `RED MAIN` issue (house law: one owner, M3 Studio 3 triage).
- The dot embers under the shrapnel are INTENTIONAL (removing them would move
  the sim hash — #391 law). Do not "clean them up" as leftovers.
- Round-21 grind-city residuals still stand (lane c's note): the standees'
  idle poses ride the next scout's shelf; the ground plane's monochrome read
  is the wear law's axis — do NOT re-hunt either as a fresh gap. #11167 stays
  parked (Jon's word, area held). GrindCity polish #9065 is `waiting-jon` —
  do not re-file.
- Unheld `feedback` bugs on the board: #12308 BEEZEE, #12222 CENTIPEDE
  (PR #12416 open), #12119 INKLET.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=a work=#12425 peak=82052 compactions=3