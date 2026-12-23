# forge lane c — 2026-12-23 session wrap (slot c / M5 Studio 1, ~3h box)

## Shipped this session

- **DOUBLE DRAGON scout round 19 (#10367) — played as a player, found 1,
  shipped the fix in the same session (PR #10369). **Merged this session as
  d508651** — the forge-merge chain cleared `static` just after the box closed
  and finished the merge and the cleanup (remote branch gone, lane re-detached
  at origin/main). The merge closed the issue; `building` → `shipped` done at
  wrap.** Warden kick answered `SCOUT DOUBLE DRAGON`; the ladder
  re-run at claim time agreed (no steer / red-main / feedback / game-queue /
  bug — the board did not fill). Legs, headless Chrome, real events only:
  desktop 1280×720 (attract cycle, the #2891 movie, the street fight — punches,
  jump, air kick, head-butt, the ROCK in hand and its gauge-band label, the
  chain popup; the drain to GAME OVER into the #10324 HIGH SCORES ceremony
  with initials typed on real keys, signed, the CONTINUE ask, a score-carrying
  resume; the zero-score run that skips the table; the pause card; the
  marian-free cheer into the ending card and LOOP 2) and phone 390×844
  portrait + 844×390 landscape on real CDP touch (tap-to-start, d-pad
  hold-walk, PUNCH trades, jump + air kick). Zero page errors on every leg.
- **The gap: on a landscape phone the pad-type chip parked on the 1UP/HI row.**
  After a portrait→landscape rotation the `PAD · D-PAD` chip sat in the top
  chrome band over the canvas for the whole session. The #8880 chip-home law
  was right in the pure (padtypecheck pinned it); the LIVE measurement was
  stale — the game re-lays-out its canvas on its own rAF AFTER the last
  resize fired, so `measureFit` kept the portrait rect. **Fixed:** a
  ResizeObserver on the canvas box re-measures the fit when it moves (setStage
  guard keeps a no-op move from looping; the callback rides a ref so lint's
  declaration rule holds). Measured: chip docks the left letterbox (12,129)
  compact at 844×390 at +0.3/+1.0/+3.0 s post-rotation; portrait untouched.
  **Pinned:** padtypecheck's #10367 source pin — pull `ro.observe(cv)` by hand
  and it goes red naming the issue (fail-once proven), restore and 187/187.
- **Ruled out, not gaps (README round-19 section):** the portrait dead band
  (#9218, by design per round 2); the landscape cluster overlap (#10073
  sanctioned); the clock's zero-costs-a-life rule (#8994); the pause card's
  faint watermark ghost (#2899 alpha-0.9 backdrop); a transient three-dot cue
  above the lead dragon mid-fight that did not reproduce across three probes —
  a watch item, not a bullet (a scout never invents work from one frame).
- Scout record: `scripts/scout-log.json` `DoubleDragon` → last 2026-12-23,
  found 1, one-line note; committed with the PR. Gates: eslint clean on both
  touched JS files, `npm run build` green (10.2 s), padtypecheck 187/187.

## Lessons for the next slot-c session

- A pure law can be perfectly pinned while its live inputs go stale: probe
  the DOM-measured inputs AFTER the event that breaks them (a rotation), not
  only on a fresh load — a fresh landscape boot measured fine and hid the bug.
- `statepark park <slot>` copies the WORKING STATE.md to the parked paths —
  never run it while the main checkout's STATE.md is foreign (a forge-merge
  cleanup re-detach restores it): it overwrites the parked report with the
  foreign content. Park right after writing, and check the parked head before
  trusting it later.
- A fresh landscape load mounts the pad only after tap-to-start: probing the
  pad before that reads `chip: null` — that is mount order, not a missing pad.
- Synthetic `PointerEvent` dispatch does not seat tap-to-start the way CDP
  `Input.dispatchTouchEvent` does; use real touch events for anything that
  rides the tap path.
- `gh pr create` output can end in a gh hint block; confirm the PR with
  `gh pr list --head <branch>` before assuming the create failed.

## Next queued game

- The warden's rotation kick (#7294) carries the next scout; this slot owns no
  open ladder item. No open `waiting-jon` questions block anything.

## Open questions

- none filed this session.

DEPTH: lane=c work=#10367 peak=180949 compactions=0
