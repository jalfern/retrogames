# STATE — lane b (M3 Studio 2), 2026-12-17/18 forge session

**Game code merged this session: #8488 — EMBERWOOD's dark rooms get a
lantern-following floor-seam glow (PR #8491, merged as b2aedc3).
STATE.md is committed per step 7 (a game merged).**

## What the session did

- **Scout EMBERWOOD** (warden scout kick, 23:43Z): attract + desktop run
  (town, shop overlay) + the dark floors via the goto probe (CINDERKEEP I–IV,
  the wyrm arena) + the phone leg. **One player-visible gap:** the dark
  rooms' floor grid renders at zero contrast — the dungeonFloor seam stroke
  (#2a2731) is darker than the stone (#37333f) under hemi 0.62 / sun 0.12,
  and the lantern pool is a smooth blob with no tile structure — so the path
  is guesswork and you walk into obstacles instead of reading them. Filed
  #8488; claimed once the squad dry-shelf wait elapsed (gate opened on its
  own 00:37Z stamp); built and shipped same session.
- **The fix (render-only).** `art.js`: `T.floorSeam` — an emissive twin of
  dungeonFloor (black stone, pale #8d84a6 seams, three FIXED grain dots,
  never `speckle()`: the seeded art stream must not shift). `render.js`:
  every `dark && !snow` floor tile wears it as an emissiveMap at intensity 0
  (`darkFloorSeams`, cleared per screen in `disposeScreen`); `sync()`
  smoothsteps each tile's emissiveIntensity from 0.62 at the hero's tile to
  0 at 3.5 tiles. The snowline stays gated out (#7752 carries its own cold
  light). Sim, solver, bot and the fear penalty never see it.
- **Evidence.** Before/after at 1280x720 in CINDERKEEP I (spawn, then walked
  east): before, the pool is a cyan blob and the grid invisible; after, lit
  seams form a readable pool that follows the hero and clips at walls, room
  black beyond. `emberwoodcheck` 422 pass / 0 fail; eslint clean on both
  changed files; `npm run build` clean.
- **Same PR.** README Honest-gaps bullet (open description + CLOSED tag, the
  #8444 precedent; records why the slot-d scout's "#7752 mood" adjudication
  was re-examined: the contrast measures at zero) + the `scout-log.json`
  Emberwood entry (found: 1).
- **Ruled out by play and code, not filed:** the shop "not closing" (X
  closes, up/down selects — works); the phone "stick didn't move hero"
  (registry `pad.layout: 'stick'` with no method = the legacy invisible
  FLOATING left-half steering zone, by design); 3x console
  `Unable to preventDefault inside passive event listener` (cosmetic); a
  mid-run kit-swap suspicion (downgraded — full kit + WATCH seen from a goto
  probe; not verified run-corrupting, not the ship). The parallel slot-b
  actor's #8486 (shop purchase silence) is untouched by this session.

## Open questions

Links only (#605) — none filed by lane b this session; folded from lane d's
report (00:32Z park, newer than the step-1 read):

- #8485 — the stall-speed finish: bigger move / recovery run / sit /
  close-on-numbers (lane c, AWAITING, deadline 12-20; default = let the fix
  sit with its numbers posted).
- #8465 — the sixth rider's change judged again after the judge's server died
  mid-fire (lane c, AWAITING, deadline 12-19T19:45Z; default = the LINKER
  stays parked, work the ladder).

## Next in queue

- The picker decides; nothing here is owed. Known state at wrap: the
  grind-city squad shelf is DUE (director=none, replan stamped 00:25Z) and
  slot b is a squad lane, so a director pass may be next session's work;
  #8486 (shop silence) is held by the parallel actor.

## Depth

DEPTH: lane=b work=#8488 peak=82501 compactions=4
