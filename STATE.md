# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-26, 3h box (kick 2026-12-27T03:09Z, cap 06:09Z) —
IRON RING scout round 27 (#11721): found 7, built 1, shipped the same session
via PR #11730 (merge SHA d2babc9); the other six gaps filed as polish pass
#11731 (feedback + lane:qa).

DEPTH: lane=e work=#11721 peak=216835 compactions=1

## What shipped

- **IRON RING compact-landscape HUD** (#11721, PR #11730): on a phone turned
  sideways the pad's mode pill sat exactly on the round-timer plate and the
  collapsed ARCADE/PAUSE chip band exactly on both fighter nameplates — the
  clock and the names, invisible. `src/games/IronRing/hudlayout.js` is one
  pure layout law shared by renderer and check: compact (wide and short)
  drops the timer plate below the top band and the nameplates below the
  bars; desktop and portrait keep the #8088 seats untouched.
- **Gates** (`npm run ironringcheck` 190 ok / 0 fail): Node law per viewport;
  a landscape browser leg that rect-tests the DOM chrome buttons against the
  layout and pixel-reads the HUD canvas (digits at the new seat, old seat
  empty, names below the bars, bar ends empty), with the pre-fix seat pinned
  under the pill as the can-fail proof. Mutating the law back to
  `compact = false` fails 7 assertions — run and restored this session.
- **Scout records:** `scripts/scout-log.json` IronRing entry (found: 7);
  README `## Scout findings — round 27 (#11721, open)` section. The
  `## Honest gaps` section stays at zero open gaps — that is this README's
  ladder contract (#2569, pinned in `ironringcheck`), so fresh findings ride
  the findings section + #11731 instead of re-scoring the title.

## The scout leg (round 27)

Played as a player, zero pageerrors on every leg: desktop 1280×720 real keys
(attract dwell + cycling tips, select grid, organic round to K.O. with combo
and STUNNED banners, ladder step, champion card, full-HP round probe, pause
door, camera far/near); phone 390×844 trusted CDP touch (tap flow, pad
walk/punch/kick) and landscape 844×390; motion probe (qcf+P lands at ~200
ms/direction, whiffs at 150 — the engine window is 16 ticks).

The six open gaps (all in #11731): no PERFECT callout on a damage-free round;
meter/guard/stun strips under the phone pad glass; motion inputs a hard 16-tick
window (shared-engine constant — needs a cross-game look); three stages for a
six-opponent ladder; no stage music; no per-fighter ending sequence.

## Next queued game

- Ladder was empty at kick (no halt/steer/red-main/game-queue/player-bug
  items) — the warden's SCOUT kick was the work. Next slot: whatever the
  ladder serves; #11731 is the QA lane's IRON RING polish pass.

## Open questions

- None filed — no `waiting-jon` issues from this session. (Standing defaults
  on #11607 and #11399 untouched; never wait on them.)
