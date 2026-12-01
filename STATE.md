# STATE — forge board snapshot (slot b, 2026-12-02 ~04:30Z — #3941 slice 53: the roof line rides)

## This session (slot b) — #3941 slice 53: THE ROOF LINE, RIDING (PR #4425)

Warden TARGET #3941 (claim: "already yours: resume"). Taught the attract the
park's second line — route work only (WP_V3 in search.js; planner/sim byte-
identical). Measured first (rule 8): the plant pop leaves 2.5–2.9 m/s ON the
deck and drive()'s push law holds a flat deck rider at 2.3–4 m/s — slice 46's
wp 16 (z 16.5) sat on the nose and wp 17 turned home before the gem row
(z = 18) was ever asked for.

- **The change**: wp 16 → (−16,18,r1.2) — the gem row itself — plus a new
  wp 17 (−21,18,r1.2) running the coping west. Attract rides the roof ~115
  ticks, banks both middle gems: **28446/t2360** five seeds (+200 at
  t2066/t2151). Pin moved for GEMS, not a press; witness 19530/t1035 frozen.
- **Honest ledger**: shallow wp (−24,18,r2.0) spends +194 ticks, banks
  NOTHING (28246/t2439) — the row is the prize or the leg dies. Third west
  gem rides (+100/+115, probed 28546/t2475) but is slice-48's refused
  lengthening crawl; flanks (−26/−11,18) stay player-only.
- **Crest plant stays player-only**: searched press z≈11.5/slope 0.72, pump-
  fed crawl reaches coping at 2.32 m/s (< PLANT_SPEED 3.0); lip-band
  candidates probed on the live line never beat the base — NOT shipped
  (dead weight). Slice-52 tripwire row re-grounded with the reason.
- **Harness**: grindcheck ALL GREEN (+1 roof-line law: bits 2|1 at t2066/
  t2151, bits 0|3 unset, maxZ ≥ 17.8, deck ground ≥ 2.2, plants exactly 2);
  ~20 pin rows re-grounded (hoard row 5→7 gems). Mutant `roofwp` caught
  (1 red); plant-family re-sweep 8/8. grindhold 6/6 real Chrome @5178, zero
  page errors, +7010. eslint + lint:mario/fps/ai + build green.

## Next stages on #3941 (not shipped)

- Roof gems −26/−11 stay player-only; if a future slice wants them, the
  honest shape is a hotter QP feed (hot line ~10.5 m/s crosses the lip band
  at 5–6, launch ~6.7 vy, lands ON the deck at 4+ along the row) — that
  needs a route that feeds the face hotter than the pipe-exit ~8, which the
  plaza friction has refused every shape probed so far (probe: straighter
  corridors delivered ≤5.9 at z 8.2).
- Crest press for v3: same feed gate (need ≥3.0 IN the band, not after the
  pop). Do not widen the window — units are the law (grindcheck slice-52 rows).
- Any QP-leg edit: units first; searched bytes 28446/t2360 + witness
  19530/t1035 are the tripwires.

## Merge state

PR #4425 merged via scripts/forge-merge.sh (static only) as **6349e4d**; mergeclean done.
poll: GrindCity chunk carries `x:-16,z:18` (local entry
GrindCity-DijLnViS.js; deploy hash may differ — prod PROVED: live chunk `GrindCity-CmDGsneH.js` carries `x:-16,z:18` + `x:-21,z:18` (local entry was DijLnViS).

## Parallel lanes

- Slot a: #4327 pop-catcher awaiting CI poseAB2 distribution (never bind
  POSEBIND locally; clip-blend POP is a jonq candidate per slot a).
- QA holds #4359; #4218/#4264 jonq still AWAITING (deadlines 2026-12-02) —
  do not wait.

## Open questions

- (none filed this session; #4218/#4264 unchanged — links only, per #605)

## Harness notes for the next session

- Pin family NOW: searched **28446/t2360**, plants t567/t1848, pays t606/
  t1896, roof gems t2066/t2151; witness **19530/t1035** byte-frozen.
- Slice-37 hold-flag row counts 3 commit sites — a fourth takeoff site must
  re-ground it honestly.
- grindcheck clean ≈60 s; mutants run fine 8-way parallel; mutateguard
  confirms clean before staging.
- Build-proof signature: `x:-16,z:18` + `x:-21,z:18` in the GrindCity chunk.
