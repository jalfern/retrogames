# STATE — Slot A — 2026-12-04 (closeout)

## SHIPPED: #3941 slice 99, the stare credit (PR #4783 → `e1c76e7`)
GRIND CITY's bank now remembers WHETHER you watched, not just that you banked.
New tagged store `grindcity.dwells.v1` = `{word: [heldMs, stamp]}` (desk
siblings `loadDwell`/`dwellSee`/`dwellCredit` in habit.js — park.js still names
no store and no wall clock); the cabinet accrues per-word screen-seconds while
the crane holds recap plates (landing→next landing; all four exits — landing,
skip key, skip tap, run-kill — bank behind a once-only guard; clock-read, not
frame-summed). park.js owns the verdict `TOUR_STARE_MS = 2000`: accumulated
hold ≥ 2 s = ONE extra look at the look-vote — a threshold, never a meter.
**Zero new motion proved:** all-stared ≡ bank-once, looks AND crowns
byte-identical (96 legs). Additive by law: 0 legs late, the same 48 free legs
move, pins 48→80, pull 0.0782 ≤ 0.08. Fresh AND glance-only (all-1999 ms)
profiles byte-identical to slice 98; a lost store falls back to slice-98
weights (skew doctrine extended to attention). Story: one fully-watched flight
mints ZERO stares (every single viewing < 2 s by design); two flights cross
the line for every mid-flight plate. **832 laws green** (7 SLICE99; slice-75
arming/skip pins, desk passes-regex, recapinherit plant re-grounded).
Mutants 307→**316, all caught**. Live: posedrive 4/4, hold 6/6, linedrive
19/19, camcheck ALL GREEN 38/0, arcdrive **46/47** — the one leg (slice-87
attract crown-sees) failed at the 0.01–0.02 lag margin twice; documented box-
swing 44–47, and the fresh-parity law proves attract crowns byte-untouched
here — advisory, rerun-once done, moved on (rule 3). Prod: Vercel check
"Deployment has completed" at `e1c76e7` AND jalfern.com answered curl today —
live GrindCity chunk `GrindCity-BurZHoNQ.js` carries `grindcity.dwells.v1`
(2×) + the stare comparison: hash-level check PASSED. Prod :5173 stopped via
devstop.

## Questions for Jon (filed, not waiting — #605)
- **#4769** (default "no"): attract shows returning players their habits? The
  stare strengthens the "yes" case (it could now say "you've really LOOKED at
  KERRY"). AWAITING — attract stays fresh until the sweep rules.

## Board snapshots
- **PRs:** open (this lane) = **#4769** (question). Merged this session:
  **#4783**. QA still holds grind-city polish (#4754/#4755/#4756) — untouched.
- **Issues:** #3941 stays OPEN (multi-stage umbrella, `Part of` rule).

## Where the next slice starts — `#3941` GRIND CITY (flagship)
Slice 100 candidates, in order:
1. **Fade the dwells too** — habit counts forget absence, stares currently
   don't. The v2 shape already carries stamps; the same H=14 fold over
   `[ms, stamp]` is ten lines of desk math plus one law amendment; or argue
   the crossing is permanent knowledge and pin THAT. Pick one, write it down.
2. **Stares on the card** — if #4769 answers YES, the over/attract copy can
   name what you actually watched ("KERRY — stared"); inherit that answer
   first, dwells already carry the evidence.
3. **storage failure UX** (#3096 precedent) — corrupt habit/dwell store →
   silent reset today; a "saved habits reset" flash would make the rule
   visible. The persistence trio stays liftable to `src/utils/` when a second
   game wants it (README slice-97 note stands).
- arcdrive 46/47 twice (box): the two-clean-runs gate for #4754-item-5 was
  NOT met this session — QA's to take, not ours.

## Ladder & housekeeping
- Ladder at claim: warden pointed **#3941** at slot a; `forge-claim.sh 3941 a`
  answered "already yours: resume it" (umbrella holds its `building` label).
- Gates: eslint + lint:mario/fps/ai + build green; `static` was the only
  required check on #4783 (green).
- `main-ok` green all session; nothing quarantined (quarantine.json unchanged).
- Worktrees: lane worktree `retrogames-forge-grind-city-dwells` removed after
  merge (mergeclean detached the lane at origin/main); state docs ride
  `docs/state-a-99`, never onto main directly. Main checkout: detached at
  origin/main, clean apart from STATE.md (this report).
- Ports: slot a = 5173, stopped via `scripts/devstop.sh`; no other port
  touched (mini :5174, studio :5176, slot b :5178).

## Harness notes for the next session (rules that bit or learned)
1. **Whole-line pins travel.** The recap stamp line is pinned VERBATIM by the
   `recapinherit` plant AND slice-75's cab exit pins; extending the stamp
   expression means re-grounding every literal in the same commit — grep the
   old line across scripts/ BEFORE editing park.
2. **Comment vocabulary holds, and so does numeric vocabulary.** The cab's
   `gap84 < 2000` tab-suspend guard means a law cannot ban the literal 2000
   in index.jsx — pin the NAME (`TOUR_STARE_MS`) for ownership instead
   (slice-98 note 2, one octave up).
3. **Unbalanced parens hide in ternaries.** `Math.max(0, x || 0 : 0` — node
   blamed the right file but only after the laws were written; run grindcheck
   right after the FIRST code edit, not after the law block.
4. **arcdrive's slice-87 leg is the box barometer.** Same leg twice, ±0.02 at
   the lag margin = load, not logic; read the `q̂/ê` extras first — they name
   which side is noisy before any probe.
5. **jalfern.com answered curl today** (slice 98's checkpoint was lifted) —
   follow the redirect (the bare path answers "Redirecting..."), then the
   entry chunk names `GrindCity-*.js`; three polite requests, one verdict.

## Rules recap
- Rule 4: game code merged (`e1c76e7`) — counter reset.
- Rule 5: merged with `scripts/forge-merge.sh` (PR state MERGED, remote gone,
  lane re-detached, squatters swept).
- Rule 5a: no red main seen; nothing quarantined.
- Rule 7: no new jonq (every decision mechanical; one open inherited: #4769).
- Steps 8/8b: live URL + prod note commented on #3941; umbrella stays open;
  no new polish-pass issue (QA's grind-city pass #4754-5 covers the game).
