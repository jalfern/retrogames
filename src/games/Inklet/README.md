# INKLET — engine notes

## The look page (ART.md Rule 1 — decided before the code)

- **What the player should remember seeing:** a little ink droplet you steer by
  drawing with your finger — every stroke you draw becomes real machinery on the
  paper, and the droplet rolls, bounces and falls on it.
- **Technique:** vector at screen resolution (canvas 2D) — hand-drawn ink lines
  with a per-stroke wobble, paper grain underneath. No pixel grid: low-resolution
  pixels are a choice, and this game's choice is a sketchbook.
- **Palette and light:** warm cream paper (the ground), ink navy (the hero and
  every stroke — the two colours that carry the game), vermilion (hazards and the
  goal well). Daylight on a desk, one soft vignette; no night, no neon — a
  sketchbook under a lamp has warm light, and seven games already own night.
- **The one thing that gets real care:** the droplet's squash-and-stretch — the
  stretch along velocity in the air, the squash on landing, the spin while
  rolling — and the ink trail that drops behind it and settles into paper stains
  that fade. The hero should feel wet.
- **What it must not look like:** MINESWEEPER (a grid of flat tiles — nothing
  here is gridded; every line wobbles like a hand drew it) and BOULDER DASH
  (pixel caves with hard edges — this is ink on paper, soft and hand-made).
- **Ours:** INKLET, the droplet, the paper dioramas and every name are invented
  here. Crayon Physics (2008) is the named feel-bar for draw-to-life, never a
  model sheet: our droplet, our paper, our lines.

Bar declaration: **vector at screen resolution** (the issue grants full look
freedom; ART.md allows vector/3D at screen resolution — GRIND CITY and TIDAL
RUSH are 3D on this same site). A hand-drawn ink game is the opposite of the
lo-fi default Rule 1 exists against.

## Engine notes

- `src/games/Inklet/index.jsx` — the shell: fixed timestep (`FIXED_DT = 1000/60`),
  attract (plays the harness's proven level-one solution live), `?` PauseOverlay,
  tap-to-start, pointer drawing on the canvas (window pointer events, the
  MINESWEEPER precedent), VirtualControls hidden while drawing is the verb.
- `physics.js` — pure JS sim core: semi-implicit Euler at fixed dt with substeps,
  circle-vs-capsule collision (droplet vs every segment, drawn or world),
  friction + spin, restitution, wind zones, spikes, pits, the goal well. No
  `Math.random` in the sim — juice only.
- `levels.js` — the six paper dioramas: geometry, hazards, wind, ink budget,
  star thresholds, and the recipe solutions the solver sim-verified.
- `art.js` — paper grain, wobbly ink strokes, the droplet's poses and trail,
  the splatter and the well splash. All generated in code.
- Sound (AudioController, synthesized): pencil scratch per drawn segment, plink
  on stroke set, boing per bounce, splash on death, chime on the well, rustle
  on reset.
- Contract: `exposeGame({ id: 'inklet', buttons, reset, tick, state, canvas })`,
  method `pointer`; `unexposeGame()` on cleanup.

## Verify

```bash
npm run inkletcheck        # boots, rules, winnable (real sim), SLACK (budget-1 re-solve), deterministic replay
```

## Honest gaps (stage 1)

- The sim carries a `bounce` material (restitution 0.85) but no stage-1
  diorama uses it yet — a trampoline page is the obvious stage 2.
- Stars are per-level bests in localStorage; there is no campaign map or
  total on the arcade menu. The clear screen sums them once.
- No level editor and no user levels: the six dioramas are hand-built and
  the solver's recipes are the proof, not a generated content pipeline.
