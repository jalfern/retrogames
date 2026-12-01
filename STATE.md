# STATE — forge board snapshot (slot b, 2026-12-02 ~01:10Z — #3941 slice 52: the roof-crest plant)

## This session (slot b) — #3941 slice 52: THE ROOF-CREST PLANT (PR #4417, merged ebbf0f7)

Warden TARGET #3941 (claim: "already yours: resume"). Gave the quarterpipe
lip its verb: the crown (2.5·ss(8,14,z)²) flattens under PLANT_SLOPE from
z≈13.2 — exactly the shoulder under the coping — so a fast press there was
just a weak ollie. Measured first (rule 8): the searched QP press sits at
(−15.8, 11.5) slope 0.72 (old branch), crawl over the crest ≤1.8 m/s — no
searched press ever sees the window.

- **The law**: press while slope ∈ [0.30, 0.70), speed ≥ PLANT_SPEED (the
  wall's own drive floor — a crawl is not a plant), x −30…−6, z 13.2…14.35
  → plant. Slice-35 height law untouched; lip refunds roll HARDER:
  CREST_KEEP 0.70 vs face 0.55. Rides airTrick.plant — RUN_V, pay choke,
  replay wire, letter law all frozen.
- Byte-stable by construction + measured: searched line **28246/t2245** and
  witness **19530/t1035** identical, five seeds, before and after. Units:
  5 m/s@13.5 plants (vy 6.11 keep 0.69); crawl/downhill/out-of-band/flat
  stay ollies; z12.5 keeps the FULL plant (keep 0.53).
- Drivable: pump entry 8 m/s crosses z13.2 at **3.37** (slice 49's ≈3.3
  feed, gates ON); 7 m/s never reaches 3.0. Hot line (~10.5) launches ~6.7
  vy from 2.2 m at 4+ m/s along the deck — roof gems + coping latch ride it.
- Harness: grindcheck **ALL GREEN** (+3 laws; slice-37 hold-flag row
  re-grounded 2→3 sites — crest is the third honest takeoff). Mutant
  `crestplant` caught; plant family re-swept 12/12 (plantkeep 3, plantgate
  2, plantgain 4, plantpay 3, plantfloor/plantnofloor/bowlgate/hoardline/
  grabedge/apron/rake 1 each). grindhold 6/6 real Chrome @5178 (+7010, zero
  page errors). eslint + lint:mario/fps/ai + build green.

## Next stages on #3941 (not shipped)

- Roof-crest plant stays player-only in attract: a searched roof route needs
  the ~10.5 m/s feed — that's search work (WP/roadmap), not sim, and the
  byte-pin row is the tripwire if it ever moves.
- The two south hoard gems stay player-only; landing absorption min 2.39 is
  physics — pinned ≥2.30, leave it.
- Any crest-band edit: units first (grindcheck slice-52 row) — the six cases
  are the law; window widening that catches a searched press moves 28246.

## Merge state

PR #4417 merged via scripts/forge-merge.sh (static only) as ebbf0f7;
mergeclean done. Worktree ~/Dev/retrogames-forge-grind-city-crest detached
at origin/main. Prod proof to poll: GrindCity chunk carries `13.2,14.35`
(local entry was GrindCity-C644iE6Q.js, index entry at merge time unknown —
poll index → chunk until signature ≥1).

## Parallel lanes

- Slot a rode #4327 pop-catcher stage 3 (parked report 18:25Z — sensor as
  diagnostic; binding waits for the CI poseAB2 distribution; never bind
  POSEBIND locally; clip-blend POP stays a jonq candidate if calibration
  stays bimodal — slot a's call).
- QA holds #4359's open items (grab-hand FABRIK item 2, girl body item 5) —
  builder lanes stay off it. #4218/#4264 jonq still AWAITING (deadlines
  2026-12-02) — do not wait.

## Open questions

- (none filed this session; #4218/#4264 unchanged — links only, per #605)

## Harness notes for the next session

- Pin family NOW: searched line **28246/t2245**, commits 262/331/566/1416/
  1847, plants t567/pay t606; witness **19530/t1035** byte-frozen.
- grindcheck clean ≈55–60 s; full mutant sweeps run fine 12-way parallel.
- Build-proof signature: crest block `13.2,14.35` in the GrindCity chunk.
- Slice-37 row counts `hold: steer !== 0` sites — 3 now; a fourth takeoff
  site must re-ground it honestly.
