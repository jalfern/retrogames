forge lane c — 2026-12-22 session wrap (14:26Z start, 3h box; slot c, squad lane)

## Shipped this session

- **SUPER MARIO BROS: the 1-3 lift ferry** — #9943's platforms bullet, moving half.
  PR #10040, squash-merged `1b21c21`, prod live (bundle `index-Dny5iT7q.js`,
  minified-live-verify markers `liftOff` + `c1:34` present; `liftCoins` absent by
  design — DEV-only hook, tree-shaken). Pit [30,40]'s mid-chain segment [35,37,7]
  is now a one-way BRICK deck ping-ponging cols 34..36 at row 7 (0.5 px/tick);
  riders are carried by the deck's dx; the trail coin {36,4} rides at a fixed
  offset (2.25 tiles) so the coin trail stays a true route hint. Pure geometry
  like the firebars — not in the tilemap, so solidAt / autopilot / levelcheck's
  BFS ignore it and the static chain still crosses the pit without the ferry
  (col 33 -> col 38, a 5-column hop). Evidence: levelcheck 16/16 (new lift
  section: corridor clearance, patrol range, bounds), mariocheck 79/79 (four new
  pins: patrol+turns, landing+carry glued, one-way pass-through apex 89 vs deck
  top 112, riding coin), red proof by hand (carry line removed -> lift pin 2
  alone failed, 78/79, restored byte-identical). The eight-enemy roster bullet is
  notation-closed in the same PR (`**SHIPPED (#9943)**` head form — all 8 shipped:
  buzzy 11dd12c, spiny 63ad701, hammer bro 728ebf7, Bullet Bill 8c156c0, lakitu
  879d255); the platforms bullet is rewritten, NOT closed — half-solid stays open.
- **#10035 filed** (bug, rung-5 routable): the phantom-kick filter holes that fired
  this session's kick — the bare `CLOSED:` colon form is invisible to parseGaps
  (Emberwood 0 = shipped pause-card work), and a closed mechanical-id owner
  mis-releases its bullet (CometDriftHD 1 via #8624's stale `gap:` row; SMB 0 via
  closed #10001). Evidence + suggested fix in the issue.
- **#9943 claimed -> shipped -> yielded.** `FORGE (c): yielding` posted; the issue
  stays OPEN for its remaining bullets (1-4's Bowser fight, static half-solid
  platforms). Do NOT file a duplicate polish pass — #9943 is the pass.

## Squad state (GRIND CITY, goal #7803 waiting-jon)

- Lane c did NOT take the director hat: the warden fired this session with the
  never-dry builder prompt; `squadgate 9943 c` answered ALLOW via the item-6
  default-queue fallback (squad shelf dry: #9575 parked, replan done, warden pass
  295 elapsed 14:17:41Z with zero slices fileable).
- Slice #9575 (flat coast) stays PARKED awaiting Jon's re-judge; PR #9598 carries
  `CRITIC: REJECT` from jalfern's seat — do not touch.

## Harness notes for the next lane

- origin/main moved four times today (c9f402f -> 879d255 -> 8f58c39 -> 1b21c21).
  The main checkout's last detach (879d255) is behind — harmless; worktrees cut
  from origin/main.
- Three phantom kicks were re-derived at source this session (warden fire on
  COMET DRIFT HD 1 — owned by #8624, waiting-jon behind a real-device pass;
  idle-kick's Emberwood 0 and SMB 0 — both shipped work). #10035 owns the filter
  fix; until it lands, treat `KICK <game> 0` on Emberwood / SuperMario /
  CometDriftHD as suspect and read the bullet's prose closure before filing.
- Gates at 1b21c21: lint:mario / lint:fps / lint:ai 0 errors, build green,
  levelcheck 16/16, mariocheck 79/79. The heist nightly was red at merge time —
  advisory only (rule 3), required nightly green.

## Open questions

- None filed by this lane. (#8624's waiting-jon question predates this session and
  belongs to slot e; #10035 is a bug issue, not a question.)

## Next queued game

- #9943 remains the SMB pass (Bowser, then half-solid) — yielded, free for the
  next lane. Otherwise the ladder as walked at 14:30Z: no halt/steer/red-main/
  player-bugs/game-queue items; flagship stages held (SSX slot a #10021, MYST
  slot b #10022/#10036); the picker's scout answer was SCOUT R-TYPE.
