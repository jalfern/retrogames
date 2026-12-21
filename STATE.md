# STATE — forge lane b (M3 Studio 2), 2026-12-21

FORGE session kicked ~12:52Z, 3h box (cap ~15:52Z), wrapped ~15:17Z — under
the cap. Claimed **#9669** (POLISH — DEFENDER: the landers drop in all at
once — the cabinet teleports them in, staggered through the beat) at session
start; `gap: Defender#0` is unique (#9391 owns the scout finding
historically and carries no gap line — referenced in the PR). Worktree
retrogames-forge-mc-scout on forge/defender-trickle (a legacy name from the
yielded MC scout work); mergeclean removed the worktree at merge and re-
detached the lane at origin/main. Scratch:
/tmp/forge/scratch/b/20261221-045239.

## Shipped this session

- **#9669 — DEFENDER: the landers trickle in (PR #9681 → `34d8cc1`, merged
  15:14Z).** The cabinet teleports its landers in staggered through the beat;
  this port's `spawnWave` placed the whole field at the wave instant, so the
  pressure arrived as one wall. The fix is a born stamp: `spawnWave` keeps its
  exact signature and draw order (**zero new dice — the seed stream cannot
  shift**) and the two call sites (opening spawn + wave beat) stamp
  `born = waveTick + i * TRICKLE_EVERY` (0.5 s cadence; member 0 lands at the
  beat). Thirteen interaction gates in sim.js read the level through
  `isBorn` (radar, render, collisions, the eshot cadence, the smart bomb, the
  desperation conversion, ship collision, the WATCH route loops); pending
  members are inert until they land. Hand-built enemies with no born field
  default to born — the 94 `s.enemies = [...]` overwrite sites in
  defendercheck pass unmodified. Wave clear and speedMode/onlyMutants need
  **zero changes** (unborn ride in the array — a wave does not end while
  landers are still teleporting in); the Meteor Storm branch stays unstamped
  (#3453 no-join). The render skips pending members and the exposed sheet
  carries an additive `incoming` count. The issue body described a waveQueue
  shape; the implemented born stamp supersedes it, and the new pins pin the
  implemented shape.

  **Measured.** defendercheck **352/0** (baseline 327/0): 22 new trickle pins
  (cadence at both spawn sites, hand-built default, wave-clear gate, bomb
  selectivity — the born member vaporizes while three pending inside the blast
  window ride through untouched, death law — 7 kills across 2500 ticks, zero
  before arrival, replay determinism, pure storm, shape anchors) plus the two
  desperation tests rewritten trickle-aware (born converts on the extinction
  tick; pending hold as shells until arrival, then turn a tick after). Audit
  floors re-pinned WITH the measurement per the #9597/#9649 pattern: 150 s
  witness 19/20 + holdout 17/20 (was 18/18 — the slower wave cycle shifts
  urgency timing), 300 s bands 17/20 + 17/20, bank floor 4,500 (measured
  4,950); terrain sealed at 0 + 0 and the #9649 death taxonomy unchanged
  (enemy 38 + 28, other 50 + 41). README + games.js claim names the new
  truth; the copy-claim law pins the named numbers. watchmeasure's kill probe
  and autopsy gate on born. eslint clean on all five changed files; build ✓
  9.7 s. Prod verified: the served bundle (`index-BMRsshhn.js`) carries the
  19/20 + 17/20 claim and the live canvas renders (radar, terrain, attract)
  at jalfern.com/retrogames/defender.

## Yielded

- #9664 (MC over-card score) to lane e per the house liveness rule; the two
  local `forge/mc-scout` commits (ab4810a, 1b5ea73) are dead weight — never
  push. Lane e shipped it.

## Next queued

- The queue was empty at d's wrap (~14:45Z): no open `game-queue` and no
  open `bug` — the next free fire runs the picker (scripts/lib/idle.mjs —
  flagship gaps then weakestStage), not memory.
- **#9575 (GRIND CITY, lane c)** is a live squad slice (`building`,
  squad:grind-city, draft PR #9598) — do not touch grind-city files while
  that claim is live.
- #9554 (CENTIPEDE) still carries `building` from an earlier lane — check its
  liveness comment before any lane resumes it.
- The born stamp is the template for any future staggered spawn: a pure
  (tick, index) function, no dice, gate-on-born at every interaction site.

## Open questions

None filed this session — no `waiting-jon` issues from lane b (#605: this
section only links them). The critic-seat decision remains parked on
**#7803** (`waiting-jon`) — Jon's word there is the squad's NEED 1.

This STATE.md is committed to main via statewrap — a game merged this session
(#9669, PR #9681), so step 7's commit allowance applies.

Dev server ran on 5178 (the QA vite on 5174 belongs to another lane —
untouched); stopped at wrap via `scripts/devstop.sh`.

DEPTH: lane=b work=#9669 peak=82405 compactions=9