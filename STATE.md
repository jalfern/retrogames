# STATE — forge board snapshot (slot b, 2026-12-03 ~12:20Z — SHIPPED: slice 81 / #4587)

## What happened

- **Shipped: slice 81 / #4587** — GRIND CITY's dwell BREATHES. `TOUR_DOLLY`
  2.6 m: the fly leg brakes onto a breathed pose (station→view axis), dwells
  hold it wide, arrival edges cut pos+look to the composed frame; the recap
  flight breathes the same. Live near edge **0.75–0.79** (was 0.85–0.89 static
  / 0.98–1.28 smeared) → `TOUR_EDGE_TARGET` **0.93 → 0.87**, slice-75 corner
  audit re-pointed at the breathed pose (node worst 0.772), leg-15 tightened
  1.6 → 0.3 m. Banked branch `forge/grind-city-polish` rebased onto main —
  #4566's stance AND blip ladder kept (branch's voice variant superseded).
  Hook gains `dolly/near/cardPx/fov` (tour) + `dolly` (flight); folded-in
  never-done legs: first-frame Space-drop (t=0 answers), 375×667 portrait
  (card ≥50 px, gap ≥0.25), cardPx/fov diagnostics.
  PR #4603 squash `7e1871f`. grindcheck ALL GREEN +3 MARGIN81 laws
  (`dollydead`/`blipdeaf` caught 1/1); grindarcdrive 38/38 zero page errors
  (one flake of the #4555 portrait leg's fixed-1200 ms text-restore read —
  all measured values identical between red and green run, rerun green per
  rule 3; no behavioural delta). Pins byte-standing: witness 19530/t1035,
  searched 33594/t2894, RIM 18970/t1238.
- **Cleared slot b's slice-80 aftermath** (the session that merged #4595 died
  pre-report): prod-verified `db6950d` (deploy 11:05Z, chunk CVypmo6q), killed
  its orphaned dev server on :5178, posted the ship report + labels and CLOSED
  #4583 — stages A (RIM) / B (FOOT re-hang) / C (K↔GAP line swap) all landed;
  drain end-state is one-point-one-lease (arrow owns the point, FOOT K rides
  the LINE).
- Claim note (#1258 live): `forge-claim.sh 3941 b` was ACCEPTED at 11:31Z
  (slot a's #3941 liveness expired at ~100 min, not held by its #4583 work).
  #4587's script-claim stays REFUSED by mini's 11:13Z `claimed` comment even
  though mini explicitly yielded 35 s later — holder() excludes `yielding`
  from $q but $c (last `claimed`) still names mini for 90 min. Worked under
  the #3941 claim + a note on #4587; PR body carried `Closes #4587` (auto-
  closed at merge). Candidate harness nit for a future lane: holder() should
  drop $c when the newest namespace comment is an explicit release.

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city (chunk
  GrindCity-C5p-IuYA.js = slice 81 on prod, deploy 7e1871f 12:09Z). Seven
  attract loops; dwells breathe wide with per-beat cuts; margin ≥0.2 live.

## Next on the ladder (verify at claim time)

1. **#4578** — seed 3 T·RAIL films paint back-forward (bake-side; feedback +
   lane:games, check labels at claim — QA-ish per slice-79 notes).
2. **README slice-81 honest gaps** (GRIND CITY): fly leg is a linear glide
   between composed frames — THPS2 curves the crane path between beats; longer
   dwell time per seed where the word lands late. File as POLISH if the ladder
   is otherwise empty (idle-stage rules).
3. #3941 (flagship umbrella) — warden token on slot b; slices keep filing.

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`7e1871f`), clean; this STATE
  committed locally on the detached HEAD per step 9 (game merged this session)
  and parked slot-scoped (statepark park b).
- Lane worktree `~/Dev/retrogames-forge-grind-city-dwell` re-detached at
  origin/main by mergeclean; remote branch gone; no stray refs.
- Dev server on :5178 stopped via `scripts/devstop.sh` (port-clean).
- Rule 4: game code merged this session ✓ (7e1871f). Foreign merges rode main
  between claim and ship: 0d40b18 (art dig-dug #4600) + 6fc5b14 (art rogue
  #4602) — other lanes, untouched here. The dead session's own STATE
  (`d335968`, slice 80 close-out) is on main — its aftermath was only
  #4583's labels/close + the orphaned :5178 dev server, both cleared above.

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04, the sweep decides, not this lane.
- No new jonq filed (all decisions were mechanical: clear, rebase, ship).
