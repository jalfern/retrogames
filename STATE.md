# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-27, 3h box — ROBOT LAB scout round 1 (#12059) + the
tap-to-point rebuild. **SHIPPED: PR #12114 merged to main as 79d0bfe** and
this wrap rides it. The merge took three rebase cycles — main moved under the
branch twice mid-chain and the PR's first CI silence was #11319/#7267 (a
conflicting PR never gets pull_request events; reattach/reopen/re-push cannot
fire it, the documented fix is the rebase). Prod deploy follows the merge.

## What this session did

- **SCOUT on ROBOT LAB** (#12059, slot b; first RobotLab round): played as a
  player on both form factors — attract over the live demo, a full desktop
  1280×720 real-keys shift (stick reaches, GRIP grabs/latches, LIFT lifts,
  tap-to-point both props), phone 390×844 trusted CDP touch (tap-to-start,
  stick drag, A-face air-grip refusal), and the WATCH seat to a 400/400 win.
  Zero pageerrors on every leg. Evidence: `$FORGE_SCRATCH/` (phone-play.png,
  watch-win-seed7.png, tap-start-seed3.png, play-taps4/play-watch legs).
- **Top gap built: tap input was completely dead.** A tap queued a macro whose
  legs the runner consumed LIFO, so the arm drove the wrong step and never
  closed the gripper on anything. Root-cause fixes in `src/utils/robot/
  {index,arm}.js`: `runQueue` FIFO; `tap()` clears a stale queue and releases
  a stale latch before queueing; `lower` pops on hand depth and freezes the
  pose (`arm.holdHere()`); `drop` presses when `arm.held || arm.lock`; a failed
  `latch` aborts the macro; the grab macro is approach (GRAB_Y 1.15) → lower
  to `b.y + 0.09` → press A at the OPEN gap → **lift** to `b.y + 0.21`; the
  carry-leg altitude branch pops only for the first 88 ticks, then `target.y`
  freezes at the cap while xz travels (the hoisted crate clears the bench on
  every seed); place routing takes the cabinet door in three legs;
  `cabinetMesh` is pickable.
- **Idle weld-shed fix (same session):** after a grab pop the hand sags under
  payload and the pop pose leaves the crate bottom touching the bench; the sag
  transient presses it in and `devS` crosses `SLIP_GRIND` (0.02) at ~31 ticks
  — a silent half-second fuse that drops the prop if the player pauses before
  tapping place. New `lift` step kind (mirror of `lower`) ends the grab macro
  so the prop clears the bench before the next tap; 300 ticks idle holds
  (devS 0.0027 flat).
- **Scout recorded (5 found):** tap-dead and weld-shed BUILT above; the phone
  A-face FIRE was found here but **#12067 landed the fix concurrently**
  (`aLabel: 'GRAB'` on main — the rebase absorbed it, the merged PR carries no
  registry diff); wrist-cam (C=WRIST-CAM is desktop-only, inset defaults ON,
  C unlisted in controls/pause) and the phone ASSEMBLY-strip-under-pad overlap
  logged as Honest gaps 4–5, not built (pad-design / layout tasks). Tap-only
  ceiling 300/400 documented — shutting drawer/door stays pad-only by design.
  `scripts/scout-log.json` RobotLab round 1. Honest gap 1 (SimReady mesh
  pulls) stays BLOCKED by design — routing must not re-kick it.
- **Proof:** the tap-only route (open drawer → grab crate → place → open door
  → grab can → place) scores 4/6 goals — drawerOpen, crateIn, doorOpen, canIn
  — on 12/12 node seeds, 60/60 tap-phase combos and the 300-tick idle
  weld-hold; two clean browser runs (score 300, tick ~2600/4200, zero
  pageerrors); the WATCH autopilot still wins 400/400 (tick 2695, seed 7) —
  the reference route is not regressed. `robokitcheck` all gates green (re-run
  after the last rebase); lint:mario/fps/ai 0 errors; `npm run build` green.
- **CI silence root-caused:** PR #12114 got zero pull_request runs because it
  went conflicting when main moved (#11319/#7267 — a conflicting PR never
  gets events). Fix was the documented one: rebase onto origin/main,
  force-push — the run fired immediately after. Conflicts resolved: games.js
  in favor of main's #12067 (concurrent same-day fix), scout-log.json keeping
  both sides' entries (three times — it is the hot append-point).
- **Housekeeping:** main was red at session start (#11961 full-smoke,
  studio-owned per #6192) and went green mid-session (nightly success); the
  merge freeze lifted before the PR was filed. Dev server 5178 up for the
  legs, stopped with `scripts/devstop.sh` only. Scratch
  `/tmp/forge/scratch/b/20261227-2230/` (dbg/tap-node/play-taps4/play-watch/
  padface legs, pr-body, screenshots). The INKLET resume-before-claim check
  (#12043) found its work BUILT — PR #12053 merged by lane a mid-session
  (49c4ae6), claim untouched.

## What is playable now

- **ROBOT LAB:** https://jalfern.com/retrogames/robot-lab — as of 79d0bfe,
  tapping a prop picks it up and tapping a surface carries and drops it there
  (previously every tap was silently dropped); a paused grab no longer
  silently sheds the prop half a second later. Vercel deploys main
  automatically; check the live page if the deploy lags.

## Next

- For the next forge kick: the ladder first. ROBOT LAB's two logged gaps are
  the obvious follow-up on this game: the phone wrist-cam toggle (pad-design)
  and the phone manifest-strip/pad overlap (layout). The tap rebuild also
  invites a QA pass: `play-taps4`-style tap-only legs are not in the suite
  yet — wiring one into robokitcheck or nightly is a harness-growth decision,
  file it rather than doing it inline (rule 6). #12059: closed in this wrap
  (shipped + label).

## Open questions (links only — #605)

- None filed this session. On the board, AWAITING with unpassed deadlines
  (read at step 1): #11607 (GRIND CITY viaduct recording; default A,
  2026-12-28T20:41Z) and #11399 (Zelda Aquamentus; default keep-optional,
  2026-12-28T07:49Z).

## Wrap facts

- DEPTH: lane=b work=#12059 peak=84542 compactions=15
- Parked: `node scripts/statepark.mjs park b` (slot-scoped handoff; lane e's
  live parked report was read before writing — its two awaiting links match
  the ones above, nothing to fold).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names ROBOT LAB (tap-to-point).
- Dev server 5178: started for the scout legs, stopped with
  `scripts/devstop.sh` — never `pkill -f`.
- Worktree `retrogames-forge-b-robotlab-scout1`: the PR branch merged and was
  deleted by forge-merge's cleanup (lane detached at origin/main 79d0bfe);
  this wrap rides `state/b-wrap` cut from origin/main, committed through
  `node scripts/statewrap.mjs --slot b` — never a hand-staged STATE.md. The
  main checkout stays detached at origin/main, never on a branch (Jon's
  worktrees-only decision).
