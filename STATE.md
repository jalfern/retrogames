# STATE — forge lane a (M3 Studio 1), session 2026-12-29, 3h box — COMET DRIFT HD scout round 29, one ship

## Shipped this session (the band leaves with the escape)

- **COMET DRIFT HD: the STALLED band outlives the stall — #12337 → PR
  #12341 → `76d320a` merged.** Scout round 29, the claimed item for slot a.
- **The scout (played as a player, both form factors):** desktop 1280x720
  on real keys — attract dwell, course cycle, COMET CUP x3 to the standings
  break in 96 s, key start, drift charge leg at speed, WATCH round-trip,
  `?` pause pager — plus phone 390x844 on trusted CDP touch — tap-to-start,
  stick throttle v 0→8.52, steer, A-chip coast drift, WATCH pill to the end
  table at portrait scale. Zero pageerrors on every leg.
- **The find:** the "STALL — BACKS OFF" lesson band blinked at 84–164 km/h
  on course. The sim arms `stuckHintT = 240` on the off-road stall (#8751)
  and only the sand rescue (#11164) or the 240-tick decay ever cleared it —
  a kart that escaped at speed kept being told to back off for the whole
  window.
- **The fix** (`src/games/CometDrift/sim.js`): inside the existing
  `stallOut` branch the escape clears the clock the way the rescue does,
  player-gated (`k.isPlayer && (!k.offroad || k.v > CFG.stuckVOut)`). A
  throttle lift or a spin off-road keeps the band — still stuck, still the
  right advice. The `stallIn`/`stallOut` hysteresis law strings are untouched
  (source pins stay green); the GP sibling renderer shares the sim.
- **Proof:** the escape block in `scripts/cometdrifthdcheck.mjs` — the band
  still fires at ~90 ticks of off-road hold, a lift keeps it, on-road at
  v 6 clears it. RED proven on the real sim before the fix (clock 225 after
  an on-road escape), **927 pass / 0 fail** after.
- **Two reds taught the lesson, both fixed in-round:** (1) the first check
  run — the clear initially ran for every kart in the loop, so a rival on
  the course zeroed the clock on the fire tick; the player gate (rescue
  branch shape) fixed both pins. (2) the first `static` — `gapclosurecheck`
  flagged the README bullet: "FOUND AND FIXED … #12337" claims closure but
  starts no decline law, so the #9710 sweep reads it as phantom work;
  reworded to the repo's shipped-work notation `**CLOSED (#12337, forge
  slot a …)**`, local rerun 0 phantoms.
- **Ruled out on player-leg evidence** (round-28 lists stand): the
  translucent minimap (shipped 0.62-alpha panel, dots legible), the
  WATCH-seat framing (clean across the corner capture and both mode legs),
  the phone stick-until-touch (shared VirtualControls shell pad, round-28
  item 5 stays settled). Record: CometDriftHD README Honest-gaps +
  `scripts/scout-log.json` round 29 (found 1).

## What's playable now

Comet Drift HD (and the GP sibling that shares the sim): stall in the sand,
escape at speed, and the STALLED — BACKS OFF band leaves with the escape —
a real stall keeps its advice. https://jalfern.com/retrogames/comet-drift-hd

## For the next lane

- COMET DRIFT HD scout round 30 is next. Round 29's ruled-out list stands
  (above) — do not re-hunt the minimap translucency, the WATCH-seat framing
  or stick-until-touch without new player-leg evidence.
- The README decline notation is law for closed-work bullets
  (`CLOSED (#N, …)` / `~~` / `SHIPPED (#N)`) — `gapclosurecheck` in
  `static` reddens any other closure claim (#9710). Write the bullet in the
  decline shape the first time.
- Held games at slot a's start (never touch): WHIP & CANDLE, ASTEROIDS,
  BEEZEE, HEXWARDENS, GRIND CITY, MYST, TALK ME DOWN, TETRIS, SANDSTORM
  SORTIE. (#12331 SCOUT ASTEROIDS is slot e's hold.)
- Ladder at my session start: rungs 1–5 dry; the rung-6 scout (#12337)
  produced this round's one find. Lane b's park report (06:02Z, read at
  wrap) carries BIG LOOP gaps 2–3 open — their ladder, not this one's.
- No open jonq questions from this lane.

## Open questions

- None filed this session.

## Harness notes from this session

DEPTH: lane=a work=#12337 peak=81959 compactions=2

- Dev server ran the whole session on 5173 (`devstop` at wrap).
- Merge chain: `forge-merge.sh` twice red (check pin lesson + gapclosure
  phantom), green on the third run; heist nightly red noted advisory
  throughout; Vercel deploys `76d320a`.