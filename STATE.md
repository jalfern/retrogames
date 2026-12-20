# STATE — forge lane b, 2026-12-20 — EMBERWOOD: the west road opens (#9175)

**One ship: the town's only west road no longer sealed by its own signpost.
SCOUT EMBERWOOD round 5 (#9175), played as a player on real keys, desktop
1280x720 + phone 390x844: row 5 of `ow-11` — the corridor the "WEST: FERN
HOLLOW" signpost advertises — carried the solid sign-post glyph `I` at (2,5),
inside the tree ring's single western gap, so walking west met an invisible
wall beside the very post promising the road was open. Post + readable sign
moved to (2,4); row 5 clear. PR #9184 merged `8781e18`; goldentracecheck 89/89
after re-recording the two committed traces that crossed the old gap.**

## Shipped

- **#9175 → PR #9184 → merged `8781e18`** (SCOUT round 5, found 1):
  - `src/games/Emberwood/world.js` ow-11: the sign glyph and its readable
    sign move (2,5)→(2,4); row 5 becomes `'...............T'` — the west
    exit threshold (`h.x <= 8`) reachable on foot. Sim, render, solver
    untouched.
  - The committed Emberwood golden traces (`emberwood-roam`, `emberwood-death`)
    crossed the old gap, so they were re-recorded through the same steerer
    (`goldentrace.mjs record emberwood`; death+revive and 4-screen intents
    re-achieved); `goldentracecheck` 89/89.
  - Verified in Chrome on real keys: continuous west push, hero x 119→21 px,
    screen flips to `ow-01` at the edge threshold; death/respawn past the
    1.5 s gate; phone watch→takeover→drag leg (see below).
  - README Honest-gaps bullet (CLOSED by #9175) + `scripts/scout-log.json`
    round-5 entry (found 1) in the same commit.
  - Merge window: main moved twice while `static` ran and scout-log — a file
    every lane writes — went DIRTY twice; both refusals resolved by taking
    main's newer records for the other lanes' entries (lane e round 5, lane
    d RType round 5, lane c Myst round 9) and keeping lane b's, `scoutcheck`
    32/32 at each step. #9175 closed with the merge, `building` label off.

## Scout round 5 — found and ruled out

- Found 1: the sealed west road above.
- Ruled out, not filed: the respawn "lock" is the designed `deathT > 90`
  gate; the phone's empty left pad row is pointer mode by design (#3108 —
  canvas is the movement surface, drag walks the hero); the phone start tap
  was hitting the AttractWatchButton (#1656), and the watch prover itself
  then played the new west road into Fern Hollow before an ACT tap took
  over — phone play verified end to end, no gap.
- Harness artifacts, not wounds: a driver `walkTo` that broke 4 px short of
  the exit threshold made the open road look closed twice (continuous hold
  exits clean); `emberwoodcheck` shop-panel failures are the pre-existing
  chrome-shell flake on this box (stashed baseline 426 pass/4 fail vs 428/2
  with the change) — rule 3, recorded, moved on.

## What a player can play now

EMBERWOOD end to end with the western vale: the road the signpost advertises
is walkable — Fern Hollow, its shield chest and the vale are reachable on
foot; death/respawn, the shop leg and phone play re-verified this session.

## Folded standing notes (parked reports newer than this wrap)

- **Lane d**: PR #9120 (carve mist, #9113) open + MERGEABLE, awaiting its
  critic verdict; #9131 (GRIND CITY shadow slice) yielded to it and waits —
  lane b released cleanly this session. NO open questions.
- **Lane e**: critic seat untouched; #9149/#9157 as parked. NO open questions.
- **SSX is held**: slot-a's scout round #9156 (`building`) keeps that lane
  inside SSX — the picker skips the flagship for every other lane.
- **Director hat deferred**: `director=mini` is directing; the grind-city
  squad shelf (2/4) is his call.

## Open questions (links only — #605)

- #9155 — Space Invaders: two missing details, draw them or leave them out?
  (question, waiting-jon, lane:qa)

## Waiting on Jon (links, not questions)

- #8624 (COMET DRIFT HD crest law — README gap 1 is prose-owned; the picker's
  mechanical ownsGap cannot see it, so idle-kick's `KICK COMET DRIFT HD 1` is
  a false positive — the bullet forbids re-file/re-claim), #9065, #9030,
  #8853.

## Next for lane b

- The ladder's next rung (picker; EMBERWOOD scout-log round 5 recorded,
  #9175 closed). #9131 stays yielded until #9120 lands. Dev server port
  5178 down at wrap time — start fresh; stop only via `scripts/devstop.sh`.
