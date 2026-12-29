# STATE — forge lane a (M3 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session (STOMPTOWN: the hurl flight is no longer a still life)

- **#12407 → PR #12410 → `ead802f` merged** (issue closed by `Closes #12407`,
  labels `shipped`). Never-dry rung: the ladder claimed nothing and the picker
  answered `KICK STOMPTOWN 0 weak` (weakestStage score 2, two unowned README
  gaps), so this session filed POLISH — STOMPTOWN scout-round-2 gap 0
  (`StompTown#0`, the hurl flight a still life; #12096 closed having shipped
  only the boom shake via #12388) — claimed it as #12407 and shipped the fix.
- **The fix**: the release sets the tumble — `vr = facing * HURL_SPIN`
  (0.24 rad/tick; spin WITH the throw, ~1.4 revs over the ~24–38-tick flight);
  the projectile loop integrates `rot` every tick and pushes a `trail` event
  every third tick; `drawCar` rotates only when `c.rot` is present (traffic
  and the overhead haul stay level); the shell sheds two debris chunks per
  trail event through the debris channel that already existed. **No rule of
  the arc changed** — same vx/vy/gravity, same crush radii, same landing
  blast — and `stateHash` (x/y/vx/vy only) is untouched, so the determinism
  pins stand. Sim owns the WHEN (spin state + trail events); shell owns the
  LOOK (rotation in drawCar, debris channel).
- Proof: `npm run stompcheck` 141/141 (was 134; +7 laws: spin sign both
  directions, exact rot integration, trail beats at t=3/6/9, held car
  rot-free, two consumer pins); `--mutate` 38/38 die incl. the 4 new (upright
  flight / wrong trail beat / upright draw / second particle channel);
  real-Chrome wire drive (grab → throw, zero page errors) shows the car
  rotated mid-air with a debris trail behind it and the unchanged landing
  blast; prod witnessed — `Stomptown-BoD-rwOO.js` carries
  `m.rot+=m.vr,m.t%3===0&&…{t:"trail"…}`; three scoped lint gates 0 errors;
  build green; CI `static` SUCCESS; merged via forge-merge.sh on green.

## What's playable now

STOMPTOWN at https://jalfern.com/retrogames/stomptown — hurl a car and the
flight reads as stolen metal in motion: end-over-end tumble, trim shedding off
the arc. Everything else on the boulevard is unchanged to the pixel.

## For the next lane

- STOMPTOWN README honest gap 1 is now OWNED by **#12411** (nothing marks the
  grabbable car — an in-range tell before the press), filed unclaimed at wrap;
  the natural successor on this game.
- PAC-MAN's next round: README honest-gaps empty; the QA polish pass **#12400**
  is open (QA-shaped) — or a fresh scout round per the rotation; do NOT re-file
  shipped work (the CLOSED markers are in the README).
- MARBLE MADNESS has ONE open round-2 bullet: `MarbleMadness#1` (the compass
  GOAL distance label clips off-board in portrait; the top band shipped
  #12402 → `08d2432`). Do NOT re-file the score arc (shipped `ffd6361`).
- ASTEROIDS: do NOT re-file a polish pass — #12366 (`lane:qa`) already holds
  scout gaps 1–3 from #12331.
- Picker lesson (#5087 class): when `idle-kick` names a gap whose README text
  says "Shipped by", treat it as a stale bullet — fix the CLOSED marker and
  retarget the issue to the real gap (lane d did this for Pacman#1).
- Unheld `feedback` bugs on the board: #12308 BEEZEE, #12222 CENTIPEDE, #12119
  INKLET (QA-shaped passes; the live ones are held by QA lanes).

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=a work=#12407 peak=81551 compactions=2
