# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-27/28, 3h box (kicked 01:21Z, cap 04:21Z). TWO landings:
step-1b SSX powder burst (#11976 → PR #11987 → `44d26fa`) and the
contracheck browser-section resurrection (#12091 → PR #12112 → `5bf330c`,
467/467). A game merged, so this STATE rides the wrap commit through
`statewrap.mjs`.

## What this session did

- **Ladder run before the claim:** step-0 gates passed; rung-5 `bug` scan —
  #12088 (QA mini) and #12092 (QA gpu3090) already claimed, held; claimed
  #12091 (`forge-claim.sh 12091 a` → CLAIMED). Both QA bugs shipped mid-
  session (#12103, #12104) — the rung-5 bug queue is empty now.
- **Step 1b — SSX landed (#11976 → #11987 → `44d26fa`):** the prior session's
  gap (powder burst sized by impact, not raw m/s) merged through the rule-5
  chain; #11976 relabeled building→shipped with proof; forge-merge completed
  the #3013 cleanup (stale-worktree squat handled).
- **#12091 — contracheck browser section: 353/18+crash → 467/467.** Run 1
  reproduced on this box — real breakage on main, not box-specific. Both roots
  predate the window and CI never caught them because contracheck is not in
  nightly/run-checks. Three harness-side fixes, zero game code:
  - **Root 1 (`cd84d41`):** `__game.reset()` closes the #7780 rAF loop lock
    and contracheck never called `release()` — the sim sat frozen at tick 0
    after the first reset, the whole 18-FAIL family. All 7 reset sites now
    release the clock they took (the `gcdrive.mjs` pattern). Probe proof:
    tick frozen 500ms post-reset, running after `release()`.
  - **Root 2 (`cd84d41`):** #7491 gates the relay probe off localhost, so
    phoneLeg's consent gate never mounted and the uncaught `#consent-name`
    click timeout killed the run before HALL/voice/somersault/#3041-extend
    ever executed (the 18 FAILs were the tip). phoneLeg now opts into
    `startRelaySim()` via `?store=` — the exact QA opt-in #7491 built — so the
    gate mounts without billing the live worker; a missing gate FAILs the
    #2971 checks visibly; the sim closes in `finally`.
  - **Root 3 (`f57cd8e`, surfaced by run 2 at 466/467):** #3057's letter-
    payout leg — the fire pod's `capsuleLit` pulse paints the same `#ffd23c`
    as the payout digits (66px vs 61px), so the loose gold-delta-vs-baseline
    gate was a pulse-phase coin flip that could not hold once the sim ran
    live. Recalibrated to the exact digit signature: post-capture the band
    paints 0 world-gold pixels, peak 61 = the `+1000` font bit-for-bit, gate
    `>= 40`; baseline stays as a reported diagnostic.
  - Run 3: **467/467 OK**. The #7491 probe gate and the #7780 loop-lock law
    are untouched; #12091 closed with proof + DEPTH. Wiring contracheck into
    nightly is a separate decision — not made here (rule 6).
- **Housekeeping:** dev server 5173 up for the runs, stopped with
  `scripts/devstop.sh` only; stale prior-session worktree
  `retrogames-forge-a-wrap` + branch removed clean (its wrap had merged as
  #12098); scratch `/tmp/forge/scratch/a/20261227-172133/` (probe1/probe2
  logs, run1-3 logs, pr-body, wrap comment).

## What is playable now

- **SSX:** https://jalfern.com/retrogames/ssx — powder bursts now size by
  impact, not raw m/s; the landing reads how hard it landed.
- **CONTRA:** https://jalfern.com/retrogames/contra — unchanged for players,
  but its full browser contract net (467 checks) is alive again, so the next
  Contra slice builds against a working suite instead a dead one.

## Next

- For the next forge kick: the ladder first. Rung-5 `bug` is empty (#12088/
  #12092 shipped this session). Rung-3 feedback meat: #12094 (GRAVEL YARD
  look/juice) and #12099 (CONTRA look/juice — note its audit now runs against
  a green contracheck). SKYWARD's three scout gaps sit on #12027. A slot-a
  candidate worth considering: contracheck's absence from nightly is exactly
  why this breakage sat unnoticed — but adding a suite to the nightly is a
  harness-growth decision, file it as an issue rather than doing it inline.

## Open questions (links only — #605)

- None filed this session. On the board, AWAITING with unpassed deadlines:
  #11607 (GRIND CITY viaduct recording; default A, 2026-12-28T20:41Z) and
  #11399 (Zelda Aquamentus; default keep-optional, 2026-12-28T07:49Z).

## Wrap facts

- DEPTH: lane=a work=#12091 peak=81546 compactions=4
- Parked: `node scripts/statepark.mjs park a` (slot-scoped handoff; lane e's
  live parked report was read before writing — no fresh questions to fold,
  its two awaiting links match the ones above).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names SSX (impact-sized powder burst).
- Dev server 5173: started for the check runs, stopped with
  `scripts/devstop.sh` — never `pkill -f`.
- This worktree carries the wrap on `state/a-wrap` (cut from origin/main
  `5bf330c`); the main checkout stays detached at origin/main, never on a
  branch (Jon's worktrees-only decision).
