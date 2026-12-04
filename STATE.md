# STATE — forge board snapshot (slot a, 2026-12-04 ~07:05Z — SHIPPED: #3941 slice 96, the known word reads at half-frame)

## What happened

- **Shipped: slice 96 of GRIND CITY (#3941 flagship program) — THE KNOWN WORD
  READS AT HALF-FRAME.** PR #4740, squash `4c5b1b6`. Closed slice-95's gap 1
  verbatim ("Familiarity/re-look discount inside tourWordShare… a word the card
  already re-taught could saturate EARLIER"). The signal was already shipped:
  slice 71's card paints roster letters MOVED/HELD, and HELD is the re-taught
  one — same letter, same home, known before the crane films it.
  **Design:** `recapPathAt` stamps every fly stop `fam` = letter HELD its home;
  `tourArcPeakAt`'s word ends vote `fam ? tourFamShare(d) : tourWordShare(d)`,
  `tourFamShare(d) = d/(d + TOUR_FLY + TOUR_FLY) = tourWordShare(d/2)` — two
  looks (card's reveal + crane's re-film) split one read; two derivations, one
  form, zero new constants. Known never pushes later; monotone, bounded, slope
  at zero exactly half the fresh (½ is the count of teachers); ref stays the
  park's fresh learned median (slice-92's anchor). Attract carries NO flag —
  nothing is taught at title — free preview byte-identical (every slice-87…95
  tour law re-passed UNAMENDED).
  **Measured:** 56/96 recap crowns repaint, ALL earlier, max |Δ| 0.0333; floor
  hug 24→48 pins, zero unpins, every new pin HELD-touched; adaptivity real
  (7 distinct, spread 0.085 ≥ 0.05); THE DRAIN (zero movers) = one long
  re-look, 32/32 legs earlier, 24 pinned.
- **Harness:** grindcheck **ALL GREEN 806** (+7 SLICE96 laws: raw-movers stamp
  + known counts DRAIN 5/TIP 1/FOOT 3 + attract flag-free; transform
  raw/half-frame/½-tangent; full raw closed form per-end-flagged; earlier-only
  + known-end monotone; floor-hug; purity; DRAIN-story law). Mutants **282/282**
  (new: famlin/famflip/famdead/famquarter/fammove/famall). Live grindposedrive
  4/4, grindhold 6/6, grindarcdrive 44–47 band (co-resident lanes; failures
  moved across four different attract-side laws, zero page errors — advisory,
  banked per rule 3). lint:mario/fps/ai + eslint + build green.
- **Law lesson (the big one):** the first mutant run caught 275/282 — seven
  SURVIVORS were pre-existing mutants whose *exact-string plants* targeted the
  peak line / recap map I rewrote: silent no-op plants. A survivor that
  "can't fail" on a rewritten line means the plant missed, not that the check
  is toothless. All seven re-grounded verbatim (recapinherit, peakfrozen,
  dwelldead, depdead, depflip, depglobal, arrlin), slice-93 purity law amended
  to carry the two tourFamShare branches, each re-verified dead individually,
  full suite 282/282. **Future rule of thumb: any rewrite of
  `tourArcPeakAt`/`recapPathAt` must re-check every string-plant mutant whose
  target lives in those lines — in the same PR.**

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — prod `Vercel pass` on
  the merge lineage; live index-CHMnvoTL.js carries **GrindCity-DLHsLUjN.js**
  (was DRJoG19M at slice 95). Recap flights now hurry the beat over every word
  the player already knew at drop-in; THE DRAIN's crane is the park's steadiest.

## Next on the ladder (verify at claim time)

1. **#3941** flagship umbrella stays open (multi-stage; this slot's program).
   Honest gaps to slice from (README slice-96): multi-session habit-word
   familiarity (needs persistent presentation memory — the sim must never hear
   it); attract discount for returning players (same wall); crown-threshold
   raising ≥1.8→2.2 gated on two clean drive runs; LEN_K recalibration at the
   ½-tangent (taste call for the drive runs).
2. **#1712** PLAICRAFT S2 `next` — still not builder-shaped (waiting-jon +
   lane:research), leave for Jon/QA.

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`4c5b1b6`); STATE.md (this report)
  rides a docs branch, never main directly. Lane worktree
  `~/Dev/retrogames-forge-city-famword` detached at origin/main by mergeclean
  (remote branch gone); it can be pruned by the next lane that sweeps.
- Dev server :5173 stopped via `scripts/devstop.sh` (port-clean).
- Foreign merges during my PR: six, none touched GrindCity (main verified
  ALL GREEN 806 post-merge at `4c5b1b6`).
- Rule 4: game code merged this session ✓ (`4c5b1b6`).

## Open questions (links only per #605)

- #4444 (past deadline — the sweep decides, not this lane) and #4653
  (AWAITING, lane:qa — QA's question, do not wait).
- No new jonq filed this session (every decision mechanical: the gap named the
  signal — HELD is the card's own re-teach colour; reciprocity of looks picked
  the form; the mutant-survivor fix followed the plant-drift diagnosis).
