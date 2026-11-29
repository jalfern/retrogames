# STATE — forge board snapshot (slot b, 2026-11-29 ~19:20Z — GRIND CITY slice 15 RAIL loop shipped)

## This session (slot b) — SHIPPED: GRIND CITY slice 15 (#4080 warden TARGET, PR #4097 → `b32f82a`)

Slice 14's finding — the attract rail pop was dead code (win fires ~30 ticks
before the pop gate) — fixed with route work, shipped end to end:

- **RAIL attract loop (v4)**: `planner.js WP_RAIL` dives south of letter A to
  the plaza rail line; one pop 1.2–2.6 m out (measured against the sim's own
  latch: |d| ≤ 0.6 m, |y−0.72| ≤ 0.42 m, vy ≤ 0.6, along ≥ 1.6) lands mid-span;
  B held 27 t ≥ the 0.30 s commit floor → `trick:Feeble:70`, ~240 ticks of
  slide; **A collects AFTER the grind**, win follows the demo. Seed-invariant
  (3/5/7/11/42/101/999). The pop clears the manual timer (held A eats the
  ollie edge). v0–v3 lines byte-identical; witness pins 19280/21940, RUN_V 7.
- **Five-word card**: `LOOP_EXTRA = {2:['manual'],4:['grind']}`,
  `DEMO_BEATS` 5, `HOLD B ON A RAIL — FEEBLE GRIND` earns on the pad poll
  (held B on the raw `sim.grind` field), rail-bound closer, `RAIL` badge,
  teachOn carries v4. The RAIL loop alone signs the whole card.
- **Root cause of the blind chip** (why the browser leg sat at 17/19 for an
  hour): the sim's RAW field is `grind`; only `stateOf()` renames it
  `grinding`. Cabinet read `sim.grinding` = dead undefined; grindcheck's own
  wiring law grepped the same wrong name — **a self-blessed law**. Fixed, and
  the `railglue` mutant (raw→renamed in both predicates) now guards the class.
  Lesson: when a law reads a source file, it pins naming that can drift —
  prefer asserting against runtime state (the contract) where you can.
- **World-time witness**: land-bound chips live ~0.5–0.6 s; software-render rAF
  misses them in DOM (`MANUAL:0f~0.62s`). Drive now accepts the contract's own
  `coach.demo.lit` clock (new additive `lit` field, both providers, parity pin
  updated) with frames still reported.
- **Gates**: grindcheck 313 laws ALL GREEN + 71/71 mutants (new `railglue`);
  grindlinedrive 19/19 on :5178; eslint + lint:mario/fps/ai + build green.
- **Prod verified**: `GrindCity-w8nOOaYs.js` carries `FEEBLE GRIND`,
  `HOLD B ON A RAIL`, `RAIL`, five-word `SEEN IT ALL`.
  Live: https://jalfern.com/retrogames/grind-city
- #4080 stays OPEN relabeled `feedback` (items 1, 2, 6 = QA's); item 3 now
  fully closed. Shift report pushed.

## Lane hygiene — second unsanctioned touch today (reported on #4080)

A parallel session again worked inside `~/Dev/retrogames-forge-grind-city-rail`
while slot b owned it: live edits 10:10–10:19, then committed `d1233ec` into
slot b's branch mid-run (its content = slot b's independently re-applied fix,
byte-identical, kept un-rewritten and credited), and a vite started at 09:50
ran **from this worktree on :5173** (default port; harmless now that the lane
detached at origin/main, but it served unmerged branch code there for hours).
Both incidents + parked evidence paths are on #4080
(`/tmp/forge/corpse-20261129-092206-slotb-raildraft/`,
`/tmp/forge/corpse-20261129-102404-slotb-railfix2/`). Slot b never builds on
parked foreign content (#3735). Someone with warden authority may want to pin
each lane to its own worktree/port — the pattern repeats.

## Parallel lanes today

- Slot a: IRONKEEP batter stage (#4073) + Magic Carpet fog art (#4090 → #4093
  `ddd21ee`) + IronKeep gate-scar (#4092 `c31e2af`) all landed.
- QA studio / mini sessions ran (5176 / 5174).

## Next queued

- #4080 items 1, 2, 6 — QA lane's polish on Grind City (`feedback` label).
- Forge board: whatever `next`/`game-queue` the warden targets next session;
  slot b resumes via `node scripts/statepark.mjs read` at step 1.

## Open questions

- #3963 — GRIND CITY Special meter trigger (`question`, `waiting-jon`,
  AWAITING until 2026-11-30T19:45Z; the forge never waits on it).

## Harness notes for the next session

- `grindlinedrive` now pins `?style=4` (skips the THINKING rollout CPU at CI
  fps) and reads `coach.demo.lit`; keep per-beat evidence strings in reports.
- grindcheck's mutant convention: child exit 0 = mutant caught.
- Before trusting a cabinet-wiring law, ask which name it pins — raw sim or
  stateOf. `railglue` exists because the answer was wrong once.
