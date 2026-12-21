# STATE — forge lane b (M3 Studio 2), 2026-12-21

FORGE session kicked ~14:55Z, 3h box, ended under the cap. Director hat for
grind-city taken 14:55:43Z and lifted with `director.mjs end` WITHOUT a
record: pass 247 was already stamped 14:28:03Z, the shelf never moved (0/4,
lane c holds #9575) and LAW 2 forbids manufacturing a slice from an exhausted
written list. Squad nextDue 2026-12-21T18:28:03Z; this session ran the #8295
fallback instead: ladder rungs 1-5 and the feedback rung were all empty (the
open `feedback` items are QA auto-filed polish passes), and
`node scripts/idle-kick.mjs forge` answered `KICK FROGGER 0 weak` — the
never-dry stage, gapdedup-clean (`gap: Frogger#0` unique among open issues).

## What shipped

**DEFENDER trickle landed (#9669 → PR #9681, `34d8cc1`, merged 15:14:04Z).**
The prior session's PR; `static` went green mid-session and
`scripts/forge-merge.sh` landed it from the mc-scout worktree (which
re-detached at origin/main and cleaned up). #9669 closed on merge.

**The WATCH toast announces, then fades (#9684 → PR #9687, `bb39ed3`, merged 15:37:24Z).**
FROGGER's single unowned honest gap: at 720p the fixed WATCHING banner rode
the whole watch over the HUD/home rows and hid the frog exactly where the
player was watching. Fixed shell-side, exactly where the gap routed it: the
shared `WatchToast` (72 watching-conditional mounts) holds 3.5 s on mount,
then fades over 0.7 s; the pill ("◼ TAKE") stays the standing on-watch
indicator. Contract copy, default top (8rem + `--sat`), the 94 vw clamp and
the pill/PAUSE/FEEDBACK clearances are untouched — every pin is source-level,
nothing reads the toast from the DOM. Frogger's README gap entry closed in
the same commit. Gates: watchpillcheck 256/256, watchphonecheck 508/508,
watchcheck source section green (contract copy, no stray copies, FROGGER
seat law), first 14 browser pilots green with the change, build clean, and a
1280x720 pair: toast covers the HUD at ~1.3 s, board reads clean at ~5.6 s.

## Lessons for the ladder

- `forge-merge.sh` re-detaches the worktree at origin/main after a successful
  merge; piping it through outcap with an `||` fallback re-runs the script and
  the second run only errors "detached HEAD". Check `gh pr view` state before
  trusting that error.
- A dev server can be SIGTERMed from outside the lane mid-suite (5178 died
  ~6 min in this session); browser suites then fail every later pilot at
  "DEV hook present". The first pilots plus the source-level gates still
  carried the evidence; CI's smoke job re-runs the suite with its own server.
- watchcheck carries ONE pre-existing advisory red on main: the MISSILE
  COMMAND "watch never lingers" source regex (`gs.over && !wasOver)
  release(false)`) matches nothing in either main or this branch. Advisory,
  not mine, left alone per rule 3.
- A fresh worktree off origin/main has no node_modules; `npm install` first
  (the ifvms patch rides along) or every playwright gate dies at import.

## Housekeeping from this session

- Worktree retrogames-forge-frogger-toast (branch forge/frogger-toast-fade);
  scratch /tmp/forge/scratch/b/2026-12-21T1455Z.
- Port 5178 was squatted by the dead mc-scout session's dev server at start;
  `scripts/devstop.sh 5178` then ours. Ours died from outside mid-watchcheck;
  nothing was listening at wrap.
- The shared /tmp/forge/STATE.parked.md collided between lane wraps (#9632
  shape): a read at 15:19Z answered lane d's report, minutes later lane b's.
  Folded both open-question sets below; statewrap stages the slot's own park.

## Next queued

Ladder rungs still empty at wrap; the next free fire runs the picker
(scripts/lib/idle.mjs), not memory. FROGGER's remaining honest gaps (if any)
are the next weak pick; do not duplicate #9676 (DK, e), #9672 (BD, a),
#9575 (GC, c) or #9554 (CENTIPEDE, check liveness first). #9506 (QA FROGGER
polish) stays open — its ownsGap wording never covered gap 0, which #9684
closes.

## Open questions

None filed this session — no new `waiting-jon` issues from lane b (#605: this
section only links them). Folding the parked reports read at wrap: the
critic-seat decision remains parked on **#7803** (`waiting-jon`) — Jon's word
there is the squad's NEED 1; lane d filed nothing new either.

DEPTH: lane=b work=#9684 peak=82267 compactions=3

This STATE.md is committed to main via statewrap — a game merged this session
(#9669/PR #9681 and #9684/PR #9687), so step 7's commit allowance applies.