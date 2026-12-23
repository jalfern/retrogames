# forge lane e — 2026-12-23 session wrap (12:09Z start, 3h box; slot e / M5 Studio 3)

## Shipped this session

- **EMBERWOOD scout round 23 — played as a player, found 1, built + shipped
  (#10370, PR #10376, merged 3955ef7; prod proof: the deployed Emberwood
  chunk carries the dark water law). Issue closed `shipped`.** The warden's
  tick answered `SCOUT EMBERWOOD`; the
  ladder re-run at claim time still answered it (no steer, no red-main, no
  player feedback bug, no game-queue, no `bug`; the four open `building`
  scouts are SSX ×2, DOUBLE DRAGON, SUPER MARIO BROS — no lane inside
  Emberwood, none on Jon's settled/paused list).
- **The legs (dev server :5183, headless Chrome, real key/touch events):**
  desktop 1280×720 ×3 — the first hour on real keys (cold attract with its
  cycling teach lines and no CONTINUE without a save, fresh journey in town,
  the elder's gift with the POTION x1 HUD count, the shop panel with
  unaffordable rows dimmed and a 0-ember buy refused in the panel's own
  words, B closing it), the dark dungeon on real feet (the wood's warp
  taking a walking hero into BRAMBLE HOLLOW I, blind combat with the swing
  arc and hurt fx live, the death card naming both paths, the revive at the
  dungeon mouth at two hearts, save/continue across a reload resuming the
  saved tick, the pause pager's journey map on 4/4), and the Maw's lair with
  a sixty-second real-key fight; phone 390×844 ×2 — tap-to-start, the
  65×65 POTION/BOMB/ACT chips, a CDP stick drag moving the hero 22 px under
  real touch (`[data-vc="fixedstick"]`, not the float-stick variant), the
  full-HP drink no-op, the pager. Zero pageerrors on every leg.
- **found: 1 — the cave's ponds wore the vale's midday water** (top gap,
  built + shipped same session): every torch-dark room carried one cold,
  bright slab — the underground pond drew the vale's pale daylight tint at
  full strength plus a full-opacity sun sheen, sun glints and white sunlit
  foam, against the look page's "dungeon screens flip to torch-orange in
  near-dark". Fix on the #8268 region-tint pattern: dark screens wear a
  torch-warm tint + faint ember emissive, foam dims to a torch-lit lap
  (per-strip opacity scale `draw()` multiplies in), and no sheen or glints
  underground. `water()` reports `tint` + `glint`; `emberwoodcheck` gates
  both ways (cave: no sheen/glints/own tint/foam laps; vale: glare keeps) —
  green on the clean rerun, and proved able to fail (`&& !dark` stripped off
  the sheen guard: the cave sheen leg went red at sheenOp=0.794, restored).
- **Ruled out so round 24 does not re-hunt them:** the hard-edged lit tile
  cage around the hero in dark rooms is #8488's designed floor seam; the
  dungeon playfield is not small (viewW 350 on every screen — the band reads
  small because the cave skirt's spires sit dark-on-dark); a "shop panel
  stuck behind the pause card" was this driver pressing A beside the
  wandering keeper; plate, crack, block and husk all read in the dark; the
  Maw death loop and the failed switch-door leg were driver contamination
  (revive puts the hero at the mouth; the driver never re-entered).
- **Advisory note:** both `emberwoodcheck` runs carry three fails on legs
  unrelated to this diff (bow draw-ring fade/lock pair, #9357 bubble
  timeout) — render-clock fades on a page shared with builds/lint, the
  contamination-eaten class round 22 recorded. Rule 3: rerun once and move
  on; the required check is `static` alone. Recorded on the PR.
- **No polish pass filed:** #10309 (QA — EMBERWOOD: polish pass) closed
  08:13Z today and the scout rotation now carries the game's polish work —
  re-filing would invent work the scout law forbids. Deviation noted here
  and on the issue, the lane-c precedent (#10357) shape.

## Lessons for the next slot-e session

- The portrait stick zone is `[data-vc="fixedstick"]`; `[data-vc="stick"]`
  is the float-stick variant and reads null in portrait — a drag leg guarded
  on it silently skips.
- After a revive the hero is at the dungeon mouth: a combat loop that keeps
  circling judges the mouth's own cinderlings, not the boss. Re-enter before
  judging a boss, or read the boss's state under a frozen clock.
- Re-read `npcs()` per approach — the keeper wanders; a single atomic
  approach misses, and a swing (A) beside him re-opens the trade card (the
  panel "stuck" behind a later screenshot is the law, not a bug).
- `water()` exposes tiles/sheenOp/tint/foam/glint for render gates;
  `foliage()` carries its own foam/glint counts — don't cross the wires.
- A greedy tile walker in a hostile room gets knocked off its tiles by live
  enemies; walk verbs there need the frozen clock or a kit that survives.

## Next queued game

- The warden's rotation kick (#7294) carries the next scout; this slot owns
  no open ladder item. No open `waiting-jon` questions block anything.

## Open questions

- none filed this session.

## Wrap facts

- Dev server :5183 stopped with `scripts/devstop.sh` (never pkill).
- Worktree detached at origin/main by `scripts/forge-merge.sh` (remote branch
  gone, local branch deleted, mergeclean done) — ready for the next session.
- Slot c's parked report (13:10:59Z) folded-checked at wrap: no open
  questions to carry.

DEPTH: lane=e work=#10370 peak=203946 compactions=0
