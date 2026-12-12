# STATE — TIDAL RUSH flagship chain (#6168)

> Rewritten 2026-12-12 ~12:25Z by FORGE slot a (3-hour session). Session
> record: the ship comment on #6168, the published shift notes, and the
> lane-a parked report (`statepark`).

## Now

**TIDAL RUSH crest-kick bonus SHIPPED and prod-verified (rung 22, PR #6627 →
main 1b6c3d3).** The storm flip gap — the documented wall at
the storm flip band (#6168) — is closed: water flips now kick off the
surface like air does. `tidalcheck.mjs` 461/461 green; anatomy #2026 repaired
(12/12); no regression on any pin. The chain (#6168) stays open — this rung
delivered the flip win-pin, not the ceiling.

- Shipped law (`src/games/TidalRush/index.jsx` ~2630): the crest-kick is
  water-only, speed-triggered, direction-preserving:
  `c.vy = max(0, surfVy*0.85 + c.speed*0.18) + max(0, c.speed-13)*0.4` —
  same root shape as the air kick, plus the storm knee at K=13 (pinned by
  sweep: the extra storm punch is what keeps every pin alive; B=0.5 or K=12
  lose the flip win-pin).
- Merge record: PR #6627 `1b6c3d3`; prod `https://www.jalfern.com/retrogames/tidal-rush`
  serves `TidalRush-DE9vDqy-.js` — the minified law `Math.max(0,G*.85+t.speed*.18)
  +Math.max(0,t.speed-13)*.4` is live in the chunk; retired hair literal
  `-2.35` absent. (Bare `2.35` hits in the chunk are the legit wave-phase
  and bow constants — witness is the law shape + `-2.35` absence, not a
  bare-number grep.)
- Census anchors: K=13 = storm grounded-speed p75 (14.65), anchored just
  below; B=0.4 = the strongest punch that holds all pins (135.3 at 0.5 < 140).

## Next (in priority order)

1. **Re-check the launch-timing margin before any launch-timing work.** The
   storm launch pin sits at 147.6 — only **7.6 above the ≥140 floor**. A
   future launch rung must measure against that pin first; a regression here
   is silent. (`scripts/probe-tidal-launch-timing.mjs` is the tool.)
2. **Landed storm flips are still rare (0.08 → 0.17/race anatomy; pins
   unchanged).** The bottleneck moved to rival trick-arming (0.4%/tick,
   usually not it) — the rival-AI direction, **#6570**, owns it; don't build
   a rival-collision physics lane on top of it.
3. **Watcher rejoin ring (#3257 twin)** — the next known harness/chain item
   on the shelf.
4. **Relay seat reclaim (INFRA, #3244)** and the **BLOCKED analog-over-wire**
   candidates stay parked until a lane needs them.

## What changed this session

- **Merged:** PR #6627 — the crest-kick bonus (sweep + sim/pins + probes
  committed as 9a51736, README rung-22 section as 189b0ec; squashed to
  main). `scripts/tidalcheck.mjs` **461/461**; `kickoff` mutant red on both
  pins; merge via forge-merge.sh (main-ok green, static passed, squash to
  1b6c3d3).
- **Numbers:** storm flip band **14.9 → 17.4%** (12-seed anatomy) /
  **13.4 → 15.4%** (pin protocol); max launch vy **1.40 → 2.96**; max air
  **1.38 → 1.45 s**; down-throws **0%**; anatomy #2026 repaired (12/12);
  sunny hero 12/12, launches 63.8 → 63.0. Storm launches 166.2 → **147.6**
  (pin protocol; the ≥140 margin thinned to 7.6 — flagged, not fixed).
- **Shipped but still open:** the flip win-pin is closed, the ceiling is
  not — chain #6168 stays open with `building` (the last stage owns it).
- **Probes:** `probe-tidal-flip-sweep.mjs` (new, committed — the K/B census
  tool), `probe-tidal-kickoff-knees.mjs`, `probe-tidal-kickoff-anatomy.mjs`,
  `probe-tidal-kickoff-gates.mjs`, `probe-tidal-kickoff-source.mjs` (one-off
  pre-flight, deleted).
- **Docs:** rung-22 section in `src/games/TidalRush/README.md`; STATE.md
  rewritten (this file); shift notes published; open questions untouched.

## Lessons

- **The pin is the verdict, not the metric maximum.** The best storm flip-air
  (K=12) lost the flip win-pin; a smaller punch that keeps the pin (K=13,
  B=0.4) is the ship. Measure every candidate against the whole pin set
  before choosing — the strongest kick on the metric is not the best game.
- **Sweep first, build second.** The sweep tool (one param × several knees ×
  one new launch knob) settled law shape, K and B in one pass *before* the
  code edits; the implementation then only had to wire the chosen numbers.
- **Anchor the prod witness to the law's shape, not a bare number.** The
  first poller grepped for the retired hair as bare `2.35` and could never
  pass — the chunk also carries legit `2.35`s (wave phase, bow placement).
  The witness that works: the minified law's shape (`*.85+…*.18`,
  `speed-13`, `*.4`) present **and** the *signed* retired literal `-2.35`
  absent. Property names survive minification; locals do not.

## Open questions (links only — answers land in issue threads)

- #6570 — rival-AI direction (lane a; deadline 2026-12-14T08:51Z; default
  closes the rival-AI ladder at Σ69)
- #6586 — lane c's #6167 direction (deadline 2026-12-14T09:29Z; default A
  closes that chain at rung 19)
- #5260 Q1, #1712 Q2, #3244, #2910 — parked, see their threads

*Answers land in issue threads. Don't wait: the lane keeps building.*

---
<!-- statepark: preserve the block above the marker across statepark writes -->
last: 2026-12-12T12:25:00Z lane: a session: forge-slot-a focus: tidal-rush-chain-6168
<!-- statepark: lane a parked -->
