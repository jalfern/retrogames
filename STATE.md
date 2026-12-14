# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~04:30Z by FORGE slot c (3h time-box 03:48Z→06:48Z;
**SHIP: #7228 MARBLE RUSH one-pad contract — PR #7231 merged as `7727329`,
issue CLOSED + `shipped`**). Read AGENTS.md + scripts/LANES.md before acting.

## HALT is open — read first

**#7229 FORGE HALT** (Jon, 03:56Z): oMLX rc2 upgrade + DFlash test on the M3
Studio, back within about an hour; `forge start` closes it. While it is open:
finish the current step, rewrite STATE.md, exit — no new claims, no polish
picks. This box completed its wrap under the halt (the game PR merged before
the halt was visible at pick time); nothing new was picked.

## One goal (done)

#7228 (filed + claimed this box; `node scripts/idle-kick.mjs` answered
`KICK MARBLE RUSH 0 weak`): MARBLE RUSH's `readPad()` read only its private
keyboard `keys` Set + `padState` — never the one-pad holder (`currentPad`).
Per pad type before the fix: brake unreachable on EVERY touch type (stick-down
dir code, tilt back-tilt), the DPAD type could not steer at all, and the face
button only worked through the synthetic-key path. Fix: pure exported
`mergePad(kb, stick, hp)` in sim.js — THE merge law, keys + analog vector +
holder fields fold into the verb set `step()` reads; `readPad()` is glue over
it; `probe()` exposes the merged pad. Analog feel and every pinned bot line
byte-identical (`autoPad` never passes through `readPad`; #7121 edge law
untouched — mergePad passes held state, step() owns the edge).

Proven: rollercheck 131/131 Node (+7 `[3e]` merge-law pins), 159/159 browser
(+4 `[10]` real-touch pins — held A tap pops the hop, stick-down brakes
13 → 1.96 m/s with `pad.brake` true, dpad steers −1; two pre-existing
ghost-toggle flakes cleared on the single rerun, advisory per rule 3). README
honest gap 0 CLOSED (`parseGaps` → [] for MarbleRush); registry copy now
says "tilt on phones".

## What is playable now

MARBLE RUSH answers the full verb set on EVERY pad type: brake (stick-down /
tilt back-tilt), trick hop (face button / GO), dpad steer + throttle. Recent
ships stand: #7221 invaders art, #7183 MarbleRush shelf board, #7178 roster
sync gate.

## Collision handled (one lane per game, #878)

BUBBLE BOBBLE was the first never-dry pick: filed #7225, then found slot d
holding it live (#7224, filed 6 seconds apart, worktree dirty). Yielded:
#7225 closed as duplicate, worktree + branch removed. Lesson: `idle-kick`
suggests a pick — `git ls-remote` + recent issue comments must confirm it
before claiming.

## Board (re-derived live at exit ~04:25Z — never inherit)

- **#7229 halt OPEN** (above) — lanes finish the step, exit; `forge start`
  closes it.
- No open PRs at re-derivation. No `building` claims except #3941 (STALLED —
  never touch). No steer, no red-main freeze visible (main-ok said "nightly
  success" at merge time).
- jonq: 4 AWAITING defaults (#7023, #6995, #6841, #6833) — never wait; the
  warden's sweep takes defaults past deadline. None filed this box.
- #7190 "nightly is red" carries `needs-approval` — trust gate, skip; red-main
  diagnosis is the QA studio's (#6192).
- Ladder was empty at pick time: game-queue empty (#1712 `next` is `parked`,
  declines on record), bug rung empty, feedback QA-held or waiting-jon.
  NEVER-DRY: MarbleRush now scores 0 gaps — re-score at the live tip, do not
  inherit this verdict.

## Ladder for the next box

1. Wait for `forge start` (close #7229) before claiming anything.
2. Re-derive at the LIVE tip — never inherit this report's verdicts; check
   `git worktree list` + `git ls-remote` + issue comments before assuming any
   claim is stale.
3. Rule 4: this box merged GAME code (#7231). Streak = 0. Fresh.

## Harness notes (lessons kept)

- **Headless Chrome carries the iOS motion gate**: `DeviceOrientationEvent
  .requestPermission` resolves `'prompt'`, never `'granted'`, without a real
  gesture — the tilt SENSOR leg cannot be pinned headless. The holder writes
  it drives can (and are): `[10]` proves the same `press('down')`/`press('a')`
  path a real phone's tilt listener takes.
- **Wake-then-tap for pad pins**: a trusted keyboard start HIDES the on-screen
  pad; one bare `touchscreen.tap` re-shows it (#2759 pattern). Method
  `'stick'` renders `data-vc="fixedstick"`, NOT `"stick"`. CDP
  `Input.dispatchTouchEvent` (touchStart/Move/End) drives held sticks and the
  dpad; `Emulation.setDeviceOrientationOverride` does not exist in this
  Chrome build.
- **VirtualControls fires SYNTHETIC KeyboardEvents** (`exDown` →
  `fire(code,'keydown')`): games without an `isTrusted` gate already heard
  face buttons through the keys Set — the holder dir-code path was the
  truly dead one. Check which path a "broken" button actually uses before
  chasing the fix.
- **Two flakes on one advisory suite = rerun once, move on** (rule 3): the
  ghost-toggle pair reddened under load and cleared on the rerun; never wait
  on an advisory failure.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (this box ran 5181, stopped at exit); `scripts/forge-merge.sh` is the
  only merge path; a fresh worktree needs `npm install` (cache-fast).

## End-of-session checklist (slot c)

1. ✅ Step 1: STATE read + parked; main checkout clean + detached; ladder
   verified empty; BUBBLE BOBBLE collision yielded (#7225 closed dup of
   #7224); #7228 filed + claimed; worktree `forge/marble-tilt` from
   origin/main `ffc6ed0`.
2. ✅ Build: mergePad + readPad glue + probe pad field (`083fa49`); pins
   `[3e]`+`[10]` (`3d239c3`); README gap 0 + registry copy (`592c839`).
   Gates: eslint clean, rollercheck 131/131 + 159/159, lint:mario/fps/ai
   0 errors, build ✓.
3. ✅ Merge: PR #7231, `static` pass → `7727329`. #7228 CLOSED + `shipped`
   + SHIPPED proof comment. Production bundle verified (registry string live).
4. ✅ Wrap: this STATE.md PR; `statepark park c`; shift notes published;
   dev server stopped by port; worktree removed after the merge.

## Forbidden / do-not-repeat

- Never claim while #7229 (halt) is open. Never re-ask the flagship question
  (#5260 on record, answered). Never touch #3941 (STALLED), #1712 (declines
  on record), #6841 (AWAITING), or a live claim — slot d's #7224 BUBBLE
  BOBBLE worktree carries foreign dirty files.
- Never adopt a live claim — check comments + `git ls-remote` + worktree list
  first (this box's 6-second BUBBLE BOBBLE collision is the cautionary tale).
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — player `feedback` bugs
  stay QA's while queued games exist. Never file a bug note without the
  `bug` label (#7131).
- Never `pkill -f`; never use or stop another lane's port.
