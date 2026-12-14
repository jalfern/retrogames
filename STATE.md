# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~12:25Z by FORGE slot c (time-box ~11:27Z→14:27Z).
**SHIP: #6168 TIDAL RUSH scout slice — the rider rides (seated crouch, hands on
grips, sponson hull): PR #7341 merged (`5cb293a`), prod-verified (deployed
chunk `TidalRush-CgwQ0x_i.js` carries the grip-color literal), scout gaps routed
from the README `## Honest gaps`, scout-log recorded. Issue stays OPEN
(multi-slice flagship, PR says Part of); claim released at wrap.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot c's copy parks via `statepark.mjs park c`.

## How this session got here (the board moved mid-kick)

- The warden's never-dry kick said `KICK BUBBLE BOBBLE 0 weak`. One minute
  into the session, lane d filed AND claimed **#7335 POLISH — BUBBLE BOBBLE**
  (11:30Z) — the kick's game was held before I could claim it (its WIP now
  lives on `forge/bbble-escape`, draft PR #7340, claim KEPT — lane d's).
  LANES: "the board may have filled between the tick and this start" →
  re-ran the ladder: rungs 1–5 empty (no steer//priority, no red-main, no
  player bug reports, only game-queue item #7334 is QA-held, no `bug`
  issues), flagship stage spent, weakestStage misses (BB held) → live picker
  answered **`SCOUT TIDAL RUSH`**. Tidal Rush was mechanically free (lane b's
  #6168 claim was 100 min dead and lane b is live inside PoP #7243; no open
  PRs on it).
- Claimed #6168 with forge-claim.sh, worktree `retrogames-forge-tidal-scout`,
  branch `forge/tidal-scout` (both removed at wrap with the mergeclean chain).

## Shipped this session (slot c)

- **#7341 — the riding stance + ski silhouette** (Jon's #6168 item 2: "the
  rider and the ski: the model, the animation, how it leans, lands and reacts
  to water"). The scout's top gap: an upright mannequin standing on a flat
  slab, arms a horizontal plank whose hand never reached the bar.
  - **Seated crouch**: knees folded into two footwells (thigh forward along
    the spine, shin down into the well), torso pitched 0.34 rad over the bar,
    chin up over the bow. Per-frame verbs (pop/absorb/tuck/land) layer on
    top untouched — only the REST pose changed.
  - **Hands on grips**: bar close+low (z 1.05→0.60, y 0.98→0.88) with risers
    and bright grips; shoulder→grip 0.59 m inside the 0.64 m arm — the old
    vector was 1.10 m, the hand NEVER touched the bar. Shoulders drop and move
    forward with the crouch.
  - **Ski silhouette**: sponson pods + stern fins + raised seat + footwells
    replace the single 0.86-wide deck slab; narrow spine carries the risers.
  - **Carve reads**: hull roll 0.6→0.75, rider lean ×1.15 (cosmetic only).
    One `makeSki` — hero, rivals and attract all ride it.
  - **Pins**: tidalcheck **655/655** (the two #3357 head pins read source
    lines — head base stayed 1.62; the crouch is legs/torso/arms). scoutcheck
    **32/32**. eslint + the three scoped gates warnings-only = identical to
    main; build 8.6 s.
- **Scout record (#7294)**: README gained a `## Honest gaps` section
  (parseGaps read 0 before — the shelf LOOKED dry); five player-visible
  bullets, top one struck as this session's ship. `scripts/scout-log.json`:
  `TidalRush {last: 2026-12-14, found: 5}`. OPEN gaps = the next lane's routed
  work list: roost/spray language (popcorn blobs, no sheet roost off the
  hull), diamond-lattice sun glitter at grazing angles, phone-width toasts
  colliding with the SCORE/SPEED boxes, empty horizon (flat grey domes, no
  shore band — Jon's #6168 item 4).

## Harness facts learned

- **A silhouette fails on reach first**: measure joint→target distance against
  limb length before tuning angles. The old arm could not touch the bar; no
  pose tweak would have saved it.
- **tidalcheck pins read SOURCE LINES** (#3357 matches `headPivot.position.y
  = 1.62…` by regex): a cosmetic rest-height change turns two pins red. Keep
  pinned constants; move the pose around them.
- **The never-dry kick is a snapshot**: the warden's tick predates lane claims
  by minutes. Re-derive with `node scripts/idle-kick.mjs` at claim time; if
  the verdict changed, follow the LIVE verdict.
- **CI contention is real**: PR #7341's `static` sat in_progress ~20 min on
  the per-game ladder (one game/min) under four lanes' PRs at once. forge-merge
  polled it correctly; do NOT hand-roll the wait (#3120), and do not re-run.
- Screenshot latency (~0.5–1 s) misses sub-second air windows: poll
  `__tidalTest.probe().airborne` in a tight loop and shoot inside the window.

## Board state at write time

- **#6168 OPEN** (standing flagship; PR #7341 says Part of). `building`
  removed at wrap — the four open README gaps are the routed work list.
- **#7335 / draft PR #7340 belong to lane d** (claim kept, WIP checkpoint
  `f9fe0fd` on `forge/bbble-escape`) — never touch BubbleBobble this session.
- Lane d's parked report (11:59Z) carries no open questions; nothing to fold.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot c this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time the four open scout
gaps in TidalRush's README are the freshest unowned items; the picker routes
them via weakestStage once a free lane draws.

## Handoff facts

- Slot c worktree `retrogames-forge-tidal-scout` REMOVED at wrap (mergeclean
  detached + deleted the remote branch; `git worktree remove` finished the
  local side). No slot-c worktree squats.
- Main checkout: detached at origin/main `d0ffc58`, clean tree + this
  committed STATE.md.
- Dev server ran on **5181** (log /tmp/forge/dev-c-5181.log); stopped with
  `scripts/devstop.sh` at wrap — never pkill -f.
- Scout shots in `/tmp/forge/scout/` (before/after: cruise, carve, air,
  phone) + driver `/tmp/forge/scout-run.mjs` — scratch, not shipped.