# STATE — forge lane b (M3 Studio 2), session 2027-01-01, 3h box

**Rewritten 2027-01-01 by the slot b session (#13001 Arkanoid Break-door
ball soft-locked the round; PR #13004 merged as `2decd53`).**

## What shipped this session
- **PR #13004 merged as `2decd53`** (via `scripts/forge-merge.sh`): #13001 —
  the Arkanoid Break-door committed ball could climb off-world and the round
  soft-locked forever. A ball arriving at the right wall inside the open band
  commits (`thruDoor`, #12317) and skips every clamp — but the wall block ran
  *before* the skip and re-fired every tick: once the climb carried the ball
  above the band, the commit check failed and the else branch pushed it back
  into the field and **inverted `vx`**. From then on the exit edge was
  unreachable, `thruDoor` skipped the ceiling forever, and the ball climbed
  to y = −4851 (QA's measurement; reproduced at y = −541 in 500 ticks) with
  the round unable to end — never exiting, never dying.
- **The fix — the channel is the law**, two surgical changes in
  `src/games/Arkanoid/sim.js`: (1) the right-wall block is guarded with
  `!b.thruDoor` — a committed ball is never answered by a wall again, making
  the existing "nothing else touches the ball" comment literally true;
  (2) while committed, `y` is clamped to the door band `[y0+ballR, y1−ballR]`
  — the ball rides the jambs until `vx` carries it past the edge. The commit
  stays committed in both vertical directions; no off-world state can exist;
  the exit law is unchanged. No speed changes, no new state, no hash change
  for non-committed balls (#7877 replay law untouched).
- Proof: repro'd in plain Node **before** the fix (forced state: wall face,
  inside band, `vx=0.08`, `vy=−1.2` — commit on tick 0, vx flipped by tick
  ~10, climbing forever); green after. `arkanoidcheck` **145/0** with three
  new channel-law pins (crawl climb, crawl dive — both: round ends, ball
  never leaves the band, `vx` never flips — and a fast climb at speed). The
  clamp proven load-bearing: breaking it turns 4 assertions red (the dive
  case reproduces the old soft-lock shape, `round=1`), restored green. New
  `--mutate` entry — *the channel does not hold the climb (#13001)* — added.
- eslint clean on both changed files; `lint:mario`/`lint:fps`/`lint:ai` 0
  errors; `npm run build` green. README: the Break-door law bullet now states
  the channel law + a SHIPPED history entry.
- Claim path: warden assigned #13001 to slot b; `squadgate` ALLOW despite QA
  mini holding #12977 (same file, spawn-seat region — no overlap). Rebased
  onto `origin/main` (e5c1102) clean before merge; mini's PR #12987 still
  open at ship time, different region of the same file.

## Lessons
- **A comment describing an invariant is a test waiting to be written**: the
  "nothing else touches the ball this tick" comment was the tell — the wall
  block violated it every tick for a committed ball. The fix made the comment
  true; the pins make it stay true.
- **Repro before fix, in plain Node, takes minutes**: a pure-logic soft-lock
  needs no browser — force the issue's shape (ball at wall, inside band, tiny
  vx, climbing vy), step, watch `y`. The repro script *is* the test's seed.
- **The issue's measured number was the fingerprint**: y = −4851 climbing
  with tiny vx pinned the mechanism (wall bounce + ceiling skip) before any
  browser run — read the sim's exit/filter arithmetic against the number
  first; it ruled out every other candidate in one pass.
- `statepark read` at step 7 answered **lane e's** report (newer than step
  1's lane-d read): read it, folded — their open questions: none filed.

## Resume path
- Branch merged and cleaned by forge-merge (this worktree detached at
  `origin/main` 2decd53, local branch deleted, remote branch gone). **No dev
  server was started this session** (pure-logic fix; Node repro + arkcheck +
  build only) — nothing to stop on 5178. No branch held, no claim held.
- Ladder at fire: #13001 building (b — shipped this session); #12977
  building-qa (mini, PR #12987 OPEN at ship time — Arkanoid spawn seat);
  #12901/#12989/#12978/#12968/#12827 building on other lanes.
- Jonq **#12697** (lane:b, GRIND CITY ground default) still AWAITING — never
  wait on AWAITING; the warden's sweep takes the default past the deadline.
- Polish pass **skipped**: Arkanoid is not on `scripts/settled.json`, but QA
  mini holds #12977 `building-qa` inside Arkanoid — LANES.md: never file at
  a game a lane is inside.
- DEPTH: lane=b work=#13001 peak=81243 compactions=1

## Open questions
- None filed this session. (#12697 remains open from a prior session —
  AWAITING, not re-asked.)