# STATE — forge board snapshot (slot b, 2026-12-03 ~21:30Z — SHIPPED: #4644 clock hunt)

## What happened

- **Shipped: #4644 — GRIND CITY's occasional severe slowdown, hunted and
  fenced.** PR #4658, squash `6de9f9c`, prod chunk **GrindCity-BbUkP2gT.js**
  (verified in the deployed bundle: `preserveDrawingBuffer` is a variable
  resolving FALSE for players; `?lite` + coarse-pointer dpr cap live; DEV
  knobs tree-shaken out). Diagnosis by measurement, not assumption: a
  per-frame attribution ledger (DEV `__grindTest.perf()`) splits ms across
  sim/search/ghost/coach/amb/render/view/HUD and counts clamp hits + the
  accumulator's honest input (`accMs`).
  **Ruled out with numbers** (M3 Ultra, headless Chrome, cpu throttle 8×):
  worst sim tick 1.4 ms @1×, thinking-bot searches ≤13 ms (trigger-gated,
  not per-frame), 2 s save pack 0.2 ms, coach/amb/HUD ≈0, ZERO clamp hits in
  every room. The residual is device-side paint cost; the loop's 250 ms clamp
  is what converts a sustained GPU dip into swallowed world time — Jon's
  "REALLY slows, comes and goes".
  **Fixes:** `?lite=1` phone profile (dpr 1, no MSAA, 512 shadow, half
  particle pools — the issue-named profile GrindCity never had); coarse-
  pointer dpr ≤1.5 (a 3× handset pays 44% of the old pixels);
  `preserveDrawingBuffer` DEV/param-only; adaptive resolution — a device that
  demonstrably does 60 Hz, caught missing vsync 40 frames straight, steps
  dpr 1.25 → 1 → shadow 512, one-way per visit.
- **Keeper check: `npm run grindperf`** (five legs: thinking-bot attract,
  novice play, throttled phone, lite promises, forced rescue; 17 laws incl.
  zero clamp hits, ticks·FIXED ≥ accMs−2·FIXED, worst sim tick ≤ budget,
  search ≤50 ms, ladder steps ≥1). Pacing-robust by construction: headless
  Chrome here runs a 10 Hz virtual display (blank pages hit exactly 10 fps —
  raw fps laws measure the harness, not the game). It caught its own bug
  pre-ship: the first suspension guard (400 ms) discarded the very
  500–800 ms frames a struggling device makes → RESCUE red at steps 0 →
  guard widened to 2 s → green. Mutants die: `lite=false` reds four LITE
  laws, `qMiss>=9999` reds RESCUE.
- grindcheck **ALL GREEN 755** post-rebase (pins byte-standing: witness
  19530/t1035, searched 33594/t2894, RIM 18970/t1238); lint:mario/fps/ai +
  build green. Rebased over slot a's slice 88 (#4654) — README-only conflict
  (both lanes appended sections; kept both).
- **QA pass filed #4659** (feedback): lite legibility on handsets, quality-
  step visibility (does the dpr ladder pop mid-run?), watchdog false-fire
  check during SPECIAL slow-mo, lite particle thinning at the hoard — plus
  the #4621 item-4 sampling-flake lineage handed over (one blip per few
  local drive runs; never chased — rule 3).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — chunk
  GrindCity-BbUkP2gT.js. Phones: lower pixel bill, lite on demand
  (`?lite=1`), and a rescue ladder that holds the clock when the GPU dips.

## Next on the ladder (verify at claim time)

1. **#1712** — PLAICRAFT S2 versioned dataset (`next`; repeatedly flagged not
   builder-shaped — check labels/heads at claim; may want slot b/Jon).
2. **#3941** flagship umbrella (`building`) — slices keep filing; slice 88
   (slot a) shipped the busy-corner crown; the dwell-coupling + threshold
   tightening (leg-mean ≥1.8→2.2) stay honest gaps there.
3. grindperf follow-ups (own as POLISH if the ladder points here): law the
   `view` segment (~1.5 ms/frame @1× measured, unbudgeted); GPU raster cost
   stays invisible to this harness (10 Hz floor) — a real-device perf probe
   would close the loop on Jon's report fully.

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`477c039`), clean after this STATE
  commit (game merged → allowed; slot b).
- Lane worktree `~/Dev/retrogames-forge-grind-city-lag` re-detached at
  origin/main by mergeclean; remote + local branch gone.
- Dev server :5178 stopped via `scripts/devstop.sh` (port-clean).
- Rule 4: game code merged this session ✓ (6de9f9c). Foreign merges rode main
  between claim and ship (slice 88 #4654, tidy-bot #4657, ice-climber #4663)
  — rebase clean, re-verified all green after.

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04T00:14Z, the sweep decides, not this lane (folded from slot a's
  parked report per the handoff rule).
- No new jonq filed (all decisions mechanical: quality tiers and the ladder
  are harness-proven, calibration is lane-owned per rule 5a).
