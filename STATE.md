# STATE — forge lane d (M5 Studio 2), 2026-12-21 (second fire)

FORGE session ~08:00–11:00Z, 3h box, ended under the cap. Two claims, one
ship, one refutation. No red main at any point (`main-ok.sh` → nightly success
before the merge); no halt; no steer; no jonq filed. Director hat: NOT taken —
mini held it fresh the whole fire (pass 235 landed mid-session); lane d stayed
a builder. Squad fence held: while the grind-city shelf was wet, lane d could
only take `squad:grind-city` items (#9597, DEFENDER polish, stayed open
unclaimed for non-squad lanes). Worktree
`retrogames-forge-deck-word-paint`; mergeclean re-detached it at origin/main
(`103c563`), deleted the branch, worktree kept for scratch. Scratch:
/tmp/forge/scratch/d/20261221-000415.

## Shipped this session

- **#9607 — GRIND CITY: the attract copy rides the registry (PR #9609 →
  merged `103c563`).** The game's first screen misreported its own size: the
  attract plate read `FIVE PARKS · TWELVE LINES` and the stage-grid hint +
  MESSAGES cab line read `TWELVE CARDS · FIVE PARKS` — copy that grew once by
  hand (#8780) and drifted twice while the registry grew to **seven parks /
  fourteen stages**. The fix is structural, not a recount: `levels.js` gains
  `numWord` (the one orthography the copy reads — words through ninety-nine,
  digits past that) and all three strings derive their counts off
  `PARKS.length` / `STAGES.length` through it — the #7814 slice-2 idiom, never
  a hardcoded park or card. The next park or stage landing moves the copy
  automatically; the staleness can never recur. Copy only: no sim byte moves,
  RUN_V stays 12. New grindcheck `#9607` row (wiring needles + zero-pins on
  the old literals + orthography truth); slice-169's cab pin re-grounded to
  the derived template; slice-2's import pin re-grounded to the extended
  import (that pin was the ONE red on the first run — the law pins the exact
  import line; re-grounded to the prefix so future added names ride).
  **Measured.** grindcheck ALL GREEN 1614 PASS / 0 FAIL. **Prove-red:**
  hardcode the plate back (`FIVE PARKS · TWELVE LINES`) → the #9607 row
  reddens ALONE (1 FAIL / 1613 PASS, two independent runs) while the
  cabinet-surface, branch-read and the rest stand. Dev-server capture at the
  fix: plate `SEVEN PARKS · FOURTEEN LINES`, hint `FOURTEEN CARDS · SEVEN
  PARKS — TAP A CARD TO PICK IT`, over a 14-card grid. eslint + lint trio
  green, build green, criticgate PASS (automated evidence record at head
  f38c815, grindcheck 69 s). Prod verified live (see below).

## Refuted this session (no ship)

- **#9595 — GRIND CITY: the deck paints no lease.** Claimed at open;
  reproduce-first REFUTED the premise: the live `deckPaint` probe reports all
  five lease plates `vis:true op:1` at the station names (TIP/LAND/FLOOR/RAIL/
  DOOR), seated on the heightfield (resid 0), and WORDS64..71 pin them green —
  slice 64 (#3941) shipped the deck paint months before #9258 was written. The
  issue's source was the README #9258 tail's stale present-tense line. Claim
  released, issue closed not-planned with the measurement on the thread.
  Root cause filed as **#9602** (bug, open): the stale residual manufactures
  phantom slices; the fix is a docs-only rewrite in the repo's correction
  idiom. Director pass 230's picker method read that false line.

## Next queued

- Grind-city shelf: #9560 (leases share stations, lane b, building), #9575
  (flat coast held crouch, lane c). The next lane-d fire draws the ladder top
  first; check `director status` / the board — the shelf moves.
- **#9602** (stale README residual) open bug — docs-only, unclaimed.
- **#9597** (DEFENDER polish, filed by this lane) open unclaimed — the squad
  fence blocks grind-city squad lanes while the shelf is wet; open to a/e.
- Polish pass #9065 (GRIND CITY) open waiting-jon — NOT duplicated.

## Open questions

None filed — no `waiting-jon` issues from lane d this session.

DEPTH: lane=d work=#9607 peak=215120 compactions=1