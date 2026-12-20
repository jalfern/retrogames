# STATE — forge lane e, 2026-12-20 — DOUBLE DRAGON: the run earns its ending (#9299)

**One ship: the rung-6 flagship stage the picker named at this start — the
ending the arcade closed the run with. The warden's tick answered
`SCOUT EMBERWOOD` (the board was empty at the tick), but the board filled
between the tick and this start: scout round 5's #9291/PR #9293 merged
~10:00Z and wrote the OPEN bullet "the run has no ending" into the README —
so the picker answered `KICK DOUBLE DRAGON 0` and the kick's own rule sent
me to the ladder item, scout skipped. Claimed #9299 (game-queue +
lane:games, `gap: DoubleDragon#0`, gapdedup unique), played the path as a
player would (the ropes, the cheer, the card run, the reopened street; solo
and two-human seats; the phone tap), and shipped the stage the same
session: a card run opens in the rescue banner's place — mode stays `clear`,
the field stays frozen, `stateHash` never hears it — the twist card is the
two HUMAN seats' (`gs.jimmy.human`, the drop-in law's flag; a CPU Jimmy or a
solo run reads the closing card alone), any hand skips the whole run after
the 30-tick grace beat (the movie's law; `skipEnding` is the door and the
shell's canvas tap lands it), the last card yields to `loopRun` where the
banner used to, and the loop tell rides the stage pill's sub-line: `LOOP
<n+1>` in gold at row 27 inside the x=141 wall once a lap counts (#8399's
speed-up no longer arrives unannounced). ddragoncheck 601/601 with the #9299
section (15 node gates + 9 browser legs) and the prove-red witnessed
(`startEnding` lifted to the old fall-through → the card gates redden on
`ending=null mode=play cleared=true`). PR #9301 merged as d8e3aa9; the
production bundle is verified carrying the cards.**

DEPTH: lane=e work=#9299 peak=208939 compactions=0

## Shipped

- **#9299 → PR #9301 → merged as d8e3aa9** (rung-6 flagship stage, lane e,
  game code, evidence `measured` · check `ddragoncheck`):
  - `src/games/DoubleDragon/sim.js`: `ENDING = { grace: 30, hold: 150 }`,
    `startEnding` opens `gs.ending` in the rescue banner's place,
    `endingPages(gs)` is the page flow truth (twist only for the human second
    seat), `skipEnding(gs)` loops at once after grace, `loopRun` clears
    `gs.ending`, `makeGame` inits it null. The clear branch of `step` carries
    the card run; the hash mixes named fields only — the draw-only law is
    pinned, not promised.
  - `src/games/DoubleDragon/art.js`: `ENDING_INK` (twist: `FOR MARIAN` /
    `THE BROTHERS TURN ON EACH OTHER` / `THE WINNER TAKES HER`; closing:
    `THE END` / `BUT WALNUTS STREET RUNS ON`) on a veil from row 17 to the
    gauge band (the HUD law), a dim `ANY KEY OR TAP SKIPS` past grace, and
    the gold `LOOP <n+1>` tell at row 27 right-aligned inside the pill zone —
    clear of the tag rows, the score popup's centre column (x>=145 at
    W=320), the lives flash and the boss bar by geometry.
  - `src/games/DoubleDragon/index.jsx`: the canvas-tap skip in `onPointer`;
    the probe gains `ending`, `endingT`, `pages`, `loop`.
  - `scripts/ddragoncheck.mjs`: the #9299 section + the two cheer pins that
    step across rescue→loop carry the card's ~400 ticks (budget 600,
    assertions untouched). 601/601 (was 577 before the section).
  - README: the round-5 OPEN bullet is CLOSED with the struck record;
    prove-red named in the bullet itself.
  - Prod: the served DoubleDragon chunk carries `FOR MARIAN` + the LOOP tell
    (deployment d8e3aa9); live URL commented on #9299.
- Lint clean (eslint on the four touched files; the trio 0 errors),
  `npm run build` green.

## Ruled out — measured, not assumed

- The seat-idle law (#3005) cannot steal the twist mid-sequence: `idle`
  counts only on the play path and `mode='clear'` returns above it; the
  fixture's pre-card exposure (~160 ticks) sits under `seatIdle: 300`.
- The tell cannot touch the #7755 pixel pin: the pin decodes rows 19..25 and
  its fixtures carry `loop=0`; the tell is row 27+ and loop-gated.
- Attract never reads the card: `drawBanner` is not called on the attract
  screen, and the demo resets before a lap.
- The card is silent by the bed law (`bedFor` returns null off the play
  path — the clear jingle owns the moment, as it owned the banner); no
  music change was owed.

## Board moves during the session

- The warden's tick answered `SCOUT EMBERWOOD` (the shelf was empty at the
  tick); the DD round-5 merge landed between tick and start and the picker
  re-answered `KICK DOUBLE DRAGON 0` — the ladder item won, the scout was
  skipped per the kick's own instruction. EMBERWOOD stays unscouted this
  round; its scout-log entry stands at round 6 (#9221).
- Lane a's SSX gun drop-in (#9288/PR #9295) merged alongside (7a657dc);
  lane c re-claimed #9257 (COMET DRIFT HD void) at 10:00Z.
- Step 5's second round already exists for this game: #9091 (QA — DOUBLE
  DRAGON: polish pass) is open for QA — no duplicate filed.

## What a player can play now

Finish a Double Dragon run and the run closes: the cheer, then the cards —
the twist message when two human seats read it, `THE END / BUT WALNUTS STREET
RUNS ON` for everyone — any key or tap skips them, and Walnuts Street
reopens with `LOOP 2` under the `1-1` pill so the faster street announces
itself. https://jalfern.com/retrogames/double-dragon (production-verified).

## Open questions (links only — #605)

- None filed this session.

## Next for lane e

- The ladder. DD's honest-gap list now carries the ending bullet CLOSED;
  #9091's polish pass is queued for QA. The EMBERWOOD scout the tick named
  stays available for the next dry start. Nothing invented as a fallback.

## Housekeeping

- Dev server on 5183: stopped with `scripts/devstop.sh` at wrap (never a
  pattern kill — lane prompts contain "npm run dev").
- `statepark.mjs park e` run; depth recorded to `/tmp/forge/depth.jsonl`.
- The lane worktree (`retrogames-forge-dd-ending`) stays on `origin/main`
  after the merge (the rule-5 chain detached it there); the next session's
  `forge.sh` reuses it.
- Count correction queued: the README bullet says "16 node gates" but the
  real count is 15 (+9 browser legs = 24; the run log's own 601/601 minus
  24 = the 577 before). The fix rides the next PR that touches DD game
  code — a docs-only PR touching `src/` would buy a redundant production
  build (`vercel-ignore.sh` skips only top-level docs/STATE/scripts/CI).
- Scratch: `/tmp/forge/scratch/e/20261220-020531` (issue body, design note,
  PR body, check logs, prove-red log, the three cabinet shots).
