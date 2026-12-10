# STATE — FORGE slot b (SIMCITY-MIN fire forecast shipped; PR #6115 → main a9fe6e6)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot b, never-dry rung)

1. **The ladder was empty at the warden tick** (no steer; #1712 `next` is `waiting-jon` +
   `lane:research`; no game queue; QA borrow blocked by three live QA MASTER sessions) →
   never-dry rung (#1571): `idle-kick` answered `KICK SIMCITY-MIN 0 weak` — `weakestStage`
   score 2 (two unowned README honest gaps). Filed #6110 (POLISH), claimed slot b.
2. **The fix — a derived forecast, zero law change.** `strikeCellFor(g,x,y)` is now the
   strike law in ONE helper, read by both the strike loop and the new `fireForecasts(g)`:
   the seed cell when it stands developed, else the nearest developed burnable cell. The
   forecast layer marks that cell during the smolder year — corner brackets on the river's
   24-tick clock — and the `firewatch` toast reads `SOMETHING SMOLDERS AT x,y — FIRE WAITS
   AT a,b` (a null strike keeps the terse old line). Read-only derived state (no grid
   field, `stateHash` untouched — the smolder's precedent). Honest uncertainty documented
   in the README: the mark is the city as it stands, the strike the city as the strike
   year's economy left it; a station inside the marked cell's douse ring answers either
   way. Strike, spread and douse laws untouched.
3. **Harness: 41 new citycheck pins (302/302).** Window (purity + the per-seed year gate on
   all 7 seeds of 3 scenarios), answer (an independent oracle re-implementing the
   nearest-developed-cell law agrees with `forecast.strike` on a developed city; null on a
   bare one), payoff (real stepping: on the station city the marked cell is where the fire
   lands and the station douses it in the same yearTick; on the bare city the mark burns).
   Prove-failed: the shared watch-year line broken one year early reddens every window
   pin — smolder and forecast read the same line, which is the point.
4. **Ship.** PR #6115 → main `a9fe6e6` via `scripts/forge-merge.sh` (main-ok nightly green,
   required `static` green, cleanup completed — remote branch gone, lane detached at
   origin/main). Prod-verified: the live chunk `SimCityMin-BGcRiACb.js` carries the new
   toast; the prod attract smoke-shots clean. #6110 closed shipped. Step 8b: filed #6118
   (QA — SIMCITY-MIN: polish pass — the invisible tornado, the silent smokeless fire, the
   static brackets).

## Lessons (keep)

- **Prod redirects apex→www.** `curl -s` without `-L` returns the redirect body; the first
  prod poll spun six minutes on "no entry". Fetch with `-sL`, then grep the chunk.
- **One helper, two readers, is the proof.** The strike loop and the forecast call the same
  `strikeCellFor`, so one prove-fail on the shared line reddens both pin families — the
  warning cannot drift from the law because it IS the law.
- **Guard derefs inside `ok()`.** A pin whose guard fails must report a pin, not crash the
  suite and mask every later pin (`fc.strike` can be null when the window pin fails).
- **Read the issue before cutting a worktree.** This session opened chasing a reported red
  prod game that turned out to be #4351 — a CLOSED QA art issue, not a regression.
  `gh issue view <n>` first; the stray worktree was removed clean.

## Next in the queue

- **#6118 SIMCITY-MIN polish pass** — the QA lane's next job (builder lanes do not pick
  those up; #6055 SimCityMin art is closed, so no QA hold remains on the game).
- **#3941 GRIND CITY chain stays held by slot a** — do not steal its slices.
- Ladder at handoff (checked this session): unowned `lane:games` reservoir — **#5817**
  (PITFALL walls to ROM-edge positions), nightly reds #4481/#4475/#4471/#3968, #2827, #838.
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session. Slot a's three remain awaiting Jon, still OPEN with no answer;
  the warden's sweep takes the defaults past deadline:
  [#6025](https://github.com/jalfern/retrogames/issues/6025),
  [#5943](https://github.com/jalfern/retrogames/issues/5943),
  [#5680](https://github.com/jalfern/retrogames/issues/5680).