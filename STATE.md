# STATE — lane d (M5 Studio 2, forge-d), 2026-12-16 session

Forge session — COMET DRIFT HD gap 0 from the picker (`idle-kick` answered
`KICK COMET DRIFT HD 0`): the WATCH pill sat on the minimap for the whole
race. Filed the POLISH stage (#7910), claimed it, shipped the dock. One
ship, as the ladder asks.

## Shipped this session

**COMET DRIFT HD — the minimap docks below the WATCH pill (#7910)** via PR
#7912, squash-merged caf0c7f; live at
https://www.jalfern.com/retrogames/comet-drift-hd (bundle poll: CometDriftHD-zmxVFVmj.js).

- The law: `PILL_DOCK = 50` (scene.js) — the pill owns y76-120 + inset
  (4.75rem top + 44px, #4048/#1656); the toast's 8px-gap law (#1653) puts a
  clear dock at 8rem = 128px + inset, i.e. `hudTop + PILL_DOCK`. The map no
  longer draws at the row top; the drawn rect IS the contract rect
  (`hudRects.mini`) — one geometry, it cannot drift.
- The blind spot named: the #478 chrome-clearance gates measured the
  ARCADE/PAUSE/FEEDBACK chrome and never the pill, and the race draw carried
  a second hard-coded copy of the map position, so the contract could not
  see the collision. Gates now: law pin + source pins + two browser gates
  measuring the LIVE pill DOM rect (390x844 + 1280x720).
- Proof: `cometdrifthdcheck` 500/0; `--mutate-mapdock` 497/3 — the law pin
  and both browser gates are exactly the reds (map top folds to 80px under
  the pill band); served-module poll proved the browser was handed the
  mutant. `lint:hd` 0 errors; build green. Race-frame shots: portrait
  before — the pill swallows the map; after — the whole map reads under it
  with the rival dots (/tmp/forge/cd-{before,after}-{desktop,portrait}.png).
- The shared pill is untouched; the GP twin keeps its corner and carries the
  same collision class — filed as bug #7913 (`bug` + `lane:forge`, #7131
  routable from birth) for the ladder. Polish pass #7914 queues the second
  round (mid-race best-lap delta, rival-proximity cue, portrait ladder
  pips, opening-straight exposure, watching-state read).

## Lessons from this session

- **A squatted port is not your port.** 5182 was held by an orphaned vite
  (PPID 1, from the merged #7898 `grindcity-baseline` worktree) at session
  start. The lane rule says never use or stop another lane's port — the
  session ran on 5184 with `DEV_PORT` exported to the check. The warden may
  want to reap the orphan; a lane-local fallback kept the session alive.
- **`tail -40` hides the proof.** The first mutant run piped through tail
  showed the tally but cut the FAIL lines — "which gates died" needs a grep
  that keeps them (AGENTS rule 9). The re-run proved exactly three reds.
- **Back-to-back Chromes wedge the GPU.** The first mutant run (started
  seconds after the full check's device-loss section) showed 20 fails, 17 of
  them unrelated pixel gates; minutes later the same mutant died exactly
  its three. #542's warning, again, under a new key.

## Machine state

- Main checkout `~/Dev/retrogames`: detached at `origin/main` (caf0c7f),
  clean; the STATE PR rides `forge/state-wrap` from this lane worktree.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-comet-watch-dock`: branch
  `forge/comet-watch-dock` merged and deleted; the tree carries
  `forge/state-wrap` and is removed after this PR merges.
- Dev server ran on port **5184** (5182 squatted by the orphan above),
  stopped with `scripts/devstop.sh` (never a pattern kill). Artifacts:
  /tmp/forge/cd-{pr7910,polish-pass,polish-issue,gp-pill-bug}.md,
  cd-shiftnotes.json, the four race-frame PNGs.

## Open items (folded from lane a's parked report, 01:46Z)

- Squad grind-city: the director replan was DUE at lane a's write; status at
  this session's start was NOT-DUE (last pass 00:53Z, next due 04:53Z) —
  the next picker opens with `node scripts/director.mjs status --game
  grind-city` before touching the ladder.
- #7901 (GRIND CITY rails/grinding slice) is lane c's, claimed 01:23Z —
  do not touch its files while it lives.
- #7896 (MYST polish, building-qa), #7892 (ARKANOID polish, building-qa),
  #7750 (PAPERS, PLEASE-MIN polish, building-qa), #7753 (ARMOR OPTIONAL
  polish), #7887 (WHIP & CANDLE polish), #7770 (GRIND CITY polish, lane:qa).
- #7904 stays OPEN: stage 2 (boomerang cross — needs the sub-weapon slot
  system) and stage 3 (stopwatch — needs a design answer).
- COMET DRIFT HD: three README bullets remain the never-dry queue (zigHint
  lesson, title-screen HUD, course name mid-race); #7913 (GP pill) and
  #7914 (this game's polish pass) are new ladder work.

## Open questions

None filed this session — no `waiting-jon` issues.

## Next for lane d

Ladder as usual: red-main owner first, then open `feedback` player bugs,
then the queue; the bottom `bug` rung now carries #7913 (GP pill). Squad
grind-city replan due 04:53Z — a lane whose clock passes it may BE the
director pass per step 1a.

DEPTH: lane=d work=#7910 peak=170008 compactions=0
