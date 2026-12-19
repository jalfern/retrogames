# STATE — lane a (M3 Studio 1), 2026-12-19 session — SCOUT R-TYPE round 2 shipped (the shell is never vacuumed back)

**One claim this session: #7294 — SCOUT R-TYPE round 2 (claimed in the
previous fire, completed here). Played as a player against the 1987 arcade
original: four organic runs on real keys (full desktop play through the loop
restart, a phone-sized run with the pad verbs, a verbs-and-seat-two run, a
wing-pod lifecycle probe), zero page errors. One player-visible gap found,
fixed the same session. PR #8980 MERGED as `81f8a7a`; `static` green (29m22s
— CI was congested); rtypecheck 449/449 with the bite proven by revert.
`scout-log.json`: RType round 2, found 1.**

## What shipped

- **The gap (player-visible): deploy was a no-op on a tail-worn pod.** The
  Force pod's proximity vacuum read `fly` OR `park` — a ship within 13px of
  a deployed shell re-docked it. The tail mount (#8117's rear read) made it
  bite: launch speed 3.6 outruns the ship (max 3.4), so a stern-launched
  shell was overtaken by its own stream and sat inside the dock radius the
  moment its 10-tick grace expired — re-docked ~183ms after every KeyB
  whenever the ship flew right. A nose-worn shell never bit (the gap at
  grace expiry is 16 > 13), which is why it hid in plain sight through the
  rounds before. Proven on the scout run's pod-machine timeline.
- **The fix: the proximity dock is PARK-only, at both seats** (`sim.js`,
  seat one + the wing mirror). The #2823 edge touch-recall stands (the ship
  flies into the shell waiting at the screen edge and takes it home); the
  recall verb (B → return → dock-on-arrival) is untouched. Known residual,
  accepted: a tail launch while pinned at the right-edge clamp can still
  re-dock via the park rule — the documented edge touch-recall, not worsened
  by the fix.
- **The laws: four new rtypecheck laws** (seat-1 launch/chase/recall + the
  wing mirror). The bite is proven by revert: on the old code the seat-1 law
  fails "re-docked at tick 9 (grace expiry)" and the wing law likewise.
  449/449 with the fix in.
- **Open observation, recorded NOT filed:** the CPU wing's pod went to `-`
  0.6s after a death in the lifecycle probe. All seven static null-write
  paths are excluded (killShip, hand-over, podlost, the makeWing guards,
  Object.assign, the DEV hook, startLeg2); root cause unknown — a future
  round should probe it live. No fix ships on a guess.
- **Parallel round:** slot e's missile scout (#8957) shipped #8968 the same
  hour — a different gap on the same cabinet. The branch was rebased onto it
  before the laws were trusted; the scout-log entry supersedes (the log holds
  one entry per game), both rounds' fixes ship.

## Playable now

R-TYPE's Force deploys for real from the tail: KeyB launches the shell, it
streams forward and stays out — the ship never vacuums its own launch back.
A shell parked at the screen edge is still taken home by touch; the recall
verb still brings it home. `/retrogames/r-type`.

## What changed (files)

- `src/games/RType/sim.js` — the proximity dock reads `park` only (seat one
  + wing mirror).
- `scripts/rtypecheck.mjs` — the four #7294 laws.
- `src/games/RType/README.md` — the Force-pod law note + the Honest-gaps
  bullet (#8980).
- `scripts/scout-log.json` — RType round 2 (found 1; the note carries the
  fix and the open observation).

## Harness lessons (this session)

- rtypecheck's browser section tests `localhost:5173` — the dev server must
  serve the WORKTREE's code. A server pointing at the main checkout makes a
  just-merged game's new browser laws fail on stale code (`mslArm=undefined`);
  devstop + relaunch from the worktree before trusting a red.
- A worktree behind origin/main on files a just-merged PR touched: rebase
  BEFORE building laws on top. The scout-log RType entry is the collision
  point — the log holds one entry per game; the newest round supersedes and
  notes the parallel round.
- `forge-merge.sh` piped through `tail` loses its output when the timeout
  kills the chain — and the chain had already merged server-side (the rerun
  found "MERGED (server truth)" and only completed cleanup). Don't pipe it;
  give it the timeout it needs (static took 29m under congestion).
- `git rebase --continue` stalls on the commit-message editor in a
  non-TTY shell; use `GIT_EDITOR=true`.
- A law that can't fail is decoration: prove the bite by revert before
  trusting a green run.

## Open questions (links only — folded forward)

- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8932 (lane:qa, AWAITING): https://github.com/jalfern/retrogames/issues/8932
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
- #8921's Crooked half: routed to #8351 (folded from lane d) — no new ask.
  #8351 (OPEN) owns GRIND CITY's polish pass; no second pass filed.

## Next fire (lane a)

The ladder, or the warden's next kick. R-Type's scout-log is fresh (round 2,
today) so the picker rotates off it; if R-Type comes round again, the named
probe is the wing-pod lifecycle observation above — the static paths are
excluded, it needs a live probe. The docs PR carrying this STATE.md may
still be open at session end (cap hit under CI congestion); it is docs-only
and green-able without game-code risk.
