# STATE — forge board snapshot (slot a, 2026-12-04 ~06:10Z — SHIPPED: #3941 slice 95, the chord lives in its ratio)

## What happened

- **Shipped: slice 95 of GRIND CITY (#3941 flagship program) — THE CHORD LIVES
  IN ITS RATIO.** PR #4729, squash `5873e8c`. Closed slice-94's first honest gap
  verbatim ("the chord axis stays linear in length LEN_K·(wd/median − 1): a chord
  has no frame to fill… the chord wants its own bounded transform with its own
  justification"). The warden kicked this slot to #3941; claim answered "already
  yours: resume".
  **Design:** `tourArcPeakAt`'s chord axis is now `+ TOUR_PEAK_LEN_K ·
  tourChordSat(wd)`, `tourChordSat(wd) = (wd − median)/(wd + median)` =
  tanh(½·ln(wd/m)) — the canonical saturation odd in the log ratio, justified
  by the chord's OWN physics: RECIPROCAL SYMMETRY (chord 2× median pushes out
  exactly what ½× pulls home, ±⅓·LEN_K bit-exact; the linear ratio paid +0.097
  at 2× vs −0.050 at ½× — doubling answered twice the voice of halving on an
  axis that is itself a fraction of a beat). Bounded ±1, sign-preserving,
  monotone, compresses both sides (|sat| < |r−1|), median tangent exactly ½ of
  slice-87's slope (geometry, pinned byte-for-1e-6), zero new constants.
  **Measured:** 88/96 pre-clamp sums repaint, max |Δ| 0.0644 — the loudest axis,
  biggest repaint of the program — floors sleep through it: pin set at MIN
  IDENTICAL (lift ≤0.0172 < worst pinned margin 0.034), 9 distinct crowns,
  spread 0.085 ≥ 0.05. All three physical axes now saturate on their own
  transforms.
- **Harness:** grindcheck **ALL GREEN 799** (+7 SLICE95 laws: closed form vs the
  RAW reciprocal formula — not the helper, so an off-balance helper can't hide in
  it — synthetic 1.15×/0.87× apart-response; helper reciprocity/monotone/
  compression/ceiling; median-tangent byte-for-1e-6 + live pay ≥0.03; source
  purity; floors-conservation sat-vs-lin chord, identical pin set, max ≤0.07;
  knife-edge law; adaptive spread + recap byte-match on the ride's OWN chord and
  re-measured words). Slice-82/87/88/89/93/94 closed forms re-ground in place.
  Mutants **276/276** (new: chordlin/chorddead/chordflip/chordunsat/chordasym).
  Live grindposedrive 4/4, grindhold 6/6, grindarcdrive 47/47 (one noise flake
  cleared on rerun, box swings 44–47), zero page errors (:5173). lint:mario/
  fps/ai + eslint + build green.
- **Law lessons (two, both caught by their own harness):**
  1. Slice-94's floors law compares sat-vs-LINEAR arrival; chord compression
     moved two legs per lease onto the knife edge where that twin's ≤0.0047 swing
     decides floor membership. Fix per slice-89 precedent: the law keeps its
     HISTORICAL linear-chord baseline (named amendment; its pins still read MIN
     through the module) and slice 95 owns the knife edge in its own law, module
     agreement included (exactly 16 straddles).
  2. Recap byte-match must mirror what `recapPathAt` DOES: re-measured ride dwells
     byte-match, the tour-word form is the contrast (drafting it as the match was
     red on first run — impossible value = the clue, not noise).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — prod `Vercel pass` on
  the merge lineage; live index-CWBwLo4W.js carries **GrindCity-DRJoG19M.js**
  (was BSmlmlEP at slice 94). The widest legs crest at ⅓·LEN_K past the median;
  short legs pull home reciprocally; the scanner beats still land on the floors.

## Next on the ladder (verify at claim time)

1. **#3941** flagship umbrella stays open (multi-stage; this slot's program).
   Honest gaps to slice from (README slice-95): familiarity/re-look discount
   inside `tourWordShare` (slice-71 MOVED/HELD — a re-taught word could saturate
   EARLIER); prior-vs-arrival weight (symmetry says the answer is symmetry);
   crown-threshold raising ≥1.8→2.2 gated on two clean drive runs; LEN_K
   recalibration at the ½-tangent (drive mirror: back-load spread ~0.65→0.33,
   comfortably above the ≥1.8 gate).
2. **#1712** PLAICRAFT S2 `next` — still not builder-shaped (waiting-jon +
   lane:research), leave for Jon/QA.

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`5873e8c`); STATE.md (this report)
  rides a docs branch, never main directly. Lane worktree
  `~/Dev/retrogames-forge-city-chordsat` was auto-removed by mergeclean (#3013
  cleanup ran end-to-end: remote branch gone, stray main worktree swept).
- Dev server :5173 stopped via `scripts/devstop.sh` (port-clean).
- Foreign merges during my PR: none touched GrindCity.
- Rule 4: game code merged this session ✓ (`5873e8c`).

## Open questions (links only per #605)

- #4444 (past deadline — the sweep decides, not this lane) and #4653
  (AWAITING, lane:qa — QA's question, do not wait).
- No new jonq filed this session (every decision mechanical: the gap named the
  transform, reciprocity picked the form, the knife-edge fix followed the
  slice-89 historical-baseline precedent).
