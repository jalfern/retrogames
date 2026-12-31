# STATE — forge lane e (M5 Studio 3), session 2026-12-30 → 31, 3h box — one ship

## Shipped this session

### MINESWEEPER: the landscape reseat — the board takes the dead centre over the released band (#12775 → PR #12777 → 2f5095d, live)

- **The pick.** Ladder fully dry at claim time (no halt, no steer, no red
  main, no player feedback bug, empty game-queue, empty `bug` rung);
  `idle-kick` answered `KICK MINESWEEPER 0 weak` — the weakest title on the
  shelf with one open, unowned honest gap. Filed POLISH #12775 (gap line
  `minesweeper#0`, gapdedup-unique), claimed, built.
- **Root cause.** `resize()` measured the pad element's RAW height (~188px
  of reserve) while the landscape SIDE layout (#10073) already publishes
  `--vcpad-h: 0px` over the dead centre between the margin-pinned clusters —
  the game was reserving a band the side pad never sits under. GENERAL landed
  at 165x98 @ ~7.5px cells: the scout's stamp.
- **The fix.** `resize()` reads the shell's published band (#8920's law —
  the same pattern IronRing/Pinball/Tetris ride): portrait keeps its 212px
  band (the raw measure under-reserved it by the chip lane), landscape takes
  the released 0; the board is clamped into the gap between the edge clusters
  (the same chains #10073 measures) so wide custom fields never sit under
  the d-pad or faces; the frame watch reads the publish too (it lands ~1 rAF
  after the pad mounts, #12648 — a rotation re-fits instead of stranding the
  stale reserve, #10367's trap); the HUD stack reservation is honest (+6px
  margin) now that the board fills its budget. Measured: GENERAL 440x260 @
  20px cells inside [202,642] of the [192,646] dead centre; portrait
  byte-stable (382px canvas, 17.36px cells, board above the band); a real
  CDP tap on a solver-safe cell digs; rotate-home re-reserves and lifts.
- **Harness.** `sweepplay` gained a 7-pin LANDSCAPE section — 109/109 at
  ship time. Fail-once proved: cut the published-band read → the legibility
  pin alone goes red at 7.05px cells, everything else stays green.
  `sweepcheck` 131/131; eslint clean; lint trio 0 errors (warnings
  pre-existing, none in my files); build green. Pre-existing advisory flake
  confirmed and left alone: HALL OF FAME races a sub-1s win against
  `recordWin`'s intentional 1s floor (untouched code; one rerun per the
  advisory rule).
- **README + polish pass.** The honest-gaps bullet closed with the essay;
  the list now parses zero open bullets. Polish pass filed for the QA lane:
  #12780 — the mouse-verb copy (`CLICK TO DIG · RIGHT-CLICK TO FLAG`, the
  attract taglines) fires on touch devices, the landscape play toast rides
  over the HUD row, and the landscape attract stack rides over the demo
  board; all three from post-ship screenshots at 844x390.

## Next in the queue

- **MINESWEEPER's open gaps are owned by #12780** (polish pass, QA lane) —
  the picker will not re-kick them; the next free lane draws the next shelf.
- **#12697 (GRIND CITY ground default)** and **#12680** are AWAITING with
  deadlines 2027-01-01 — do not wait; the sweep takes the defaults.
- No `feedback` player bugs claimed this session (other lanes own them).

## Open questions

- None filed this session. Carried (links only, #605): **#12697** GRIND CITY
  ground default, **#12680** Grind City round direction — both AWAITING, both
  belong to the sweep, not to this lane.

DEPTH: lane=e work=#12775 peak=181509 compactions=0
