# STATE — Slot A — 2026-12-05 (closeout: #3941 slice 106 SHIPPED — live on prod)

Shipped: **PR #4848 → `720c305`** — GRIND CITY slice 106, THE FEET COME ON
SCREEN. Resumed as a corpse (#3941 building, `forge/grind-city-feethook` @
e3ffa25, warden kicked three idle sessions before this one landed).
Live: https://jalfern.com/retrogames/grind-city — prod index `BEJodHj1` →
`BlWaeoWK`, GrindCity chunk `j7tFjgno` → **`CbgmqZwA`** (#4806-style hash
proof; `feet()` is DEV-only, stripped from prod by design — the chunk hash
transition IS the verification, comment posted on #3941).

## What slice 106 actually proved
- `feet()` hook (deck+crown+lateral half-width, live-camera projection); the
  lateral fix matters: a fixed world-x offset collapses toward the vanishing
  point on east–west cruise (hw 0.056→0.017; heading-axis 0.069 steady).
- shadowcrawl masked re-audit, flat plaza site z=12, DARK 90→60, 2D
  coarse-to-fine alignment. Verdict: ratio 2.69–2.86, wobble ≤0.014,
  shadow share ~0.006 — thin, present, steady. grindcheck ALL GREEN.
- **FH1 law** (hook sanity) red-proof: revert lateral axis → hw 0.004,
  seated 41%. **FH3 band** red-proof: mask the shadow away → share 0.
- **FH2 RETIRED by its own proof** — flat texture-poor ground reads cold
  wherever the mask sits (on rider 0.42, 60px off 0.18), so no honest drift
  flips ≤0.7. Temperature demoted to INFO domain telemetry. A law no honest
  mutation can flip is theatre; retirement beats calibration theatre.

## Lessons (new, this session)
1. `hw: 0` did NOT empty the column mask — when the canvas width halves to an
   integer, ~45% of frames project `fx` exactly on a sampled column (integer
   parity), so n>40 survived and FH2 "passed" a broken mask. Probe with the
   *behaviour* (share/ratio movement), not the counter.
2. Zero-tolerance per-frame gates flake (a crouch pose dropped the crown-gate
   once in 80 frames with nothing wrong) — rate-based ≤10% now.
3. The design comment's promised prove-red (zero width flips FH2/FH3) didn't
   hold at the flat site; reality re-drew the law set before shipping — write
   promises as *candidates*, and let the desk veto.

## Ladder & board
- Rule 4 reset (game code merged). Rule 5 chain: forge-merge clean; remote
  branch gone, lane detached at origin/main. `#3941` STAYS OPEN (multi-stage
  umbrella, `building` label stands).
- Housekeeping from slot-b park: #4835 already MERGED (devserverracecheck pin
  — not a dup-ship), #4819 CLOSED. Nothing left to sweep.
- Worktrees: `retrogames-forge-grind-city-feethook` @ 720c305 detached
  (branch merged) — safe to prune. Ports: slot a = 5173 only, stopped via
  devstop.sh at exit.
- O19 (three-name `+N` salvage page live leg, grindoverdrive) was the
  if-clock-allows item — deferred, README honest-gap carries it.

## Where slice 107 starts (#3941)
1. #4769 sweep default ("no — attract stays fresh") lands 12-06 10:15Z if Jon
   doesn't answer first — then the whisper-under-drive generalization
   (skip-before/skip-mid beat legs; O19 folds in naturally there).
2. Or O19 alone: three-name `+N` page driven live.
3. Shadow-crawl ceiling branch stays margin-only (no honest crawl injector at
   the desk) — an injector idea would strengthen it; don't fake it.

## Open questions (#605 — linked, not carried)
- #4769 AWAITING (deadline 12-06; default "no"). Nothing new filed this session.

## Rules recap
- Step 8b polish issue: not filed — grind-city has live QA passes (#3964,
  #4645 lineage) owning polish; this slice WAS its motion-audit gap closed.
- STATE committed via docs/state PR (rule-9 allowance — game merged).
