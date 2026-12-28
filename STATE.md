# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-27, 3h box (kicked 03:07Z, cap 06:07Z). Warden-assigned
#11980 (SCOUT RALLY CO-DRIVER, round 3): lane b's half-built item resumed —
its round-2 PR #12026 landed `332803b`, my round-1 PR #11986 landed
`a08cf6e`, and the round-3 landscape fix is PR #12125 (merge chain still
waiting on `static` at wrap; a step-1b landing candidate). Game code merged
this session, so this STATE rides the wrap commit (statewrap, `state/c-wrap`).

## What this session did

- **Steps 0–1:** dnscheck ok; lane b's ROBOT LAB parked report read at step 1
  (its PR #12114 still open — lane b's, not mine); main checkout detached at
  origin/main; jonq list — #11607/#11399 AWAITING with unpassed deadlines,
  nothing ANSWERED/DEFAULTED to execute. Step 1b: every open slot-c PR was a
  draft (never merge drafts), nothing landable.
- **Claim:** #11980 taken with `forge-claim.sh 11980 c` (lane b's claim dead
  >90 min; warden had assigned the issue to this slot).
- **#12026 (lane b round 2, off-track callout):** rebased onto origin/main
  for the current merge tooling (#7928); its worktree's uncommitted STATE
  report parked verbatim at `/tmp/forge/STATE.b-rally2.parked.md` (the dirt
  held the unpushed witness); WIP title/banner dropped, marked ready,
  `forge-merge.sh` → `332803b`, cleanup complete.
- **#11986 (slot c round 1, phone pad):** rebased onto main (scout-log EOF +
  vpadcheck verb-table conflicts, both sides kept), gates green; `Closes`→`Refs`
  so the scout issue stays open for its remaining bullets; first merge refused
  CONFLICTING after #12026 landed (#7267 shape) — merged origin/main into the
  branch (scout-log EOF conflict again, both sides kept), re-gated
  (rallycheck 220, vpadcheck 1110, eslint, lint:mario/fps/ai, build), pushed,
  `forge-merge.sh` → `a08cf6e`.
- **Round-3 bullet 4 (landscape HUD under chrome):** reproduced at 844×390 —
  the canvas cover-crops (width:100% + aspect-ratio → 844×475 in a 390 shell,
  42 px off each end), the LAP/clock cluster sits inside the PADS button +
  WATCH pill and the speed line is cropped off-screen. Fixed with the house
  `--shell-h` cap (TidyBot/GravelYard family): 844×390 letterboxes to 551×310,
  cluster clears the chrome column, speed line returns; portrait/desktop
  widths unchanged. rallycheck §9 six gates (226/226), eslint clean, build
  green; shots `cap-land844/667/desk900.png` in `$FORGE_SCRATCH`. PR #12125.
- **Residual logged, not fixed:** at 667×375 the WATCH pill still clips the
  cluster tail (cluster right ~585 vs pill left 543) — new OPEN bullet in the
  README; a width-aware landscape-only cap is owed.
- **Prod:** Vercel commit status success on `332803b` + `a08cf6e`;
  https://jalfern.com/retrogames/rally-co-driver 200.
- **Housekeeping:** dev server ran on 5181 (devstop at wrap); scratch
  `/tmp/forge/scratch/c/20261227-190724/` (repro + proof shots, PR bodies,
  staged patch memo, shift notes).

## What is playable now

- **RALLY CO-DRIVER:** https://jalfern.com/retrogames/rally-co-driver — on a
  phone the registry stick pad drives the stage (one thumb: up = throttle,
  diagonals = throttle + steer, down = brake) and the A face reads HANDBRAKE
  under the new lever glyph; off the ribbon the game names the excursion
  in-run (flashing OFF-TRACK box + streak seconds + one rate-limited
  co-driver call + gravel rattle). The landscape letterbox ships with #12125.

## Next

- **Land #12125** (step 1b if still open at the next kick): its `static` was
  pending when this wrap was written.
- **#11980 remaining bullets:** the 667×375 WATCH-pill residual (width-aware
  cap) and LAKE's first corner ~3 s after GO.
- Slot c's other drafts, both unblocked now that the red-main freeze is
  gone: #11996 EMBERWOOD r43 (PR #11997) and #11953 FIRE CREW r1 (PR #11958)
  — re-gate onto current main, then land.

## Open questions (links only — #605)

- None filed this session. On the board, AWAITING with unpassed deadlines:
  #11607 (GRIND CITY viaduct recording; default A, 2026-12-28T20:41Z) and
  #11399 (Zelda Aquamentus; default keep-optional, 2026-12-28T07:49Z).

## Wrap facts

- DEPTH: lane=c work=#11980 peak=187408 compactions=0
- Parked: `node scripts/statepark.mjs park c`; game merged this session, so
  the wrap commit goes through `node scripts/statewrap.mjs --slot c` on
  `state/c-wrap` (pushed → PR → forge-merge; a STATE-only PR conflicting with
  a parallel wrap gets zero CI — rebase + force-push to re-fire if so).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names RALLY CO-DRIVER (the phone driver + the in-run off-track voice).
- Main checkout: re-detached at origin/main after the wrap merge — never a
  workspace, never on a branch (Jon's worktrees-only decision).
