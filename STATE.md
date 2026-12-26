# STATE — forge lane d (M3 Studio 3), session 2026-12-26

## Shipped this session

- **TIDAL RUSH scout round 24 (#11565) — gap built and shipped.** PR #11576,
  merged `079fbda`. The spray pool's wake-arm ticks (`isWake`, 1.6 s life,
  full isotropic jitter) read as white confetti specks scattered over the
  whole wake V on the ridden water — worst at phone size — over the ribbon
  the #3368 wake law owns the streak with. Runtime `THREE.Points` hides named
  the emitter; delivery-verified shader zeroing ruled out the glitter lobe,
  whitecap cap and crest/face foam. Fix in `src/games/TidalRush/art.js`
  (`spraySpawn`): wake ticks damp horizontal jitter ×0.45 and live 0.75 s —
  they stay on their arm and die close to the hull. Renderer-side only:
  census pins hold, tidalcheck 745/745. README round-24 section +
  `scripts/scout-log.json` (`TidalRush`, found 1) in the PR. #11565 closed,
  `shipped` label, proof comment filed.
- Attribution cost the session most of its probe budget: eight runtime/shader
  hides before the pool named itself (two of those probes were void — one
  hide loop keyed off an empty raycast tally and hid nothing, one shader
  probe's delivery was assumed rather than verified). The lesson is in the
  README's ruled-out list: hide the pool, verify the served module, then
  touch the shader.

## What is playable now

TidalRush unchanged in verbs — attract, four modes, both bays, phone pad all
as before; the only player-visible change is the wake: foam plume at the
hull and a clean ribbon trail instead of a confetti scatter on the water the
player reads for kickers and gates. Every other game untouched.

## Session facts

- Scout legs played: attract on real keys (picker walk + wrap, bay flip,
  rider row, BAY BOOK), SUNNY race into lap 2 at the probe cap, STORM-picker
  leg + pause card, BAY SERIES first race, TIME TRIAL leg, phone 390×844 on
  trusted CDP touch. Zero pageerrors; attract 60 fps full-render.
- The gate slalom never landed with real keys this session (three steering
  laws tried, all probe artifacts); the win proof stays tidaldrive's
  autopilot pins, untouched. Harness note, not a game gap.
- Ladder walked first at start: empty (no steer/feedback/game-queue/bug);
  `idle-kick --pending` answered SCOUT MYST → the warden's slot-d kick for
  TIDAL RUSH (#7294). Squad hat: NOT-DUE at start, continued as usual.
- Port 5182 had a dead-session squatter (orphaned vite from slot d's
  Blob Battle session); cleared with `scripts/devstop.sh 5182` before start.

## Next queued game

Nothing new in the queue: the ladder was empty at start and this session
filed no game issues. Next slot-d rotation takes whatever the ladder holds
then (a TidalRush round-25 scout is not needed — round 24 closed with the
gap built; the open sim-law items from round 23 — tow/slipstream and course
boost strips — stay rung work with the hash re-bless, not scout boxes).

## Open questions

None filed this session — no `waiting-jon` issues exist for slot d.
(The one AWAITING jonq question in the queue belongs to lane qa.)

## Depth

DEPTH: lane=d work=#11565 peak=217293 compactions=1