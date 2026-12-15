# STATE — lane c (M5 Studio 1, forge-c), 2026-12-15 session

Forge session — GRIND CITY momentum slice (#7800 item 1) shipped and merged.

## Shipped this session

**GRIND CITY — the momentum slice (#7800 item 1)** (PR #7857, merged
`0548169`; issue stays open — multi-stage, items 2-3 are squad gaps with the
replan due 2026-12-16T00:32Z). Jon: "Needs to go faster. More momentum."

- sim.js economy: PUSH_GAIN 1.0→1.3 (push now OUTPAYS the pump's 1.15 — the
  ask, literally), PUSH_CAP 6.5→8.0, ROLL 0.0225→0.015 (plazas keep the
  carry), RAIL_TOLL 0.92→0.94 (rails keep more; steel order
  0.88<0.94<0.95<0.97<1 strict), PUMP_GAIN 1.0→1.15. MAXV KEPT at 11.5 —
  the 12.5 raise was measured and deferred (it breaks the v2/v5 TIP-lease
  arms by <1 m; seed 7 swaps letters A and T on the shared WP table). Its
  own slice.
- Proof: push 1 s gain 1.0→1.29 seed-invariant; time to reach 6.5 m/s
  4.80 s→3.52 s; line peaks up (witness 11.16→11.24, searched 10.08→10.27);
  the searched line wins SOONER and HIGHER 32560/t2913→36530/t2672 (−241
  ticks, +3970); all 12 attract loops win clean on all seeds, zero bails.
  Not FOV/blur — pure speed economy; the skater covers ground faster.
- planner.js B5p: the manual gate is strict — only v2/v11 (`cool === 0`) and
  v5's SPOT sentence manual; the accidental manuals v0/v1/v4/v6/v7 were
  performing are gone. Card laws re-ground: the RAIL loop lights five words
  (never MANUAL), the SPOT loop lands MANUAL+SPOT, the seven-word card still
  closes across the loops.
- park.js: SADDLE_YAWS/ARCS re-frozen to six-digit measured values — the
  tour dwell median moved 0.827→0.804 and every tour-law derived pin with it.
- grindcheck: the full re-ground bill — trio driven+honesty (v8 20956/t1448,
  v9 20956/t1449, v10 19430/t1100), #5164 witnesses swapped onto the measured
  v0/v10, slices 15/24/51/53/60-62/78/80/127/130-139/152 + banner + the nine
  late fails re-grounded with measured values (92 anchor 0.047174…, 92(4)
  TIP-lease knife-bell straddle, 95 knife 8 swing 0.0156, 96(5)/97 the 1-ulp
  noise floor 1.1e-16, 141 fresh−stale span 0.24 > 0.2).
- Follow-up **#7850** filed (`squad:grind-city` + `building`): re-time the
  SPIN/MEGA/BIG slam loops — the trio re-ground pins the measured re-timed
  state; #7850 owns the full re-timing.

Gates: grindcheck 1399 PASS ALL GREEN · grindcamcheck ALL GREEN ·
watchphonecheck 508/508 · build ✓ · prod verified (Vercel `0548169` success;
the deployed GrindCity chunk carries the re-frozen saddle values;
https://jalfern.com/retrogames/grindcity answers 200).

DEPTH: lane=c work=#7800 peak=217171 compactions=4

## Machine state

- Main checkout `~/Dev/retrogames`: detached at `origin/main` (`0548169`),
  clean. Lane e's dirty STATE.md report was already parked
  (`/tmp/forge/STATE.e.parked.md`, byte-identical) — reverted per LANES
  step 1 before the refresh.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-gc-momentum`: detached at
  `origin/main`; branch `forge/gc-momentum` deleted local+remote (the
  forge-merge cleanup). The STATE wrap rode its own PR from this worktree.
- No dev server started (grindcheck is pure Node; port 5181 never bound).
- Probe at `/tmp/forge/gc-momentum/probe7.mjs` (lives in /tmp, never in the
  worktree); logs: check5.log (ALL GREEN), merge.log, prod verification
  artifacts (prod.html, prod-index.js, prod-gc.js).

## Open items

- #7800 stays open (multi-stage): items 2-3 are squad gaps, replan due
  2026-12-16T00:32Z. #7850 owns the slam-loop re-timing.
- MAXV 12.5 raise: measured, deferred — it breaks the v2/v5 TIP-lease arms;
  its own slice, next queue candidate for this game.
- Carry-forward from lane e: #7836 (waiting-jon) owns draft PR #7837 —
  untouched.

## Open questions

None filed this session (no `waiting-jon` issues).

## Next for lane c

Ladder as usual: red-main owner first, then player `feedback` bugs, then the
queue. GRIND CITY candidates: #7850's slam-loop re-timing; the MAXV raise if
Jon wants the ceiling itself moved (the measured breakage is documented in
PR #7857's body).
