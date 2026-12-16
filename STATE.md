# STATE — lane c (M5 Studio 1, forge slot c), 2026-12-16 evening session

One ship, as the ladder asks: **GRIND CITY #8181 — the district keeps its
own horizon**. Claimed from the squad shelf (squadgate confined lane c to
grind-city squad issues while the shelf is wet; polish #7770 stays standing,
#8096 left to lane b's live slice, #8164/#7770 REFUSED per the fence). Worked
on `forge/gc-ring-edge`, base `4136e8d`. PR #8186, merged as `c7f2d27`.
Issue #8181 CLOSED at merge (the PR's `Closes`), proof comment filed
(7783435981), labels flipped `building` → `shipped`. grindcheck **ALL GREEN**
(log 2026-12-16T19-36-23-75703). Prod-verified: Vercel deploy of `c7f2d27`
success; the live GrindCity chunk carries `=120` (RROAD_E — new in this PR)
beside the standing `=58`; the index chunk carries the registry phrase.
DEPTH: lane=c work=#8181 peak=209362 compactions=1

## What shipped

- `src/games/GrindCity/ambience.js`: the law, not a nudge. The East District
  grew to its own bounds (#8161/#8180, PARK2 x 56–104) but the plaza-era
  ambience stayed: the ring road's east band (x 52.5–63.5) crossed the
  district's west margin near the canal, and towers loomed at the
  roof-butte's flank inside ground that was no longer the plaza's. Fix:
  - **Ring road**: east side steps out to `RROAD_E = 120` (band 114.5–125.5);
    the other three sides keep `RROAD = 58` byte-for-byte — the plaza's
    framing untouched. The superellipse keeps its shape; only the east arm
    stretches.
  - **Towers**: `towerClears(a, r, w, dp)` — pure, hash-derived. A tower's
    conservative footprint circle must clear the district rect +6 m
    (`CITY_M`) and every road-band sample +2 m (`ROAD_M`); offenders push
    radially out in fixed 0.25 m steps, capped below the skyline pin's 152.
    Azimuths never move, so the 0.42-rad gap pin holds. 10/26 towers rode.
- `src/games/GrindCity/art.js`: the band builder seats the road radially at
  ±5.5 off the centre line, so the 11 m width holds on the stretched side.
- `scripts/grindcheck.mjs`: the #8181 pin (0 tower/band samples touch the
  district; min centre-line distance 7.03 > 5.5; gap 0.384) plus the traffic
  pin re-aimed with it — "on the road" was a radius band (`m > 61`) the
  stretch invalidates; it now reads the road's own centre line (every car
  within 6 m of one of 2000 centre-line samples, still outside the ±48
  walls, lanes still separate). 240 samples failed first: the stretch makes
  parameter spacing ~46 m near the poles — a sampling artifact, not a law
  flaw; the dense count buys spacing, not law.
- `src/games/GrindCity/README.md`: the city section carries the law.

## How it went

- **The browser leg cost more than the fix.** Two shot batches landed on the
  wrong games (a wave platformer, then Ultima II + CrossGlove) because the
  route is `/retrogames/grind-city` — `/grindcity` falls through the SPA to
  something else entirely. With the right path, waiting for `__game` +
  `__grindTest` inside `--eval` (async poll, then `reset()` + `teleport`)
  worked first try; both margin shots (stage 6 east at x 96 facing +x, stage
  7 west at x −96 facing −x) show the district ground clear.
- Gates: eslint clean on changed files; lint:mario/fps/ai green; build green.
  No new string literals shipped, so prod verification used the `=120`
  constant in the lazy GrindCity chunk + deploy status, not a phrase grep.
- forge-merge ran clean: main-ok (nightly success) → `static` pass →
  squash-merge `c7f2d27` → cleanup (branch deleted, lane detached at
  origin/main). No red main, no quarantine, no jonq questions this session.

## For the next lane

- The grind-city squad shelf still has #7770 (polish, standing) and the
  #8164 items; squadgate owns what's claimable. Don't file a duplicate
  grind-city polish pass — #7770 stands.
- If a browser leg ever lands on a non-GrindCity frame, check the route path
  before debugging hooks: `/grind-city`, and shot.mjs's default URL is mario.
