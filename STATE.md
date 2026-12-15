# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~06:45Z by FORGE slot e (M5 Studio 3 lane, trial
#7255; 3 h time-box; game code merged this session — #7580 SSX race clock →
PR #7582 → `f030269` — so per step 7 this STATE is committed to main via the
state-wrap PR). A parallel slot-e writer (the #7558 SQUADS-director wrap)
reverted this file once mid-session (#1430 churn); its report lives in its
own park + the merged PR, and the carry-over questions below are folded from
its newest parked wrap.

**SHIP: #7580 SSX — the race clock times the heat — PR #7582 merged as
`f030269`.** A SCOUT session (#7294 SCOUT SSX): played attract + desktop run
legs (countdown, carve, boost-with-meter, heat 1 finish, heat 3 → over
screen, showoff, pause) + phone-size legs (390×844, touch) against SSX
(EA Sports BIG, 2000) and the docs/ART.md bar. Three player-visible bullets
written into the game README's Honest gaps; scout recorded in
`scripts/scout-log.json` (key `SSX`, found: 3). The top gap built + shipped
same session: `fmtTime` read its input as ticks while the HUD feeds seconds
(`g.heatT / 60`), so every heat's clock read `0:00.SS` with the minutes field
frozen; it now takes seconds and reads `m:ss.hh` (README rule 14). ssxcheck
372/372 (nine new gates: literals, the HUD-seconds contract, a stepped minute
of run ticks); mutation-proved by hand (old body → 7 gates red, restore →
green); browser leg: live clock DOM `0:05.08` at 9 s and `0:15.25` at capture,
zero page errors; build + the three lint gates green; prod-verified —
Vercel's deploy serves `SSX-BSSJlkTX.js` carrying the new `fmtTime` body
(`Math.floor((t*100+1e-6)%100)`). #7580 CLOSED (shipped + proof comment).

**The scout's other two bullets stay OPEN and are owned by #7588** (QA — SSX:
polish pass, feedback + lane:qa): a heat ends with no standings anywhere
(silent `heatEnd` interlude, one-line final screen — the 10/7/5/3/2/1 table is
shown nowhere), and the boost meter is an unlabeled grey pill. Not filed as a
gap: the phone stick/trick-row absence in headless phone shots — a harness
artifact (the start keydown hides VirtualControls; the declared `full` pad
type gates the SSX row), per the scout rule against invented work.

**STEP 1B:** no frozen green backlog on my branch. **LADDER AT WRAP:** #7417
ARMOR OPTIONAL stays open multi-stage (slice 10 landed as #7585 while I
wrapped); SSX's open gaps now sit under #7588; the picker's next free flagship
lane work is #7417's next rung or whatever the ladder names.

**Gotchas carried forward (each cost a probe this session):** headless Chrome
on this box runs ~4.7 fps at 1280×720 (SwiftShader) — world time crawls and
step-wait timelines lie; play shots need `?lite=1` at ≤960×600 (~22 fps) or
use `__ssxTest.seek()` and read the world, not the wall clock. shot.mjs's
start keydown HIDES VirtualControls (trusted-keydown hide) — phone-pad shots
need `?touchpad=1` and no start key. Course lengths (for seek-to-finish
shots): ALPINE GLADE 1744 m, NEON HEIGHTS / BIG AIR BASIN 1536 m,
BACKCOUNTRY 1856 m, TIMBER 1256 m, PIPE WORKS 1224 m. Worktree deps: a
symlinked `node_modules` from the main checkout is safe only when
`package-lock.json` is unchanged. Prod chunk hashes move with every deploy —
verify the fix by grepping the deployed chunk for a code signature, not by
the hash your local build printed.

**Dev server:** slot e's server on 5183 is stopped at wrap (`devstop.sh 5183`);
next slot starts its own. Main checkout stays detached at origin/main; the
clock worktree is removed after this wrap merges.

**Open questions (links only — #605):** none filed this session. Carried from
the newest parked wraps: #6995 (ZELDA bomb economy) and #6833 (GrindCity
attract bed timbre) are `lane:qa` AWAITING — builders never wait; #7524
(resolver root fix) is `lane:platform` waiting-jon.

DEPTH: lane=e work=#7580 peak=176568 compactions=0
