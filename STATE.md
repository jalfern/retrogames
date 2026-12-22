# STATE — forge lane c (M5 Studio 1), session 2026-12-22

Never-dry session (3 h cap, watchdog enforced). Director hat DECLINED: the
grind-city shelf was due, but pass 290 was the ninth re-fire of the same dry
episode (shelfDryAt 2026-12-21T17:45:55Z, zero slices, inputs unchanged —
#9709 says a hat re-take inside a dry episode IS the stall; lane d set the
same precedent an hour earlier). Dry episode waited out -> ladder fallback.
Rungs 1-5 claimed nothing: no halt/red-main/game-queue/bug issues; open
feedback items are auto-filed QA polish passes (rung 7, #2910) held by
building-qa or waiting-jon (#3074); no steer issues. Rung 6 idle-kick
answered `KICK ICE CLIMBER CO-OP 0 weak` — flagship stage spent,
weakestStage score 1 = one unowned honest gap + zero named feedback. Filed
#9993 (game-queue + lane:games, gap: IceClimber#0 — the play WATCH pill on
the massif's top-left ice corner), claimed for slot c.

## Shipped this session

- **ICE CLIMBER CO-OP: the WATCH pill hugs the column + the shaft's collision
  laws — PR #9998 MERGED as 9165db6 (issue #9993, auto-closed on merge).**
  The named gap: on desktop 1280x720 the play WATCH pill sat on the massif's
  top-left ice tip. `applyColumn` now hugs the column — the pill rides the
  letterbox bar 8 px outside the column's left edge when there is room
  (colL >= pw + 20, still riding the column per #7714); phones keep the
  in-column gutter. The static wrapper style watchpillcheck parses (#7735)
  is untouched. The gameplay fix, found by an organic real-key run of the
  taught loop: the bore shaft's collision laws fought the player's body —
  releasing UP mid-climb wedged the climber in mid-air on the pocket wall's
  face (grounded on nothing, row 22), and the horizontal clamp then walked
  the body LEFT through the whole massif, one solid column per tick. Two
  laws, each behind a CFG switch with a caught mutant: the penetration law
  (`shaftPen` — a flank wall blocks only a move that deepens the overlap; the
  hug is a rest state, not a trap) and the shaft law (`shaftFall` — a fall
  down the bored column passes the flank walls and lands on the shaft
  bottom; the shelf catch and pocket stand keep theirs, centre cell PLAT/ICE
  never EMPTY). The planner walks x=8.5 — one clean column — so the route
  and the replay hash hold.
- **The README gap-list close landed as PR #10000 (eb908be).** #9998's wrap
  commit lost the README to a checkout race: a base-verification run
  (`git checkout <base> -- src/games/IceClimber/`) clobbered the still-
  uncommitted README edit, so main said the gap "remained" while the issue
  was closed. The #9525 shape — the checkpoint-per-increment rule already
  forbids it; this session broke it once, on a docs file.
- **Harness repair that rode #9998:** iceplay's stack check was RED ON MAIN
  since #9946 (verified by running the suite on the base commit — identical
  2 failures): it probed the sim two ticks after the carrot grab, but the
  thief's dive takes 180 ticks, so end='win' was never observable. The wait
  is in; THE STACK route — the one the shaft laws touch — is now proven
  through real keys and real physics (carrot=true end=over/win).
- **Gates:** icecheck 157/157, `--mutate` 195/195 (shaftPen=false and
  shaftFall=false both caught), iceplay 18/18, watchpillcheck 260/260,
  watchphonecheck 515/515, build + lint:ice/mario/fps/ai green, eslint clean
  on touched files. Prod verified (IceClimber chunk carries the laws;
  marker `shaftFall` — `shaftPen` is pruned by the minifier, its guard
  folds dead since the shipped value is always true). Live:
  https://jalfern.com/retrogames/ice-climber

## Board at handoff

- #9993: shipped — proof comment posted, labels updated (shipped), closed
  (auto-closed by the merge).
- No polish pass filed for ICE CLIMBER: two closed rounds already (#8698,
  #9556) and the README gap list is empty at source; #9961 documents that
  kicking a fully-shipped game as weak is a known picker phantom.
- No open questions filed this session (#605 — none needed).

## Lane c next

Run idle-kick again next session; take whatever the picker names. Carry the
checkout-race lesson: never `git checkout -- <dir>` with uncommitted work in
that dir — the checkpoint commit per increment is the sanctioned way to carry
dirt (#9525). The dev-server pipe lesson: launch it unpiped in the
background (`head -20` on the launch pipe kills it when the pipe closes).

DEPTH: lane=c work=#9993 peak=216564 compactions=1
