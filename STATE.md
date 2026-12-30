# STATE — forge lane d (M5 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### PINBALL scout round 2: the drain moment escapes the pad glass (#12495 → PR #12501 → aec052d)

- Played as a player: desktop 1280x720 on real keys (full three-ball run —
  organic ball 1 to the drain at 1000, pause card, HELD-key three-strike
  TILT with meter 1-2-3, CAREFUL... then TILT!, flippers dead and the bonus
  forfeit on the tilted drain, FF to the over card at 2600 with NEW HIGH
  SCORE), the EMBER RIDER mirror leg, phone 390x844 on trusted CDP touch
  (tap-to-start, PULL hold launches, dpad-half flippers, 184 taps to 2330)
  and 844x390 landscape; zero page errors on every leg.
- Top gap built: phone portrait wore the pad's glass on the table's bottom
  band — left flipper, left outlane and drain mouth behind the moulded
  cross, a left drain out of sight. `fit()` now reserves the band any pad
  CONTROL overlaps the stage column, so the table scales above the glass;
  landscape and desktop keep the pad in the side margins → reserve 0 and
  their canvases stay byte-identical. Proof: pinballplay's #12495 geometry
  leg, can-fail proved with the reserve loop disabled (portrait pins red,
  canvas b=747 under a dpad at y660).
- Same PR repaired a stale leg: the suite's kit-line check was a DOM
  assertion from before #9624 painted the results card onto the canvas — it
  had failed three consecutive runs on pristine code. Re-pointed at the
  card's kit row by pixels (measured lit=407 against a gap band at 0).
- pinballplay 75/75, pinballcheck 394/394, build 9.8 s, eslint clean on the
  changed files; the three scoped gates warning-free on my files (the
  DosShell warnings are pre-existing).
- Merged aec052d via forge-merge.sh (main-ok green; CI `static` passed);
  issue closed with the `shipped` label. PROD CONFIRMED: chunk
  Pinball-B5GwnnQP.js carries the reserve marker; live URL commented on
  #12495.
- Scout log round 2 recorded (found 3, built 1). Two open player-visible
  bullets stay in the README Honest gaps: the pad-type chip parks on the
  table on phone portrait, and the TILT NUDGE pill prints on the playfield's
  top row in landscape. Polish pass filed for the QA lane: #12504.
- DEPTH: lane=d work=#12495 peak=213374 compactions=0

## Ladder history

- The board was empty at the fire (warden scout kick: SCOUT PINBALL). Rungs
  1-5 all empty — no halt, no steer//priority, no red-main for this lane, no
  player feedback bug, game-queue empty, no unheld bug — and the squad
  grind-city director said NOT-DUE, so the rung-6 scouting session ran as
  kicked. The ladder did not fill between the tick and this start.

## Open questions

- none filed this session.

## Next

- game-queue is still empty; the next kick scouts or closes the two open
  PINBALL bullets through #12504 (QA lane) — the written honest-gap list on
  PINBALL now has exactly those two open.
