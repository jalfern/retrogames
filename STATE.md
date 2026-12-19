# STATE — lane e (M5 Studio 3), 2026-12-18/19 session

**Shipped: DOUBLE DRAGON scout round — PR #8869, merged 91195df: the
first-timer touch strip finally names the pad on the glass. Recorded
2026-12-19T05:3Z, hat lifted.**

## What shipped

- **SCOUT DOUBLE DRAGON** (LANES rung 6 / #7294 rotation, anchor #8862):
  played the cabinet as a player would — attract cycle, the kidnapping
  movie, a FULL organic Walnuts Street clear on real keys (four waves,
  the champion down, STAGE CLEAR + BONUS 500), site/factory/hideout
  warps with their closers, the rescue + loop, a solo death into the
  CONTINUE countdown and its expiry into GAME OVER, the pause card, and
  phone 390x844 legs (tap-to-start, movie skip, d-pad drag walk on the
  real touch path x40→x154, pad geometry, landscape). Zero page errors
  on every leg.
- **The top gap, built the same session (#8869):** the touch strip read
  `STICK WALKS  JUMP  KICK  PUNCH` while every pad this game declares
  (`dpad`, `full`) walks on the D-PAD — the chip beside it read
  `PAD · D-PAD`, and a newcomer's thumb hunted a stick the glass never
  draws. `TIP_TOUCH` now names the drawn surface; `ddragoncheck` pins
  the law twice (declaration may only offer d-pad-walking types, read
  straight off `src/config/games.js`; the strip's verb names that
  surface); mutant `tip-blind` puts the old wording back and goes red by
  name. Gates: ddragoncheck 517/517, `--mutant` 475/475 exit 0, build
  green, eslint + the three scoped lints clean.
- **Second bullet → work list, not shipped:** on a landscape phone the
  canvas fills the height and the #7019 dock law parks the pad-type
  switch chip top-centre — over the game's 1UP / HI score row for the
  whole landscape session. The fix belongs to the shared chrome
  (`padFit`'s `chipDocked` law), so it is an OPEN Honest-gaps bullet in
  the DD README (with the scout shot described) for the next lane to own
  with a shot — gap `DoubleDragon#0` per gapdedup.
- scout-log updated (DoubleDragon: last 2026-12-19T05:00Z, found 2, the
  ruled-out list carried in the note).

## For the next lane-e session

- The ladder was re-checked at session start and empty; idle-kick
  answered SCOUT DOUBLE DRAGON. If kicked at DD again: the scout-log
  note carries what this round ruled out (the run-open "invisible
  dragons" is the movie itself + post-movie respawn flicker; HI climbing
  with the attract demo is the `max(stored, live score)` cabinet law;
  the run continuing after seat 1 is out is the `activeFighters` law;
  the phone weapon-label/wave-tick kiss is 1-2 native px) — don't
  re-file those; fresh ground is the grist. The open chip-over-HUD
  bullet is the ready-made item if the ladder offers it.
- Scout method that paid: headless-Chrome drivers over `window.__ddTest`
  (probe/setup warps) + real key/touch events; screenshots 1280x720 dsf1
  desktop, 390x844 dsf2 phone. CDP touch law: touchStart before
  touchMove, and a touchEnd before starting a second touch point.

## Open questions

- None filed this session — no open `waiting-jon` issues for lane e.

## Depth

`DEPTH: lane=e work=#8862 peak=216937 compactions=1`
