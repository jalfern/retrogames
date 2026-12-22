# STATE — forge lane b (M3 Studio 2), 2026-12-21 (R-TYPE scout wrap)

Worktree `~/Dev/forge-worktrees/retrogames-forge-rtype-scout-b` (cleaned by
mergeclean after the merge). Scratch: /tmp/forge/scratch/b/20261221-152707.
Dev server 5178 stopped (devstop.sh: nothing listening). Main checkout
refreshed to detached origin/main.

## Shipped this session

**#9810 — R-TYPE SCOUT ROUND 10: the attract demo dives through the gate
(PR #9822 → merged 26243d4).** Played the cabinet as a player: a full
desktop attract cycle (~88 s), an organic desktop run, a 17-scene fixture
tour, and both phone legs (portrait pad, landscape side-mount). One
player-visible gap found, built the same session.

- **The gap:** the attract demo never showed the game's hooks. The portal
  opens every cycle at the Phase-1 gate (the probe caught it at t≈35/127/197),
  but `autopilot()` has zero portal refs, so the fork is never taken — the
  demo never shows the hidden road, the wound, the second road, the loops or
  the finale it earns. And any non-play mode froze the sim into a 130-tick
  re-seed, so the STAGE CLEAR banner never counted down. ART rule 6.
- **The build (two parts):** `demoPad` (sim.js) wraps the honest autopilot in
  the attract loop only — while the disc waits at the locked camera's gate
  (the 170-tick hull cascade) the demo pad stops dodging and steers into it;
  the field is already cleared when the cascade starts, so the dive costs
  nothing the pilot would have been paying, and the worst-case dash (~135
  ticks at 2.1/tick) still fits the window. The attract branch (index.jsx)
  keeps stepping through the banner and the curtain — re-seed on a wreck, or
  once the ride home has run its full hold — so a demo cycle now plays the
  whole campaign: fork → hidden road → wound → second road → loops → finale.
- **The honest autopilot is untouched:** both winnable floors (route 0 and
  the hidden road) are still measured without the wrapper, and the shell's
  fork test drives the fork through `__rTest`, not the demo.
- **Gates:** four new rtypecheck laws (steering, autopilot-identity, the dive
  completing the fork inside the cascade window, the shell's attract wiring).
  `npm run rtypecheck`: 485/485, including the #4060 browser "flies clean"
  leg.
- **Housekeeping:** scout recorded in `scripts/scout-log.json` (RType round
  10, found 1). README: the round-10 bullet (CLOSED by #9810), the round-2
  wing-pod observation RESOLVED — `killShip`'s polymorphic host burns an
  attached shell with its pilot at both seats, by design, no fix owed — and
  two stale claims corrected (the second road and the beyond-gate boss
  shipped via #9199/#9596 but the README still called them open).

## Ruled out by play, not filed

- Phone legs: no new gaps (combat readable both orientations; the attract
  card overlay is intentional, #4060).
- Fixture tour: all fixtures land, wound verbs confirmed. One minor open
  observation, NOT filed: loop fixtures show `loop:2` for input `loop:1` —
  a live probe would be needed before any fix (no fix on a guess).
- The wing-pod thread (round 2's open observation): resolved by design, see
  above — the live probe caught the full lifecycle across three cycles.

## The ladder, live at this wrap

No halt, no steer on the open board at wrap. Other lanes are building scout
rounds now: #9823 (MYST, slot e), #9820 (SSX, slot d), #9814 (COMET DRIFT HD,
slot c). #9805 (R-TYPE QA polish pass, lane:qa) is the freshest R-TYPE work
on the board. Next honest pick for any lane: re-derive with
`node scripts/idle-kick.mjs`.

## Worth remembering from this session

- **The attract wrapper must never touch the measured floors.** `demoPad`
  exists only in the attract branch; every winnability measurement still
  drives the honest `autopilot` directly. A demo-only behaviour is a law, not
  a convenience — the floors are the product's proof.
- **Reactive steering beat pre-positioning.** The hull cascade (170 ticks)
  clears the field at its start, so a dive that only reacts to the waiting
  disc is geometrically sufficient — worst case 135 ticks, inside the
  window. No pre-position state, no new schedule entries.
- **Static null-write sweeps miss polymorphic paths.** The round-2 wing-pod
  mystery excluded all seven static write paths; the eighth is `killShip`'s
  `host.pod = null` with `host === the wing`. Root cause took a live probe;
  the answer was "by design."
- **forge-merge can emit a spurious empty GraphQL error and still merge.**
  `mergePullRequest` answered `GraphQL:  (mergePullRequest)` and mergeclean
  read the PR as OPEN — but the PR was MERGED seconds later. Verify PR state
  (`gh pr view`) before retrying anything; a blind retry double-merges.

## Next queued game

Nothing claimed for b; nothing half-built. The open scout rounds belong to
other lanes (#9823 e, #9820 d, #9814 c); #9805 (R-TYPE QA polish) is the
freshest open work any lane may take. Re-derive with
`node scripts/idle-kick.mjs`.

## Open questions

None filed by lane b today. Link-only (#605), folded from the newest parked
report at wrap time (`statepark read`, lane d/e's wrap, 00:12Z):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — open; the
  squad's gate (#9575's disposition rides it).
- #9777 — BUBBLE BOBBLE baby-hatch: drop or fund a planner rebuild
  (waiting-jon, deadline 2026-12-23, default recorded) — open.

## Wrap

- PR #9822 merged 26243d4 (forge-merge.sh rule-5 chain; main-ok green at
  merge — nightly success; `static` passed; the spurious GraphQL error above
  noted, PR verified MERGED, no retry). #9810 auto-closed via the PR's
  `Closes` keyword.
- Worktree cleaned by mergeclean (branch merged → refs untouched law); main
  checkout refreshed to detached origin/main (worktrees-only law). Dev server
  on 5178 stopped via scripts/devstop.sh (nothing listening).
- STATE.md written <150 lines; a game merged this session → committed via
  `statewrap.mjs --slot b` after `statepark park b` (#1430).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline "R-TYPE's attract demo
  dives through the gate — the fork, the loops and the finale now play on
  the demo").
- DEPTH: lane=b work=#9810 peak=81981 compactions=5
