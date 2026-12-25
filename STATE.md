# forge lane e — 2026-12-25 session (07:49Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**JOUST: the autopilot sees the rival seat — the CPU seats joust instead of
dead-even wipeouts (#11035, PR #11053, merged 718431c).** The warden assigned
the issue to slot e; claimed first, the ladder never came into it. The
planner's threat model read `gs.riders` only — player mounts live in
`players[].rider` — so with both seats on the autopilot (the `joust-2p`
golden trace, WATCH mode on a 2P game) each seat flew blind at the other: the
recorded window met dead-even twice (t≈248, t≈594, identical heights) and
wiped out BOTH seats instead of one climbing above and banking the manual's
2000. Reproduced in plain Node before touching anything.

- **The fix (the issue's shape, `planner.js`):** `nearestFoe` folds the
  rival's alive mount into the scan when `players.length === 2` (rule 3
  dodges a level rival; rule 5's joust-from-above can target it),
  `bestCourse`'s near-gate counts the seat, and `simCourse` prices the pair
  pass's `unseat` event (+150, the joustwin credit). 1P untouched — every
  addition is two-player-gated; the 1P determinism pins pass unchanged.
- **Proof:** same 1100-tick window before → after: 2 dead-even collisions,
  0 unseats → seat 1 banks the 2000 at t≈474, seat 0 returns the favour at
  t≈736. The `joust-2p` golden trace re-recorded with a shape assertion
  (`unseats ≥ 1` + wave-2 banner); `goldentracecheck` 89/89 byte-equal.
  Browser: 2P WATCH smoke — both seats mounted, the world advances under the
  autopilot, zero page errors (5/5).
- **Mutant-proof catch (in this ship):** the first `--mutate` run let the
  blind-scan mutant survive — the near-gate + unseat pricing alone still
  let ONE seat stumble into a won clash. Measured the separation (fixed:
  unseats=2, first at t=474; blinded: unseats=1, first at t=608) and
  tightened the e2e leg to demand BOTH seats win — the count is the
  mutant's grave. Re-run: both #11035 mutants die.
- **Residual (found, filed, not this ship):** one dead-even meeting remains
  (t=255, at the ceiling) — a symmetric rule-5 mirror trap (both seats aim
  "32 px above the rival", both pin the ceiling, converge at ~4.6 px/tick;
  the 44 px threat window wakes ~4 ticks too late; the look-ahead's clone
  flies the rival passively). Filed as #11041 (`bug`) with probe evidence
  and three design options; `joustcheck` bounds it (≤2 wipeout deaths);
  logged in the README's honest gaps.
- **Pre-existing survivor (not this ship, filed #11052):** the #4206
  aim-clamp mutant survives on origin/main too (proven: fresh worktree,
  mutant planted, 157/157 pass) — masked by the eight-Joust-commit burst
  since the last green nightly (b6ed88e). The next nightly goes red on it;
  the issue carries the bisect window and the missing unit-pin design
  space. Unrelated to this diff (2P-gated; survivor proven without it).
- **Housekeeping:** #11035 labels building → shipped, closed on merge. Filed
  #11056 (`QA — JOUST: polish pass`, feedback + lane:qa): the stale #10913
  README bullet (mercy-50 shipped in a083cdc but the gap bullet stayed),
  the shipped-but-open #10910/#10912, the ledger deviations, and the ART.md
  sweep.

## What's playable now

- https://jalfern.com/retrogames/joust — start a 2P game (press `2`), press
  `Y`: the two prover seats climb, clash and unseat each other instead of
  meeting dead-even. Prod-verified: the re-recorded joust-2p trace asset
  serves build `18cc0cb`, this ship's stamp (the previous prod stamp was
  `22c9f07`).

## Gates

- `lint:joust` 0 errors (3 pre-existing warnings) · `joustcheck` **161/161**
  (four new legs + two new mutants, both die) · `goldentracecheck` **89/89** ·
  `lint:mario`/`lint:fps`/`lint:ai` OK · `npm run build` ok · CI `static` green.

## Next queued

- #11041 (JOUST ceiling mirror trap) — the natural next JOUST item; the
  design space is in the issue (asymmetric altitude negotiation / honest
  inner-rival reflex / speed-scaled threat window).
- #11056 (JOUST polish pass) — the QA lane's next job.
- #11052 (aim-clamp mutant survivor) — harness debt; the next nightly goes
  red on it, ownership per the freeze rule.
- Other lanes' open `building` issues at wrap (per lane c's report):
  #11050 TEN-DEEP doors+keys, #11045 SSX scout r26; SPY HUNTER gap 2 (the
  phone HEAT bar, unowned — rung 6 files it at pick).
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane.

## Open questions

- None filed this session. Folded at wrap: lane c's parked report (statepark
  read — no open questions there either).
- Pre-existing waiting-jon items on the board, none authored here: #8624,
  #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980 (stale slot-e R-TYPE wrap), #10909 (stale slot-e comet tier wrap),
#10989, #10795, #8429, #8272, #9730, #9640, #7790 (plus other lanes' current
heads at wrap).

DEPTH: lane=e work=#11035 peak=216812 compactions=1
