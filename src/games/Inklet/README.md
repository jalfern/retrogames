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
- **The editor and the shelf (#9798):** the same paper, the same two colours —
  the editor's chips are wobbly ink rects on cream, the shelf is paper slips
  with torn edges, and every stroke the nib lays down is drawn with the
  campaign's own art (wobbly ink for live lines, the machine's own geometry for
  ground and spikes). No new screen invents a look; the sketchbook grows a page.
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
- `userlevels.js` — pure sketch logic (#9798), no React/DOM/localStorage so
  inkletcheck audits it in node: the sketch shape (`{v, name, ink, spawn, well,
  killY, strokes}`), `bakeSketch` (strokes expand into capsule segs tagged
  `user` at the campaign's own radii — ink/spike r4, ground/band r6 — with the
  hand's strokes riding along as `userStrokes` for WYSIWYG rendering), the
  INK1. share codes (utf8-safe base64url of a compact payload), `validateSketch`
  (clamps every number into the page, drops malformed strokes — an old or
  hand-edited save can never crash play), and `starsFor` (budget economy: ≤34%
  of the playtest budget is 3 stars, ≤67% is 2, else 1). The shelf (eight
  slips, `inklet.sketches.v1`) and the editor live in the shell.
- Sketch mode (#9798): the editor draws free with four nibs (ink · ground ·
  band · spike — each baked into the campaign's own material), places the
  droplet and the well by dragging, and sets a playtest budget (200–2000,
  default 1200). Building costs no ink; the budget is the playtest's ink for
  mid-flight catches. PLAYTEST runs the *same* `createSim` as the campaign on
  the baked level — there is no solver recipe for a user sketch, and that is
  the honest design: the player proves their own page by winning it on the
  real physics. A win from the editor returns to the nib; a win from the shelf
  returns to the shelf and updates the slip's best. `drawWorld` skips
  `user`-tagged segs during a playtest and renders `userStrokes` through the
  shared `drawUserStroke` helper the editor uses — what the nib drew is
  exactly what the playtest shows. Attract grows a second tab (MY SKETCHES ·
  K); ESC in a sketch playtest leaves it (campaign play keeps its pause).
- Portrait furniture (#12224): under `(orientation: portrait) and
  (max-width: 640px)` `drawHud` hands over to `writeFurniture`, which writes
  the same information into two DOM strips anchored to the stage wrapper
  (`bottom-full` / `top-full`, so they move with the band on every viewport):
  the plate + stars row, the ink meter with its INK count, the toast, the hint
  line and the RESET slip (calls `doReset` through `actionsRef` — the pad's
  GO/UNDO already ride the onePad holder). Writes are change-cached and
  node-identity aware (the strips unmount outside play; a remount re-keys the
  cache). `npm run inkletportraitcheck` proves both legs: the phone strips,
  the meter tracking a drawn stroke, the slip re-inking the page, and the
  desktop canvas HUD untouched.
- Contract: `exposeGame({ id: 'inklet', buttons, reset, tick, state, canvas })`,
  method `pointer`; `unexposeGame()` on cleanup. `reset()` loads a campaign
  level and clears any playtest. `window.__inkletTest.sketch` drives the whole
  editor (open/draw/place/spawn/budget/playtest/save/code/ingest/shelf) for QA.

## Verify

```bash
npm run inkletcheck        # boots, rules, winnable (real sim), SLACK (budget-1 re-solve), deterministic replay
                           # + the band-bounce event contract (#9757: normal unit + oriented, seg.kind)
                           # + USER SKETCHES (#9798: bake → real sim wins, every nib kind, starsFor
                           #   thresholds, code round-trip + garbage refusal, validate clamps)
```

## Honest gaps

- ~~The phone pad's verbs were decoration: GO and UNDO are drawn on the
  actzone and fire `press('a')`/`press('b')` into the onePad holder (the
  actzone hit-tests; for pointer-method titles it never synthesizes keys), but
  this game never read the holder — on a real phone both buttons did nothing
  and the only release path was the undiscoverable tap-on-droplet (scout r1,
  #12043).~~ Built same session: `doFrameSim` reads the holder's rising edge
  (the TidalRush idiom), so GO releases the droplet and UNDO lifts the last
  stroke, one fire per press; the scout driver pins both taps on the phone leg.
- ~~Portrait phones show the diorama as a 390×244 band with ~300px of blank
  paper above and below it (the stage is width-capped at the 8/5 aspect) and
  no rotate hint — half the screen is margin. Logged, not built: one ship per
  session, and the band is app-level chrome the game cannot reclaim.~~
  FIXED (#12224): the rotate hint already fired on this route (the bullet
  predates the card — verified, not assumed), and "cannot reclaim" was false:
  the margin is the game's OWN root div (INKLET declares `footer: 'none'`).
  Portrait phones now reclaim it — two DOM furniture strips anchored to the
  band (top: page plate + stars, ink meter, toast; bottom: the hint line and
  a RESET slip, the one verb the compact pad lacks) carry the HUD at legible
  DOM sizes while the canvas HUD — 12–19px backing type landing at ~5–8px on
  a 390px screen — hands over. Desktop, tablet and landscape unchanged.
- ~~The in-stage hint line teaches keys on a phone that has none ("UNDO Z ·
  RESET R · GO A"), and RESET only draws on the full pad — the compact phone
  pad's only reset is pause → START FROM BEGINNING, a detour, not a button.~~
  FIXED (#12260): the canvas legend is device-aware — under
  `(pointer: coarse)` it reads the pad's verbs (`UNDO · RESET · GO`), a fine
  pointer keeps the keys — and the pointer pad grows a RESET face beside the
  actzone (`thirdAction`, the same `KeyR` the R key fires; the full pad's □
  slot stays its home, VirtualControls suppresses the face under the diamond).
  The same fix caps the stage height (`min(100%, 100dvh * 1.6)`): the
  width-only cap pushed a 528px-tall 8/5 canvas past a landscape phone's
  390px viewport and cropped the WHOLE canvas HUD, hint and ink meter with it.
- ~~No level editor and no user levels: the seven dioramas are hand-built and
  the solver's recipes are the proof, not a generated content pipeline.~~
  #9798: MY SKETCHES — draw your own diorama with four nibs, place the
  droplet and the well, playtest it on the real physics, keep it on a shelf
  of eight slips, share it as an INK1. code. What v1 deliberately leaves
  out: import is a paste-into-prompt (no QR, no URL hash), a sketch has no
  ghost-trajectory preview before the drop, there is no in-editor renaming
  (the slip keeps its SKETCH n name), and codes are one-way — a shared
  sketch lands on the receiver's shelf, not in their editor's undo history.

(The campaign-map gap shipped with THE SKETCHBOOK, #9769: the attract sheet
grows a sketchbook tab, the map strings the seven pages on one ink trail with
each page's earned stars and the journey's total, and any page can be inked
from the start. The clear screen's stale "ALL SIX" copy is corrected.)

(The stage-1 bounce gap shipped in #9747: THE TRAMPOLINE, stage 2. The band
ring (#9757 #2) and impact-speed twang (#3) shipped here; the rest of #9757
stays open on the issue.)
