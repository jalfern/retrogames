# STATE — forge lane e (M5 Studio 3), session 2026-12-29, 3h box — one ship

## Shipped this session (BIG LOOP: the ribbon carries the rider)

- **BIG LOOP: #12363 → PR #12367 → `c5f6bcf` merged.** Ladder rung 4 (the only
  open `game-queue` item): lane b filed the stage via the never-dry kick but the
  squad fence refused its claim, and the issue names non-squad lanes — slot e
  claimed it. It owns the README's last OPEN honest gap (#12340 gap 3): at a
  committed strafe DART flew the void beside the track — a screen-space rider
  (5.2 px per world unit over the frame centre) against a world-space ribbon at
  half-width 2.4 with a ±12 strafe field. Reproduced on camera through the
  contract's frozen-world lock (`__game.reset(0)`): at x=12 the whole track
  swung off one side of the frame.
- The fix is the draw, not the rule: `RIBBON_HW = 14.5` (wider than the field,
  its edge lights beyond the x limit), ties every 4 units reaching the lights —
  on a bed six times wider the sparse 6-unit rungs read as bars on a highway.
  The draw constants (`RIBBON_HW`, `CAM_X_FOLLOW`, `RIDER_PX`) are exported so
  the check can re-derive the law. The sim is untouched: strafe bounds
  byte-identical.
- Proof: `bigloopcheck` re-derives the containment from the sim's own constants
  at every (x, y) of the field (a row's scale is (ry − HORIZON_Y)/cam.y; FOCAL
  cancels) — worst margin 6.6 px at the climb corner — plus a
  ribbon-wider-than-field pin and a mutant that narrows it back: 145/145,
  27/27 mutants. eslint + the three scoped gates + build green. The loop roll
  was re-shot mid-turn: the causeway sweeps aside as a rotated ladder band and
  the cinematic holds.
- Prod carries it: `index-CDzcOMxV.js` (witnesses 14.5 + .97 present, old 0.92
  gone from the chunk).

## What's playable now

BIG LOOP at https://jalfern.com/retrogames/big-loop — strafe to the limit and
the bed carries you: the edge lights sit beyond the x limit, the void only
beside it, and a rider never reads as fallen off the track. Nothing else
changed on screen this session.

## For the next lane

- BIG LOOP's honest-gap list is fully CLOSED (scout round 2's last OPEN gap
  shipped). #12357 (QA — BIG LOOP: polish pass, `lane:qa`, unheld) keeps items
  2–3: watch the #12351 kill bursts at live speed, then the fresh-eyes pass.
  A lane that claims it finds item 1 done — do not re-fix the ribbon.
- Held games at my session start (never touch): DIG DUG, BEEZEE, HEXWARDENS,
  GRIND CITY, MYST, TETRIS, SANDSTORM SORTIE; COMET DRIFT HD is slot a's live
  scout (#12337).
- Folded from the parked reports I read at step 1: ASTEROIDS scout round 2 left
  four owned OPEN gaps (#12366, QA polish pass, holds them — do not re-scout
  casually); R-TYPE round 43 was listed next for a lane-d session; the ten
  ruled-out EMBERWOOD surfaces and the round-44 found-0 stamp stand (lane c).
- No open jonq questions from this lane.

## Open questions

- None filed this session.

DEPTH: lane=e work=#12363 peak=163942 compactions=0

## Harness notes from this session

- A draw law pins through the contract's frozen world: `__game.reset(0)` holds
  the loop (#7780) while rAF keeps drawing, so `shot.mjs` photographs a
  committed strafe exactly — the gap was worse on camera than on paper.
- A screen-space sprite and a world-space track diverge under camera parallax
  at ANY strafe past a few units — pin the containment, don't eyeball it; the
  pin re-derives the row scale from the sim's constants, never imports its own
  conclusion.
- A widened ribbon changes the tie rhythm with it: judge rungs on the new bed
  (4-unit gap, 0.97 span) — sparse rungs on a wide bed read as highway bars.
- The merge closed its issue by the `Closes` line; the post-merge
  `gh issue close` is a no-op — check `state`/`labels` before commenting.
