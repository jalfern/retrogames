# SUPER MARIO BROS (ORIGINAL) — the museum one-shot build

The registry's `hidden: true` entry: the pristine first-pass engine generated in
a single prompt before any iteration, reachable from the main Mario title's
Options menu (`?`). It plays end to end (1-1 overworld, 1-2 underground, flag,
castle) and takes art passes like any other title (#6686, #7876, #8827, #9736).

## Look page (ART.md Rule 1, written with the #9736 art pass)

- **What the player should remember seeing:** a 256x240 NES window — banded
  blue sky with dithered seams, a brick ground band, and a small red-capped
  runner stomping goombas under a black HUD band of pixel glyphs.
- **Technique:** code pixel sprites at the original's resolution — 16px tiles,
  1px/2px rect strokes, stepped-lobe scenery unions, a 5x7 glyph font for every
  string. Never ripped art; the named classic is the bar for feel, never a
  model sheet.
- **Palette and light:** flat noon daylight — the sky blue #5c94fc family in
  four banded steps, brick orange #c84c0c for ground and brick, NES green
  #00a800 for scenery. No night, no glow: the era's light is flat and bright.
- **The one thing that gets real care:** the coin's spin — an octagonal yellow
  face with an embossed dark ring inset 1px, narrowing to dark-edged slivers
  and a thin edge bar; the same sprite draws in the world and in the HUD
  counter (#9736).
- **What it must not look like:** SUPER MARIO, the sibling main title — this
  one keeps the framer of the pre-iteration build; and BOULDER DASH, whose
  horizon is its own letterbox grammar rather than the cart's brick-and-?
  language.
- **Ours:** engine, glyphs, scenery and spin language are all generated in
  code from the era's rules; nothing is copied from the original's sprites.

## Engine notes

- One `useEffect` loop, fixed timestep (`FIXED_DT = 1000/60`), scaling the
  256x240 viewBox to fit with letterbox bands; `imageSmoothingEnabled = false`.
- Tiles: GROUND/BRICK/QUESTION/SOLID/USED/PIPE on a 15-row grid; two levels
  (`LEVEL_1` overworld, `LEVEL_2` underground) built from compact def tables.
- All text draws through the `GLYPHS` 5x7 bitmap font (`drawText`), never
  `ctx.fillText` — one stroke language across HUD, attract and popups.
- Decor parallax: far hazy cloud band at 0.2x, sky clouds at 0.4x with slow
  wind, hill mounds at 0.55x seated on the ground line (#7876), bushes and
  clouds in the foreground plane. Decor draws behind tiles; no gameplay effect.
- Juice: the `OUCH!` hit popup, invulnerability blink, coin/HUD spin, goomba
  squash frame, flag slide and castle at the level end. Sound follows the
  cart's signature moments (#9811): the stomp chain rises a semitone per
  consecutive air-stomp and resets on landing, and the 100-coin 1-UP plays
  the rising-arpeggio jingle shared with the sibling title.
- Shell plumbing: attract first (any key or tap starts), `?` PauseOverlay via
  the registry entry, `VirtualControls` with the stick pad + RUN/FIRE buttons
  and `tapStart`, footer opted out (`footer: 'none'`, #6684), top HUD band
  (`topHud: true`, #4715) so the in-canvas band owns its corners.

## Verify

- `npm run mariocheck` — boots, core rules hold, the level can be cleared.
- `npm run lint:mario` — the scoped gate covering this directory.
- Visual: `node scripts/shot.mjs --url http://localhost:$DEV_PORT/retrogames/mario-classic --out x.png --w 1280 --h 720 --scale 1` (attract: add `--no-start`).

## Honest gaps vs the original

Ranked from the #9736 art-pass critique; all five gaps have shipped:

(The attract-cycling gap — #9736 gap 5, ART.md bar 6 — was measured on a
real run in #9811: tick advances at 59.6/s through attract, the plate region
is pixel-identical within a beat (diff 0.00), changes across messages (diff
14–32), and the coin/white blink swaps colour inside the last message (diff
2.56) — 150 ticks per message, three messages, a 7.5 s cycle. Verified, no
code change.)

(The motion-set gap shipped in #9741: the jump arc split into a rise spread and
a fall stride — arms lifted a notch, one knee tucked, the other leg reaching —
and death got a real animation: a 12-tick freeze on the stiff arms-up pose, the
pop, then a flailing tumble (arms and legs alternating every 4 ticks) out of
frame. Big and small share the pose language; same palette, same 1px/2px
grammar. Walk cadence already scales with speed (`anim += |vx|`), so the run
frames needed no new art.)

(The goomba's-eyes gap shipped in #9788: the era's face — smaller angled
whites (a 3x2 block with a 1px outer-top step, 7 px of white per eye where the
stare carried 12) under a two-step brow that slopes down toward the middle,
the pupil riding the inner edge under the brow's inner tip. Same palette, same
1px/2px grammar; the stare became a scowl. Before/after in the PR.)

(The hills/bushes interior shipped in #9807: the mound wears a 2px cap-green
ridge tracing its contour 3px under the sunlit band, plus a staggered 1px
dot lattice in fixed 4px rows on the face — the tile-stipple order the era
draws with, clipped 7px under the contour so the taper keeps a clean rim; the
bush sits on a 2px pipe-dark base course where it meets the ground. Same
palette, same 1px/2px grammar, one batched path fill per mound; before/after
in the PR.)
