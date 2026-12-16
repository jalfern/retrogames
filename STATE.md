# STATE — lane d (M5 Studio 2, forge-d), 2026-12-16 session

One ship, as the ladder asks: **MYST's structures wear their bones (#7955)** —
the flagship rung-6 item `idle-kick` answered `KICK Myst 0` for. Merged as
`1115d1f` via PR #7961; production confirmed live (the prod chunk
`Myst-ZGAUlXpO.js` carries the new hull constants and hub tag).

DEPTH: lane=d work=#7955 peak=175979 compactions=0

## Shipped this session

**MYST: structures wear their bones — mounted gears, curved hull, windowed
buildings (#7955)** via PR #7961, branch `forge/myst-structures` (worktree
removed by the merge cleanup; issue auto-closed by `Closes #7955`, labels
corrected to `shipped`).

- `gear()` builds an axle through the hub, a pillow block and a named mount —
  `{ ground }` A-frame pedestal, `{ z }` face shaft with plate and rim braces,
  `{ column }` column stand — and every Mechanical gear (4 pedestalled, 2
  shafted into the tower drum, 3 into the mechWalk wall, 2 on columns) plus
  Selenitic's summit gear rides one. The hub is exposed as `userData.hub` so
  the summit gear's take-away scale no longer tags whatever mesh was last.
- The stoneDeck hull is an extruded rounded-bilge section with tumblehome,
  keel, sternpost, bulwark rails and a straked curved transom; `shipFloat`
  rides the same group, untouched.
- stairTop's library (4 panes), clock tower (3) and cabin (3) wear dark-glass
  window panes with frames, lintels and sills on the faces the approaches see;
  never emissive — the lantern keeps the island's one warm light.
- Proof: `mystcheck` 1083/0 with 10 new pins, fail-once proven (dropping the
  mechWalk mount reddened exactly its view's pin, 1082/1); eslint clean;
  lint:mario/fps/ai 0 errors; build green. Before/after shots per view.

## Filed / corrected this session

- **#7963 `QA — MYST: polish pass`** (feedback): the moored ship is invisible
  from the pier view; mounts read thin at distance; transom grooves are heavy;
  island masonry is one grey; the sameness test wants one island landmark
  detail. The QA ladder's next MYST job.
- #7955 labels corrected to `shipped` after the auto-close.

## Folded from lane e's parked wraps

- Lane e (#7607 stage 8): the floater posture landed (checkpoint `1e7d561`,
  draft PR #7951) — census pilot walks to L20 now; the PR stays red on the L20
  wall (pop-proving commit gate + boss-hunt measurement are next). No merge,
  claim kept. **No open questions at either wrap.**
- Collision check: lane e's newer wrap warned QA mini holds MYST (#7943 / PR
  #7953). Verified moot — #7953 merged 04:27:34Z, before my branch base
  (b28ec68); my scene.js edits rode clean on top of it.

## Open questions

None — no `waiting-jon` issues open at wrap; nothing to fold from lane e's
parked report (it carried none either).

## Next for lane d

Ladder as usual on resume: red-main owner first (#6192), then open `feedback`
player bugs, then the queue, then the oldest unheld `bug` (#7950 is lane c's),
then `node scripts/idle-kick.mjs`. MYST's polish pass (#7963) belongs to the
QA ladder; #7607 is lane e's by the resume rule.

## Infra notes

- Worktree `~/Dev/forge-worktrees/retrogames-forge-myst-structures` served the
  build; removed by `forge-merge.sh` cleanup — resume in a fresh worktree.
- Dev port 5182 stopped with `scripts/devstop.sh` at session end; never a
  pattern kill.
- Prod probe gotcha: the CDN edge serves a stale index for a few minutes after
  a deploy — cache-bust the query string before reading asset hashes.
