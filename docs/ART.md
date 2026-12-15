# ART.md — the look-and-feel bar

Read this before you draw anything. Then read the exemplars: they are the bar.

## Exemplars (the quality bar to match, not a style to copy)

- **SUPER MARIO** — `src/games/SuperMario/index.jsx`, `drawMario` / `drawGoomba`
  (~line 1565). Built in one shot and still the best-looking 2D title here:
  animated sprites, the original's palette, everything moves.
- **IRONKEEP** — `src/games/IronKeep/art.js`. Every texture, sprite and glyph
  generated in code: shade tables, seeded noise, a palette per material.
- **RACCOON HEIST** — `src/games/RaccoonHeist/art.js` + `audio.js`. Procedural
  textures (`fbm`, `makeTex`), lighting, and sound on every action.

## The bar

1. It looks like the original at a glance: the platform's palette, resolution
   and proportions. Someone who played it recognizes it in five seconds.
2. Everything that moves animates: 2–4 frames minimum for walk, run, climb,
   fall, die.
3. Texture, not flat fills: bricks have mortar, ground has grain, skies have
   gradients.
4. A sound on every action (jump, hit, pickup, death), synthesized via
   `AudioController`.
5. Juice: flashes, particles, screen shake on impact, a death animation.
6. The attract mode shows the game off, not a static title. It shows one
   message at a time, cycling; text is never drawn over the HUD or over
   another message.

Original pixel art in the era's style, generated in code. Never copy sprites
or artwork from the original game.

## Two bars — every game declares one

- **RETRO**: the bar above. Looks like the original machine.
- **MODERN**: the original's game, today's rendering — GPU shaders, real
  lighting, particles, post-processing. State of the art, not period-accurate.
  Still recognizable in five seconds. A game is RETRO unless its issue says MODERN.

## The look rules (#7548 — Jon, 2026-12-14)

Jon, after playing the 15 games built 2026-12-14: "They all kinda feel the same.
The games aren't bad, just shallow. And they use an art style which is very lo-fi."
These three rules decide what a game looks like BEFORE its code does. This section
is the one home for the text; pointers live in `AGENTS.md` ("Adding a game", step 2)
and `scripts/LANES.md` (the new-game and art-pass steps).

### Rule 1 — decide the look before the code

Before the first slice of a new game, and before the next slice of any game that
has no look page yet, the lane writes **the game's look page** as a short section
(under 25 lines) at the top of the game's README, before any art code:

- **What the player should remember seeing.** One sentence.
- **Technique:** pixel sprites, vector lines, flat shapes, full 3D, something else.
  Low-resolution pixels are a choice, never the default; `AGENTS.md` already allows
  3D and vector at screen resolution, and GRIND CITY and TIDAL RUSH are 3D on this
  same site.
- **Palette and light:** the ground colour, the two or three colours that carry the
  game, and the time of day or light source. "Night, navy, stars" needs a reason,
  because seven games already have it.
- **The one thing that gets real care.** A single element this game animates or
  draws better than anything else in it (the PRINCE's sash is the model).
- **What it must not look like:** name the two games on the shelf it is closest to,
  and say how it differs.
- **Ours.** Characters, worlds and names are our own. The classic named in a brief
  is the bar for feel and depth, never a model sheet. A hero or world that reads as
  another game's gets redesigned; BLUE BLUR's hero and ring trail are the first case
  to look at.

A later slice may revise the page, saying why. A new-game brief with no look page is
refused at the first slice — the lane writes the page first.

### Rule 2 — the house bar for characters

Any game with a hero the player watches: the hero moves at least as well as the
PRINCE in `/retrogames/prince-of-persia`. Run, stop, turn, jump, land and hurt are
distinct poses with frames between them, and something on the hero trails, sways or
settles after the motion ends (a sash, hair, a cape, a tail, exhaust, an antenna).
The PRINCE is the named reference — Jon: "I like the character animation, that the
sash waves in the breeze." Push toward higher fidelity, not more resolution — no
resolution number is written down; Jon's observation: the PRINCE "is more
drawn/vector" than the blocky lo-fi default.

### Rule 3 — the sameness test

Add this question to the art & fidelity pass and to any review of a game's look:
**shown next to screenshots of our other games, could a stranger tell this one apart
at a glance?** If not, that is the top gap, ahead of any detail polish.

Make it runnable: `npm run contactsheet` (`scripts/contactsheet.mjs`) screenshots a
list of games from the dev server a few seconds into play and writes them into one
contact-sheet image (1280x720 or smaller per cell, AGENTS rule 9), so the lane — and
later the critic — looks at the game beside its neighbours, not alone. No reference
footage or screenshots of commercial games in this repo, ever: it is public.
