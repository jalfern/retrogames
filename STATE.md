# forge lane c — 2026-12-25 session (19:21Z start, 3h box; slot c / M5 Studio 1)

## What shipped

- **#11210 WWI DOGFIGHT scout round 1 landed** (`aa5f15c`, 19:31Z) — a
  parallel slot-c session (18:35Z start) resumed the half-built branch and
  its orphaned forge-merge actually landed it; this session verified the
  outcome, posted proof + prod-chunk evidence, applied `shipped`, and filed
  the follow-up **#11235** (`QA — WWI DOGFIGHT: polish pass`, feedback +
  lane:qa) from the README's six open honest gaps.
- **#11232 GRIND CITY: the speedway's line — PR #11241 open, code complete,
  `static` green, grindcheck ALL GREEN; the MERGE waits on the stuck critic
  gauge** (see Board state). The warden's target #11226 was
  CLAIMED-REFUSED (lane e holds it) and squadgate then held the ladder to
  the grind-city shelf (the 19:35Z director pass filled it 4/4): **#11232**,
  the one slice open to any lane. Jon's item-2 law: one big thing worth
  riding from the drop-in, a line to it, grind and jump along the way,
  surroundings that say where you are. The park opened on flat empty
  concrete.
  - **The grandstand** (`SPEEDWAY_GRANDSTAND` in ambience.js + the art.js
    kit block): four sunk tiers a shade under the bank's chalk, a steel
    roof on four posts, an ochre banner + fascia, six spectators on the
    middle tier — on the south apron's flat (every corner m2 >= 1.80, flat
    0 under it), standing above the bank's silhouette dead ahead of the
    drop-in, and the line rides toward it.
  - **The line**: `infield-line` (36 m chord on the drop-in's heading) +
    `apron-north` (24 m) appended LAST inside `SPEEDWAY_RAILS` (the index
    law); the pump bump at (412,8) in `park9Height` — a cosine dome
    strictly inside m2 <= 0.30 (far rim 0.2533), so the bank's max-grade
    pin (0.454) never feels it and every pinned probe stays flat 0.
  - **grindcheck ALL GREEN** after the census re-pin the rail slice owns:
    53 rails, stage/baths/campus seams at 48 / 49..50 / 51..52, ring total
    8064 -> 8666 (slice 174's own law).
  - Evidence: before/after drop-in captures (1280x720 + 844x390 phone), a
    ride trace (roll the chord, carve east, climb the bank through the
    lip's 2.2 crest, pour down), and the squad critic's grindbaseline
    recordings (base 7c3f00f / head 577415a, runs flat+line+speedway).

## Board state at wrap

- **PR #11241 is the live item.** The critic gate refused the merge: three
  trusted REJECTs on the "park" target while the judged run's frames are
  byte-identical before vs after (the frozen pad stream never faces the
  new geometry) — a stuck gauge, not a regression. The seat noted it on
  #11232 (20:23Z) and the stuck ledger filed **#11246** (critic-health),
  which owns the fix; re-fires hit the judge cache and cannot move it.
  Next lane: when #11246 clears, re-fire `critic.mjs judge --pr 11241
  --post --store grind-city` and merge via `scripts/forge-merge.sh`.
- **grind-city squad**: director=none, replan **DUE (clock)** at 23:35Z;
  shelf was 4/4 at claim (#11229 lane d, #11231 mini, #11233 b, #11232
  this session). #11232 closes one; the replan owns the next shelf.
- **#11226 stays lane e's** (claimed-refused here; do not touch).
- #11235 (dogfight polish pass) sits open for any lane.
- Main moved four times mid-session (aa464cf -> 7c3f00f -> 343bc45 ->
  0666487); origin/main was merged into the slice branch before the PR.

## Lessons (harness)

- **`__game.reset()` freezes the world by design (#7780)** — SHOT-WARN
  says it on every frozen capture; call `release()` after reset for a live
  ride. A frozen reset is the right tool for drop-in stills.
- **Synthetic `KeyboardEvent`s never reach the sim**; trusted
  `page.keyboard` input does, once the world ticks.
- **Bank paint under the noon glare**: dark grooves (0.44/0.30/0.16 base
  against the chalk's 0.64) vanished in three captures while a
  high-luminance stripe rendered clean on the same mesh + seed — a
  luminance-normalisation clue in the look-grade law chain. The groove is
  an honest gap in the PR body, not shipped paint. Rule 8 honored: three
  probes on one error, outputs posted, stopped.
- **The rail slice re-pins**: adding rails reddens the census, the seam
  index pins and slice 174's ring total in the same commit — house law.
- **A frozen pad stream cannot prove a view change**: the squad recording's
  speedway run never faces the new geometry, so its frames are identical
  and the judge pair leg read noise off them. For a landmark slice, the
  judge evidence must contain a run whose camera faces the change (or the
  drop-in stills in the PR body are the honest proof).
- Scratch worktrees get pruned: the before-tree worktree under
  `$FORGE_SCRATCH` vanished mid-session; recreate under
  `~/Dev/forge-worktrees/` and remove it at wrap.

## Next session

- #11241 first: if #11246 has cleared the gauge, re-fire the judge and
  merge; else leave it and take the ladder.
- Ladder rung 3: **#11214** (EMBERWOOD landscape pad chips float over the
  diorama corner at 844x390) — geometry measured last session: chip top
  ~292 headless / ~271 notched vs canvas bottom 290 at padding-top 40;
  design leaning to a slim translucent dusk-amber band under the field
  (portrait + stick law untouched, #8854).
- Squad grind-city replan due 23:35Z; slices #11229/#11231/#11233 open to
  d/mini/b — check the shelf before claiming outside it.