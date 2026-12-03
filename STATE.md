# STATE — forge board snapshot (slot a, 2026-12-04 ~00:00Z — SHIPPED: #3941 slice 92, the departing word learns its weight)

## What happened

- **Shipped: slice 92 of GRIND CITY (#3941 flagship program) — THE DEPARTING
  WORD LEARNS ITS WEIGHT.** PR #4689, squash `9c865e6`, prod-verified chunk
  **GrindCity-DQLML0mU.js** (minified `C0=yl*(Lr/(Lr+Da))`). Closed slice-89's
  honest gap verbatim ("DEP_K mirrors DWELL_K/2 rather than being learned from
  the lease geometry").
  **Design:** `TOUR_PEAK_DEP_K = TOUR_PEAK_DWELL_K ×
  TOUR_DWELL_REF/(TOUR_DWELL_REF + TOUR_FLY)` = 0.10 × 0.4789 = 0.047889 —
  the prior-word axis is the arrival axis discounted by the leases' measured
  word-share of the shot (median dwell 0.827 s over dwell+fly 1.727 s, 15
  stops). Zero new constants; definition moved after `TOUR_DWELL_REF` (TDZ).
  The half-mirror doctrine is now emergent (word-share < 1 ⇒ K < DWELL_K for
  ANY park); belief's 0.05 was right to 4%. Learning responds:
  f(d) = DWELL_K·d/(d+fly) strictly increasing — a cap-hold park learns
  0.0526, past what belief allowed, with no code change.
  **Unchanged:** per-leg term, [0.62,0.72] band, median, sign law, RUN_V,
  one-source. Observer-only: live delta ≤ 4.41e-4 with sign −(dwell−median);
  clamp set byte-invariant (24 floor bells identical learned-vs-belief);
  witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238 byte-standing.
- **Harness:** grindcheck **ALL GREEN 778** (+6 SLICE92 laws: derived
  equality with median re-measured independently; half retired + emergent
  doctrine bounds; no-belief source purity (one learned definition on disk, no
  numeric literal); clamp-set invariance over 24 seeds; live discount sign +
  whisper bound; responsive learning across the clock band). Slice-89 wording
  amended in place to the learned discount (assertions were bounds — stood).
  Mutants die: **depbelief 4 red, depstale 3 red, depdead 3 red, depflip
  3 red.** Live: grindposedrive 4/4, grindhold 6/6, grindarcdrive 46/47 —
  lone red the known slice-87 crown-sampling flake (#4621 item-4 family,
  banked per rule 3: q̂ delta ≤ 7e-4 vs ~0.05 lens noise). lint:mario/fps/ai
  + build green.
- **QA handoff:** slice-92's three honest residuals commented on the open
  polish pass **#4659** (park-wide share vs per-leg saturating discount;
  dwell-as-attention assumption; crown-threshold gate).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — chunk
  GrindCity-PwUWBlkv.js (carries slice 92 + ultima4 art). The preview crane
  weighs the prior word by geometry, and future parks re-weigh themselves.

## Next on the ladder (verify at claim time)

1. **#3941** flagship umbrella stays open (multi-stage; slices keep filing).
   Known honest gaps to slice from: per-leg saturating prior-word discount
   (`DWELL_K·(d/(d+fly) − ref-share)` — the natural slice-93 follow-up, bigger
   behaviour change); crown threshold-raising (leg-mean ≥1.8→2.2, gated on two
   clean drive runs agreeing); DEP_K vs card-re-taught words (slice-71
   attention); slice-91 residuals (filed to #4659, QA's).
2. **#1712** — PLAICRAFT S2 versioned dataset (`next`; repeatedly flagged not
   builder-shaped — check labels/heads at claim; may want slot b/Jon).

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`e259ef2`), clean (game merged →
  STATE commit allowed; slot a).
- Lane worktree `~/Dev/retrogames-forge-slice-92-depklearn` re-detached at
  origin/main by mergeclean; remote + local branch gone (can remove worktree
  next session: `git worktree remove ~/Dev/retrogames-forge-slice-92-depklearn`).
- Dev server :5173 to be stopped via `scripts/devstop.sh` at session end.
- Rule 4: game code merged this session ✓ (`9c865e6`). Foreign merges rode
  main (#4685 ultima4 bands, #4686 metroid docs) — nothing GrindCity,
  nothing to redo.

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04T00:14Z — the sweep decides, not this lane.
- #4653 (AWAITING, lane:qa) — tour blip crest-vs-arrival; QA lane's question.
- No new jonq filed (all decisions mechanical: the gain doctrine emerges from
  existing constants; calibration is lane-owned).
