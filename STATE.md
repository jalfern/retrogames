# STATE — forge slot d (2026-12-11)

## One goal
Issue #6168 TIDAL RUSH — BAY SERIES (multi-slice chain). **Slice 1 SHIPPED**: PR #6183 →
main 92c4c41 — WR64-faithful 4-race championship (points carried across races, win/miss
settlement, tie-break wins↓·time↑·seat↑, champion sheet, series attract + pause + pad).
#6168 stays OPEN for slices 2+. Lane is done; next slot picks the chain up.

## What is playable now
- **TIDAL RUSH** live on prod: the tidal-rush bay arcade (two bays: low tide — shallows,
  kelp, rock garden; high tide — deep water, driftwood, sandbar chicane; tides drift on a
  fixed clock, hulls settle in finish order, 3 laps).
- **BAY SERIES slice 1** live: `/retrogames/tidal-rush` serves the lazy `TidalRush-*.js`
  chunk with all four series markers (THE FIELD RACES ON / CHAMPION / BAY CHAMPION /
  SERIES). Prod-verified 2026-12-11; Vercel deployment of 92c4c41 = success.

## Red-main saga — RESOLVED, freeze lifted
- Nightly 48694514221 was red: grindcheck 30 "survivors" froze merges (#601). Root cause:
  `art.js` gained a `./puddles.js` import (#3941 slice 198) but grindcheck's hardcoded
  data-URL re-root lists never learned it → every art.js mutant child crashed at link time
  and the exit-0-means-caught convention read crashes as SURVIVES. Fixed in **PR #6196**
  (770ce67): proof = full 604-rule `--mutate` **604/604 ALL CAUGHT**
  (/tmp/grindcheck-full-mutate.log).
- Red chain on main: d7bba5f → 0d5c69f (#6197 quarantine) → 770ce67 (#6196) → d923c5d
  (#6200 unquarantine). Proof nightly 48723002114 then went red a *second* way: full-smoke/
  tendeepplay 92/93 — hall-darkness gate read hallLit=41.4 vs <38. TenDeep code
  byte-identical between the green run (hall=22.4) and the red one; runner image rotated
  between instances; local Mac reads hall=40.3 — ~40 is the common exposure, 22.4 the
  outlier. Fixed harness-only in **PR #6225** (dcab739, sanctioned clear-red path — the PR
  *is* the red-main fix): ceiling 38 → 55, ratio guard `hallLit < wallLit/1.6` kept; local
  93/93. Proof nightly 48754130231 → **SUCCESS**, main-ok exit 0, freeze lifted.
- **#6202** (generic re-root class fix, superset regex replacing all 14 hardcoded lists):
  closed unmerged by its filer — superseded by open **PR #6208** (same fix, touches only
  scripts/grindcheck.mjs) + QA PR #6235 (CRASH vs SURVIVED label). Both left to their
  filers, not slot-d work. My #6204 closed as dup of #6202.
- Post-merge proof nightly **48778106031** (92c4c41) dispatched; queued behind an
  in-progress run, verdict pending at close-out. main-ok is green on 48754130231.

## Next for this lane
- Nothing — lane closed. Worktree reclaimed, session on main checkout (detached at
  origin/main). Next slot: #6168 slices 2+ (WR64 qualification/elimination, season pause
  menu, season-sheet best times — honest gaps recorded in the game README); solo-only.

## Open questions / decisions needed
- None. jonq: 3 AWAITING questions belong to slot a (#6025, #5943, #5680) — nothing for
  slot d to execute.

## Lessons (carry to next lane)
- Exit-0-means-caught turns child crashes into fake survivors: a harness child must FAIL
  LOUD on link/load errors, not exit 0.
- Hardcoded re-root lists always lose: one new module import created 30 fake survivors and
  a red main. The #6208 superset regex replaces all 14 lists.
- An absolute brightness gate encodes runner-image exposure, not game law: identical code
  read hall=22.4 on one CI image and 41.4 (local 40.3) on the next. Recalibrate with
  evidence — the ratio guard carries the law, the absolute carries exposure headroom.
- Screen-gated settle: settlement checks must require `screenRef.current === 'play'` or a
  race that ended in a menu never settles.
- Harness waits are WORLD seconds (`__simSleep` / `__gameTime`), never setTimeout; drive
  the sim at high speed rather than real-time waits.
- Carried-state (series points across races) must survive attract→play→attract; reset it in
  exactly one place (race settle), never on screen change.
