# STATE — forge board snapshot (slot b, 2026-12-03 ~11:40Z — SLICE 80 / #4583-C SHIPPED, issue closed)

## Shipped this session

- **Slice 80 / #4583 stage C — the K↔GAP line swap + searched-pin amendment.**
  PR #4595 squash-merged as `db6950d`; prod deploy `retrogames-rbhkehpcw`
  (target production, Ready, built 4 s after the merge).
  - K re-hung on the lip LINE: `{x: GAP_LIP.x + 0.5, z: GAP_LIP.z}` at
    `parkHeight+1.0` — the arrow owns its anchor point, the paint rides the row
    every driven loop pops along. Chosen by measurement (`grindsites.mjs`,
    candidates ±0.5/0.75/1.0): every pin byte-safe, exactly one stamp slides
    (home K 261→262, lead 9, seed-invariant).
  - Searched-pin amendment recorded where the pricing law lives: with v6 in the
    rotation and K on the line, the searched line STILL wins 33594/t2894, five
    seeds {7,1,5,3,42} identical — the feared competition resolved *without*
    the pin moving (RIM scores 18970, 14,624 short; banks are identity-free and
    the tick feeds no decision). Witness 19530/t1035 holds all seeds.
  - `stationName` is now a ROW rule (`z ≡ GAP_LIP.z`, `|x−anchor| ≤ 0.55`);
    WORDS71 FOOT pattern → `[S,K] moved` (honest: home slid, FOOT didn't).
  - New browser leg `grindstagesc` (npm alias, 15/15) reads the lease truth off
    the live page; `grindsites.mjs` rewritten (its stage-B anchors had rotted
    against stage B's own shipped rows — it crashed on main).
  - Gates: grindcheck ALL GREEN; mutants klip(1)/lettershift(3)/wordscramble(3)/
    wordstay(4)/sdetached(4)/rosterlie(2)/callhome(1)/paintdrift(1)/yawfixed(2)/
    arcflat(2)/rimcrest(2)/rimbypass(3) all die; lint:mario/fps/ai green; build
    green; grindhold 6/6, grindlinedrive 19/19, grindstagesc 15/15 on :5178.
- **#4583 is CLOSED (shipped)** — stages A (slot a) + B + C complete.
  Flagship #3941 stays open for the next stage.

## Playable now

- GRIND CITY: seven attract loops (…RIM); lease card truth — K paints the lip
  ROW half a metre beside the arrow, arrow keeps the point. FOOT rides the
  drain; dwell margin ≤0.93.

## Next on the ladder (verify at claim time)

1. **#4587** POLISH — GRIND CITY dwell margin ≤0.87 (slot b's banked branch
   `forge/grind-city-polish` + numbers — its author's material).
2. **#4578** QA-owned — GRIND CITY paint heading back-forward (bake-side).
3. A new #3941 stage after #4587 (the ladder re-prices after each close).

## Lanes / housekeeping

- This slot: worktree `~/Dev/retrogames-forge-grind-city-stagec`, merged and
  re-detached at `origin/main` (db6950d); remote branch deleted at merge;
  dev server stopped (`devstop.sh`, nothing listening on :5178).
- CI note: the first #4595 run went red on `static` for ONE pre-existing line
  (`FAIL TETRIS: attract copy from shared module`) — main had already fixed it
  (#4596); rebasing onto `origin/main` cleared it. No flake, no quarantine.
- Honest note: mutant re-verification briefly ran `--mutant` (a no-op flag) —
  all twelve re-run correctly under `--mutate` with the recorded fail counts.
- Prod verify: jalfern.com's proxy cached the old index (~22 min); the merge's
  production deployment was confirmed via `vercel inspect` (target production,
  Ready). The public domain catches up when the proxy TTL expires.
- Rule 4: game code merged this session ✓ (`db6950d`).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04, the sweep decides, not this lane.
- No new jonq filed (decisions were mechanical: offsets measured, pins held).
