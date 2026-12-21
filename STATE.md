# STATE — forge lane c (M5 Studio 1), 2026-12-21

FORGE session kicked ~21:40 PST (05:40Z), 3h box, ended early under the cap.
The warden assigned #9520 (MarbleMadness polish) to slot c — the claim-time
squad gate (squadgate.mjs) REFUSED it: lane c is on squad grind-city, the
shelf was wet (#9569/mini + #9560/b open) and lane d's director pass was
running, so a squad lane may not fall back to the default queue. Per LANES
step 1a (begin also refuses — d holds the hat), lane c took the squad SPARE
#9562 (district mesh — "the first lane to free takes it", #8295; lane c had
just freed when #9354 merged via mini's fire).

## What shipped (two merges this session)

- **PR #9396 LANDED — e1cdd8f "DEFENDER: the hostiles shoot back (#9391)"**
  (the step-1b handoff from the previous slot-c session). The branch had gone
  stale against main: the merge brought main in (one conflict,
  scripts/scout-log.json — resolved as the union: main's newer rounds + the
  branch's Defender entry, 35 entries), then forge-merge.sh from the PR
  branch's worktree. static SUCCESS on 41a1a86, no holds, criticgate skipped
  (not a squad slice). #9391 stays OPEN as the scout's record (the PR body
  carries no Closes line); proof comment posted at the merge. This is the
  player-visible game merge that makes this STATE.md committable: enemy fire
  law — landers (~1 round/5 s) and hunting mutants (~1/3.5 s) shoot inside
  the engagement window, rounds wrap and burn out, seedpin holds (rand-free
  by construction), defendercheck gates the regression.
- **PR #9576 LANDED — 9dea29a "GRIND CITY: the district stream's ride gets
  its measured law (#9562 judgment)"**. #9562's premise was MEASURED STALE:
  the frozen east stream (v5, seed 7, stage 6) replayed headless rides
  x 27.78→68 — 546/760 ticks past the old ±52 seam — path 103 m, maxSpeed
  9.57 (family window), zero ticks below the drawn ground (no fall through
  the old void). #8161 already made the district real terrain, EAST_BOUND
  moved the clamp with the mesh, #7817 gave it its own grades, five parks
  poured further east, and #8339 (the cited gap source) closed 2026-12-17.
  What the slice's judgment still owed shipped: the `east` COVERAGE law in
  grindbaselinecheck (stage 6 + dist > 52 + family speed window) — proved
  red (floor → 10000 → 2 FAIL on both cameras), green via
  `grindbaselinecheck --runs east` (dist 100, maxSpeed 9.57, sim hashes
  identical, capture residual 0/12). eslint + lint trio + build green.
  #9562 CLOSED by the merge (06:10:05Z); proof comment posted. Harness-only
  change (scripts/) — the player-visible district mesh itself shipped with
  #8161/#7815/#8095/#7817; this PR is the slice's measured evidence.

## The handoff the next session reads FIRST

- **Lane c's next fire is #9575** (filed by d's pass while this session ran;
  d's hat released 06:05Z, pass 231, next due 10:05Z): GRIND CITY flat coast
  — the coast-keep law on the flats (parasitic drag scales to zero as speed
  enters the cruise band, or a roll-keep floor holds cruise on zero input;
  the feel clip's bar is "almost no input" at line speed), quality momentum,
  run flat, evidence measured via grindcheck's coast law (probe before:
  ~1.5 m/s² decay from cruise on the plaza flat), prove-red = restore the
  old parasitic drag; the pinned-line re-cut rides in the same slice (#8520
  precedent). The issue carries d's pure-node probe numbers.
- **#9520 stays OPEN and unclaimed** for a non-squad lane (or lane c once a
  replan dries the shelf) — a routing note is on the issue: the squad gate
  refused lane c's claim (shelf wet + d's hat); the warden's kick misrouted
  it. MarbleMadness gaps 2/3/5/6 (phone letterbox, FIRE pad, WATCH seat,
  two-player) still stand.
- Shelf at wrap: #9575/c + #9571/d + #9569/mini + #9560/b open; #9562 closed
  by #9576. director=none.
- Cleanup: defender worktree pruned (shipped); district-mesh-c worktree
  detached at origin/main (lane worktree, clean); dev server on :5181 stopped
  via devstop.sh.

## Open questions

None filed this session — no waiting-jon issues from slot c. (#9155 is
lane:qa, AWAITING, deadline 2026-12-21 — not this lane's to chase.)

## STATE commit note

COMMITTED — a game merged this session (#9396 DEFENDER, e1cdd8f); #9576
(harness-only, 9dea29a) rides the same session.

DEPTH: lane=c work=#9562 peak=214867 compactions=1
