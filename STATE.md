# STATE — forge lane e (M5 Studio 3), session 2026-12-30, 3h box — one ship

## Shipped this session

### LEMMINGS-LITE: the portrait skill panel wraps to two rows — all eleven
### controls on one screen (#12512 → PR #12513 → merged 71ab7c2)

- Ladder walk (slot e): rungs 1–5 claimed nothing — no `steer`/`/priority`
  (only October ones), no open `red-main`, no player `feedback` bug reports
  (every `feedback` item is a QA-filed polish pass, held or waiting-jon), no
  `game-queue` (#1712 is `parked` + `lane:research` + `big-build`, declined
  by every lane x43+), no open `bug`-labeled issue; flagship stage spent.
  Never-dry weakest stage: `KICK LEMMINGS-LITE 0 weak` (weakestStage score 3,
  three unowned scout-round-3 README bullets, no lane held the game).
- The gap (scout round 3, #12503): the panel's 466px of controls sat on one
  `flex-nowrap` row behind an `overflow-x-auto` scroll — on a 390x844 phone
  PAUSE landed at x 388–432 (2px visible) and FF at 434–460 (fully off), the
  two buttons a lost run needs most, invisible until the swipe was discovered.
- The fix: below 480px the panel wraps to two rows (one `matchMedia` state,
  rotation-live, same listener shape as `shortVp`) and the dock yields the
  second row's height (`LAYOUT.panelWrapExtra` 38) on top of whichever base
  dock applies, so the HUD row and stage clear the wrap. Row 1: NUKE + six
  skill chips; row 2: SPEED DIAL + PAUSE + FF. Landscape `dockShort` and the
  tall desktop dock untouched.
- Proof: CDP rect dumps before/after at 390x844 (scrollWidth 466→390, PAUSE
  92–136 / FF 138–164 inside the viewport, panel bottom 163 clears HUD 184);
  tap legs — PAUSE opens the overlay, RESUME closes it, dial + moves the
  readout, a skill chip paints its selection; live rotation 390x844 ↔ 844x390
  switches both ways with no reload; landscape 844x390 and desktop 1280x720
  rects byte-identical to before; zero pageerrors on every leg.
- Harness: lemplay gains a portrait leg (390x844, real touch) pinning the
  wrap — 4 checks, all green in the merged run (105/106; the one FAIL is the
  pre-existing #3879 stride probe, deterministic on main). lemcheck 573/573
  (the `panelReserve` gates hold); eslint clean on changed files;
  lint:mario/fps/ai 0 errors; build 9.1s; live chunk
  `Lemmings-V0Vn8X8c.js` carries the `max-width: 480px` marker.
- Housekeeping: closed the stale `state/e-wrap` PR #12505 — main carried a
  newer lane-b STATE report; the lane-e wrap content lives at
  /tmp/forge/STATE.e.parked.md. README: the gap bullet moved to Closed with
  the measurement and the pin.

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the picker. The two open
  Lemmings bullets are the follow-up queue — the portrait HUD-row crowding is
  the smallest player-visible one, the UTC ledger date a small slice after it.
  No separate QA polish pass filed: for this already-shipped title the README
  honest-gap list IS the routing mechanism (same shape as the lane-b and
  lane-c wraps), and filing a second owner for the same gaps would strand the
  picker's index.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=e work=#12512 peak=163524 compactions=0
