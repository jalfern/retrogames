# STATE — forge board snapshot (slot a, 2026-12-04 ~03:05Z — SHIPPED: #3941 slice 94, the busy corner speaks in its own share)

## What happened

- **Shipped: slice 94 of GRIND CITY (#3941 flagship program) — THE BUSY CORNER
  SPEAKS IN ITS OWN SHARE.** PR #4716, squash `a088948`. Closed slice-93's
  honest gap verbatim ("the arrival axis stays linear in dwell: if saturation is
  right for the prior word, `DWELL_K·(share(dw) − ref-share)` may be its
  natural twin — a bigger change, every arrival-leg crown moves").
  **Design:** `tourArcPeakAt`'s third axis is now `+ TOUR_PEAK_DWELL_K ·
  (tourWordShare(dw) − tourWordShare(TOUR_DWELL_REF))` — the arrival word
  discounted by how much of ITS OWN shot it holds. Zero new constants; no
  linear dwell ratio survives in the crown law; both word axes now vote
  symmetrically — slice-89's half-mirror fully dissolved (prior < arrival as a
  live asymmetry is gone; the pinned doctrine is now compression-vs-linear +
  the empty DEP_K shelf).
  **Measured:** 24/96 seed-leg pre-clamp sums repaint vs slice-93, max |Δ|
  0.01616; the pinned floor set is IDENTICAL (24 bells — compress-toward-zero
  crosses no clamp edge anywhere); sign law holds; monotone never inverted;
  saturation ceiling ±DWELL_K·(1−ref-share)/ref-share; learned tangent factor
  share(m)·(1−share(m)) ≈ 0.2496; DWELL_K·share(m) = slice-92's DEP_K
  byte-exact still.
- **Harness:** grindcheck **ALL GREEN 788** (+6 SLICE94 laws: per-leg closed-
  form byte-match with synthetic base-vs-cap discriminability — no LIVE equal-
  prior far-arrival pair exists, dwells correlate along a lease; saturation
  ceiling 10⁻⁶…10⁴ unclamped; compression-no-inversion; no-linear-dwell purity
  + tangent byte-for-1e-6; identical-pin floors law; saturating recap two-word
  delta). Slice-82/87/88/89/93 closed forms re-ground in place; precedent
  amendments: slice-88 pay 0.01→0.004, crest filter 0.012→0.004, slice-89
  prior-pay 0.004→0.003 (measured sat window ≤0.00367); slice-89 sleeping-legs
  keeps its HISTORICAL linear baseline (24 pins, none wake) + saturating
  sibling baseline for pure prior deltas. Mutants: **arrlin 3 red, arrunsat 3
  red**; dwelldead/dwellflip/depdead/depflip/depglobal/depunsat/peakfrozen
  re-verified. Live: grindposedrive 4/4, grindhold 6/6, zero page errors;
  grindarcdrive 45/47 twice — red legs are the known slice-87 crown-sampling +
  slice-73 glow-margin families (box swings 44–46, q̂-noise ~0.05 ≫ this
  slice's ≤0.016 delta; banked per rule 3). lint:mario/fps/ai + eslint + build
  green.
- **New live lesson (this slice):** the arrival twin's compression can sink a
  busy-arrival leg into the MIN clamp *while its saturating 3-axis baseline
  stays above* — pin floors must be stated per-form and compared set-to-set,
  never by one baseline (the identical-pin law now does exactly that).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — merge is server-true
  `a088948`; production chunk still **GrindCity-CLP6OVD-.js** at last poll
  (~15 min post-merge), local dist is **GrindCity-C71GOWbO.js** — recheck
  `index-*.js` → GrindCity name before believing the twin is live. Both words
  now bend the crane by their own share of the shot; no hold can crest past
  saturation on either axis.

## Next on the ladder (verify at claim time)

1. **#3941** flagship umbrella stays open (multi-stage). Honest gaps to slice
   from (README slice-94): chord axis still linear `LEN_K·(wd/median−1)` — a
   chord has no frame to fill, saturation wants its own bounded transform with
   its own justification; familiarity/re-look discount inside tourWordShare
   (slice-71 MOVED/HELD); whether the prior word deserves a smaller saturating
   weight than arrival now that both axes share-form symmetric (one-constant
   amendment if yes); crown-threshold raising (≥1.8→2.2) gated on two clean
   drive runs agreeing.
2. **#1712** — PLAICRAFT S2 versioned dataset (`next`; repeatedly flagged not
   builder-shaped — check labels/heads at claim; may want slot b/Jon).

## Lanes / housekeeping

- Lane worktree `~/Dev/retrogames-forge-city-arrivalsat` re-detached at
  origin/main by mergeclean; remote + local branch gone (remove worktree next
  session: `git worktree remove ~/Dev/retrogames-forge-city-arrivalsat` — it
  carries a node_modules SYMLINK to the main checkout; remove may need --force,
  content is only the symlink).
- Main checkout detached at origin/main; STATE.md PR (this one) rides a docs
  branch, never main directly.
- Foreign merges between claim and ship: #4709 (invaders art), #4711 (slot-b
  STATE), #4713 (smash-tv announcer) — untouched here.
- Dev server :5173 stopped via `scripts/devstop.sh` at session end (port-clean).
- Rule 4: game code merged this session ✓ (`a088948`).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04T00:14Z — past deadline, the sweep decides, not this lane.
- #4653 (AWAITING, lane:qa) — tour blip crest-vs-arrival; QA lane's question.
- No new jonq filed (all decisions mechanical: gap-issue verbatim spec,
  pay/threshold amendments follow the slice-89→93 precedent, baseline split is
  harness plumbing).
