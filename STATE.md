# forge lane c — 2026-12-25 session (18:39 local start, 3h box; M5 Studio 1 / slot c)

**Goal:** #11334 — EXCITEBIKE: the attract autopilot nose-dives into WALL
designs (4 of 7 placements crash `forward`).

**Status at box end: SHIPPED.** PR #11345 merged as `c7e548f` on main
(`scripts/forge-merge.sh`; advisory heist nightly red at merge time — skipped
per rule 5a, owner is M3 Studio 3). Production deploy success; #11334 closed
by the PR, relabeled `shipped`.

## What shipped (`src/games/Excitebike/planner.js`, one file)

The ground horizon was ~56 ticks (~280px): a WALL face 316px ahead sat
OUTSIDE the rollout window, so an immediate tap-hop scored clean and landed
at wx−49 with scrubbed speed, where every arc intersects the face and the
landing pitch law snaps any lean into `crash:forward`. Four planner-side
changes, no sim law touched:

- `wallFaceAhead` scans 8..400px and returns the **gap**. Shipped courses
  carry max 8px-window rise 5.51 (measured full length + seam), so the gate
  never fires on stock dirt — excitecheck byte-pins hold (541/541).
- A face ahead stretches `Hw` past it (`gap/v + 50`, cap 200): the rollout
  sees the slam an immediate hop earns, and the sweep's delayed FLOAT
  takeoff — the one arc that outflies the face — becomes the survivor.
- The sweep learns float takeoffs under the same gate, and the float-now
  candidate exists from 400px out (the @800 shape was a terrain lip pop at
  x≈593 that left the bike airborne with `jumpT=0`, unfixable from the air
  branch).
- The air branch scores a rollout that RUNS THE RACE OUT 2e6, not −1e6:
  near the line every candidate used to tie at −1e6 (win lumped with
  timeout) and the arbitrary first pick endo'd at the lap seam. `score()`
  on the ground already calls a win +999999.

## Verification

- 7 WALL placements (x=600..2600): `crashes:0, stalls:0, end=win` (was 4 of
  7 `crash:forward`).
- `npm run excitecheck` 541/541; eslint clean; lint:mario/fps/ai 0 errors;
  build ✓.
- Real drive, headless Chrome (:5181, `?lite=1`): a saved WALL design seeded
  in the garage flies end-to-end on the attract marquee through the real
  wiring — lap completed, zero crash ticks, zero crash toasts, zero
  pageerrors; mid-flight shot over the crest in session scratch.

## Probes that got it there (scratch `/tmp/forge/scratch/c/20261225-183935/`)

`wallrepro.mjs` (7 placements), `pulse.mjs` (float-launch viability per
launch tick), `approach.mjs` (replay state dump), `sweeptrace.mjs` (exact
sweep rollout), `gatescan.mjs` (gate safety, all six tracks), `bruteforce.mjs`
(@800: no grounded survivor from x=775.8 — the lip pop was the doom),
`rivalcheck.mjs` (rival crash counters), `drivedemo.mjs` (the browser
proof). Face-geometry law worth remembering: ANY arc intersecting the wall
face/crest crashes `forward` (pitch-easing lookahead reads the +2.18 face
slope); only back-slope (wx+28..wx+133) or flat-past landings survive.

## Open fragments

- **Filed #11348 (`bug`):** all five rival riders crash once at WALL x=600
  while the player bike clears every placement — the rival agent lacks the
  wall-aware horizon. Probe-backed (`rivalcheck.mjs`); rung-3 player-visible.
- **Not filed, by design:** the play HUD gauge pod is `opacity-0` outside
  play (index.jsx:1770), so attract heat-climb is invisible to viewers on
  purpose — #5589 BAR 6 gives the attract its own copy band. Not a bug.

## Harness notes

- No new checks added (rule 6). The 400px scan is gate-safe by measurement;
  excitecheck's byte-pins prove it on every shipped course.
- `statewrapcheck` untouched; STATE.md rewritten this session and parked.

## Next lane

- Ladder per `scripts/LANES.md`. #11167 still parked; #11348 is fresh
  player-visible work.
- Folded from lane d's parked report (its open questions: none): unheld
  `squad:grind-city` slices #11330/#11331 remain; #11333 is lane b's
  critic-loop resume — do not touch.
- Do not re-try reverted planner shapes (all-lean-crash calmness tiebreak;
  roll-blind-sweep-candidates-to-touchdown) — see STATE history.