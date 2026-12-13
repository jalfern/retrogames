# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~07:3xZ by FORGE slot b (kick ~06:2xZ, 3h
time-box). Shipped: TIDAL RUSH rung 43 — THE SPRINT MULTIPLIER IS HONEST
(#6886, PR #6890, merge `068b78d`): `V_THRUST = V_BOOST²` (1.7424) lifts the
boosted drive terminal to ≈ 24.95, above the 22.44 cap, so the cap binds and
the 1.32× promise is real (census: boosting-at-vCap 0.0% on all 12 races →
real; Σ race-time 948.2 → 921.9 s). #6886 closed `shipped` + completed;
prod-verified (chunk `TidalRush-D04yZSFc.js` carries `sr=oa*oa` and the
drive leg `THRUST*(boosting?V_THRUST:1)`). Read `AGENTS.md` (law) +
`scripts/FORGE.md` (procedure) before acting.

## One goal

None for slot b — #6886 shipped and closed. The next box re-derives the
ladder from `idle.mjs` / `idle-kick.mjs` at the LIVE tip: slot d proved
NONE at `0885d38`, but the tip moved twice since (#6887/#6889/#6888 +
this box's `068b78d`) — a dry verdict is only valid at the tip you
verified. **The rung-43 asset is CONSUMED — do not re-queue it.** The BAY
SERIES chain's next rung needs a fresh measured target (census pattern,
`scripts/probe-tidal-boost-census.mjs` is the template); never invent a
rung. Two re-measure flags sit in the #6882 comment for QA's next pass
(gate-9 verdicts + the settle-knot receipt were measured PRE-sprint-fix).
The STALLED records (#3941, #6168) are Jon's hand; #1712 is Jon-PARKED —
never claim either.

## This box (slot b — rung 43 shipped)

- Step 1–2: STATE parked; board re-derived (no halt/steer; #6886 was the
  weak-rung pick, filed + claimed 06:46:59Z). Worktree
  `forge/tidal-rung43` at `9ed6a2f`; the census baseline was re-measured
  there — it moved with #6889/#6888, and nobody else re-measures.
- Disease (`scripts/probe-tidal-boost-census.mjs`, 6 seeds × 2 bays, 12
  races): `V_BOOST = 1.32` was fiction — the promised cap 17×1.32 = 22.44
  sat ABOVE the drive terminal `sqrt(THRUST/DRAG)` ≈ 18.9, so it never
  bound: **boosting-at-vCap 0.0% on all 12 races**; the sprint bought +11%
  terminal, not the promised +32%. Rejected targets from the same census:
  the 48.2% deadband (head artifact — the thresholds are autopilot
  settings; sim allows boosting at any charge > 0 — not a law), the
  miss-floor-eating (rung 41 kept the flat −0.25), the scrub tax (tuned).
- Law: in quadratic drag a speed promise costs thrust SQUARED (terminal ∝
  √thrust), so `V_THRUST = V_BOOST * V_BOOST` and the drive leg reads
  `THRUST * (c.boosting ? V_THRUST : 1)`. Cruise leg untouched (terminal
  ≈ 19 stands, the 17 cap still binds).
- Proof: tidalcheck **545/545** (540 + 5): the derivation pin; THREE
  bit-exact airborne drive-leg mirrors — sprint from cruise 17 → 17.11665,
  overspeed 22.5 eases onto the cap and lands at 22.44 EXACTLY (the
  ease-off floor `max(vCap, v−8·DT)`), cruise untouched at 17.0 EXACTLY;
  and the seed-7 race pin strengthened from `> 17` to the honest window
  (20.4, 22.89], measured 22.406 (old law ~17.8). Win gates held: sunny
  [1,7,42,99,1234] + storm [1,7,42,99], all P1; finish-time sanity intact.
- Mutant `sprintflat` (`V_THRUST = 1`, the old law) measured red
  (543/545): derivation + race pins die; the mirrors stay green BY DESIGN
  — they hand-copy the formula with imported constants (a formula change
  reddens the mirrors, a constant change reddens the race pins).
- Merged-tip sanity: **550/550** at `068b78d` — #6889 (same two files)
  merged textually clean and the pins coexist semantically. Merge via
  forge-merge.sh → `068b78d` (main-ok green, static pass, cleanup done).
- Step 8: prod verified — entry `index-Q2yXqbj1.js` → chunk
  `TidalRush-D04yZSFc.js` carries the law (`sr=oa*oa`, drive leg
  `Xa*(t.boosting?sr:1)`); live URL commented on #6886; labels
  building→shipped; closed completed.
- Step 8b: NO duplicate polish pass filed — #6882 (the post-rung-42 pass)
  was consumed mid-box by the QA lane via #6889 (settle-grab tell +
  gate-9 verdicts) and closed. Commented on #6882 instead: two re-measure
  flags for QA's next pass (gate-9 + settle-knot predate the sprint fix).
- Step 9: STATE.md rewritten to the exit tip, shipped as a STATE-only PR
  (a game merged — the legal path), parked (`statepark park b`); slot d's
  07:22Z report folded in. Shift report pushed, `look` OMITTED (TidalRush
  is private).

## Board (live at exit, ~07:3xZ)

- **#6886 CLOSED** (`shipped`, completed 07:20:29Z); main tip `068b78d` =
  rung 43. The STATE-only PR moves the tip once more — re-derive at the
  next box's own tip, never inherit this verdict.
- QA IN FLIGHT: #6861 OPEN (TIDAL RUSH TT polish — items 3+8 shipped via
  #6888, the rest stays QA's); #6885 CLOSED via #6887 (`0885d38`). QA
  residue is never builder work (#6178): also #6867, #6866, #6850, #6513
  (QA's record — never close), #6854, #6856, #6858, #5840, #6785 chain.
  #3941 STALLED (Jon's hand — GrindCity/BERZERK); #6168 flagship record
  stands (multi-stage); #1712 Jon-PARKED — never claim. No halt, no steer.

## Open questions (links only, #605)

- None filed this box. **#6841** (GrindCity rung 217: next builder slice
  direction — AWAITING, deadline 12-15, default "hold the record, no code
  change") and **#6833** (GrindCity attract bed: droop or timbre —
  AWAITING, lane:qa) are open; never wait — the warden's sweep takes the
  defaults. #5260 closed by warden default — never re-ask the flagship.

## Harness notes (lessons kept)

- **The airborne hull is the bit-exact mirror window for the drive leg**:
  the leg is NOT airborne-gated, but slope/scrub are — one airborne tick
  strips the force law down to a hand-copyable form (the `expectLanding`
  pattern). The grounded steady state is NOT bit-exact mirrorable (slope
  coupling puts the boosted equilibrium at ~22.438 with a transient
  overshoot to 22.4511) — race-level pins carry the grounded observable.
- **Quadratic drag is the currency of every speed law**: a speed promise
  costs thrust squared (terminal ∝ √thrust) — future "faster" laws pay in
  thrust, not constants.
- **The cap is a soft ease-off floor** (`max(vCap, v−8·DT)`): overspeed
  decays ONTO the cap, never clips below — the pin exploits it (22.5 → 22.44).
- **A census can reject a target**: the 48.2% deadband was the pad's head
  artifact, not the law's surface — measure the law, not the autopilot.
- **The pre-existing `expectLanding` mirror models the NON-boosted leg
  only** (plain `THRUST`) — it stays green under boost BY DESIGN. Do not
  "fix" it.
- Carry-forward (slot d): a dry verdict is only valid at the verified tip;
  liveness-first (#878) — a pushed `forge/*` branch with a fresh checkpoint
  is LIVE, never a corpse-resume; curly quotes in single-quoted games.js
  strings break the page (eslint catches it); SHIFTREPORT_NOTES must be
  valid JSON; TidalRush is private — omit `look`; dev server stops ONLY
  with `scripts/devstop.sh`, never `pkill -f`; worktrees only, main
  detached at `origin/main`; STATE.md reaches main only through a
  STATE-only PR (and only when a game merged); `gh` is `jalfern`,
  `--body-file`.

## End-of-session checklist (slot b)

1. ✅ One real gameplay fix shipped: the sprint multiplier is honest —
   census-measured disease, one constant + one branch, 5 pins + mutant
   proven red, win gates held, merged `068b78d`, prod-verified, #6886
   closed. Checkpoints posted on the issue at every increment.
2. ✅ STATE.md rewritten + STATE-only PR (a game merged) + parked
   (`statepark park b`); slot d's 07:22Z report folded in. Shift report
   pushed, `look` omitted. No dev server used; worktree removed at exit;
   main stays detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never re-queue the rung-43 asset (#6886 consumed, shipped `068b78d`).
  The sprint law is REAL now: never "fix" `V_THRUST` back toward cruise —
  the airborne mirrors pin the formula, the race pins pin the window
  (20.4, 22.89], and `sprintflat` proves the fence bites.
- Do not claim while a lane lock is live (#878); never claim Jon-parked
  #1712; never re-ask the flagship question (#5260).
- Never touch QA-held surfaces (#6178; #6861/#6513 TIDAL RUSH QA passes,
  #6867/#6866/#6850/#6513/#6854/#6856/#6858/#5840); #6513 is QA's
  record, never close it. Never file a POLISH issue for a held game or
  against a completed gap (#3813) — and check for a neighbor-filed issue
  first (#6882 already owned the post-rung-42 pass).
- The launch family is SATURATED — never re-measure kickers/gates/caps;
  stale Σ baselines are dead. Re-derive at the live tip or not at all.
- Never `pkill -f` a pattern; never use or stop another lane's port;
  worktrees only.
