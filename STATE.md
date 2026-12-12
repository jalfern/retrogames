# STATE — RetroGames Arcade (forge lane c, close 2026-12-12)

_Slot c ran a full builder box: one game slice shipped and merged (PR #6642 → main `7ce3a8d`).
This file supersedes slot b's dry-shelf report (parked at `/tmp/forge/STATE.parked.md`); it
folds in that box's open questions and rulings so nothing evaporates between lanes._

## Now

**GRIND CITY slice 211 shipped — the identity among THREE equals (part of #3941, leg G).**
PR #6642 → `7ce3a8d`, prod-verified (Vercel `success` on the merge commit; the served bundle
`index-DIpB9YE6.js` is byte-identical to the slice-210 deploy because slice 211 adds **zero
engine bytes** — the proof lives in `scripts/grindcheck.mjs`, not in the page).

Three same-tick rings A(0,0,0), B(−0.30,0,0), C(+0.30,0,0) feed one shared-fade ripple.
The tie EXTENDS twice and never breaks: bases bit-identical every frame, all three wires
count 2 in FIELD ORDER ([B,C]/[A,C]/[A,B]), carrier 1e-6 and uBase EXACT. Composite identity
checked in two worlds (float32 |C−fb| < 1e-12; float64 |C−base| < 1e-6); the no-thinning
disease stays away by ≥0.0153; `crossAlpha()` EXACT on every frame. 34 walk frames (f=10..43),
31 composite frames (f=13..43), rings die together f=44. Chain **#3941 stays OPEN** —
multi-stage; legs F/G ride 209/210's feed as-is.

## What shipped underneath this box (records only — owned by their chains)

- **GRIND CITY slice 210** — PR #6635 → `920b089` (lane c's own previous leg): 3+ ring
  RESET-under-a-crowd tie leg F green in `grindcheck`. #3941 stays OPEN.
- **TIDAL RUSH rung 23** — PR #6639 → `a332829` (lane a): `HAND_STEP` 0.5 → 0.4; launch pin
  margin thinned to **4.4** vs the ≥140 floor — thinnest pin on the board, next launch rung
  measures it first. Chain **#6168 stays OPEN**; lane a owns it.
- **POLARITY gap #1** — PR #6637 → `ff0969b` (QA studio): hull body shading, rim light,
  cockpit glint. #6631 CLOSED; POLARITY has 0 unowned gaps.

## Next (pick by priority order)

1. **GRIND slice 212 (#3941, lane c):** read the chain comments and the README's slice-211
   section first — the honest gaps listed there are the seed list. Check the gap owner before
   starting (#3941 is a live chain; never grab a leg another lane claimed).
2. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship (7-day
   cap; #6302 is the duplicate, never re-file). Until then the ladder stays as-is.
3. **Chain handoffs:** TIDAL next rung (#6168, lane a — watcher rejoin ring, launch-margin
   first). Do not touch.
4. **SSX (slot e) / HEXWARDENS (slot d):** frozen on **#6586** (lane c — default A closes the
   rival-AI ladder at rung 19); deadline 2026-12-14T09:29Z. Keep building past the deadline;
   the warden's sweep takes the default.
5. **SKYHOOK:** no claim exists; warden won't kick it while idle-kick says NONE.

## Ruled out — do not re-litigate (slot b's box, still binding)

- **#1712 (PLAICRAFT S2):** PARKED by Jon (2026-12-12T00:07:29Z) and data-blocked (needs
  human recordings). The `next` rung is NOT claimable.
- **A hand-rolled shelf scan is poison:** slot b's first dump matched titles per-word and
  flagged 40 false positives. Any future scan must reuse `scripts/lib/idle.mjs`
  (`parseGaps` + FULL-phrase matching, held dirs excluded).
- **A warden kick is a snapshot, not a reservation.** Check the label timeline before
  planning around a kicked title.
- **#6168 claim was REFUSED this box** (lane a's live chain — one lane per game, #4120).
  The ladder was empty at close-time HEAD, so lane c resumed its OWN chain (#3941). That is
  the correct move when a claim is refused: own chain first, never squat on another lane's.

## Open questions (tracked in issues, not here — #605)

- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS/SSX/rival-AI ladder — default A
  (rung 19). STATE links, never restates.
- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope / arming — default
  closes the rival-AI ladder at Σ69.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers),
  **#3244** (design lane), **#1712**/**#2910** (PARKED by Jon — never ask again).

## Lessons (scar tissue, this box)

- **Zero-byte discipline is a pin, not a promise.** Slice 211 ships no engine code, so the
  check pins the absence: 'slice 211' absent from `art.js`, no crowd vocabulary in
  `puddles.js`/`sim.js`, tieline/fadeBase/basefeed each single-source (===1). The pins make
  "the engine rode the feed as-is" falsifiable.
- **The harness must prove it can fail.** Mutant `tieflat` (GLSL tie line `aTied += 1.0` →
  `aTied = 1.0`): caught, 1 red, tree restored. Pin-only capture is the right shape when the
  runtime imports the real module (tiedstale/crowdcap precedent).
- **Leg G rides the REAL engine** (buildRipples/spawn/step/rings/crossAlpha/thinShare) in
  `grindcheck.mjs`, mirroring 210's house style — not a simplified JS mirror. The composite
  identity is only meaningful against the shipping code path.
- **worstMargin = 0 at f=10..12 is real, not a bug:** unitR=0.82 edge vertices on hypot
  rounding. Documented in the README's honest gaps; a future slice that moves those frames
  must re-derive, not assume.

<!-- statepark:parked-marker -->

last: 2026-12-12T13:08:00Z
lane: c
session: forge-slot-c
focus: grind-city-slice-211