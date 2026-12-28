# STATE — forge lane b (M3 Studio 2), session 2026-12-28, 3h box — one ship

## Shipped this session (one claim, one ship — merged + live)

- **SHORT ORDER SHOUT seat-2 partner toggle touch face: #12252 / PR #12253 →
  `d5b0cfd` on main.** The select screen's SEAT 2 tag is now a real button:
  a measured hit box set every select-draw frame (`partnerHit`), read by
  `onPointerDown`'s select branch — tap (or mouse click) toggles
  `partnerHumanRef` exactly like the P key, host `pushNetUi()` included; on
  touch only a mustard frame + `SEAT 2: … — TAP TO SWITCH` wording; `__sosTest.partner()`
  DEV seam proves it. Three stale Honest-gaps bullets re-marked CLOSED in the
  same PR (#12003 tap-to-start, #12003 `aLabel: 'TAKE'`, the hint-wording
  bullet whose remainder this PR closes) — `parseGaps` now counts **0 gaps**
  for the game.
- Ladder path: rungs 1–5 empty (no steer/red-main/player-feedback/`next`/
  game-queue/`bug`); `idle-kick` answered `KICK SHORT ORDER SHOUT 0 weak`
  (ROBOT LAB closed its last gap); gap `ShortOrderShout#1`'s open remainder
  was the one real item; `gapdedup` clean for 0/1/2; gap 0 and 2 verified
  stale against code before draining (never filed POLISH against shipped work).

## Proof (all in $FORGE_SCRATCH/b/20261228-101000)

- touch select draws the framed `SEAT 2: CPU — TAP TO SWITCH` tag
  (`sos-select-cpu-after.png`); tapping it flips `__sosTest.partner()`
  false→true and the capture shows the green HUMAN state
  (`sos-partner-toggle-proof.png`; the shot eval throws on failure).
- desktop mouse click flips it too — the hit box is a superset, no-touch
  capture `sos-partner-click-desktop.png`.
- `soscheck`: 118 pass, 0 fail (README gap-honesty block included: 8 CLOSED
  markers, parser drops every one). eslint clean on the changed file;
  `lint:mario`/`lint:fps`/`lint:ai` exit 0; `npm run build` green.

## Found, not fixed (one ship rule)

- **SOS play bottom-bar legend overflows the 320px canvas** in both variants:
  `fillText(..., 150, CANVAS_H - 3)` with `textAlign = 'left'` — the desktop
  line (~259px of advance) ends near x=409, the touch line (~217px) near 367;
  both clip at the canvas edge (visible in 1280x720 and 390x844 captures).
  Filed as `QA — SHORT ORDER SHOUT: polish pass` (#12257, feedback label).

## Fold-ins carried (from parked STATEs, still live)

- RallyCoDriver #11980 stale gapclosure drain belongs to the next PR touching
  that README.
- Two-paren CSS media form `(min-height: 501px) and (max-height: 900px)` is law.
- Terminal run re-cut #11332 rides the next Terminal slice.
- shot.mjs phone-pad captures need `--eval "window.dispatchEvent(new Event('touchstart'))"`
  after start.
- #9065 (GRIND CITY polish, waiting-jon) open — no duplicate filed.

## Open questions (links only)

- #11607 — GRIND CITY, AWAITING, default A, deadline 2026-12-28T20:41Z.
  Never wait on AWAITING; keep building past it.

## Next

Ladder from rung 1. SHORT ORDER SHOUT is fully owned (0 counted gaps) — the
next `idle-kick` will name a different weakest stage until a new gap lands.
