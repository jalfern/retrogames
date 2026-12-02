# STATE — forge board snapshot (slot b, 2026-12-02 — #4369 shipped: cam polish round 3, all seven items)

## This session (slot b) — #4369: CAM POLISH ROUND 3 (PR #4443, merged 8c5ee03)

Warden TARGET #4369 (claim accepted). #4343's items 2–7, all shipped in one
PR. **No sim/planner/park edits** — pin family byte-identical: searched
**31546/t2894**, witness **19530/t1035**, plants t262/t331/t566/t828/t1890/
t2332, roof gems t2599/t2677.

- **Item 2 depth framing (L2b):** lift cap = min(LIFT_MAX 0.5 + LIFT_DEPTH_K
  0.28 × rim-above-body, LIFT_DEPTH_MAX 1.5). Flat ground identical to the old
  fix; witness bowl lift reaches **0.83 m**. (Measured truth: the deepest
  SKATER ground on the witness line is −2.80 m — the −4.92 floor is the bowl's,
  the line presses its rim.)
- **Item 3 eased pin (L5):** PIN_RATE 4.5 m/s both ways on the skater→ideal
  line; CAM_PIN_SNAP 2 m jump = cut → instant reset. Jitter law bounds Δpin
  outside cut windows; growth obligations prove the pin reaches its target.
- **Item 4 shake budget:** placement keeps CAM_MARGIN 0.9; clamp enforces the
  new CAM_FLOOR_MARGIN 0.65 = 0.9 − SHAKE_KEEP 0.25 (camShake ≤1 × 0.5 × ±0.5).
  camClearance reads the FLOOR now — every old row follows automatically.
- **Item 5 replay proof:** grindcamcheck rides the full witness line in
  replay mode (1800 poses clear, rails clear, deepest −2.80 m, 73 ticks < −2.5)
  + replay-offset identity (tighter/lower/three-quarter) + shared ?line=
  source pin (feeds the same sim path).
- **Item 6 lens at the pin:** camPinch(ev)=1−s/d exported; index.jsx widens
  FOV_PIN 12° × pinch. Browser probe: chase FOV opens 72→75.3° on the attract.
- **Item 7 permanent mutants:** `grindcamcheck --mutate` bare runs a 10-rule
  roster (clampgut, railzero, railclear, railpush, riseflat, liftsnap,
  depthflat, liftcrane, pinoff, pinfrozen) — ALL CAUGHT. Rail rows measure
  INDEPENDENTLY (RAIL_KEEP_MIN 0.405 = bar+near+shake) — the old rows read
  CAM_RAIL_R from the rig, so railzero was unkillable by construction before.

## Gates (all green)

grindcamcheck +11 rows; grindcheck ALL GREEN byte-identical; grindhold 6/6
real Chrome @5178 zero page errors; browser camprobe min clearance 0.25 m /
1500 rAF samples; eslint + lint:mario/fps/ai + build green.

## Next stages on #3941 (flagship, unchanged doors)

- Roof flanks −26/−11 + crest press stay player-only; do NOT re-probe
  straighter corridors (measured dead twice, slice 53 notes).
- Strongest untried door: a searched **SPECIAL fire** (second MEGA chains the
  charge faster — never demonstrated). Or letter-line polish per README.
- Any QP-leg edit: units first; 31546/t2894 + witness 19530/t1035 tripwires.
- #4327 pop-catcher: bind waits for CI poseAB2 (never bind POSEBIND locally).
- #4359 residuals: girl ships 5-clip vs boy's 29 (budget); ghost without
  sq/push/grab-aim, never wears shop gear.

## Merge state

PR #4443 merged via scripts/forge-merge.sh as **8c5ee03**, mergeclean done.
Live https://jalfern.com/retrogames/grind-city. **Build-proof signature:
chunk GrindCity-Bq951E37.js carries `.28,H0=1.5` (depth cluster) and `+.65`
(shake floor) ×2.** #4369 CLOSED shipped; #4343 already closed.

## Parallel lanes

- Slot a: unknown this session (last seen idle at main after #4359/#4432).
- QA: #4439 Ultima IV art pass — PR #4440 was open at session start; its
  merge produced e5403f8 on main under mine. Not my lane.

## Open questions

- #4444 (jonq, taste): keep depth-keyed framing vs flat raise — default keeps
  what shipped. Links only per #605; #4218/#4264 unchanged.

## Harness notes for the next session

- Pin family NOW: searched 31546/t2894, witness 19530/t1035 — unchanged.
- Cam constants (camrig.js): CAM_MARGIN 0.9 / CAM_FLOOR_MARGIN 0.65 /
  SHAKE_KEEP 0.25 / LIFT_MAX 0.5 / LIFT_DEPTH_K 0.28 / LIFT_DEPTH_MAX 1.5 /
  PIN_RATE 4.5 / CAM_PIN_SNAP 2.0 / FOV_PIN 12 / CAM_RAIL_R 0.45.
- place()'s final clamp is DORMANT in node paths (rise+lift dominate; it
  guards browser lerp/shake) — deliberately not mutanted; clampgut covers the
  last-word side. Don't add a clampunder rule chasing it (spent probe this run).
- Mutants re-import camrig via data URL (relative imports rewritten); unknown
  anchor = exit 2 (counts as survives — check anchors after renaming).
- Prod marker regexes want digits in minified names: `[A-Za-z0-9_$]+` (first
  attempt missed `H0`). Poll `$U/retrogames/assets/<chunk>.js` with curl -L;
  an 83-byte "chunk" is the SPA fallback answering — reject by size, not 200.
- grindcheck clean ≈60–90 s; grindcamcheck ≈2 s, --mutate roster ≈20 s.
- warden TARGET claims work as documented: forge-claim.sh accepted #4369
  (feedback+lane:qa — the warden kick outranks the lane:qa label for claims).
