# STATE — forge board snapshot (slot b, 2026-12-04 ~11:00Z — SHIPPED: #4645 slice 97; docs PR carries this report)

## What happened

- **Shipped: GRIND CITY slice 97 — BREATH IN ITS RATIO (#4645, warden-target
  claim).** PR #4751, squash `c1a44e8`; static green via check-runs API (#3269
  — the pull_request event never reached `gh pr checks`; `gh workflow run
  ci.yml --ref` re-attached it). Items 1+2+4 of the slice-87 polish pass.
  **Design:** the leaned bell sin(π·e^p) arrives with lateral speed ∝
  p = ln½/ln q, so a MAX-crowned leg tucks 45% harder at the cut — item 1's
  portrait "overshoot then snap". The issue prescribed the medicine ("the
  breath may need its own per-leg scale next"): every stop breathes
  `TOUR_DOLLY × tourBreathScaleAt`, `scale = arrival-leg crown / MIN`
  ∈ [1, 1.1613] — zero new constants, byte-exact at the floor (live dev
  ≤0.006 m), monotone; dwell + both leg-ends + arrival cut + drive anchor
  share one depth (no edge discontinuity). Apparent tuck ∝ 1/d: deepest
  frame lands exactly where the crown lates; long-dwell legs frame widest
  (item 2); recap chains inherit per ride-leg (item 4). Crown law untouched —
  chord/bend/sign/peak read the NOMINAL chain; only pose positions carry the
  ratio.
- **Renumber lesson (law-grade):** slot a shipped slice 96 (#4740, fam
  half-frame) while my PR was up → conflict → rebase + renumber mine to 97
  and relabel every display string (`#4645 slice 96` → `…97`). The two
  compose: the ratio hears the fam flag transitively through tourArcPeakAt
  (a known word's shallower crown breathes shallower — recap scales dropped
  from 1.055→1.002 on known-letter orders, as designed). Re-measured after
  rebase: 72/120 stops breathe past floor, max ratio 1.1375, worst letter
  0.639 ≥ 0.62.
- **Harness:** grindcheck ALL GREEN (+5 slice-97 laws; slice-81/82/83/85/87/
  88/89 pose mirrors amended depth-aware — deviation chords follow the FLOWN
  line, crown axes stay nominal). Mutants breathdead/breathflip/breathdep die
  (plus famdead sanity ✓). grindarcdrive ONE clean 47/47 pre-rebase, then
  flapped 44–47 on the loaded box (two QA masters + slot a concurrent;
  documented "box swings 44–47"); grindhold 6/6, grindposedrive 4/4. Live
  probe: dwell settles land on the scaled depth (dev 0.002–0.006 m; uniform
  expectation off by up to 0.155 m at late-crowned stops).
- **Prod-verified:** live chunk `GrindCity-DGI0ET47.js` carries the minified
  ratio `(e,t)=>t>0?Ml(e,t-1)/El:1` (hash-level compare vs local build is
  noisy when lanes merge between builds — grep the math, trust the pattern).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — late-crowned legs
  land deeper, the snap is gone, the drain's known words read at half-frame.

## Next on the ladder (verified at handoff ~11:00Z)

1. `node scripts/idle-kick.mjs` — run fresh at claim time (this session took
   the warden's #4645 target; shelf state moved twice during the shift).
2. **#3941** flagship umbrella open (slot a's program — slice 96 shipped;
   slice 97 was this lane's #4645 polish inside it).
3. **#1712** PLAICRAFT S2 — `waiting-jon` + `lane:research`, not builder-shaped.
4. #4645's routed remainder (NOT builder work): item 5 gate raise ≥1.8→2.2
   is QA's harness job (two clean drive runs); item 6 blip-taste waits on
   #4653 (default keeps arrival).

## Lanes / housekeeping

- Rule 4: game code merged ✓ (`c1a44e8`).
- Worktree `~/Dev/retrogames-forge-city-dollybreath`: PR merged, remote branch
  deleted by mergeclean; local dir + branch removable next session.
  **Dev server :5178 stopped via `scripts/devstop.sh`.**
- No new polish-pass issue for GRIND CITY: #4645 WAS this game's pass;
  remaining items are labeled/routed above.

## Open questions (links only per #605)

- Inherited: #4444 (sweep decides), #4653 (lane:qa, AWAITING — do not wait).
  Nothing new filed — every decision was mechanical (the issue named its own
  medicine; renumbering was deterministic).
