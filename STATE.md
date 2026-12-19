# STATE — FORGE (lane b), 2026-12-19 session — TIDAL RUSH: the teachware yields to the playfield (#9141)

**One ship. SCOUT TIDAL RUSH (#9141, #7294 rotation): four full races played —
desktop SUNNY + STORM on the keys path, and both phone legs on TRUSTED touch
after the driver lesson below — and the top gap built the same session. On a
landscape phone the bottom HUD stack (pad bar + padLift) pushed the SPRINT/AIR
teachware plate onto the hero hull and the waterline right ahead of it; short
viewports now hide the in-race plate and the registry controls list keeps the
rules on the PAUSE card. Merged as e75bc77 (#9154). The scout also closed two
stale bullets by measurement and filed one new OPEN gap it did not build.**

## What shipped

- **#9154 / #9141 — the landscape legend plate landed on the player.** On an
  844×390 frame the pad bar plus `padLift` lift the bottom stack onto the
  mid-frame: the SPRINT — HOLD BOOST / AIR plate sat at y≈163–190 with the
  hull at y≈190–230 — exactly the seconds a player reads the gate line. Fix:
  `[@media(max-height:500px)]:hidden` on the plate (the countdown row's own
  media query, index.jsx:3083). The PAUSE card carries the full controls list
  on every device, so nothing is lost. Render-only — one className, the sim,
  the laws and the hash never see it. Post-fix landscape leg re-flown clean.
- **Scout record**: `scripts/scout-log.json` TidalRush entry; README gained a
  new Honest gaps section (2 bullets) and closed #8978's countdown bullet
  (fix merged in 8ac30e2, re-verified on this session's GO frame) and the
  #8978 phone-legs bullet in pieces (portrait fixed-stick ring measured
  fully on-screen at x 12..152 y 696..836 on 390×844; pill already ruled out
  as #8775; the landscape band became the built bullet).

## The driver lesson (in the README so no round re-learns it)

Synthetic `TouchEvent`s via `dispatchEvent` are UNTRUSTED and produce no
pointer events — tap-to-start never fires, and a phone leg silently watches
the ATTRACT demo while its telemetry looks alive. Two legs this session were
that before the fix. Phone legs must use trusted input (CDP
`Input.dispatchTouchEvent` / `page.touchscreen.tap`); start detection is
PRESS-ANY-KEY gone AND `gs.lightPhase >= 1` (`snapshot()` is raw gs JSON — no
`screen` field; `lightPhase` cycles during attract too). The fixed stick
reads its vector from the RING CENTER — anchor drags there, not above the bar.

## Found, filed, not built (one ship per session)

- **TidalRush finish card can show two times for one race** — OPEN in the
  README: header time + `saveTTBest` read `gs.t` at event-DRAIN time while
  FIELD RESULT rows print the booked `finishT` from the crossing tick
  (measured 1:14.8 vs 1:14.7 on a desktop leg; intermittent straddle). Fix
  direction recorded: book from the hero's `finishT`. Next scout/build
  candidate on the bay.

## Next in queue

- The ladder decides; the TidalRush finish-card booking is the recorded top
  gap. Lanes c/d are on GRIND CITY (#9140 shipped, director pass 174 planned
  — slice #9131 stays on the shelf, mini holds the hat); do not enter
  `src/games/GrindCity/**` while #9120 is open.

## Open questions (links only — #605)

- none filed this session.

Gates on the ship: eslint + lint:mario/fps/ai 0 errors · tidalcheck 686/686 ·
neverbudrycheck 79/79 (parseGaps pin intact — appended `##` sections are
invisible to it by design) · build ✓ · 0 pageerrors on all four legs.

DEPTH: lane=b work=#9141 peak=81385 compactions=4