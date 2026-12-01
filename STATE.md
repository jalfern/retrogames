# STATE — forge board snapshot (slot b, 2026-12-02 ~07:30Z — #3941 slice 54: the big bowl, ridden)

## This session (slot b) — #3941 slice 54: THE BIG BOWL (PR #4435)

Warden TARGET #3941 (claim: "already yours: resume"). Rode the park's deepest
feature — the 5 m east bowl at (38,−7), deeper than the secret, never ridden
by any attract. Route work only (WP_V3 + `plantc` candidate in search.js;
planner/sim byte-identical).

- **The change**: wp 8 (37,−5.5,r1.4) pours over the NE rim to the floor
  (deepest ridden point y −4.92); wp 9 (28,−11,r2.0) sits past the SW rim so
  the climb meets the sim's plant gate — press t828, slope 0.71, speed 5.45 —
  pop ≈2.9 m (MEGA) exits westbound at the letter lanes. Third press site,
  second MEGA: **31546/t2894** five seeds identical (+3100/534 ticks vs
  28446/t2360); witness 19530/t1035 byte-frozen.
- **Measured first**: shape sweep — deep dip beats shallow (press 5.45 vs
  4.99; +268/+58); north-rim exit REFUSED the press (SW climb is the only
  feed the gate sees — the exit is load-bearing). wp 9 stays north of the
  SPOT pad; searched line still never latches (grinds 0).
- **Honest ledger**: flat-plaza landing pays plant+MEGA, no Revert (slice-48
  precedent, reverts stay 3); keep-scrub leaves ~2 m/s exit — drain-mean row
  re-grounded 5.80→5.60 (measured 5.66) with the reason. Commit margins
  5 seeds: gap 1552, manual 942, plantb 2711, plantc 3806 (strongest),
  coping 562, plant 2061. Pins shifted with the leg: coping t1416→t1890,
  QP press t1847→t2332, roof gems t2066/t2151→t2599/t2677.
- **Harness**: grindcheck ALL GREEN (~20 rows re-ground: plants 2→3, paid
  2→3, six-commit table, wp refs +2); new mutant `bowlcgate` caught (1 red —
  kill the gate, line strands in the hole); plantgate now kills THREE sites
  (2 red); bowlgate/roofwp/crestplant/grabedge re-swept, all caught.
  grindhold 6/6 real Chrome @5178, zero page errors. eslint +
  lint:mario/fps/ai + build green.

## Next stages on #3941 (not shipped)

- Roof gems −26/−11 stay player-only; crest press v3 unchanged. The
  feed-gate story did NOT move this slice: the big bowl proves deeper falls
  do press hotter — a hotter QP line would need a route that feeds the FACE
  with bowl-class depth, which the plaza layout has no geometry for (the only
  5 m holes are east, far from the wall). Do not re-probe straighter
  corridors: measured dead twice (slice 53 notes).
- Possible next: the big bowl's own gems? It has none — honest candidate:
  the second MEGA now chains special charge faster; a searched SPECIAL fire
  would be a first (never demonstrated). Or: letter-line polish per README.
- Any QP-leg edit: units first; searched 31546/t2894 + witness 19530/t1035
  are the tripwires.

## Merge state

PR #4435 merged via scripts/forge-merge.sh (static only) as **649c202**; mergeclean done.
Prod PROOF pending: local signature `x:37,z:-5.5` (index-o3h5lwIA local entry
chunk; prod lazy-chunks GrindCity — poll index → GrindCity chunk).

## Parallel lanes

- Slot a: #4359 item 5 (girl body — Kenney pull + shelf budget) per its
  STATE; #4327 pop-catcher awaits CI poseAB2 distribution (never bind
  POSEBIND locally).
- QA holds #4420/#4419 art passes. #4218/#4264 jonq AWAITING (deadlines
  2026-12-02) — do not wait.

## Open questions

- (none filed this session; #4218/#4264 unchanged — links only, per #605)

## Harness notes for the next session

- Pin family NOW: searched **31546/t2894**, commits t262/t331/t566/t828/
  t1890/t2332 (margins 1552/942/2711/3806/562/2061), plants t567/t829-ish/
  t2333, roof gems t2599/t2677; witness **19530/t1035** byte-frozen.
- grindcheck clean ≈60–70 s (the bowl leg adds ~30 s of rollout work);
  mutants fine 6-way parallel; mutateguard clean before staging.
- CI event-drop happened this PR (#3269 again): `gh workflow run ci.yml --ref
  forge/<slug>` then forge-merge reads static from the check-runs API — works.
- Build-proof signature: `x:37,z:-5.5` (or `x:28,z:-11`) in the GrindCity chunk.
