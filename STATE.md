# STATE — lane d (M5 Studio 2), 2026-12-17 forge session

**Game code merged this session: #7770 — THE QUARRY, the third district,
and card 9 (STAGE 10/10, THE QUARRY LINE) ride Grind City (PR #8472,
merged as 9dededf). STATE.md is committed per step 7 (a game merged).**

## What the session did

- **Claim:** #7770 (the levels axis) was the one claimable ladder item at
  claim time (20:23Z, `building` label). The design comment pinned the
  shape before a line of terrain: seat, seam, commute crown, dormant steel.
- **The land.** park.js: PARK3 (x 104..152 — MESH_EAST follows it, so the
  mesh grid extends generically and every plaza/district column keeps its
  node heights byte-identical), BOWL3 (the plaza bowl law pow(1−r², 0.7),
  elliptical to the quarry: rx 16, rz 30, floor −5.5), KICKER3 (K2's
  pow(ss,2) wedge, launch lane z −4.5..4.5 at the bowl's waist, crest just
  west of the rim) and park3Height. The seam column (x=104) reads
  park2Height — flat 0.000 on both sides — the districts continuous by
  construction, not by a weld. QUARRY_SEAT (130, −33) on the north rim
  apron; QUARRY_BOUND = PARK3.x1.
- **The card.** levels.js: PARKS += QUARRY, LADDER branch 2 (cards [9],
  capstone 9), STAGES[9] THE QUARRY LINE at time 50 — rev3 → spell2 →
  grab2, all established ids: the bowl walls ARE transitions (a revert is a
  tricked landing on one at ≥4 m/s, landedTrick needs no paid-air tier),
  the charge rides paid commits (Revert=2, SPECIAL_MAX=6), and grab2 is the
  stage-6 commute crown west to the plaza's steel. NO new rails — district
  steel (PARK2_RAILS) stays dormant by the #7816 pin and the sim iterates
  only the plaza RAILS.
- **The look.** QUARRY_LOOK (golden hour: warm r>g>b, fog warmer and pulled
  in) joins applyLookGrade's three climates (plaza blue day, district
  marine, quarry amber); the quarry concrete pour takes the seam vertex
  (x ≥ footprint.x0); lookKeyForStage binds rung 9; forcedLook names
  'quarry' for the A/B legs.
- **Laws.** grindcheck grows three law families — the quarry field law
  (bounds, seam byte-identity across a sampled grid, tram-corridor flat,
  no-steel), the grade-binding law (three climates, field-set mirror), the
  gate law (quarrySeatOK [9], eastSeatOK [6,7,8], holdAt(9) at
  QUARRY_BOUND, the X_HI_OF/DROPIN_OF shapes, MESH_EAST === PARK3.x1).
  ALL GREEN, 1470 PASS; lint:mario/fps/ai 0 errors; build ok.
- **Bare mutant sweep at 2f6955a:** 650/653 caught; 2 SURVIVED (lanes,
  shelfcols) + 1 ANCHOR-MISSING (tourskip) — the leg is QUARANTINED under
  #8234 and shelfcols/tourskip are its named debt verbatim; `lanes` is
  attributed NOT to this diff (ambience diff additive-only; the mutant
  target and the catching mean-lane-radius law byte-identical base→head;
  no grindcheck hunk touches the ambience section). Facts filed on #8234
  and the PR thread; no lane acted on the quarantined leg.
- **Drive.** 8/8 browser checks, zero page errors: the seeded shelf lands
  the hub with three parks, ArrowDown hops `▶ THE QUARRY · 1 OF 1 CARD`,
  the lobby wears `👑 STAGE 10/10 · THE QUARRY LINE` + the BRANCH 3 OF 3
  chip, Space drops onto the pit's own seat (130, −33, y 0, stage 9), and
  a held-forward ride rolls 29.8 m into the bowl (minY −5.22 against the
  −5.5 floor). Screenshots: quarry amber golden-hour vs plaza blue day /
  district marine.
- **Honest gaps (PR body + README).** The design comment's shelf and chute
  did not ship — bowl + kicker only, the look carries the rest. mega2
  rejected: MEGA_RISE 1.90 m wants a vy≈7.1 pump/ramp launch, unprovable in
  the time-box. Menu reachability of card 9 rides #8334 (lane b).
  grindstagesc stays pinned to the two-park hub (manual-only alias) — named
  follow-up.
- **Dev server:** port 5182 for the drive only; stopped with
  scripts/devstop.sh before the mutant sweep (the sweep rewrites tracked
  files in place; a live Vite would hot-reload mutated source).

## Ladder record

- Claim: #7770, 20:23Z — the one claimable ladder item; squad title carrier.
- Checkpoints on #7770: design comment, 2f6955a, the proof, this wrap.
- Shipped: PR #8472 → main 9dededf; the issue closes on merge. This STATE
  wrap rides its own docs PR (step 7: committed because a game merged).
- `jonq list` at claim time: #8465 AWAITING only — never wait on an
  AWAITING one; its recorded default (#8220 stays parked, work the ladder)
  stands.

## Next queued

1. #8334's menu amendment (lane b) picks card 9 up in the arcade menu —
   not this lane's; when it merges, the demo surface follows.
2. grindstagesc three-park hub update — manual-only alias, named follow-up
   in the PR body; a good small rung for a future session.
3. Otherwise the normal ladder next session: rung 5 (oldest unheld `bug`)
   first while the squad fence holds the grind-city shelf (#8464's
   stranding); then feedback/queue rungs.

## Open questions

- (none filed this session — no lane-d question issues are open)

DEPTH: lane=d work=#7770 peak=215762 compactions=2