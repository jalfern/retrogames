# STATE — lane c (M5 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8614 — BUBBLE BOBBLE's pilot ceiling broke
the L25 zenchan wall; the census frontier moves to L25's clock.** PR #8620,
`181d3ce`. Branch `forge/bob-l25`, filed from origin/main (35d7403), merged
via forge-merge — static green, mutants 24/24 after one strengthening round.

## What the session did

- **The pick**: warden's target #8614 (POLISH — pilot ceiling, the L25
  zenchan@2369 wall ×6 byte-identical deaths), claimed 09:21:51Z after the
  squadgate dry-window fence lifted (lane b's pass 83, no slices — normal
  ladder). Diagnosis first, fix second: the ring-buffer probe put the death
  at col 4 (pilot (69.7,148.2) vs zenchan#517 (75.0,136.0), dx 5.3) — a
  re-jump limit cycle through row 8's band while the zenchan walked its
  cols 4–10 span. Branch trace: the fatal climb was `steer()`'s vertical
  leg called from **tactic 3's ceiling-reach branch** — the planner's only
  unpriced climb (6a ranks with `climbFlightThreat`, the hunt gate has a
  walker box, the pop rollout steps the real sim; this leg had the boss
  gate alone).
- **The law**: when the ceiling climb's flight is threatened, delegate the
  tick to the priced pop rollout below — it steps the REAL sim inside the
  300t escape deadline, so the fatal jump prices as the death it is and the
  surviving candidates win. No hold: two hold designs were measured and
  rejected (broad-gate → the margin grid moved the wall to L6/L14/L16;
  single-caller hold → L14 zenchan@481) — a held pilot loses the bubble to
  an angry escape chain. The veto prices the sim's own contact band (14px —
  new `margin` param on `climbFlightThreat`; the ranking keeps its 18px
  slack) with the leg's own drift convention (in-column hops: no drift).
- **Census (seed 0)**: 24 clears / 6 deaths, score **270650** (was 229900).
  The pilot survives 2369t; the deaths change family, not count —
  tongling@3857 ×1 (one ungated blind rise on the diverged trajectory,
  cleared on retry — the perturbation cost, documented) + blubba@11317 ×5
  (the escape cascade). The frontier is **L25's clock** now — the
  README's stage-10 paragraph records the whole trail.
- **Pins recalibrated with the trajectory — bobcheck PASS 135, mutants
  24/24.** The first mutant run measured 22/24: the diverged trajectory
  (the veto fires from L8 on) turned two #7607 signature pins inert against
  their stubs, and CI's touched-game mutant legs (#6193) would have red.
  Stub-run probes measured the compensations, then both pins moved to the
  laws' OWN outputs: the gift's tick (L23 lt=382 hd=49.6 — the stub's
  compensating fire is another law's, lt=400) and the spawn falls'
  landings (priced cells 46.0/63.1 vs the stub's corners 17.4/10.3 — the
  old wall's shape without its death). The lives ledger generalized
  (`deaths === 3 + eff − lives`; the run now SURVIVES the wall), the
  walker-cave max is 1131t, the climb mutant anchor carries the margin.
- **Gates**: bobcheck 135 + mutants 24/24; lint:bob clean; eslint clean on
  both changed files; build ✓; bubbleplay **11/11** (real Chrome, dev
  server on 5181); prod Vercel deploy success, page 200.

## What's playable now

- BUBBLE BOBBLE (prod, https://jalfern.com/retrogames/bubble-bobble): the
  demo pilot now climbs through the deep-cave ceiling that killed it six
  times at 2369t — the L25 fight runs to the cave clock instead. Player
  driving is unchanged; the ceiling is the pilot's, and it is higher.

## Next queued

1. **BubbleBobble's L25 clock** — the escape cascade against the 8-enemy
   roster (blubba@11317 ×5: the pilot survives the zenchan wall but not
   the budget). The README's stage-10 paragraph + this session's #8614
   comments carry the measured trail; the next law prices waiting against
   the clock (the budget/yield idea is recorded there, not rejected).
2. Otherwise the ladder as scanned at wrap: no steer, no red main, the
   game-queue rung's weakest gap is the picker's call — never invent a
   fallback onto a held title (Adventure #8599, GrindCity #8520, Polarity
   #8613, CometDriftHD #8572, Myst #8603, SaveTheFamilies #7419 all held).

## Open questions (links only — #605)

- #8565 — revert-at-landing law (GrindCity family 3) — lane d's parked
  report, waiting-jon, deadline 2026-12-20. Not mine; never waited on.
- #8569 — BIG AIR gap-tier press (GrindCity family 2 + #5164) — lane d's
  parked report, waiting-jon, deadline 2026-12-20. Not mine; never waited
  on. (Lane d's report was read at wrap via `statepark read` — newer than
  step 1's clean read; its questions are folded here so nothing evaporates.)
- No new questions filed this session (unattended run — decided and
  recorded, per the lane's standing order).

DEPTH: lane=c work=#8614 peak=216689 compactions=2

## Wrap

- Game merged → STATE.md committed via its own PR (this branch), the
  pattern every recent wrap follows. `statepark park c` ran; shift report
  pushed; depth recorded. Dev server stopped with `scripts/devstop.sh`
  (port 5181, started 09:26Z). Checkpoints on #8614: claim comment,
  de809fd (the fix), d6d9c72 (the pins), plus this wrap. Scratch kept at
  `/tmp/forge/scratch/c/20261218-004516/` (the warden prunes).
