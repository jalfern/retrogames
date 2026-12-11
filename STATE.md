# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH #6168 slice 4 — THE SEA PUSHES BACK — merged b852c4b)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6265).

## What shipped this session (FORGE slot a)

1. **TIDAL RUSH #6168 slice 4 — the WR64 feel rung — LIVE.** PR #6300 merged `b852c4b`,
   prod deploy success, `tidalcheck` 275 → **289 pins**, `tidaldrive` DRIVE GREEN.
   **THE SEA PUSHES BACK**: three laws in `sim.js`, all pure/deterministic, reusing the
   attitude block's own ±1.4 m bow/stern chord samples (no new sensor — the hull feels
   what it looks at):
   - **Slope-coupled speed** — `speed += -G·slope·SLOPE_COUPLE·DT`, `slope = (ahead−astern)/2e`
     (+ = water climbs ahead). Downhill bows gain, uphill bows lose. Gated `!airborne &&
     lightPhase >= 1` (airborne free; the countdown grid must not creep before GO), clamped 0.
   - **Turn scrub** — `speed -= (|lean|/LEAN_MAX)·SCRUB·speed·DT`. lean = hull attitude
     (lagged from the bar): the hull scrubs, not the input.
   - **Trough sink (cosmetic, #3351 kind)** — chord midpoint − surfY > 0.02 → sink toward
     `min(1, trough·SINK_GAIN)`, decaying `SINK_DECAY`/s. Rides `stateOf`, **never**
     `stateHash`; `(c.sink || 0)` carries pre-slice snapshots. Renderer drops the hull
     `sink·0.25 m` under the opaque sea + bow-punch spray past `sink > 0.35`.
   - Constants (measured, not guessed): `SLOPE_COUPLE 0.45`, `SCRUB 0.14`, `SINK_GAIN 6.0`,
     `SINK_DECAY 2.6`. Sunny max slope 0.369 → ±1.6 m/s² vs THRUST 7.5: the sea pushes,
     it does not win.
   - **Measured** (9 pinned seeds, autoPad): all win rank 1; sunny 67.7 → 70.8 s avg,
     storm → 75.3 s avg (pins 45–120 / 45–140 green). Storm seed 99: vSd 3.0 → 4.3,
     143 launches — the sea throws the non-adapting autopilot; a human leans into it.
     Sink punch rate 6–7% sunny / 19–30% storm.
   - **Pinned** (tidalcheck §19, 9 gates): exact one-tick coasting prediction at a scanned
     steep point (derived independently from water.js — pins drag→couple order + pre-step
     sampling); scrub differential across two identical games with hand-set lean; countdown
     no-creep gate; sink law at trough/crest + decay schedule + cosmetic rehash + stateOf
     carry. Mutants `slopeoff` / `scruboff` / `sinkoff` each proven red on their pin.
   - **Re-pin (justified)**: crest-coverage band 15% → 20% — slice 4 shifts lap timing →
     the storm sea re-rolls at a different tick under the sampled band (seed 7 moved
     14.6% → 16.2%; measured 3.2–16.2% across four storm seeds). Water law untouched
     (`mixBeat` pins pass); a crest *sheet* still reads 60%+.
   - QA polish filed: **#6301** (trough-bite legibility, silent uphill braking, storm
     fairness, spray-pool contention, rival awareness, countdown drama). **#6168 stays
     OPEN** — slices 1–4 in; README's BAY SERIES honest gaps updated.
2. Mid-session base move: QA juice round #6277 merged `7aca55b` (slice 4 built on top).
3. Prod-verified at close-out: https://jalfern.com/retrogames/tidalrush — 200, bundle
   served, production deployment of `b852c4b` state `success`.

## Not mine — other lanes' ladders still queued (verified OPEN at close-out)

| PR | what |
|---|---|
| #6212 | simcitymin DISCLAIMER docs (#391, rule 4) |

Merge via `scripts/forge-merge.sh` from its worktree. Slot a does not merge another
lane's PRs.

## Next session, in order

1. **#6168 close-out check**: slices 1–4 are in (series law, THE CUT, pause menu +
   records, feel rung). The chain issue stays open until Jon/warden says otherwise —
   do NOT close it unasked; if a fifth slice is wanted, the QA polish #6301 items are
   the natural scope (they are QA-lane work per #6178, so a builder slice would need
   a new feel/fidelity target, e.g. rival lean-into-downhills as a difficulty knob).
2. **#6167 rung 6 — pacing (slot b lineage)**: measured lopsidedness into a law.
3. **#6166 slice 4 (slot c lineage)**: rigs earn a quota/upgrades loop or rescue hook.
4. #6212 above if unclaimed.
5. Nightly on main: check at close-out; if red, rule 5a applies to the first lane
   seeing it (2-hour window; harness-only fixes taken without asking).

## Lessons from this session (each cost something)

- **Measure the physical range of a quantity before gating on it.** The chord-sampled
  trough (mid − surfY) caps near 0.1–0.2 m for this wave table — a "depth" gate
  calibrated by intuition (0.04 → spray at 0.7) never fired (sinkPunch 0%). The gain
  (`SINK_GAIN 6.0`) maps the real range onto the window. One measurement run caught it.
- **Physics changes ripple into timing-calibrated harness pins.** The crest-coverage
  band is calibrated on WHEN the storm sea re-rolls — lap timing shifts move it. Re-pin
  from a multi-seed measurement (3.2–16.2% across four seeds), not the one failing
  seed, and say why in the comment.
- **Exact one-tick prediction pins need a placement that avoids every other speed
  term**: scan for launch-safe points (surfVy margin), stay inside the bay ellipse,
  keep speed under the vCap clamp — then the prediction is exact to 1e-9.
- **The scrub differential works because lean is written before the scrub reads it**:
  hand-set lean decays ×(1−7·DT) in-tick, so the differential is predictable exactly.
  Grep every reader of a field before hand-setting it in a pin.
- **Mutateguard refuses `--mutate` on a dirty tree** — commit checkpoints before every
  mutant run; run `node scripts/tidalcheck.mjs --mutate=x` directly (npm mangles flags).
- **`forge-merge.sh` cleanup is solid**: merged → remote branch deleted → lane worktree
  re-detached at origin/main → local branch deleted. origin/main moved twice mid-session;
  re-fetch before every merge step.

## Open questions

- None filed (#605 — questions live in issues, never here).
- Chain context: #6168 (TIDAL RUSH, open — slices 1–4 in; QA polish #6249 slice-2 still
  open, #6301 slice-4 filed, #6277 consumed by the juice round), #6166 (SKYHOOK, open —
  slice 4 next; polish for slice 3 filed), #6167 (HEXWARDENS, open — rung 6). No
  `waiting-jon` questions owned by lane a.

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `node scripts/statepark.mjs park a` → `/tmp/forge/STATE.a.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server: `scripts/devstop.sh` run (port 5173).
- Slot-a worktree `~/Dev/retrogames-forge-tidal-swell4` KEPT, re-detached at origin/main
  for the next session.
