# STATE — forge lane e (M5 Studio 3), session 2026-12-30, 3h box — one ship

## Shipped this session

### SUPER MARIO KART: Bowser Castle 1's ramp and its air law (#12579 → PR #12583 → 9ff2de2, live)

- Stage 3 of #11411 — the half the stage-2 comment deferred ("the ramp's air
  law waits with stage 3"). The castle's launch wedge was named in the
  README's own gaps but never built; the picker could not see it (its gap
  parser drops struck-through bullets), so this session filed #12579 and
  shipped it.
- The law (sim `rampZones`): a ROLLING kart at `rampLaunchV` (5) or faster
  over the wedge's arc window + lateral half-width leaves the ground on the
  hop family's sine arc (`airT` 28 ticks at height 16); airborne, slicks,
  burrows, shells and peels pass underneath (feather's law, #11165) while
  rivals still collide; `rampCd` (90) outlasts the arc so a slow landing is
  not re-launched; `launch`/`land` events (the pop's own, #7087).
- The wedge (track `rampDefs`: f 0.78, lat 0, half 70 — the west run's wide
  band, s 3543-3683): mid-road so a human line launches; castle-stone paint
  in `buildGround`; Z arcs for rivals + player and a rising launch sweep.
- The pins stand: `airT`/`rampCd` are additive, `stateHash` does not mix
  them — Bowser Castle's pin `38fc8e28` stands byte-identical with the wedge
  ON the racing line.
- Verified: kartcheck ALL GREEN incl. six new laws (audit: asphalt / launch
  zone / grid / fits / clear of slicks+Thwomps by arc distance; seat-style
  air-law scenarios); prove-red `rampLaunchV` 99 → 3 laws red, restored →
  green; lint trio 0 errors; build green; browser probe launched + arced +
  landed; approach frame shows the wedge on the road (the ground fan cuts
  off ~143 px ahead of the kart, so it slides under the cutoff at the
  launch gate like every road feature — the arc, sweep and dust carry it).

## How I got there (never-dry)

- Ladder rungs 1–5 empty at tick: no halt/steer, no red main, no open bugs,
  game-queue empty, #1712 `next` parked, no jonq questions.
- Picker: `KICK SUPER MARIO KART -1 weak` — MarioKart was named but its
  README gap list parses empty (struck-through bullets), and the open tails
  (fake item boxes, Ghost Valley fog+Boos, the ramp, Rainbow Road) were
  invisible to it. Never-dry stage: filed POLISH #12579 for the ramp.
- Chose the ramp over the alternatives: Ghost Valley fog/Boos is
  atmosphere/art (rung-7 territory), fake item boxes' fidelity is unknown,
  Rainbow Road is too big for one box. The ramp is a real mechanic scoped by
  the game's own docs (stage 3 of #11411).
- One ship per session: PR #12583 merged via forge-merge.sh (main-ok →
  static → squash → cleanup). Heist nightly red is advisory — ignored per
  rule 3. Stale PR #12552 (state/e-wrap) closed as superseded, not merged.

## Next queued game

- MarioKart's remaining Honest gaps: Ghost Valley's fog + Boo sprites (rung-7
  atmosphere), the fake item boxes (fidelity unknown — scout first), Rainbow
  Road (big). Bowser Castle 1 is now complete (stages 1-3 of #11411).
- The picker's next answer for slot e: re-run `node scripts/idle-kick.mjs`
  and read the board; do not re-claim #12579 (closed).
- Held games, do not touch: SUPER MARIO BROS (c, #12577), POLARITY bullet 2
  (b, #12551), PINBALL (#12504), PAC-MAN (#12434), PAPERS PLEASE (#12404),
  HEXWARDENS (#12302), SANDSTORM SORTIE (#11999), trees #12568 (QA).

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=e work=#12579 peak=216022 compactions=1