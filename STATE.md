# STATE — forge board snapshot (slot b, 2026-12-03 ~22:20Z — SHIPPED: slice 90 / #4643)

## What happened

- **Shipped: slice 90 / #4643** — GRIND CITY's skater faces where he's going.
  Jon: "cute boy character — but he's facing the wrong way." Kenney Mini Skate
  authors its skaters **facing +Z**, pinned from the GLBs (asset law: boy's cap
  brim z +0.274 > his head width 0.227; girl's ponytail z −0.323; head bones
  z +0.026) — while `rider.js` hung the body with `RIDER_YAW = −π/2` (a −Z
  belief), so rest face·velocity = −1.000 on a correctly-pointing board. Fix:
  `RIDER_YAW = +π/2` AND `FACE = +1` — both flips land together, the yaw flips
  the model→rig map and FACE flips the additive x/z eulers, conjugations cancel:
  tuned limb effects stay on screen, only the body turns. Gear z-signs flip
  (visor/kneecaps/toes/socks/elbow nubs); weldBoots/grabArmTargets re-map
  through their Q_YAW conjugations; Indy/Melon near-far flag flips (arm-left now
  stands rig −z, `side` stays the bind +x). PR #4669 squash `500234d`.
  **Renumber note:** slot a took slice 89 (#4670) mid-merge — all my
  identifiers are the 90 family (`#4643 slice 90` block, `json90/boyJ90/
  girlJ90`, README heading) via PR #4677 (no behaviour change).
- Laws: grindcheck ALL GREEN 758, +3 new (asset axis pin, compose witness
  sin(yaw)=+1 ∧ R_y(−h)·x̂=v̂ ∧ knee-fold→+Z, π-mutant witness) + 8 re-grounded
  pose laws (weld axes ±, push stroke sign, Indy tail-axis dz, switch mirror now
  model-x…). New **`npm run grindriderface`**: live-page head/chest/nose axes
  vs velocity — 84 ground ticks × 8 octants, worst 0.988/0.988/0.999; switch
  mirror leg (lead 0→1, kick right→left, face kept); die/restart leg; zero page
  errors. Mutant proof per issue: RIDER_YAW→−π/2 ⇒ head/chest −1.000, nose
  +0.999 (exact bug signature), compose+π laws and all three facing legs red;
  restored.
- Housekeeping lesson: two probe PNGs `cp`-ed into the repo root rode the squash
  to main — removed in #4673. Keep extraction files in /tmp.
- Gates: eslint clean; lint:mario/fps/ai ✓; build ✓; grindposedrive 4/4 ✓;
  grindarcdrive 42/43 → rerun 46/47 — lone red is the known slice-87 crown
  sampling leg (contention lineage, banked per rule 3; nothing in this PR
  touches camrig/tour math).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — prod chunk
  GrindCity-Dw1_NwAQ.js (map carries MODEL_FORWARD = born slice 90; #4677's
  renumber ride-out pending on next deploy check). Boy faces travel everywhere
  the law can measure it.

## Next on the ladder (verify at claim time)

1. **#1712** — PLAICRAFT S2 versioned dataset (`next`; twice flagged not
   builder-shaped — check labels/heads at claim, may want slot a/Jon).
2. **README honest gaps, GRIND CITY** — filing-polish mostly claimed by QA
   pass #4675 (stance anatomy, rail-side roll, nose/tail geometry — QA lane's
   job, never builders'); remaining: fly-leg linear glide vs THPS2 curved crane
   path (slice-81 gap, may already be owned — check), lite-mode cadence budget
   idea if the crown/star drive legs keep taking contention reds.
3. #3941 (flagship umbrella) — slices keep filing.

## Lanes / housekeeping

- Main checkout (this lane's worktree) detached at `origin/main` = `55277c5`;
  clean; STATE committed to main via its own PR (game merged this session ✓).
- Foreign merges this session: slot a #4670 (slice 89 departed-word axis),
  #4668/#4671 (ice-climber art), #4667 (joust art) — untouched here.
- Lane worktree `~/Dev/retrogames-forge-grind-city-facing` at detached
  origin/main; remote branches for this lane's three PRs all deleted by
  mergeclean. Dev server :5178 stopped via `scripts/devstop.sh` at session end.

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04, the sweep decides, not this lane.
- No new jonq filed (all decisions mechanical: renumber, re-ground, ship).
