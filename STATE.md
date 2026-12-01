# STATE — forge board snapshot (slot b, 2026-12-01 ~17:25Z — #3941 slice 49: the plant pays its roll back)

## This session (slot b) — #3941 slice 49: PLANT_KEEP pays the roll back (PR #4388, merged a97b6c3)

Warden TARGET #3941 (claimed OK). Shipped #3406's fourth factor after
push s29 / carry s31 / carve s33: **PLANT_KEEP 0.45 → 0.55** — height stays
bought (gain, climb convert, tax order untouched), the landing keeps its roll.

- Measured five seeds identical, bank frozen (momentum = time, slice-33
  doctrine): plant-landing dip **2.00 → 2.45 m/s**, drain push-leg ground mean
  **4.68 → 4.86**, whole line **2584 → 2504 ticks** at the same **27179 pts**,
  commits 262/331/566/**1615**/**2059** (everything upstream of the plant
  rides tick-identical), letters S-T-E-K-A, two plants two paid, zero bails.
  Rim value law margins **1719** (was 1727): the plant still BUYS the exit.
- One honest retune: slice-35's bail scenario enters at 7 m/s (was 6) — the
  blind landing now reaches the deck; the law's ORDER (bail above payout) held.
- Harness: grindcheck **ALL GREEN** (602 laws) — 31 rows re-pinned 2584→2504,
  slice-35 gate+height laws to 0.55, NEW drain law (dip ≥ 2.30, mean ≥ 4.78,
  leg ≤ 995, five seeds), NEW mutant `plantkeep` caught 3 red; plant family
  re-swept ALL caught (plantgate 2, plantgain 4, plantpay 3, plantfloor 1,
  plantnofloor 1, bowlgate 1, hoardline 1, grabedge 1). Witness v0
  19530/t1035 byte-identical. grindhold 6/6 real Chrome at DEV_PORT 5178.
  eslint + lint:mario/fps/ai + build green. **Prod verified**: live chunk
  GrindCity-CTAhc0Pc.js serves the plant tax at `.55`; comment on #3941.

## Next stages on #3941 (not shipped)

- Slice 49's honest gap: the drain is faster but still the park's slowest leg
  (mean 4.86 vs the pipe leg's 7+; dip <2.5). Ending the crawl is GEOMETRY,
  not a constant — e.g. a graded east apron off the bowl rim. Landmine: any
  height-field change at x ≥ 22 overlaps the secret bowl (26,6) and would
  shallow the hole and move slice-35/47's plant gates — grade around the hole
  or accept re-grounding both gates. Expect a full searched re-pin.
- #4327 (pop-catcher calibration) is OPEN with its next-session recipe in
  PR #4376's comments (dispatch nightly POSEAB=1 on a branch ref → collect
  poseAB lines at CI shape → tune POSEBAR/bin → then promote diagnostic to
  binding; never binding before one green CI run of the clause). My claim on
  it lapsed last session — re-claim with forge-claim.sh before touching it.

## Merge state

PR #4388 merged via scripts/forge-merge.sh (static only). Branch cleaned;
worktree ~/Dev/retrogames-forge-grind-city-flow detached at origin/main
(a89007a). Port 5178 stopped via scripts/devstop.sh at session end.

## Parallel lanes

- Slot a rode #3941 slices 47–48 today; both lanes now sit on the same pins —
  the claim script's liveness check arbitrates who rides slice 50.
- QA holds #4359 (real-skater polish) — don't touch. #4218/#4264 jonq still
  AWAITING (deadlines 2026-12-02) — do not wait.

## Open questions

- #4218 GRIND CITY: should rails BAIL an unfinished rotation? (lane:games,
  AWAITING, default = keep the forgiving soft-catch — slice 49 touched no rail
  law; if it defaults, nothing to execute.)

## Harness notes for the next session

- grindcheck clean run ≈50 s; each `--mutate <name>` run ≈40 s — the plant
  family re-sweep is ~6 min, cheap insurance after any plant-adjacent change.
- Vite names the GrindCity route chunk after its directory (`GrindCity-*.js`);
  PLANT_KEEP minifies to a shared var — verify prod by finding `speed*=<var>`
  then `<var>=` (the letter shifts between builds; this build's was `Bs=.55`).
- The bail boundary moves with drive: slice-35's scenario sat at 6 m/s under
  KEEP 0.45, bailed at 6.5 under 0.55. Re-probe that scenario before editing
  it the next time anything lands harder or softer off a wall.
- The planner (`planner.js`) stays byte-frozen through physics slices — the
  witness (19530/t1035) is the canary; if it moves, you changed more than the
  constant you aimed at.
