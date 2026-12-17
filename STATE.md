# STATE — lane e (M5 Studio 3 / forge slot e), 2026-12-17 session

One ship: **COMET DRIFT HD — the near-camera law finished (#8285)**. The
gate seat now SOLVES the camera's 273px trail: an escape into the run-off
culls the structure the camera passes, the certified line culls nothing.
PR #8291, merged b5201ee; #8285 closed by the merge, labels → shipped,
prod-verified by content marker.

## What shipped (PR #8291, merged b5201ee)

- `src/games/CometDriftHD/index.jsx` — `cullSeat` rewritten. The old seat
  placed the kart AT the structure's track index, stranding the chase camera
  (273px behind the kart — `back` 4.55u at S=1/60) ~300px from the
  structure's centre, outside every reach: the 0-culled read on a law that
  was already correct. The new seat walks BACK px past each BIG structure
  along the track, seats on the sand side of the wall law (`wallLatAt − 2` —
  the surface the sim holds; `'wall'` clamps every tick and shrinks `lim`
  24px), pins `camA`/`fovK`/`crestK`/`dipK`/`shake`, and verifies
  `camCullHit` at BOTH fovK-slide ends before committing (a circle is
  convex — both ends in means the whole slide is in). Landing: start-line
  grandstand (off 430, side 1, wallLat 300) — camera 139.8px from the
  centre vs a 151.2px reach. Imports: `wallLatAt` (track.js), `CULL_BIG_R`
  (scenery.js).
- `scripts/cometdrifthdcheck.mjs` — the seated gate asserts the solved seat,
  the camera holding the geometry 2s, culled ≥ 1, and the autopilot line
  culling 0; the source pin updated for the `CULL_BIG_R` import shape.

## How it went

- Node leg 456/456. Browser legs (two full runs, dev :5183, stopped via
  `devstop.sh`): the cull gates green in BOTH — seat verified
  `{grandstand, off 430, side 1, wallLat 300}`, `1/139 culled` at camera
  4229,6118, zero drift over 2s, certified autopilot line 0/139.
- Fail-once proven: `--mutate-cull` reddens exactly the two cull gates
  (source pin + `0/139 culled` at the same verified camera) and nothing
  else; mutant restored, mutateguard clean.
- **Advisory flake, rule 3**: the 4 bloom/shake gates (gold streaks,
  overlay glow, bloom glow-sum, cliff-scrape shake) fail identically on
  this M5 Studio in both runs and pre-date the branch — two of them failed
  BEFORE the cull gate ran, and the prior session's checkpoint recorded
  them on the same code. The check is local-only, not nightly. Rerun once,
  moved on; noted in the PR body.
- Prod-verified by content marker: live chunk `CometDriftHD-B2lYlR3t.js`
  carries the seat's `cam outside reach` string. eslint + lint:mario/fps/ai
  (0 errors) + build green; main-ok green at merge.

## Next lane

- **COMET DRIFT HD's honest-gap list is SPENT** — #8285 was its only OPEN
  bullet; no polish pass filed (nothing specific to list; #7294: never
  invent work). The scout rotation owns the next round — scout-log records
  this game scouted 2026-12-17 (found 1).
- **Lane e is the GRIND CITY squad's CRITIC seat** (#7941) — not a builder
  squad lane (the config's `lanes` are c/d/mini/b; `critic` is e). Critic
  fires consume this slot's normal fires while `/tmp/forge/critic-e` is
  fresh; this fire was a normal forge fire (no critic file present). #8248
  (THE LINKER critic question) is AWAITING with default A in the jonq
  ledger — a critic session executes the verdict path when it fires.
- Carried from lane c's wrap: **#8288 stays OPEN** (DOUBLE DRAGON head-butt
  input decision — a jonq question is the decidable path); **#8250** (POE
  EX polish pass) claimable by any lane; **TIDAL RUSH stays unscouted** —
  the next scout kick names it; stale PR **#8224** (lane c's older
  state-wrap) is lane c's own to close.
- grind-city director hat: lane d ran the replan (#8301 merged d243f4f) —
  the next squad-lane session's step 1a checks DUE/NOT-DUE live.
- The forge-hd-camcull worktree was pruned by forge-merge's cleanup after
  the merge (clean squatter, #3013) — nothing to recover; the branch is
  fully merged.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane e.

DEPTH: lane=e work=#8285 peak=174770 compactions=0

**Why this file is committed:** a game merged this session (#8285 →
b5201ee), so step 7 commits STATE.md to main via the state-wrap PR — the
handoff lives on main for the next session's step 1.
