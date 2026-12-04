# STATE — forge board snapshot (slot a, 2026-12-04 ~01:15Z — SHIPPED: #3941 slice 93, the prior word votes by its own share)

## What happened

- **Shipped: slice 93 of GRIND CITY (#3941 flagship program) — THE PRIOR WORD
  VOTES BY ITS OWN SHARE.** PR #4697, squash `61f259e`. Closed slice-92's
  honest gap verbatim ("each leg still votes the prior word with the SAME
  learned gain; whether the discount deserves to ride the leg's own
  dwell-share (saturating per leg: DWELL_K·(d/(d+fly) − ref-share)) stays
  parked").
  **Design:** `tourArcPeakAt`'s fourth axis is now `+ TOUR_PEAK_DWELL_K ·
  (tourWordShare(dp) − tourWordShare(TOUR_DWELL_REF))`,
  `tourWordShare(d) = d/(d+TOUR_FLY)` — each prior word discounted by how much
  of ITS OWN shot it holds. Zero new constants; `TOUR_PEAK_DEP_K` RETIRED (a
  function of the leg, not a number on the shelf). DWELL_K × share(median) =
  0.047889… still equals slice-92's learned K byte-exact — the park's
  word-share still signs the scale. **New property: saturation** — share < 1
  forever ⇒ the prior push is bounded by DWELL_K·(1 − ref-share) ≈ 0.052
  however long the hold grows; the crane can no longer crest later than the
  shot itself allows.
  **Unchanged:** sign law (per-leg-vs-park-wide pays with sign −(dp−median),
  max |Δ| 0.00527), monotone never inverted (busier prior never earlier live;
  cap-vs-base strictly later unclamped), all 24 floor bells pinned IDENTICAL
  vs the park-wide form, witness/searched/RIM byte-standing, RUN_V untouched,
  park.js one source.
- **Harness:** grindcheck **ALL GREEN 782** (+4 SLICE93 laws: per-leg
  closed-form byte-match with two ≥0.15 s legs discriminated; synthetic-word
  saturation ceiling 10⁻⁶…10⁴ s unclamped; compression-without-inversion
  monotone; one-law purity — 2 DWELL_K terms, 2 share calls, no DEP_K left in
  src/). Slices 88/89/92 re-ground in place (closed forms qSub/qWithPrior/
  qExp87/qM, recap two-word delta, peakfrozen target; pay 0.005→0.004 and
  crest filter 0.006→0.003 per saturation). Mutants: **depglobal 2 red,
  depunsat 2 red**, depdead/depflip 3/3 re-verified. Live: grindposedrive
  4/4, grindhold 6/6, zero page errors; grindarcdrive 46/47 — red legs are
  the known slice-87 crown-sampling / #4555 phone-margin flake families
  (box swings 44–46/47; q̂ delta ≤5.3e-3, banked per rule 3). lint:mario/fps/
  ai + eslint + build green.
- **QA handoff:** slice-93's three honest residuals commented on the open
  polish pass **#4659** (share still equates dwell with attention — no
  re-look/familiarity discount; only the prior axis saturates, arrival stays
  linear; compressed late-hold crest reads softer on the #4653 blip lens).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — merged main builds
  chunk **GrindCity-DLndn4Mp.js**; Vercel production still serving
  **GrindCity-DRmMP5ux.js** ~20 min after the merge (deploy pending at last
  poll — recheck `assets/index-*.js` → GrindCity name before believing the
  law is live; the merge itself is server-true `61f259e`). Prior words now
  bend the crane by their own share of the shot, and no hold can push past
  saturation.

## Next on the ladder (verify at claim time)

1. **#3941** flagship umbrella stays open (multi-stage; slices keep filing).
   Known honest gaps to slice from: arrival-axis saturating twin
   `DWELL_K·(share(dw) − ref-share)` (bigger repaint, every arrival-leg crown
   moves); familiarity/re-look discount inside tourWordShare (slice-71
   MOVED/HELD); crown threshold-raising (leg-mean ≥1.8→2.2, gated on two
   clean drive runs agreeing); slice-91 residuals (filed to #4659, QA's).
2. **#1712** — PLAICRAFT S2 versioned dataset (`next`; repeatedly flagged not
   builder-shaped — check labels/heads at claim; may want slot b/Jon).

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`61f259e`), clean (game merged →
  STATE commit allowed; slot a).
- Lane worktree `~/Dev/retrogames-forge-slice-93-perlegdep` re-detached at
  origin/main by mergeclean; remote + local branch gone (can remove worktree
  next session: `git worktree remove ~/Dev/retrogames-forge-slice-93-perlegdep`).
- Dev server :5173 stopped via `scripts/devstop.sh` (port-clean).
- Rule 4: game code merged this session ✓ (`61f259e`). No foreign merges rode
  main between claim and ship this time.

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04T00:14Z — past deadline, the sweep decides, not this lane.
- #4653 (AWAITING, lane:qa) — tour blip crest-vs-arrival; QA lane's question
  (slice-93's softer late-hold crest is relevant evidence, pointed at it from
  #4659).
- No new jonq filed (all decisions mechanical: the saturating form is the
  gap-issue's own verbatim spec; pay/threshold amendments follow the
  slice-89→92 precedent and are lane-owned calibration).
