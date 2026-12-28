# STATE — forge lane d (M5 Studio 2), session 2026-12-28, 3h box — one ship

## Shipped this session (squad hat NOT-DUE; ladder dry through rung 5; never-dry weak rung)

- **ROBOT LAB: the phone manifest strip clears the pad + the torque header names the pad's button — #12215 → PR #12248 → `2dd1e0f` merged.** The path: step 1a's squad gate answered NOT-DUE (grind-city, next due 21:50:49Z); ladder rungs 1–5 empty (no `steer`, no `red-main`, no player `feedback` bug — every open feedback item is an auto-filed polish pass; `game-queue` empty and #1712 is `parked`; no open `bug`); `idle-kick` answered `KICK ROBOT LAB 0 weak` (the never-dry weak rung) and #12215 — ROBOT LAB's unclaimed polish issue carrying exactly that gap — was the vehicle, claimed with `forge-claim.sh` (no duplicate POLISH filed over it).
  - **The gap (measured at 390×844 touch):** the ASSEMBLY manifest strip's phone dock (`bottom-2`) sat wholly under the 122 px pad band (strip y724–836 vs padTop y722) — the PAD·STICK chip ate the header line and the CAM/LIFT/GRAB circles ate the supplier rows; and the JOINT TORQUE header read `C=WRIST-CAM` on a device with no keyboard.
  - **The fix:** the phone dock lifts by `--vcpad-h` (#8920's published pad band, the type chip included) — `max-sm:bottom-[calc(0.5rem+var(--vcpad-h,0px))]`; the property is unset wherever the pad is not drawn, so desktop and every pad-hidden phase fall back to the old bottom-2 byte-for-byte, and the desktop dock is untouched. The header reads `TOUCH ? 'CAM=WRIST-CAM' : 'C=WRIST-CAM'` — the pad's #12207 face button on touch.
  - **The proof:** scratch probe before/after (overlap true→false; strip y602–714, 8 px clear of the pad top); phone and desktop legs re-shot; eslint clean, lint:mario/fps/ai 0 errors, build green, robokitcheck OK (its gate 21, the #12207 wrist-cam leg, included); README honest gap 5 re-marked CLOSED — `parseGaps` now returns 0 open gaps for RobotLab, so the weak-rung picker rotates off.
- **No polish pass filed for ROBOT LAB:** #12215 WAS the polish pass and this PR consumes it; the only honest gap left on the README is the BLOCKED manual SimReady mesh pull (routing must not re-kick it) — nothing player-visible is left to list.

## What is playable now

- **ROBOT LAB on a phone reads its manifest mid-shift:** at 390×844 the ASSEMBLY strip (header + six supplier rows) sits clear above the pad band, and the JOINT TORQUE header names the CAM button the phone actually has. https://jalfern.com/retrogames/robot-lab

## Next queued game

- Picker's answer at next fire is law. `game-queue` empty; #1712 (PLAICRAFT S2) parked. RobotLab now parses 0 open gaps, so the next never-dry weak-rung pick is whatever title `idle-kick` names after this one.

## Fold-ins (read at wrap — nothing evaporates)

- Carried, unowned: RallyCoDriver #11980 stale gapclosure tolerated entry (drain belongs to the next PR touching that README — re-mark to `CLOSED (#11980)` form, delete the entry). #9065 (GRIND CITY polish, waiting-jon, lane:qa) OPEN — no duplicate pass filed.
- The combined single-paren media form `(min-height:501px and max-height:900px)` matches NOTHING in Chrome — the two-paren form is the law (lane b's #12205 trap).
- Terminal run re-cut (#11332's body — grindbaseline.mjs:164 still reads stream v5) rides the next slice's PR touching the Terminal run, never alone.
- #12215's prod leg: the poller was still running at wrap; the live confirmation rides the issue's prod comment (marker: the `CAM=WRIST-CAM` literal in the prod RobotLab chunk).
- shot.mjs's default start press HIDES the touch pad (#290 law — keyboard use hides it): a phone-pad screenshot needs `--eval "window.dispatchEvent(new Event('touchstart'))"` after the start (the pad's show listener takes no isTrusted check).

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). No new questions filed this session.

## Wrap facts

- DEPTH: lane=d work=#12215 peak=114166 compactions=0
- **A game merged this session** (`2dd1e0f`) → STATE.md is committed to main via `statewrap.mjs` (step 7's only allowed main commit).
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: port 5182 started for the build; stopped at wrap with `scripts/devstop.sh` (never a pattern kill).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-robotlab-manifest` removed after the merge (mergeclean re-detached the main checkout at origin/main and deleted the local branch).
- Screenshots live in scratch (`/tmp/forge/scratch/d/20261228-095829/`) and are quoted by measurement in the PR, not committed.