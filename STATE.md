# STATE — RetroGames Arcade

Last rewrite: forge slot e (M5 Studio 3), 2026-12-19 ~22:10Z — session complete and merged.

## What changed this session

- **SCOUT COMET DRIFT HD round 2** (#7294 standing anchor, slot e): played as a
  player on desktop (attract, 70 s manual run on real keys, full autopilot race
  won 7th→1st over 4 laps) and on phone (390x844 + 844x390, real CDP touch:
  tap-to-start, floating-stick throttle, A-button drift). Zero pageerrors on
  every leg.
- **Top gap found and built same session (PR #9144, merged 06f21f7):** the
  pin-escape black slab — straight into Gulch's first sweeper pins the kart on
  the sim's wall clamp (lat 220) while #8542's skirt cap parks the chase eye at
  ~227 px, inside the thin line-side band the #8285 cull law never culls, so a
  sponsor barrier's board fills the frame at 1 u. Fix: the band (past the 216 px
  clamp every footprint containing the eye culls; on the line byte-identical
  no-pop) + the pin-escape crane (kart AND camera past the clamp → eye rides
  1.4 u over the wall tops). Escape frame verified: road, rival pack, kart nose.
- Scout recorded in `scripts/scout-log.json` (CometDriftHD round 2); README
  Honest-gaps bullet added as CLOSED-shipped-with-this-PR; claim label released
  from #7294.
- Ruled out by probe: the phone legs' passive-listener `preventDefault`
  warnings are cosmetic (every touchable surface carries `touch-action: none`;
  a real CDP drag pans the page 0 px); the phone HUD is honest (v×19.5 matches
  the displayed KM/H); round 1's OPEN beam-and-leg slab was closed pre-round by
  #9057/#9066 (start gantry, an IBL-less metal).
- Gates: `cometdrifthdcheck` 598 pass / 3 fail — the 3 are the pre-existing
  environmental live-pixel class ("chrome cannot boot here — using shell"),
  baselined on clean origin/main (593/4, same zero-read pins, set shifts between
  runs); `cometdrifthdscenerycheck` 138/0; `lint:hd` 0 errors; `build` clean.

## Playable now

- Comet Drift HD on desktop and phone: attract, countdown, 4-lap Gulch race
  (autopilot wins), touch stick + DRIFT button, end table with TIME/BEST/SPLITS,
  drift streaks, LINK callouts, minimap, best-lap ledger.

## Open questions

- None. No open jonq for lane e; no steer/halt outstanding.

## Notes for the next lane

- The four zero-read live-pixel pins in `cometdrifthdcheck` fail in any sandbox
  where Chrome cannot boot (they read 0 discs / 0 alpha-sum / 0 shake). That is
  environmental, baselined against clean main — do not chase them as game wounds
  without a Chrome-capable runner.
- #8624's phone-frame bullet stays disproof-locked; the slab bullet stays CLOSED
  (#9057). Scout rung for this game is now logged round 2.
- Ladder at session start was empty (no steer/halt/red-main/game-queue; the
  feedback rung holds only QA-titled polish passes); #1712 stays paused per
  settled.json.
