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
- **The rubber band (stage 2, #9747):** two taut ink-navy strands with an
  anchor pin at each end and a faint tension sheen on the upper one — paper
  showing between the strands. It is the only springy thing on the page, and
  it stays in the two-colour language: no new hue, no neon rubber.
- **The band rings on impact (#9757):** a fast drop snaps the band and it
  twangs — a standing-wave deform (anchor ends pinned, mid-span bowing away
  from the droplet's push, two modes, decaying in under a second) that rides
  both strands and the sheen together, amplitude scaled by impact speed. The
  two-colour bar holds: the deform is displacement of the same ink lines,
  never a new stroke, glow or hue.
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
  friction + spin, restitution (the contact impulse reflects: an approach
  rebounds at `-e·vn` — ground thuds at 8%, ink at 35%, the rubber band at
  85%; #9747), wind zones, spikes, pits, the goal well. No
  `Math.random` in the sim — juice only. Band bounces emit `{nx, ny, seg}`
  (surface normal at the max-impact site + the segment itself) so the shell can
  seed the ring without knowing the contact geometry (#9757).
- `levels.js` — the seven paper dioramas: geometry, hazards, wind, ink budget,
  star thresholds, and the recipe solutions the solver sim-verified. Stage 2
  (#9747) adds THE TRAMPOLINE — the first diorama to ride the `bounce`
  material; the band is strung down-right so its rebound carries the droplet
  toward the pedestal, and the natural arc falls just short of it.
- `art.js` — paper grain, wobbly ink strokes, the droplet's poses and trail,
  the splatter and the well splash. All generated in code. `wobblyPath` takes
  an optional per-sample offset fn, so a ringing band reuses the exact same
  wobble seeds (no flicker) with the deformed path.
- Band ring (#9757): the shell keeps one `bandRing` (segment coords, unit
  normal, age) seeded on any band bounce — play and attract alike. `drawSeg`
  displaces interior samples along `−normal` by `a₁·sin(πt)·sin(ωt)·e^(−t/τ)`
  plus a half-amplitude second mode; anchors stay pinned, dead after 0.9 s.
  Physics simulates clones of `level.segs` while drawing uses the originals,
  so the ring is matched to the drawn band by coordinate equality, not object
  identity.
- Sound (AudioController, synthesized): pencil scratch per drawn segment, plink
  on stroke set, a speed-scaled twang on band bounces (main sweep + quiet
  overtone, #9757) and the older dull thud on other bounces, splash on death,
  chime on the well, rustle on reset.
- Contract: `exposeGame({ id: 'inklet', buttons, reset, tick, state, canvas })`,
  method `pointer`; `unexposeGame()` on cleanup.

## Verify

```bash
npm run inkletcheck        # boots, rules, winnable (real sim), SLACK (budget-1 re-solve), deterministic replay
                           # + the band-bounce event contract (#9757: normal unit + oriented, seg.kind)
```

## Honest gaps

- No level editor and no user levels: the seven dioramas are hand-built and
  the solver's recipes are the proof, not a generated content pipeline.

(The campaign-map gap shipped with THE SKETCHBOOK, #9769: the attract sheet
grows a sketchbook tab, the map strings the seven pages on one ink trail with
each page's earned stars and the journey's total, and any page can be inked
from the start. The clear screen's stale "ALL SIX" copy is corrected.)

(The stage-1 bounce gap shipped in #9747: THE TRAMPOLINE, stage 2. The band
ring (#9757 #2) and impact-speed twang (#3) shipped here; the rest of #9757
stays open on the issue.)
