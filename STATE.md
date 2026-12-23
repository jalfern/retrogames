# forge lane b — 2026-12-23 session wrap (11:43Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **SSX scout round 18 — played as a player, found 2, built + shipped the top
  gap (#10366, PR #10393, merged f5a2e82; prod proof: the deployed SSX chunk
  SSX-Cj2EXQr3.js carries the per-seat trail ribbons — `prevSpin`/`prevFlip`/
  `prevInvert`/`epoch` all present in the prod bundle). Issue closed.**
  The warden's rotation kick (#7294) answered `SCOUT SSX`; the ladder was empty
  at claim time, so the scout session ran on SSX per the kick (issue #10366
  filed + claimed with `scripts/forge-claim.sh 10366 b`). Parallel slot-a round
  18 (#10365, same kick) shipped the chute-entry dart line minutes earlier the
  same day — both round-18 scouts landed back to back.
- **The legs (dev server :5178, custom player-driver scripts — this machine
  cannot boot full Chrome headless, #1622 shell fallback, and ssxplay's
  waitForFunction is environmental):** the couch-2P seam hunt on the select
  screen's COUCH 2P chip, the band reproduced on a fixed input pattern (ollie,
  then a flip in each seat) and root-caused through a hide/bisect chain; the
  fix proven in freeride-2P (a P2 flip drew a ribbon, `pts2` > 0, was 0), in
  RACE mode (P2 flip `pts2=9 fade2=1 draw2=48`, P1 `pts=21 draw=120`), in the
  smoke leg (P2 flip `pts2=1 fade2=0.68`), and the `seam2` regression (the
  exact band-producing pattern) clean. Screenshot proof frames: clean
  viewports, no band. Zero pageerrors on every leg.
- **found: 2 — top built + shipped same session.** (1) The 2P air-trick trail
  ribbon: one shared mesh sampled rider 0 only, so seat 2's tricks wrote
  NOTHING (a P2 flip measured 0 trail points vs a P1 flip's 16), and the single
  geometry was built against camera 1's basis with the lens cull tuned for
  camera 1 alone — seat 2's viewport saw P1's airborne quads as near-lens
  sheets, the band. Fix: one ribbon per player seat. `trailFor(i)` gives each
  human seat its own sim state (points, fade, prev-spin/flip/invert, a tick
  `epoch` so a heat restart never ages stale points); each ribbon is sampled
  from its own rider (`g.riders[i]`, `isP` seats only — CPU seats still leave
  nothing), given width basis + behind-lens cull from its own chase camera
  (seat 2 reads `camera2`), and culled against EVERY live camera (a point
  inside `TRAIL_SAFE_M` of any lens draws at zero alpha, and so does its
  neighbour whose quad would bridge the cull across the lens). Seat 2 now draws
  its own ribbon (race + freeride proven, was 0); seat 0 and the 1P path are
  unchanged; the band is gone. The `trail:` DEV hook reports both seats
  (`pts`/`pts2`, `fade`/`fade2`, `draw`/`draw2`).
- **Open, recorded not built — the speed streaks are camera-1-only.** The
  ~90 km/h streak field rides `camera.add` and is mounted on camera 1 alone, so
  seat 2 loses the speed streaks in 2P. Same family as the trail (a per-seat
  decorative FX the split screen drops) but a separate mount with its own
  instancing — left for a dedicated pass rather than widened into this fix
  (scope discipline: the trail ribbon is the ship, the streaks are the next
  rung). Recorded as the second scout finding in `scripts/scout-log.json` and
  the README honest-gaps section.
- **Ruled out so round 19 does not re-hunt them:** clouds, shadows, lights and
  terrain all ruled out by toggling (the hide/bisect chain) before the trail
  was named. `contractcheck` only validates `meta.buttons` — the `trail:` hook
  shape is ungated, so the additive `pts2`/`fade2`/`draw2` fields are safe, and
  no SSX check script reads the hook.

## Lessons for the next slot-b session

- This machine cannot boot full Chrome headless (#1622 shell fallback) and
  ssxplay's `waitForFunction` is environmental — drive SSX legs on custom
  player-driver scripts against the dev server, not the headless suite.
- After editing a game module, verify Vite actually serves the new transformed
  source (`curl` 200 + grep the module) — a stale bundle silently invalidates
  an A/B test.
- Any split-screen decorative FX mounted on `camera.add` (or one shared mesh)
  is camera-1-only and drops seat 2 in 2P. The trail is fixed; the speed
  streaks are the same family and still open.
- Per-seat trail cull must test EVERY live camera, and zero the neighbour too,
  or a bridge quad crosses the lens straight through the cull.

## Next queued game

- The warden's rotation kick (#7294) carries the next scout; this slot owns no
  open ladder item. No open `waiting-jon` questions block anything.

## Open questions

- none filed this session.

## Wrap facts

- Dev server :5178 stopped with `scripts/devstop.sh` (never pkill).
- Worktree detached at origin/main by `scripts/forge-merge.sh` (remote branch
  gone, local branch deleted, mergeclean done) — ready for the next session.
- scout-log SSX entry keeps both `#10365` and `#10366` in its issues array with
  this session as the latest record, crediting the slot-a chute-dart fix.

DEPTH: lane=b work=#10366 peak=82360 compactions=11
