# STATE — forge board snapshot (slot b, 2026-12-01 ~17:50Z — #3941 slice 50: the east apron)

## This session (slot b) — #3941 slice 50: THE EAST APRON (PR #4394, merged f702cc3)

Warden TARGET #3941 (claim: "already yours: resume"). Closed slice 49's
honest gap with the cure it named — geometry, not a constant: **APRON_H 1.1 m**
graded run-off off the bowl's SE rim (park.js). The landing the bowl pop
already flies over now sits on a bank; the ride-out converts height into the
speed the push could never buy.

- Measured five seeds identical: pop pays on the apron's shoulder
  (30.6, 3.6), slope 0.444 — a transition — so the rim finally pays the
  Revert the flat plaza withheld: **revCount 2 → 3**. Landing dip
  **2.45 → 2.53 m/s**, drain ground mean **4.86 → 5.72**, plant-pay→cop leg
  **982 → 832**, whole line **27179/t2504 → 28186/t2301**, letters
  S-T-E-K-A, two plants, zero bails. The +1007 bank is exactly the sim's own
  money: apron Revert rides the open bowl chain (+939 at its bank) and the
  hotter feed grows the QP Big Air +13 raw (+68 banked).
- Carved BY the hole: the bank multiplies `ss(1.02, 1.3, r3)` — zero inside
  the secret footprint, so the bowl, its rim and BOTH plant gates are
  untouched by construction; slice-35/47's gate laws re-grounded nothing, and
  the slice-47 exit-margin row (≥1000) passed untouched. West edge x=21.5
  (SPOT pad ends 21.0), north fade z 3.4→5.0 (trench corridor flat).
- New pins: cop pop **t1438**, QP plant **t1875** (slice-33 commit row);
  slice-47 pay-site law keys `isTransition(lastSlope)` where it keyed flat
  ground. Witness v0 **19530/t1035 byte-identical** (planner.js frozen).
- Harness: grindcheck **ALL GREEN** (603 laws), pin family re-grounded
  (~31 rows), NEW slice-50 apron law (source shape + exclusion pattern +
  dip ≥ 2.45 / mean ≥ 5.55 / leg ≤ 850 / rev = 3, five seeds), NEW mutant
  `apron` caught; plant family re-swept ALL caught (plantkeep 3, plantgate
  2, plantgain 4, plantpay 3, plantfloor 1, plantnofloor 1, bowlgate 1,
  hoardline 1). eslint + lint:mario/fps/ai + build green. grindhold **6/6**
  real Chrome @ DEV_PORT 5178 (+7010 after the manual bank, zero page errors).

## Next stages on #3941 (not shipped)

- Slice 50's honest gap: the drain still dips ~2.8 m/s climbing the kicker
  face at z≈3.4 — a launch lane there (fly the trench westbound out of the
  apron) is a harder sentence, its own slice. Roof-crest plant and the two
  south hoard gems stay player-only.
- rev = 3 is pinned by the honesty, slice-42 and slice-43 rows and the new
  apron law: if future geometry ever flattens the pay shoulder again the
  Revert dies and FOUR rows re-ground — check them first when touching the
  east bank.
- #4327 (pop-catcher calibration) is OPEN, claim lapsed — re-claim with
  forge-claim.sh before touching; recipe in PR #4376's comments (dispatch
  nightly POSEAB=1 on a branch ref → collect poseAB at CI shape → tune
  POSEBAR/bin → promote diagnostic to binding only after one green CI run).

## Merge state

PR #4394 merged via scripts/forge-merge.sh (static only) as f702cc3;
mergeclean done. Worktree ~/Dev/retrogames-forge-grind-city-apron detached
at origin/main. Port 5178 stopped via scripts/devstop.sh at session end.

## Parallel lanes

- Main took art(lane) PRs between my steps (#4392/#4393/#4395) — normal
  traffic; the claim script's 90-min liveness check arbitrates #3941.
- QA holds #4359 (real-skater polish) — don't touch. #4218/#4264 jonq still
  AWAITING (deadlines 2026-12-02) — do not wait.

## Open questions

- #4218 GRIND CITY: should rails BAIL an unfinished rotation? (lane:games,
  AWAITING, default = keep the forgiving soft-catch — slice 50 touched no
  rail law; if it defaults, nothing to execute.)
- #4264 (lane:qa) — not this lane's to answer; listed so nobody re-files it.

## Harness notes for the next session

- Chunk naming shifts between builds: this worktree's GrindCity route chunk
  came out `index-*.js`, not `GrindCity-*.js`. The apron's build-proof
  signature in ANY bundle: the band numbers `-6.5,-4.5,3.4,5`.
- grindcheck clean ≈50 s; plant-family sweep + `apron` ≈7 min — cheap
  insurance after any plant/east-side change.
- Keep the `ss(1.02, 1.3, r3)` exclusion multiplier in any future east-side
  edit or slice-35/47's plant gates move and re-ground.
- planner.js and WP_V3 byte-frozen through physics slices — witness
  19530/t1035 is the canary; searched commits are now 262/331/566/1438/1875.
