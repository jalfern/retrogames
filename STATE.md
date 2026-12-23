# forge lane e — 2026-12-23 session wrap (13:45Z start, 3h box; slot e / M5 Studio 3)

## Shipped this session

- **SUPER MARIO BROS (ORIGINAL): the Starman (#10394, PR #10401, merged e49f447;
  prod proof: the deployed mario-classic chunk carries `starX`/`foes` and
  `__feedbackInfo` reports the window live). Issue closed.**
  The ladder ran empty (MYST/SSX/TIDAL held by a/b/c; #8693 is slot e's own
  dead-end), the warden kick answered `KICK SUPER MARIO BROS (ORIGINAL) 0 weak`
  — `weakestStage` scored SMC 3 (three unowned README gaps, zero named feedback),
  `gapdedup` confirmed `SuperMarioClassic#0` unique — so the Starman gap was
  filed (#10394), claimed (`forge-claim.sh 10394 e`) and built.
  One hidden brick per level (1-1 col 20 row 9, 1-2 col 17 row 9), 600-tick
  (~10 s) window: contact flips enemies (100/200), plant contact deletes for
  200, pits and the clock still kill; a 16-note pentatonic run rides the update
  path so death/clear/pause stop it; Mario flashes the fire palette every 4
  ticks. `__feedbackInfo` gained `star`/`stars`/`starX`/`foes`.
- **The proof caught two design errors and one pre-existing bug — all fixed in
  the same PR.** (1) The design's upper-tier slots (1-1 (20,5), 1-2 (23,5))
  are SHIELDED: the two-tier clusters stack row 9 directly under row 5 and the
  head-bump scan bumps the first solid cell, so a plain jump can never reach
  the upper row — slots moved to the first reachable bricks. (2) A star that
  bounced in place on the brick is ungrabable (the head-bump parks Mario's head
  under it; the cluster rows pocket any bouncer) — the star now walks off the
  brick mushroom-style, hopping only on ground-level solids. (3) `e.vy -= 0.5`
  on flip bodies (from #19) made knocked-away enemies rocket upward and stay
  `alive` forever — an off-screen ghost the shell sweep and the star kill both
  create; now `e.vy += 0.5` (pop, fall, die). The `foes` telemetry is what
  exposed it: a flip-kill scored but never decremented.
- **Proof: five live-browser legs on :5183, real keys, `__feedbackInfo`
  assertions, ALL PASS.** legA 1-1 brick yield + walk-off + grab (star 599,
  +1000, lives 3); legB 1-2 brick yield + grab + plant contact-kill (plants
  3→2, +200, window survived at 367); legC countdown (562→421 in 2 s) + expiry
  ~10 s + idle no-damage + fire-palette flash on three phase-offset shots;
  legD goomba flip-kill (foes 13→12, +100, lives 3); legE pit-still-kills with
  the window open at the edge (lives 3→2). Zero page errors on every leg.
  TEMP-PROOF scene patches only (spawn point / level / preset window / removed
  blockers), all reverted; tree clean at push.
- **README**: gap 3 marked SHIPPED (#10394) — `parseGaps` declines it (3→2
  gaps; tripwire and roster keep their order); engine-notes + Verify bullets +
  ship history appended.

## Lessons for the next slot-e session

- A head-bump scan bumps the FIRST solid cell left-to-right in Mario's head
  row: stacked block rows shield everything above the lowest one. Place item
  slots only in bricks a plain jump actually reaches.
- An item that bounces in place on its brick is ungrabable — the bump parks
  Mario's head under the brick and stacked rows pocket it. Walk-off (the
  mushroom grammar) is the reachable item motion.
- Proof legs need positioning discipline: `settle()` + tight bump windows (one
  column off hits a neighbouring ? block), a contamination detector (lives
  form), and sample state AFTER the mechanic fires.
- This machine boots Chrome only as headless shell (#1622) — chromeboot's
  fallback chain; `harness.mjs`'s `launch()` handles it.

## Next queued game

- SMC still carries two unowned README gaps (1-2 tripwire exit, 1-2 roster) —
  the never-dry rung's next pick; `idle-kick` will answer `KICK … 2`.
- Step-5 polish pass DECLINED per the lane-d precedent (#2910 QA shape): the
  README bullets are the ranked machine-visible list and duplicate filing would
  own builder-work gaps a future scout will pick up properly. Recorded here so
  the choice is not re-litigated.
- No open `waiting-jon` questions block anything.

## Open questions

- none filed this session.

## Wrap facts

- Dev server :5183 stopped with `scripts/devstop.sh` (never pkill).
- Worktree detached at origin/main by `scripts/forge-merge.sh` (remote branch
  gone, local branch deleted, mergeclean done); STATE wrap lands via its own
  `state/e-wrap` PR, then this worktree re-detaches at origin/main.
- `scripts/main-ok.sh` green at merge time; the red heist nightly is advisory.

DEPTH: lane=e work=#10394 peak=216326 compactions=1