# /retrogames/demos/

Self-contained technology demos (Jon, 2026-10-19: demos live only here — no
registry entries, no arcade links). Each demo is one HTML file; the only
permitted sibling files are shared generators (`ocean.stars.js`, `credits.js`)
loaded by relative `<script src>` — never absolute URLs (the per-demo `*check`
"self-contained" gates enforce that).

## Adding a demo — checklist

1. `public/demos/<name>.html` — self-contained, zero libraries, synthesized
   audio only (unlock on first click), drag-to-look, a `__<name>Test` DEV hook
   (`ready`, `frames`, `setPose`, …) so the harness can sense it.
2. Credits card (#674) — mandatory, two tags before `</body>`:

   ```html
   <script>
   window.DEMO_CREDITS = {
     name: 'NAME', accent: '#rrggbb',        // accent = the demo's own key color
     issues: [123], span: '~Nh', shipped: 'YYYY-MM-DD',
     assist: 'solo',                        // solo = goal only | guided = methods spelled out
     note: 'one honest line about the brief',
   };
   </script>
   <script src="credits.js"></script>
   ```

   `credits.js` renders the bottom-right `BUILT BY QWEN ▸` tag and the card
   (model + Mac Studio, issue link, issue→ship span, help level). Keep the
   facts honest: `assist` must match the wording of the source issue;
   `span` is the issue-opened→shipped span, labelled as such on the card.
   Builder model is centralized in `credits.js` (`MODEL`).
3. Link it from `index.html`: a card with `id="<name>"`, href resolved from
   `base` in the page script, an entry in `window.DEMO_INDEX` (same four
   facts), and the card stays inside `.wrap` **under a group header** — the
   main flow is seven themed `themegroup` sections (#2281); pick the nearest
   theme, or add a new one if the demo genuinely fits none (listscheck fails
   orphaned cards; the header classes stay distinct so `creditscheck`'s
   `.grouplabel` count stays exact). Model-test cards (#5449) join
   their round's labeled group at the tail — contiguous with the round's
   other cards, wearing the round's model chip (`mchip m-inkling|m-qwen4|
   m-flash`); round 2's qwen4 slot is marked in the page. `creditscheck`
   proves the grouping, `listscheck` the reachability and headers.
4. `npm run creditscheck` — proves every demo + the index carry complete,
   consistent credit cards (and opens one card in headless Chrome).
5. `scripts/<name>check.mjs` + npm alias — the demo's own pixel gate.

## escapement.html — ESCAPEMENT (#13537, DeepSeek V4.1 Flash build)

A Swiss lever escapement simulated tooth by tooth on Canvas 2D — no scripted handoff:
fifteen brass escape-wheel teeth, a steel fork with two ruby pallets and a blued balance
hairspring, coupled only by contact forces. Every step (dt = 1/16000 s) collects the
vertex/vertex-or-circle contacts between the wheel teeth and the two pallet stones and
between the impulse jewel and the fork's slot jaws, then runs a 16-iteration
sequential-impulse solver with Baumgarte bias, Coulomb friction and unilateral banking
stops at ±5.25°. The wheel torque drives the train clockwise (12° per beat, 15 teeth →
24 beats per revolution) and the balance spring k = 12.3475 gives 18,000 A/h (2.5 Hz)
to within 0.5 s/day measured over 30 simulated seconds.

Geometry is in the fork-local frame: pallet pivots P = (0,0), escape-wheel centre
E = (−295,0), balance centre B = (342.53,0); the upper/lower pallet stones are built from
lock/impulse/body/toe points, and the fork slot jaws engage the ruby impulse jewel
(r = 56 orbit) only near the balance's zero crossing. The movement is drawn with a 0.9×
display transform (12 world units left) so the balance clears the bezel; physics
coordinates are untouched. HUD readouts come from rolling windows: beat rate over up to
60 beats (shown to 0.1 A/h), signed rate deviation in s/day, amplitude from turning
points, wheel advance over up to 10 beats, and max contact overlap (px).

The tick-tock is synthesized with Web Audio (band-passed noise click + decaying sine
partial; odd relocks tick, even relocks tock), unlocked on the first click/tap/key; the
Sound button mutes it. A fork relock is a fork flip from one banking to the other,
counted one per beat. `window.__escapementTest` exposes ready, frames, audio(),
setMuted, advance(seconds), stepOnce, metrics, reset, setPlaying, setTimeScale,
setLabels; `window.escapement` keeps the full debug API (sim, state, par, geometry,
stones, view). Verified by `npm run escapementcheck` (demo law — self-contained,
credits.js + feedback.js, honest guest credit, not registered in games.js, inventoried
in README + index card + DEMO_INDEX; boots clean; rAF frames; 30 s physics — 150 beats,
18,000 A/h measured, ±287° amplitude, 12.00°/beat, 0.54 px max overlap, 150 relocks;
HUD readouts; audio unlock + tick per relock + mute; reset / pause / resume / slider /
labels; pixel luma + gold + ruby; phone 390×844 clean). Credits card `assist: 'guided'`,
builder DeepSeek V4.1 Flash via opencode on sfm5studio256.

## deeptime.html — DEEP TIME (#9865, Claude Opus 5.6 build)

One planet across about 14 billion years. Zero libraries, one file. Open `deeptime.html?seed=2026&u=.71&land=1`
(`u` is the slider 0..1, `t` is billions of years after the Sun lit, `still` skips the intro, `lite` forces the
smallest tier).

- **`world(u)` is the whole model.** Every quantity (sea level, ice line, air, lava, plants, cities, the Sun, the
  Moon) is a pure function of the slider, so time scrubs both ways. Tune a chapter there, never in the renderer.
  `MAP` turns slider into date, `CH` holds the captions, `DIR` the camera's opinion during playback.
- **Plates.** Nine rafts, each a quaternion path between gathered and scattered keys (`GATH` = supercontinent dates).
  Terrain is evaluated in each raft's own frame, so features ride along. Mountains come from two rules: a suture where
  the two deepest rafts are equally deep, and a cordillera on each raft's leading edge.
- **Terrain is baked, not marched.** `s-terrain` fills a cube map (coarse + remainder in two half floats, or ground
  level shows steps) and, below 0.35 radii, two tangent patches around the camera with more octaves of the same
  function. `gullies()` cuts branching drainage across the slope read from a small base cube. Moving bakes are smaller;
  a full-size one lands a few frames after the clock stops.
- **Air** is single scattering with Schueler's Chapman approximation; clouds are a marched shell over a baked cube.
- **Landing** (`siteFind`) reads a coarse patch back for a coast with relief, then a fine one for a brow with a clear
  foreground, and places the Sun and Moon for it. While landed you ride the plate underfoot (`V.plate`).
- Known simplifications: heights are about 13x, today's Moon is drawn closer, city lights are noise shaped by coast,
  slope and latitude.

`window.__deeptimeTest`: ready, frames, world, setU, land, rise, snap, setSeed, play, sample. `npm run deeptimecheck`.

## planet.html — Planet Explorer

Guest build by GPT in ChatGPT Work. Open `planet.html?seed=7319&kind=0`.
Seeds are unsigned 32-bit integers. Class indices 0–4 select ocean, desert, ice,
volcanic and gas. At the same seed the four solid planets share a height field.
The orbit map caches spherical noise. Flight samples it on a displaced polar
grid with higher detail near the camera. Gravity, temperature, altitude scale,
sky and cloud motion are illustrative. The share link saves world identity only.

Drag to orbit, pinch or scroll to zoom, and use Descend for the area facing the
camera. In flight drag to steer, press ↑ to toggle motion and use +/− to adjust
height. Escape returns to orbit. Slow renderers can start paused.
`window.__planetTest` exposes ready, frames, sample(), flight, setPose(), choose(),
setSeed(), travel() and reset(). Run `npm run planetcheck` against the dev server.

## horse.html engine notes (#2147 — STRIDELINE)

A procedural low-poly thoroughbred at a seamless rotary gallop, rendered by a
hand-written perspective painter on Canvas 2D — no WebGL, no Three.js, no
imported meshes. The horse is ~35 tapered cuboids + prisms hung on gallop
kinematics; every visual is a pure function of the stride phase φ, and the
ground pattern period is 8 strides (48 m), so the loop closes exactly.

Gallop laws: rotary footfall LF·RF·LH·RH + a ~35% suspension phase; stance
hooves are solved **ground-locked** (in ground frame their position is
constant — measured slip is 0.000 mm), while the body heaves/pitches over the
planted feet via 2-bone IK per limb; the swing curve reaches the exact
touchdown point (seam continuity < 1 µm). Mane, tail, dust puffs and the
hoofbeat sounds all ride φ, so the whole scene — picture *and* audio — loops
with the stride. Renderer: view-space near-plane clipping, painter depth sort,
flat Lambert faces with sky/ground bounce and distance haze.
Known art simplifications: stylised anatomy (block torso, bead crest),
procedural mane/tail flutter rather than hair sim, hooves are boxes.

Verified by `npm run horsecheck` (44 gates: boots, footfall order, suspension,
zero-slip audit, seam equality + touchdown continuity, sprite↔state pixel
probes incl. a control-window dust test, phone viewport, demo law) — two
by-hand mutants (slack stance lock; fore pair landing after hind pair) each
kill exactly their intended gates. Credits card `assist: 'solo'`.

Polish pass 2 (#2220): mane/forelock/tail flutter carries cross-stride noise
seeded on stride-index mod 8 with a smoothed crossfade — the gallop loop stays
bitwise exact while no two strides flutter alike. The ground gained sage tufts
and two worn ruts; ruts are tiled INTO the ground grid as z-strips (coplanar
overlay quads lose the painter sort to the big cell triangles — the tufts
hug the track but never inside the camera's blow-up corridor). Six subtle
speed streaks whip backward every stride; the muzzle grew a jaw step and the
ears got taller. Proven by law hooks (`maneCoeff(n)`, `tufts()`, `ruts()`,
`streaks(p)`, `setTravel(m)`) plus pixel bands pinned at a deterministic
travel; mutants (flat mane noise, no rut strips) each kill exactly their gates.

## snowglobe.html engine notes (#3648 — SNOW GLOBE)

A warm hand-painted gouache little room: a glass snow globe on a wooden base,
a tiny village (houses, church, pines, skating pond), snow that drifts down
forever. Raw Canvas 2D, self-contained single file, zero libraries, zero image
assets — everything is painted procedurally and the flakes are particles.

How it works: the canvas letterboxes to any viewport; layout is a pure function
of W/H (portrait-first 390×844, landscape via `H > W`). The dusk oscillates
slowly (0.1..0.94) and eases toward its target; every lit window checks
`dusk >= threshold` (church 0.42, house1 0.30/0.44, house2 0.55/0.69, house3
0.70/0.84) so the village lights one window at a time. Snow flakes fall from
above the globe's rim, drift with a seeded per-flake phase, and settle on
the roof-line/base band (or the pond). Tilt the phone (deviceorientation)
or drag / tap to shake: a spherical curl field swirls the air, snow rides it,
and the globe's glass catches the tilt. Synthesized Web Audio (optional chime
on window light-up). `window.__snowglobeTest` exposes `ready`, `frames`,
`t`, `dusk`, `swirl`, `shake`, `setDusk`, `clearDusk`, `windowsLit` and
`reset`; `?dusk=0..1` pins the start.

**Preview**: open `public/demos/index.html`, tap to shake, hold to tilt-follow.
`npm run snowglobecheck` proves it: 10 gates — self-contained, DEV hook, no
network assets, no games.js registration, boots with zero page errors, rAF
advancing, dusk sweep (warm 0.05 → dark 0.92), 0 → 7 windows lit, shake impulse
peaks then rests, flake drift.

## citywalk-flash.html engine notes (#5278 — INKSTADT)

A first-person walk through a European old town drawn live in pen and ink —
raw Canvas 2D, zero libraries, zero image assets. A hand-written perspective
painter projects the world through a yaw/pitch camera (near-plane segment
clipping); a 395 m rounded-rectangle loop threads a boulevard, a market square,
and a canal quay. The look is the engine: every stroke is subdivided and
jittered from a seed hashed on its WORLD endpoints and a ~7 Hz boil tick, so
the ink quivers while geometry stays steady; shadows are 45° crosshatch clipped
in face-local coords (the stepped-gable region is orthogonally convex, so a
sampled longest-run clip suffices); every face carries an opaque paper fill and
painter-sorts far→near, so nearer houses occlude like layered sheets.

Content is one seeded table: stepped-gable and pediment townhouses with arched
windows (front faces chosen by normal·view; side faces only when outward-facing;
the whole footprint is rejected if any corner crosses the near plane — partial
near-plane geometry was the floating-wireframe bug), a market hall with a clock
tower whose hands turn and ring synthesized quarter-hour bells, a cathedral
(tower, spire with solid-filled faces, projected rose window of 14-gon circles
and spokes) on the canal bend, an arched bridge (arch faces drawn only on the
viewer's side), quay railing, cafe parasols, market stalls, fountain, boats,
scribble-crown plane trees, gait-bobbed stick pedestrians, orbiting pigeons,
chimney smoke and drifting cumulus. Cobblestones are seeded half-ellipse lenses
that darken near the camera and fade out at 24 m with distance haze.
Input: tap toggles walking (pointer moved < 7 px), drag pans yaw/pitch and the
gaze springs back toward the path tangent on release; arrows + space mirror it.
Attract mode auto-cruises the loop with a slow pan behind the title card.
Synth audio (pencil-scratch footsteps on the bob zero-crossings, bell partials,
wind LFO, bird chirps) unlocks on first gesture. `window.__citywalkTest`
exposes `ready/frames/pose/setPose/setS/setMoving/landmarks/pedStates/stats/
reset/ringBell`.

`npm run citywalkflashcheck` proves it: 10 gates — law (self-contained,
unregistered, credits block), boot, walk start/stop, tap toggle, drag + gaze
spring-back, portrait ink coverage (paper-dominated, mid band and foreground
carry ink), life (boil advances, a ped walks ≥0.3 m/s), landmarks (clock tower
from the boulevard, cathedral + bridge from the quay). One by-hand mutant
(`input.moved<7` → `<-7`, taps never register) kills exactly the TAP gate.
Credits card `assist: 'solo'` — the brief was one line, on purpose.

## citywalk-inkling.html engine notes (#5276 — CITY WALK)

A solitary figure walks through a European street in line art — original palette (cream
paper, warm ink, dusk amber), portrait-first 390×844 design space pillarboxed in any
viewport, with faint diagonal hatch and a double frame on the margins. Raw Canvas 2D,
self-contained single file, zero libraries, zero image assets.

How it works: the canvas letterboxes to any viewport; layout is a pure function of
W/H. Four parallax bands — ghost ridge (0.10, alpha 0.30), ghost skyline with campanile
(clock + flag + pyramid cap), dome and rooftop chimneys with drifting smoke wisps
(0.18, also alpha 0.30), foreground shophouses with shutters, gables, crenellations,
striped awnings and warm lit windows (0.45), and the street itself (1.0): curb, cobble
dashes, lampposts with a swaying glow, bunting overhead and pecking pigeons. The walker
strides along at 52 px pace with a scarf, two-stage legs and a shopping bag; idle-dusk
oscillates 0.40..0.80, lit windows check `dusk >= threshold` per window, and a bell
rings every 9-14 s (swing + ring lines + low synthesized chime). Drag (or arrow keys)
to look — foreground layers shift more than the sky — tap/Space to startle the pigeons,
M to mute. Synthesized Web Audio (gesture-unlocked), footsteps every 40 px of stride.
`window.__citywalkTest` exposes `ready`, `frames`, `t`, `stride`, `pace`, `look`,
`setLook`, `skyWash`, `pigeons`, `flyingPigeons`, `gulls`, `bellActive`, `tapCount`,
`tap` and `reset`.

**Preview**: open `public/demos/index.html`, drag to look, tap the pigeons.
`npm run citywalkinlingcheck` proves it: 14 gates — self-contained, DEV hook, no network
assets, no games.js registration, boots with zero page errors, rAF advancing, stride
increasing, look converges and shifts the foreground, warm moon pixel, amber-lit windows,
dusk range, peck → fly on tap, bell rings, 390×844 phone boot with the walker visible.

## Files

- `credits.js` — shared credits injector (#674), configured via
  `window.DEMO_CREDITS` (demos) / `window.DEMO_INDEX` (the index page).
- `deeptime.html` — DEEP TIME, a planet's whole life on one slider, orbit to ground (Claude Opus 5.6 build, #9865), above.
- `escapement.html` — ESCAPEMENT, Swiss lever escapement contact-physics sim on Canvas 2D, 18,000 BPH (DeepSeek V4.1 Flash build, #13537), above.
- `ocean.stars.js` — Yale BSC star data for OCEAN/MOUNTAINS skies
  (`node scripts/build-ocean-stars.mjs` regenerates).
- `physicswalk.core.js` — PHYSICS WALK engine (#1204), below.
- `learnedwalk.core.js` + `learnedwalk.policy.js` + `learnedwalk.html` —
  LEARNED WALK, the rig steered by a trained MLP (#1205), below.
- `fox-gemini.html` — FROSTBRUSH, procedural 3D red fox rotary gallop in WebGL2  (#2261, guest Gemini 4 Carbon build), below.
- `fox.html` — RENARD, procedural red fox rotary gallop on Canvas 2D (#2261, the Qwen corner of the fox battle), below.
- `horse-gemini-hd.html` — THOROUGHBRED, procedural smooth-skinned HD 3D
  thoroughbred transverse gallop in WebGL2 (guest Gemini 4 Carbon build), below.
- `nightmarket.html` — NIGHT MARKET, interactive Taipei-style night market
  street in raw WebGL2 with rising steam, glowing lanterns & signs, crowds, and
  sizzling stalls (guest Gemini 4 Neon build), below.
- `shore.html` — SHORE, WebGPU golden-hour surf, Audusse-Rusanov finite-volume
  SWE swash, lacy foam & synthesized surf audio (Gemini 4 Neon upgrade), below.
- `aurora.html` — AURORA, volumetric northern lights over a frozen lake with
  reflected curtains, etched skaters' trails, and tap-to-ripple geomagnetic light
  waves in WebGL2 (guest Gemini 4 Neon build), below.
- `citywalk-qwen4.html` — CITY WALK, first-person dusk stroll through a European
  old town in boiling pen-and-ink line art on paper: hatched sky, lit windows,
  lamp halos, plaza fountains, a church tower ahead the whole walk, scatter-on-tap
  pigeons and synthesized footsteps (Qwen4 model-trial build), below.
- `balloondawn-qwen4.html` — BALLOON DAWN, sunrise hot-air-balloon flight sim on Canvas 2D:
  five-layer ridge parallax, pre-rendered fields layer with a noisy warm horizon edge,
  drifting fog tiles, tap/hold burner burn with buoyancy, drag-pan, synthesized wind and
  roar (Qwen4 model-trial build), below.
- `snowviaduct-qwen4.html` — SNOW VIADUCT, steam train crossing a stone viaduct in
  falling snow on Canvas 2D: camera rides the consist while arches, drifts, snow-capped
  trees and a lantern slide past at their own parallax, world-anchored smoke trails the
  stack, tap whistles (synthesized), drag-look (Qwen4 model-trial build), below.
- `citysketch-qwen4.html` — CITY SKETCH, a slow daytime walk down a boulevard drawn
  as a living ink page: software-3D Canvas 2D (view transform, near-clip, painter
  sort), hatched facades with awnings and smoking chimneys, a cobbled street that
  grids under the camera, perch/scatter pigeons, an octagonal monument and a church
  rose window at the far end, synthesized bell and cooing (Qwen4 model-trial build), below.
- `citysketch-qwen4-webgl.html` — CITY SKETCH · WEBGL2, model-test round 3: the same
  ink-on-paper boulevard at golden hour, but this time real WebGL2 geometry — a
  depth-buffered fill pass under screen-space ink strokes (11-float segments,
  GPU-animated smoke, boiling @7 Hz), long hatched cast shadows across the cobbles,
  a rose-windowed cathedral and twin spires ending the view, octagonal fountain
  piazza, drifting clouds, circling birds, perch/scatter pigeons, synthesized bell,
  birdsong and footsteps (Qwen4 build), below.
- `cranes.html` — ORIZURU, interactive 3D origami crane workshop with living
  fluttering flock in WebGL2 (guest Gemini 4 Neon build), below.
- `koi-neon.html` — NISHIKIGOI, living Shin-Hanga woodblock koi pond with 2D wave PDE
  optical refraction in WebGL2 + Canvas 2D (guest Gemini 4 Neon build), below.
- `planet-qwen4.html` — PLANET EXPLORER, five seeded WebGL2 worlds (oceanic, desert, ice,
  volcanic, banded gas giant) on a displaced icosphere: fBm+ridged terrain with LOD
  octaves tied to camera altitude, per-kind palettes and night-side glows (city lights,
  aurora, lava veins, storm bands), cloud and atmosphere shells, sun azimuth/elevation
  through the terminator, and a continuous orbit→surface→orbit flight with no cut
  (Qwen4 independent build, #9111), below.

## physicswalk.core.js engine notes (#1204)

PHYSICS WALK is the dynamics rung under STICK WALK: an 18-particle XPBD rig
(torso brace + two knee-ankle-heel-toe legs + two shoulder-pinned arm
pendulums) with stiff distance constraints,
hip/knee/ankle motors applied as momentum-conserving virtual-work torque pairs,
and penalty ground contact (spring-damper normal + Coulomb friction bounded by
the true per-point normal force, so the foot rolls heel-to-toe instead of
gluing). Balance = torso-pitch PD through hip+ankle, a hip-height lift reflex,
and margin/trailing-based step triggers that place the swing foot ahead of the
CoM. Arms (#1218) are honest pendulums: the shoulder torque reaches the hand
*opposite* the same-side foot's travel (`target = CoM − armG·(foot−CoM)`,
clamped), still a virtual-work couple closed at the joint — searched gains give
8–9 cm carry swing with hand-vs-foot correlation ≈ −0.9 and inter-hand
anti-phase ≈ −0.67 (they windmill when over-driven: the search rejected
30–60 cm candidates). Controller gains were searched (60k+ candidates in Node);
arm gains too (~400 valid candidates; the ladder is rounding-sensitive at the
1.5 m/s topple boundary — keep full float precision when editing).
Determinism is guaranteed (no RNG). Gated by `npm run physicswalkcheck`
(34 gates incl. a balance mutant and an arm gait-coupling mutant).
Honest gaps: planar balance only (no lateral DOF); sustained steady walking
settles into a stagger, not a stride cycle; collision uses point feet
(no toe-ramp mesh).

## learnedwalk.html engine notes (#1205)

LEARNED WALK puts a trained network at the controls of the PHYSICS WALK rig
(#1204): the hand-written balance/step controller is *not* used — instead one
23→16→16→3 MLP (mirrored to both legs, 707 params, motors as virtual-work torque
pairs through `sim.extra`) emits hip/knee/ankle torques from 23 sensor
readings (pitch, pitch rate, heights, leg phases, contact flags, CoM velocity).
Training is in-repo, deterministic Node: `node scripts/learnedwalk-train.mjs`
reproduces `learnedwalk.policy.js` byte-for-byte (mulberry32 seed 3). Method:
(1+1)-ES with Cauchy mutation (heavy tails reach the O(1..5) reflex gains;
uniform mutation was tried first — every uniform sample fell faster than the
zero net), 1/5-success breathing + stagnation bounce, stand→walk→refine
curriculum (A: survive+hip height; B: + metres with random pushes; C:
metres-weighted hill-climb at tight sigma on fresh seeds). Fitness seeds are
disjoint from the 5-seed report eval. The zero-torque net (bare rig) ships as
the baseline: it holds ~118 ticks and goes nowhere; the trained policy walks
~3.4 m net in 10 s and survives longer on every seed.
Honest gaps (also shown in the demo's HONESTY panel): the gait is a
forward-lurch, not a striding cycle — uprightFrac stays low and the policy
still topples on every test seed after a few seconds; planar only (#1204's
2D rig); no lateral DOF, no recovery steps; arms stay unactuated pendulums;
~3.4 m in 10 s is far from the scripted controller's pace. Learning happened
on metres+survival reward only — no imitation of the scripted controller.
Candidates are searched in rounded (4-decimal) space because serialization
rounding flips knife-edge gaits: an unrounded 2.98 m policy face-planted at
tick 35 once written to disk, so the trainer quantizes before scoring and
re-checks the serialized bytes against the bare rig.
The demo scrubber replays real checkpoints (gen 0 flails, falls faster than
the final policy). Gated by `npm run learnedwalkcheck` (30 gates incl. a
mirror mutant — flip `hipR: a[0] * CAP` to `hipR: 0` in learnedwalk.core.js
torquesOf and six gates go RED — demonstrated 2026-10-31, then restored).

## furlong.html engine notes (#2182 — FURLONG)

The no-limit sibling of STRIDELINE: a golden-hour thoroughbred at a true four-beat
rotary gallop in raw WebGL2 (no libraries, no imported meshes, no image assets).

Anatomy: smooth lofted elliptical tubes along curved spines (~3.6k tris) — barrel,
hindquarters, curved neck, skull/muzzle, jaw, ears, eyes — CPU-skinned over 25 bones
(bind pose = authored constants; v(t) = F(t)·inv(F0)·v0). CPU skinning is deliberate:
integer vertex attributes + mat4 uniform arrays proved unreliable on software GL
(SwiftShader INVALID_OPERATION), and 3.6k verts/frame is free.

Gait (the provable part): footfalls LH·RH·LF·RF with per-leg stance (hind 0.18,
fore 0.26) chosen so body travel over a planted hoof never exceeds the limb chord;
forward speed pulses ±30% via closed-form X(t) (fast off the hind push, absorbed
under the fore landing) so net advance is exactly V·T per stride; planted hooves are
ground-locked through pole-constrained FABRIK ending on the anchor; swing arcs run
from the lift-off point to the exact next touchdown anchor. Mane/tail/tufts/dust are
pure functions of phase. `__furlongTest`: slip measured 0 m, seam 1.4e-14 m
(8-stride loop), suspension ≈0.36 of stride.

Rendering: Blinn wrap-light + hemisphere fill + rim, 512² depth sun shadow with 3×3
PCF (horse self-shadows + ground), gradient dusk sky with sun disc and cloud band,
tileable procedural turf (period = 8 strides, seamless in-shader), distance haze.
Synthesized hoof strikes (distinct fore/hind timbres) + wind, unlock on first tap.

Two column-major math traps ate a full session — worth keeping as law:
`mat4invert` must dot R's COLUMNS (a[4i..4i+2]) with t, not its rows; and bone
frames must be completed by a continuous function of the bone axis (here X ↦
(−Xy, Xx, 0)), not Gram-Schmidt against a fixed hint (collapses on
near-parallel bones, flips 180° across the switch). Both passed every numeric
gait gate while the render was spider-legs — the render proofs in
`scripts/furlongcheck.mjs` exist because of it.

Verified by `npm run furlongcheck` — 28/28: boots + sky/ground palette,
temporal footfall order (up to phase origin) + diagonal-timing gate, suspension
0.36, slip 0 mm, seam 1.7e-14, stance/swing hoof heights, skinning matrices
rigid + bind-joints landing on runtime joints to <1 µm, chestnut/dark/sun-glint
pixels, centre occupancy, demo law, phone 390×844. Mutants proven red (then
restored, 2026-11-13): grounded target `X(tTd)`→`X(t)` (hoof rides body) —
exactly the slip gate goes RED (1439 mm); `LF td 0.48→0.05` — temporal-order
and diagonal-timing gates go RED (plus slip/stance collateral).

## blackhole.html engine notes


Schwarzschild flyby + plunge + probes as before; key `K` (or `?spin=1/-1`)
switches to a Kerr black hole (a* = 0.9): a separated null-geodesic integrator
(Bardeen r/theta/phi with Carter constants from a static-tetrad launch) makes
the D-shaped shadow, Lense-Thirring bend asymmetry and frame-dragged disk
emerge from physics. Honest gaps (also on the QA pass issue #1082): the
photon-ring glow uses the Schwarzschild b_crit locus; the plunge cone/Doppler
formulas and the probe-beacon integrators stay Schwarzschild; the disk inner
edge stays at 3rs rather than the Kerr ISCO (2.32M prograde).

## fox-gemini.html engine notes (#2261 — FROSTBRUSH)

Guest Gemini 4 Carbon entry for #2261: a procedural 3D red fox (*Vulpes vulpes*)
running a rotary double-suspension gallop down a frosted boreal silver-birch
glade at dawn in raw WebGL2 (zero external libraries, zero imported meshes or
image/audio assets; design note in `docs/fox-gemini-design.md`).

Anatomy & lofting: a single continuous 15-station elliptical tube spans rump to
chest ruff, diamond cheek flares, narrow rostrum and glossy nose button with
zero neck seam (`cross([0,0,1], T)` sagittal frame completion avoids parallel
roll flips across +X, -X and -Y chains); paired with slanted amber eyes,
black-backed / cream-inner pinnae, an 8-station 50 cm snow-tipped brush riding
a phase-lagged S-wave, and four digitigrade limbs with black stockings solved
by analytical 2-bone IK (`maxIkRatio = 0.974 < 1.0`).

Gait & loop laws (`window.__foxTest`): 4-beat carnivore rotary footfall order
`LH -> RH -> RF -> LF` with two suspension phases per stride — extended flight
(~19% of stride, 0.84 m paw span) after hind pushoff and gathered coiled flight
(~25% of stride, wider-tracking hindpaws crossing ahead of forepaws under the
arched lumbar spine) after fore pushoff. Stance paws lock to world touchdown
anchors (measured slip 0.000 mm analytic and live rAF) with C1 Hermite swing
curves over an 18.0 m (12-stride) periodic terrain + birch glade (0.000 mm
seam). Rendered with a 1024² `DEPTH_COMPONENT24` 3×3 PCF sun shadow map,
guard-hair rim sheen, four-toed frost pawprints, kick-up clods, warm breath
plumes, and Web Audio cushioned paw strikes + hoarfrost crunch.

Verified by `npm run foxgeminicheck` (34/34 gates across demo law, index href,
boot, rotary gait, double suspension, zero-slip, IK reach, loop seam, pixels,
pointer orbit, mute toggle, and 390×844 phone layout; stance-slip and
transverse-swap mutants proven red and restored).

## fox.html engine notes (#2261 — RENARD)

The Qwen corner of the fox battle: a procedural red fox at a true four-beat
rotary gallop (LH·RH·LF·RF) across a golden-hour snowfield, rendered by a
hand-written perspective painter on Canvas 2D — no WebGL, no libraries, no
assets. Where FROSTBRUSH is geometry-processing (WebGL2, depth-texture PCF),
RENARD is arithmetic-only: every face is a flat-shaded projected polygon and
every pixel comes from two lambert wraps + snow bounce + sun rim computed in JS.

Anatomy: ~380 quads — an 11-station lofted elliptical spine (hips → poll) with
a deep chest, tucked waist and flat running neckline; wedge head with dark nose
cap, amber eye slivers and dark pinnae that pitch with the head; four limbs as
tapered 6-sided tubes on 2-bone rearward-pole IK (near pair dark, far pair
hazied); a 13-station bushy tail swelling to a broad white tip, driven by a
S-wave plus per-stride noise seeded on stride mod 6 (loop-safe wander).

Gait laws (`__foxTest`): stride 2.6 m @ 0.55 s (≈4.7 m/s — a real fox gallop,
sized so stance travel never exceeds the limb chord: hind 0.44 ≤ 0.61 m, fore
0.42 ≤ 0.65 m). Onsets LH 0 · RH 0.20 · LF 0.58 · RF 0.78, suspension 0.34 of
stride (two flight gaps: extended and gathered). Stance paws are world-pinned
touchdown anchors (measured slip 0.000 mm) — the IK works FROM the fixed anchor
as the body travels over it; swing is a smootherstep ground-track arc from the
just-left anchor to the next. The back cracks: dorsal arch ±0.05 m peaking just
before the hind gather, with the neck counter-flexed so the gaze stays steady.
All pose is a pure function of φ (+ stride-mod-6 noise), so 6 strides = 15.6 m
close the seam exactly (measured 3.6e-15). Scenery lives in fixed world space
periodic with the loop (ground lattice 1.3 m × 12 slots, ridge harmonics
m·2π/LOOP, spruce/cloud jitter hashed on slot mod 3 — twin-slot rule) so every
parallax difference between sky, ridges, trees and snow is physical AND
seam-closed by construction. Snow keeps a fading paw-print trail (life 2.4 s <
loop), snow-puffs burst at each landing, sparkle twinkles on φ; audio is
layered paw thumps (heavier hind pair), wind, and a descending vixie call.

Verified by `npm run foxcheck` (29 gates: boot/paint/sky/snow, footfall order,
suspension band, slip, 6-stride seam, arch range, chord budget, mid-swing
clearance, footfalls exactly on-plane, sprite↔state coat/head/tail-tip/shadow
pixel probes, print accumulation + trail pixels, horizon spruces, phone
390×844, demo law). By-hand mutants proven red then restored: stance anchor
+20 mm (only slip gate red — the lock is load-bearing), LF onset 0.58→0.30
(order + chord red), flex amplitude 0 (only arch gate red).
Honest gaps: stylised low-poly coat (no fur, no ruff fluff), face detail is
silhouette-grade at default zoom, breath visible only as the coat swell, and
the tail wave is kinematic rather than flocked.

## horse-gemini-hd.html engine notes (THOROUGHBRED)

Guest Gemini 4 Carbon showcase horse: a procedural smooth-skinned HD 3D
thoroughbred running a seamless four-beat transverse gallop down a sunlit
highland meadow track in raw WebGL2 (zero external libraries, zero imported
meshes or image/audio assets; design note in `docs/horse-gemini-hd-design.md`).

Anatomy & lofting: a continuous Catmull-Rom axial spline mesh (`muzzle -> head
-> neck -> withers -> barrel -> flank -> croup`) lofted with polar-harmonic
cross-sections, breathing ribcage, and stride-driven muscle bulge, paired with
four continuous high-resolution limb skins whose shoulder and haunch skirts
blend normals into the trunk, cupped pinnae, glossy eyes, 24 curved 3D
mane/forelock ribbons, and a 28-plume wind-streamed tail (~8k+ horse tris).

Gait & loop laws (`window.__horsegeminihdTest`): 4-beat right-lead transverse
gallop (`LH -> RH -> LF -> RF`) with ~30% gathered suspension flight, terminal
swing retraction matching ground speed at touchdown, world-pinned stance hooves
(`0.000 mm` slip across analytic sweeps and live rAF frames), suspensory pastern
hyperextension under vertical load, toe-pinned breakover, analytical 2-bone IK
strictly within reach (`maxIkRatio <= 1.0`), and exact `pose(0) === pose(1)`
loop closure across the periodic highland track.

Rendering & audio: 2048² PCF directional shadow map (horse self-shadows +
ground), dual-lobe satin/velvet equine coat shading across 4 selectable coats
(`C` / `#coatbtn`), Kajiya-Kay anisotropic horsehair, Rayleigh/Mie sky, GPU-
instanced wind-swaying fescue grass, damp horseshoe prints, turf clods, ACES HDR
bloom, and synthesized Web Audio four-beat turf impacts, gravel crunch, nostril
exhalations, and valley wind.

Verified by `npm run horsegeminihdcheck` (34/34 gates across demo law, README
inventory, live index card href, boot, 4-beat transverse gait, flight phase,
analytic + live rAF zero-slip, IK reach, loop seam, WebGL2 coat/meadow/shadow
pixels, coat cycling, pointer orbit, mute toggle, and 390×844 phone layout;
stance-slip mutant proven red and restored).

## koi.html engine notes (#3603 — KOI POND)

Guest Inkling v2 prototype shipped as a demo: a painted Japanese garden pond
with seven drifting koi. Raw Canvas 2D, self-contained single file, zero
libraries, zero image/audio assets — everything is synthesized at runtime.

How it works: a fixed 1200×1400 design space letterboxed to any viewport.
Seven koi (Kohaku, Sanke, Showa, Asagi, Ogon, Tancho, Bekko) are spawned via a
seeded PRNG (`mulberry(31337)`) and drift with a sinusoidal wander + heading
steering. A pointer tap drops a ripple (cap 24) and startles the pond: koi
within ~520 units state-flip to `startle` and dash away; koi within ~230
(and 85% chance) dash toward the nearest lily pad and may vanish; koi within
~420 of a hidden koi are unhidden. A hidden koi stays underwater — not drawn,
not updatable for the player — and comes back to the surface after a calm
interval. Lily pads bloom with 4-palette palettes (3.4 s bloom cycle) over
the pond; a seeded sun and a reflection layer round out the scene. Audio is
synthesized Web Audio (tap plip + filtered noise), unlocked on first tap.

**Preview**: open `public/demos/index.html`, tap anywhere — ripples, koi startle, lily
blooms. `window.__koiTest` exposes `ready`, `frames`, `tapAt(x, y)` (design
units), and `koi()` (per-koi state/position snapshot). `npm run koicheck`
proves it: boots, frames advancing, 7 koi, painted pond + koi colours, tap
ripples + startle, 390×844 portrait, frame-time budget (17 gates).

## fireflymeadow.html engine notes (#3650 — FIREFLY MEADOW)

Jon's Canvas 2D prototype demo shipped as a demo: a painted dusk meadow with
160 syncing fireflies drifting over meadow, forest and sky. Raw Canvas 2D,
self-contained single file, zero libraries, zero image/audio assets —
blink, drift and the dusk sweep are all synthesized at runtime.

How it works: a fixed design space is not used — the canvas is letterboxed
to any viewport and every coordinate is a fraction of W/H. The sky is a
three-stop gradient (top/mid/horizon) that lerps through two dusk states
over a 90 s sweep (`?dusk=0..1` pins the start); a warm horizon glow and a
star field fade in/out with dusk. Forest silhouettes are seeded ridges
(mulberry(1234)); the meadow is seeded grass blades (mulberry(777)) and
wildflowers in three depth layers; an overlay watercolour brush texture
sits on top at low alpha. Flies are seeded particles; each frame, a shared
wave phase and a drifting sync value blend individual blink with a
collective flash, so the meadow pulses in waves. Pointer tap drops a ring
of flashes; holding attracts flies toward the finger (per-frame
attraction, decays when released). The DEV hook `window.__fireflymeadowTest`
exposes `ready`, `frames`, `taps()`, `hold()`, `setDusk(0..1)`, `setHold(on,x,y)`,
`setTaps(x,y)`, `setFlash(v)` and `flash()`; `?dusk=` pins the dusk clock at boot.

**Preview**: open `public/demos/index.html`, tap the meadow, hold to attract
the flies. `npm run fireflymeadowcheck` proves it: 14 gates — self-contained file, DEV hook, no network assets, no
games.js registration, boots with zero page errors, rAF advancing,
upper-sky darkness, forest-band darkness, star pinpoints at high dusk,
warm-glow presence at dusk 0.9 (pinned flash), tap ring, hold-attract hook +
disk brightness, warm-horizon glow at dusk 0.1 and dusk sweep dim delta —
plus a ~63 fps frame budget.

## bonsai.html engine notes (#3763 — BONSAI)

Jon's Canvas 2D prototype demo shipped as a demo: a gnarled bonsai tree on a
pot over a wooden stand, living through the seasons — no audio, zero-library,
self-contained single file, Canvas 2D.

How it works: a 900x1000 world space with a fixed stand/pot at the bottom; the
canvas is letterboxed to any viewport (portrait-first). The trunk runs in a
seeded segment chain (gnarled sine kinks), branches are cubic-bezier strokes
with wobble and taper; foliage is six ink-wash opaque pads, each painted once
per frame at seeded wobble with a blossom/summer/autumn/winter palette that
interpolates between seasonal endpoint colors; new-year snow piles up on the
pot's rim; drifting petals, leaves or snow fall from the sky; one bird crosses
the summer sky. The year turns on its own (`~0.016/s`); dragging scrubs the
year fast — `seasonT = (seasonT - dy*0.0019 + 1) % 1`; tapping foliage pads
prunes them to a bare twig and they regrow over ~28 s. The DEV hook
`window.__bonsaiTest` exposes `ready`, `frames`, `setSeason(t)`, `bird(t)`,
`season()`, `pads()` and `padScreenPos(i)`.

**Preview**: open `public/demos/index.html`, drag to scrub the year, tap a
pad to prune it. `npm run bonsaicheck` proves it: 25 gates — DEV hook, rAF
advancing, zero page errors, wall painted, season set/RTT + drag law + spring
vs summer luminance delta, trunk/pot/pad pixels, tap-to-prune + hold-others,
phone 390x844 boot/paint/no-errors, self-contained file + honest credits card
+ index entry + no games.js registration.

## nightmarket.html engine notes (NIGHT MARKET)

Guest Gemini 4 Neon build: an interactive, walkable Taipei-style night market
street at night in raw zero-library WebGL2 (single HTML file, zero external
libraries, zero image or audio assets).

How it works: a 70 m Raohe-inspired pedestrian corridor framed by ornate
entrance (`饒河街觀光夜市`) and exit Paifang archways, multi-story shophouse
arcades (`騎樓`) with lit apartment windows and AC units, 16 projecting vertical
neon shop signs, 13 catenary rows of swaying ribbed red/gold paper lanterns,
and a distant glowing Taipei 101 skyline. A procedural 2048×1024 Canvas 2D
texture atlas renders crisp Traditional Chinese + English lightboxes and neon
calligraphy uploaded to WebGL2 with mipmaps. Eight interactive hero stalls
(Pepper Bun, Oyster Omelette, Brown Sugar Boba, Stinky Tofu, Charcoal Sausage,
Herbal Pork Ribs, Popcorn Chicken, Mango Shaved Ice) alternate down both sides
alongside atmospheric filler stalls, each with bespoke cooking props, an
animated vendor, rising curling-noise steam plumes (380 billboards), additive
sizzle sparks/embers (200 particles), and dynamic warm stall lights. 42
articulated shoppers stroll both lanes and gently part around the player.
Rendering runs a 4-pass WebGL2 pipeline: half-res mirrored street reflection
FBO (sampled with procedural puddle mask + Fresnel ripple on wet asphalt),
main HDR scene pass, half-res bloom extract + separable Gaussian blur, and
ACES filmic tonemapping. Synthesized Web Audio (unlocked on first interaction)
layers crowd murmur, proximity-panned high-frequency food sizzle, steam hiss,
stride-synced wet footsteps, and wok-sizzle order bursts.

Controls: drag to look around, WASD/Arrows/wheel (or phone ▲/▼ buttons) to
wander down the street, `E` / `Space` / tap a stall to stop at its counter,
`F` / Order button to trigger a fresh sizzle + steam burst and log the dish,
`Tab` for next stall, `P` for guided stroll, `M` for mute. `window.__nightmarketTest`
exposes `ready`, `frames`, `pose()`, `setPose()`, `stopAtStall()`, `leaveStall()`,
`orderCurrent()`, `stalls()`, `crowd()`, `particles()`, `audioState()`, and
`setAutoStroll()`. Verified by `npm run nightmarketcheck`.

## shore.html engine notes (#521, #616 — SHORE)

Upgraded WebGPU golden-hour surf & swash demo (Gemini 4 Neon build, zero
external libraries, zero image/audio assets, self-contained single file).

Simulation & physics: a 2D well-balanced Audusse-Rusanov finite-volume
shallow-water solver runs 4 substeps per 1/60 s frame inside a single compute
pass over the surf/swash grid (`x: 54..122 m`, `z: -70..70 m`, `0.4 m` full /
`0.8 m` phone-lite), conserving mass and momentum with exact lake-at-rest
wet/dry hydrostatic reconstruction, asymmetric swash boundary-layer drag
(fast surging uprush bores, slow draining backwash), dry back-berm sand
percolation, and an eikonal fast-sweeping Snell travel-time field for the
three primary swells. Breaking crests, bore convergence, and advancing swash
lips accumulate turbulence into `hud.w`, which `cs_foam` injects, semi-
Lagrangian-advects along `(u, v)`, decays (slower when stranded on drained
sand so lacy foam rings persist after backwash), and packs via an isotropic
3×3 Gaussian kernel into a hardware-filtered `rgba16float` `simTex`.

Rendering, performance & audio: a 1-shot boot compute pass bakes static
terrain height, gradients, and rip channels into `bedTex` (`rgba16float`,
covering `z: -320..320 m`), eliminating ~20–40 per-pixel noise evaluations and
replacing 140+ manual storage reads per water fragment with hardware-filtered
texture fetches. Pre-allocated uniform/matrix buffers and cached MSAA render
target views eliminate per-frame JS GC churn, holding locked 60 fps (`~16.7 ms`
avg, `<19 ms` max) at both `1600×1000` and Retina `2400×1500` (dpr cap 1.5,
4× MSAA). The ocean mesh stretches nonlinearly to `-1200 m` for a seamless
horizon under Rayleigh/Mie golden-hour sky, two-layer backlit clouds,
Beer-Lambert turquoise optics with emerald crest subsurface scattering,
anisotropic capillary sun glitter, and synthesized Web Audio surf (unlocked on
first interaction, toggle with `M` or `#audBtn`).

Verified by `npm run shorecheck`, `npm run shoreperf`, and `npm run creditscheck`.

## aurora.html engine notes (AURORA)

Guest Gemini 4 Neon build: an interactive arctic night scene of the northern
lights rippling over a frozen lake in raw zero-library WebGL2 (single HTML file,
zero external assets).

How it works: three pleated 3D aurora curtains are integrated across 18
IGN-jittered altitude slices (12 in `?lite=1`) with geomagnetic field-line tilt,
vertical ray striations, and authentic altitude emission (electric N2
magenta-pink lower fringe, 557.7 nm emerald-green core, cyan-to-violet crown,
and 630.0 nm crimson top) over a 360° procedural starfield, Milky Way band,
snow-dusted boreal mountains, spruce treeline, and two warm lakeside cabin
lights. Below the horizon, a clear black-ice frozen lake mirrors the live
sky, stars, mountains, and aurora curtains in real time via Schlick Fresnel,
layered with dual-depth Voronoi pressure cracks, parallax trapped air bubbles,
and a procedural 1024² skaters' trails map (figure-8 loops, twin-blade carving
strides, spin rosettes, hockey-stop frost crescents, and per-pixel groove
normals) that catches the overhead aurora glow and micro-glitters with view
angle. Tapping anywhere (sky or lake reflection) launches an expanding
geomagnetic ripple across the aurora curtains and their ice reflection,
displacing the curtain folds and surging emerald/cyan/magenta emission while
playing a synthesized Lydian pentatonic chime over sub-arctic wind and drone
audio (unlocked on first gesture). Drag to look around; double-tap or `R` to
recenter; `SPACE` triggers a center ripple; `M` toggles audio.

`window.__auroraTest` exposes `ready`, `frames`, `time()`, `setTime(t)`,
`resumeTime()`, `setPose({ yaw, pitch })`, `pose()`, `tapAt(nx, ny)`,
`ripples()`, `clearRipples()`, `skateStats()`, `audio()`, and `renderNow()`.
Verified by `npm run auroracheck` (boots, rAF advancing, aurora emission in
sky, reflected aurora on the frozen lake, etched skaters' trails visible in
foreground ice, tap-to-ripple spawns wavefront and measurably brightens the
aurora + reflection, drag-to-look updates pose, phone 390×844 layout & HUD
clearance, and demo law).

## cranes.html engine notes (ORIZURU)

Guest Gemini 4 Neon build: an interactive 3D origami crane workshop in raw
zero-library WebGL2 (single self-contained HTML file, zero external libraries
or image/audio assets).

How it works: a sunlit Japanese timber-and-tatami workshop with glowing
translucent shoji screens (animated swaying bamboo silhouettes), a hinoki
cypress workbench with an indigo linen folding mat, fanned stack of seven
traditional washi papers, bamboo bone folder, steaming ceramic yunomi teacup,
hanging senbazuru silk threads, volumetric sunbeams, and a 1024² 3×3 PCF
directional shadow map. Nine continuous 3D articulated origami steps
(diagonal fold, quarter triangle, squash square base, 22.5° kite folds, petal
bird base, slim neck & tail, inside reverse fold, crane head beak, and wing
spread/body inflation) let the user either drag each active 3D crease handle
continuously or tap/press Space to fold. Finishing Step 9 shares the exact
articulated crane mesh (two-segment bending wings, inflated pyramid body,
raised neck/beak and tail, double-sided procedural washi patterns with
subsurface backlit glow) as the crane lifts off the mat and joins the living
boids/thermal-gliding flock fluttering around the room. Synthesized Web Audio
adds paper rustle, crease press, ascending pentatonic koto plucks, and soft
wing flaps on first interaction. `window.__cranesTest` exposes `ready`,
`frames`, `state`, `setStep`, `advanceStep`, `completeCrane`, `setPaper`,
`setCameraMode`, `setCamera`, `handleScreenPos`, and `audit`.

Verified by `npm run cranescheck`: demo law, index card href, boot with zero
errors, all 9 fold stages finite and geometrically distinct, drag-to-fold +
tap/step completion launching a new user crane into the living flock, wingbeat
and flight displacement, paper palette switching, camera orbit/room view,
mute toggle, and 390×844 phone portrait layout clear of `#credits-tag`.

## koi-neon.html engine notes (NISHIKIGOI)

Guest Gemini 4 Neon build: an interactive Japanese garden koi pond stylized as
a living Shin-Hanga woodblock print (Kawase Hasui / Ohara Koson / Hiroshi Yoshida
mineral palette) with real-time optical water physics. Self-contained single HTML
file, zero external libraries, zero image/audio assets — everything is drawn and
synthesized at runtime.

How it works: a hybrid Canvas 2D + WebGL2 pipeline fills any viewport seamlessly
(responsive landscape desktop and portrait phone 390×844 without letterboxing).
A cached pond bed paints bokashi depth washes, submerged river pebbles, and sunken
maple leaves; each frame updates a square-cell 2D damped wave-equation PDE (9-point
isotropic Laplacian) whose gradients upload to a WebGL2 fragment shader that
physically refracts the underwater pass, projects animated caustics, reflects
drifting clouds/maple canopy/stone lantern glow via Fresnel grazing, adds crisp
woodblock wave-crest highlights, and finishes the composited frame with subtle
washi mulberry-paper fiber, mokume baren grain, and a traditional print border.

Pond ecology: ten articulated 12-spine-node Nishikigoi varieties (Kohaku, Taisho
Sanke, Showa Sanshoku, Tancho, Yamabuki Ogon, Asagi, Shusui, Shiro Utsuri,
Platinum Ogon, Hi Utsuri) cruise with loose shoaling, turning curvature, flowing
fins, and depth-tinted shadows. Taps inject physical waves and expanding rings
that trigger C-start escape reflexes, social contagion, and darting underneath
floating lily pads to hide until calm. Water lilies feature 24 notched pads with
dew droplets and 12 flowers spanning 5 colors (pink, ivory, peach, yellow,
lavender) and 5 bloom stages (tight bud through late open bloom). A pond turtle
(alternating 4-flipper swim + surface breathing + startled diving) and a garden
frog (lily-pad perch + parabolic leap splash + frog-kick swim) visit regularly
under overhanging swaying maple boughs, mossy bank boulders, a bamboo
shishi-odoshi water spout, cedar veranda corner, and yukimi-doro stone lantern.
Synthesized Web Audio (Minnaert rising bubble plop, suikinkutsu pentatonic shimmer,
tail splash, bamboo clack, frog croak, soft trickle) unlocks on first gesture.

`window.__koineonTest` exposes `ready`, `frames`, `time`, `renderer()`, `theme()`,
`setTheme(name)`, `tap(nx, ny)`, `rippleCount()`, `activeRipples()`, `waveEnergy()`,
`koi()`, `lilies()`, `visitors()`, and `spawnVisitor(kind)`. Verified by
`npm run koineoncheck`.

## citywalk-qwen4.html engine notes (#5277 — CITY WALK)

One self-contained canvas-2D file, zero libraries. The world is a chain of 7 m
street segments seeded per (segment, side): facade height, floor and window rows,
shopfront or arched door, awning, hanging sign, chimney, dormer, ivy; every 17th
segment opens a small plaza (set-back buildings, trees, fountain); every 19th
segment carries a church tower landmark placed beyond the block so it reads above
the rooftops and through the cross-streets. Projection is a single pinhole
`proj()` with yaw/pitch and a near clip; strokes go through a batcher with seven
ink classes (near-strong through far-light, plus warm hatch for lamplight and lit
windows) and a 6 Hz hand-jitter + boil so every line quivers like live pen work.
Paper-white fills occlude (facades, tower body, awnings, fountain basin) so the
hatch never shows through geometry. Life: pigeons perch at the kerb, alarm when a
passer-by nears, scatter on tap; passers-by stride on both pavements; audio is
synthesized (footsteps, wing flutter, distant bell) and unlocks on the first
gesture. DEV hooks: `window.__citywalkTest` — pose/setPose, setSpeed, hold, look,
tap, pigeons, peds, ink, mute.

## citysketch-flash.html engine notes (#5446 — CITY SKETCH)

Round 2 of the city-walk model test (Jon: round 1 was "flat or hand-projected drawings on a
2D canvas"; this one is a real 3D world and the sketch is the renderer). Raw WebGL2, zero
libraries, zero image assets. A seeded old town — cobbled boulevard with sidewalks, lamps and
scribble-canopy trees, a market piazza with a working clock tower (10:10 start, hands turn), a
live fountain, a canal with a humped stone bridge (deck function shared with the walker's
ground height), a gabled cathedral, shuttered townhouses with stepped gables — is rendered by
a two-pass NPR pipeline: pass 1 writes face washes into a colour target and
normal.xy + linear distance + a hand-inked-line mask into a data target (MRT, depth
renderbuffer); pass 2 (composite) draws ALL perceived ink: Sobel crease/silhouette contours
warped by a coherent 3px cell-hash that retargets every ~7 Hz (the boil), two-density
crosshatch where faces turn from the sun, an aerial fade, drifting cloud-hatch on
blank-paper sky, grain + warm vignette, and a watercolour wash that tints the paper by the
face colour. Walk: WASD/arrows + Q/E + Shift, tap-to-walk and drag-to-look on touch;
attract route over the bridge and around the square releases on first input. Synthesized
audio: footfall, canal hush by proximity, birds, bells every ~minute. Collision: AABB push
-out, fountain circle, invisible canal walls with the bridge corridor as the only ford.
Known simplifications: faces are flat quads (no curved facades), canopies are squashed
low-poly spheres under broken ink loops, clouds are screen-space hatch pools.

Verified by `npm run citysketchcheck` (13 gates: self-contained/indexed/credits, WebGL2 boot
with zero page errors, ink-on-paper fractions at 390×844, walk start/stop, fountain ejection,
bridge arch height through the DEV hook, spire framing, and a stray-geometry guard that
counts dark ink in the sky shoulders — the axis bug that planted whole facades upright in
the piazza reads 4.8% there vs 0.2% clean; proven by re-planting it).
`__citysketchTest` adds setPose/setMoving/ground/collide/project/bearing/counts/solids.
Credits card `assist: 'solo'`.

Polish pass (QA #5469): boulevard strollers, bridge walkers, fountain wanderers and three
props idlers drawn as ~1.75-unit inked figures (diamond head, torso, two legs and two arms
with gait-driven swing, ~9 strokes each) — dynamic ink batched into the same `pLine` pass
the clock and fountain jets use, ~270 verts at 15 figures, kept out of the PIERCE band (z >=
38) and the x=0 camera lane. Weather pass: `uRain` cycles 0→1 on a 90 s period (~45 s peak)
— diagonal hatch tiles screen-space, the paper mutes cold (mix toward pale blue-grey) and
`ink` loses ~30% weight, so the boulevard reads as a drizzle; the composite also reads
`uJit` (walk speed) to thin the boil. Rain ripples bloom on the bridge deck (where the
camera can actually see the water) — canal-level rings under the deck never read from the
boulevard. Bells are quarter-turn on the tower's actual game clock (`floor(worldMin/15)`)
rather than a random 50-90 s timer, and the hatch pressure walks with speed. Not done:
time-of-day sun lerp (would fake agreement with the tower clock) and enterable props.

## citysketch-qwen4.html engine notes (#5445 — CITY SKETCH)

A daytime counterpart to the dusk walk: the same boiling-ink language on a brighter
paper, but the geometry is a true 3D software renderer in plain Canvas 2D — view
transform (`viewOf`), near-plane polygon clip (NEAR 0.32), backface cull by world
normal vs centroid-to-camera, painter sort by mean view depth. Hidden lines come from
opaque paper-colour fills; shade from sun-driven hatch spacing; geometry past
GHOST_Z 95 m ghosts as underdrawing (alpha floor 0.14) so the boulevard end reads as
a sketch, not a render. The street bed is segmented every 24 m and the cobbles are
screen-space ink lines (courses every 3 m + staggered uprights) so the near foreground
keeps its grid instead of blank paper; landmarks (monument, church rose) carry an
`lm` flag that exempts them from the FAR 155 m broad-phase cull.
Life: 16 pigeons with a perch/scatter/glide state machine (tap scatters within 60 m),
clouds, birds, chimney smoke, and a synthesized city — hum, footsteps keyed to stride,
wing flaps, cooing, a church bell every ~24 s. Walk is auto-paced at 2.1 m/s with a
paper-fade wrap at 432 m; drag looks, hold stops, tap scatters.
`window.__citysketchTest` exposes ready, frames, start, dbg (cloud/bird screen
positions), pose/setPose, setSpeed, hold, look, tap, pigeons, mute, ink.
Verified by `npm run citysketchqwen4check` (17 gates: demo law — self-contained,
indexed, inventoried, honest credit, absent from the arcade registry; DEV hook
ready + frames advancing; ink-on-paper fraction at 1280×720 and 390×844 with no
blank bottom band (the cobbled street must ink the lower quarter of the frame);
walk advances and hold stops it; look pans; tap scatters pigeons; zero page
errors on both viewports).
Credits card `assist: 'solo'`.

## citysketch-qwen4-webgl.html engine notes (#5676 — CITY SKETCH · WEBGL2)

Model-test round 3: the round-2 boulevard reimagined at golden hour with raw WebGL2 —
no libraries, no Canvas 2D scene drawing. Three shader programs over one scene:
a **fill pass** (per-face paper→wash reveal keyed to `uDraw` with an order ramp so the
city draws itself in — ground, cathedral, near-to-far buildings, details, smoke;
aerial fade by depth; `polygonOffset` to keep ink on top), an **ink pass** (every edge
is a segment of 11 floats expanded to a quad in screen space; kinds: 0 edge, 1 hatch,
2 lamp glow, 3 GPU-animated chimney smoke, 4 birds, 5 clouds, 6 faint cobbles/curbs;
boiling jitter at 7 Hz, draw-in stroke-grow, near-plane clip, depth-faded width and
alpha), and a **post pass** (fullscreen triangle via `gl_VertexID`: paper grain,
vignette, warm top wash). MSAA renderbuffers blit into an RGBA8 texture FBO;
the context is `preserveDrawingBuffer` so the harness can `readPixels` the ink.
Sun is low from the right, so the left facade row carries the shade and every building
lays a long hatch shadow across the cobbles. Static geometry uploads once; pigeons,
birds and smoke rebuild a small dynamic segment buffer per frame.
Walk: drag to look, hold >250 ms to walk (2.4 m/s), tap to scatter pigeons ≤30 m,
WASD/arrows, M mutes; bounds keep you on the boulevard, through the piazza, and in the
square. Audio is synthesized WebAudio — wind, birdsong, a distant bell, footfalls.
`window.__citysketchWebglTest` exposes ready, frames, start, pose/setPose, look,
walk(on), tap, pigeons, ink, inkBand(frac), dbg (tri/seg counts, MSAA flag).
Verified by `npm run citysketchwebglcheck` (18 gates: demo law — self-contained,
indexed, inventoried, honest credit, absent from the arcade registry; DEV hook
ready + frames advancing; GPU geometry counts; ink-on-paper fraction via
`readPixels` at 1280×720 and 390×844 with no blank bottom band; walk advances and
walk(true) stops it; look pans; tap scatters pigeons; zero page errors on both
viewports).
Credits card `assist: 'solo'`.


## xmas-fire.html engine notes (#5885 — CHRISTMAS FIRE)

A cozy gouache hearth scene on a self-contained Canvas 2D page — no libraries, no
WebGL, no fetched assets (all geometry is a pure function of W/H, portrait-first).
The scene: a masonry fireplace (mortar bed, deep red-brown beveled bricks) with an
arched dark niche; a 4-layer teardrop flame (outer glow, warm belly, inner body,
white-hot core) that rises in front of crossed logs, with a pulsing cast-iron grate
of coals; a mantel with four stockings (knit rows, toe patches), a holly sprig and a
lit candle; a left window of falling snow over a star field with frost; a rug
(double-ellipse gouache slab, gold trim, center medallion, side lozenges) lit by a
warm light pool that leans on drag and pulses on stoke; ember and smoke particles
from the hearth. Audio is synthesized WebAudio (crackle + warm chime on stoke),
OFF until the first gesture (`muted` toggle via the header pill or M).
Interaction: tap = stoke (26-ember burst, flame swell, chime), drag = bend the
light across the rug, Space/Enter = stoke, M = mute.
`window.__xmasFireTest` exposes ready, frames, t, stokes, embers, smoke, light
(with x/y/pulse), target, flame (breath/target), setLight(nx,ny), stoke, mute,
reset. Verified by `npm run xmas-firecheck` (15 gates: demo law — self-contained,
no external links/scripts, not registered in games.js, inventoried in DEMO_INDEX,
honest credit card; DEV hook ready + frames advancing; desktop 960×600 and phone
390×844 viewports (zero page errors each); pixels grade the window glass dark
indigo with star pinpoints, upper wall dark, flame region warm, rug band amber;
stoke spawns embers and a pulse; setLight moves the target and the light glides
toward it).
Credits card `assist: 'solo'`.

## inkwater-qwen4.html engine notes (#6174 — INK IN WATER, Qwen4 model trial)

Drops of ink fall from a glass dropper into a tank of water and curl into
plumes — a real fluid simulation, the Qwen4 half of the two-build model trial
Jon ran (#6174 here; the Inkling build is #6170 — the two never see each
other's code). Engine: a Stam-style stable-fluids solver on a 104×168
interior grid (72×116 under `?lite=1`) — semi-Lagrangian advection, Jacobi
pressure projection (20 iterations), vorticity confinement (VORT 0.10; above
~0.2 it shreds the sumi core into purple filaments), and dye that sinks under
its own weight (SINK 6.0) with a faint ambient current (BUOY_DRIFT) so the
water never dies. The dropper cycles on its own: a forming/squeeze/release
animation, a teardrop that falls, an impact that injects dye at the waterline
and rings surface ripples. Rendering is raw Canvas 2D: the dye field is
composite as sumi-black core over an indigo heart on depth-tinted water, on a
dark studio set — key-light shaft with dust motes, film grain, vignette, table
caustics, tank reflection. Audio is synthesized (plop on impact, filtered
noise while stirring; M mutes; unlocked on the first gesture).
Interaction: tap the water = a wisp of ink answers at the finger, drag = stir
the plumes, tap elsewhere = release a drop from the dropper, M = mute.
`window.__inkwaterTest` exposes ready, frames, t, drops, drop(x), stir,
inkStats (coverage/meanDye/centroidY), muted, mute, reset. Verified by
`npm run inkwaterqwen4check` (demo law — self-contained, credits.js +
feedback.js, index card + DEMO_INDEX entry, honest QWEN4 credit, not
registered in games.js; boot + rAF; the dropper cycles unattended and
drop(x) raises coverage; plumes sink — centroidY climbs; stir moves the dye
far beyond ambient drift by differential canvas pixel diff; reset empties the
tank; phone 390×844 touchscreen tap injects ink; zero page errors on both
viewports).
Credits card `assist: 'solo'`, builder tag QWEN4 (model trial — the card names
the real model, `Qwen4 35B-A3B oQ4e (MTP)` via opencode).

## balloondawn-qwen4.html engine notes (#6173 — BALLOON DAWN)

A sunrise flight scene, not a game loop: five gore-striped envelopes rise on
buoyancy while the burner roars, over a valley drawn as pre-rendered layers.
Scene build is deterministic (`mulberry32` seeds) and re-runs on resize: sky
gradient + star field, a cached sun-glow sprite, five ridge silhouettes (each a
wide pre-rendered canvas with crest rim-light and base haze so layers melt into
each other), then one foreground fields canvas — patchwork quads, a winding
river with sun glitter, tree clusters, a barn with chimney smoke, parked
launch envelopes, a chalk road — cut at a noisy wavy top edge (`destination-out`
erase, then a `source-atop` warm haze so the horizon never reads as a straight
seam) and melted into the ridge haze. Fog is two tiled soft-blob sheets drawn
between ridge layers and over the fields.

Interaction: tap = burn (ember burst, roar swell), hold = hang the flame on
(buoyancy lift scales with burn and depth), drag = pan the valley (per-layer
parallax), M = mute. Audio is fully synthesized (`windGain` + `roarGain`
through a filter), unlocked on first gesture.

`window.__balloonDawnTest` exposes ready, frames, t, burns, balloons(),
setHold, setTap, setPan, setMute, forceBurn. Verified by `npm run ballooncheck`
(17 gates: demo law — self-contained, no network assets, not registered in
games.js, inventoried in README + index card + DEMO_INDEX; DEV hook ready with
zero page errors; frames advancing; pixels grade the zenith indigo and the
horizon warm, cream gore stripes aloft, a pinned burner flare jumps warm flame
pixels vs idle; tap hits an envelope and hold accumulates burn seconds;
drag-pan shifts the scene; portrait 390×844 fields band carries content — no
blank band). Credits card `assist: 'solo'`.

## snowviaduct-qwen4.html engine notes (#6175 — SNOW VIADUCT, Qwen4 model trial)

A steam train crossing a stone viaduct in falling snow — the Qwen4 half of the
two-build model trial Jon ran (#6175 here; the Inkling build is #6171 — the two
never see each other's code). Engine: raw Canvas 2D, one fixed-seed `mulberry`
sky, three parallax snowflake layers (far/mid/near) over a world-scrolling
scene — the camera rides the consist, so `worldScroll` grows every frame and
the viaduct, drifts, trees and lantern slide past at their own parallax factors
while the pinned consist keeps its riding wobble. The viaduct is one even-odd
stone mass with arch openings cut out, faint course joints inside the clip, a
cool rim on the opening edges and the valley floor seen through each arch; the
consist is a code-drawn steam loco (flared stack, domes, banded boiler, three
spoked drivers with a phase-locked side rod), coal tender and three
arched-roof coaches with framed lit windows. Smoke is world-anchored: puffs
store the stack's world x at birth, so the plume trails as the train moves.
Art pass: trees are recursive limbs drawn as a dark core with a cool rim only
on thick segments plus a pale snow cap riding the top face of every upward
branch (the first pass ghosted a light stroke along every segment and read as
chalk skeletons); clouds are three-lobed feathered masses; the trackside lamp
is a real lantern head with flickering warm glass. Interaction: a tap (≤8 px,
≤400 ms) sounds a synthesized steam whistle (sawtooth root+fifth+octave
breathing up into pitch over a bandpassed steam breath) and shakes a seven-puff
burst off the stack; drag looks around with inertia. Audio is fully
synthesized, unlocked on first gesture.

`window.__snowviaductTest` exposes ready, frames, setPose, whistle, state
(panX, worldScroll, puffTotal). Verified by `npm run snowviaductqwen4check`
(15 gates: demo law — self-contained, credits.js + feedback.js, honest Qwen4
credit, not registered in games.js, inventoried in README + index card +
DEMO_INDEX; boots with zero page errors; rAF advancing; worldScroll grows
unattended; rendered motion over a 2 s window; whistle() bursts the stack;
a real drag shifts panX; portrait 390×844 touch boots clean and a real
touchscreen tap whistles). Credits card `assist: 'solo'`.

## origami-inkling.html engine notes (#6172 — SELF-FOLDING ORIGAMI)

A flat cream sheet of washi paper folds itself, one honest crease at a time,
into three origami figures — crane, frog, boat — on a warm blueprint workbench.
Engine: raw Canvas 2D, no assets. The sheet is committed geometry: every fold
is a hinge line through the current committed parts; the flap set is split by
`intersectLineWithPoly` (signed distance per vertex), split into flat
sub-parts, each stored as pre-fold (P0) geometry with a crease-segment list.
The frame loop animates the moving flaps by true 3D rotation about the hinge
normal (`angle = easeInOut(t) * PI`, position `p = step.p + a*dir + d*m̂*cosθ,
z = d*sinθ`), with the crease segments rotated in the same frame and the
stored face normal used for visibility (`frontVisible` — the opposite face is
drawn when the flap turns away). Draw is painter-sorted by depth; the active
hinge glows amber while it folds. Creases persist across unfolds: `history`
records each committed fold step, and the unfold branch walks it backwards
with raw P0 geometry (no re-rotation of committed parts). The cycle runs
FOLDING → (commit) → HOLDING-STEP → HOLDING → UNFOLDING → FLAT → next figure,
auto-looping, clearing creases at the cycle boundary. Figures are reached by
setFigure(i)/reset on the DEV hook. Audio is synthesized (fold sweep, commit
thud+tick, unfold swell, completion chime; M mutes with click), unlocked on
first gesture. Interaction: tap = jump the current fold (or start the unfold
when the figure is held), drag ↕ = tilt the bench, M = mute.

`window.__origamiTest` exposes ready, frames, t, figure, figureIndex, nFigures,
state, foldIndex, stepCount, foldProgress, creases, muted, figures,
fold(), unfold(), setFigure(i), setElevation(), reset(), toggleMute().
Verified by `npm run origami-inklingcheck` (13 gates: demo law — self-contained
single file, no external scripts/links, no network assets, not registered in
games.js, credits card + credits.js + feedback.js, index card + DEMO_INDEX
entry; DEV hook ready with zero page errors; rAF advancing; fold() completes a
fold and creases score on the sheet; figures switch CRANE → FROG → BOAT →
reset; the sheet auto-folds unattended; phone 390×844 boots clean with the
canvas filling the viewport; zero page errors across the run). Credits card
`assist: 'solo'`, builder tag INKLING (the original brief — model trial round 4
against inkling's sibling build #6176).

## planet-qwen4.html engine notes (#9111 — PLANET EXPLORER, Qwen4 edition)

A seeded planet you can orbit, drop onto and walk the surface of — Jon's brief
asked for an independent Qwen4 build, so this never sees the GPT edition's
source or renders (#9110 / PR #9112). Engine: hand-written WebGL2 in one
self-contained file. The world is an adaptive icosphere (SUBDIV 5) displaced by
a seeded fBm + ridged height field evaluated per-vertex in the VS, with LOD
octaves tied to camera altitude so the disc is cheap in orbit and detailed at
foot level. Five world kinds (oceanic, desert, ice, volcanic, banded gas giant)
each carry their own palette, cloud deck, atmosphere tint and surface law —
the gas giant has no ground and refuses descent with a cloud-deck toast.
Flight is continuous: descend runs a 2.6 world-second eased dive from orbit to
the surface, ascend a 2.2-second climb back, no cut between modes. The sun is a
real directional light with an azimuth/elevation slider; the atmosphere is a
fresnel shell and each kind has night-side glows (city lights, aurora, lava
veins, storm bands) that only read where the terminator says night. Seeds are
u32 through mulberry32 + `norm32` and restore from `?seed=&kind=` (acceptance
seeds 7319 and 2171477416); attract mode is a 0.06 rad/s turntable until the
first input. Audio is fully synthesized, unlocked on first gesture.

Two gotchas cost real time here. WebGL2 has no `preserveDrawingBuffer`, so
every pixel gate goes through a real `page.screenshot()` decoded by
`scripts/lib/png.mjs` — `getImageData` returns black. And the fragment shader's
normal fix-up must flip when `dot(N, vWpos-uCam) > 0`: the visible hemisphere
already satisfies `dot < 0`, so the inverted test turned every normal inward
and put the day lobe opposite the sun (the terminator gate then "failed" for
what looked like a sun-position bug). A single-frame hue test is also flaky —
one yaw can face a continent — so the palette gate drags through five yaw stops
and keeps the bluest frame, and the night gate aims the sun from the live
`yaw`/`pitch` in state rather than guessing.

`window.__planetTest` exposes ready, frames, setSeed, setKind, setSun and state
(mode, kind, kindIx, seed, dist, alt, lat, lon, heading, attract, sunAz, yaw,
pitch, w, h). Verified by `npm run planetqwen4check` (23 gates: demo law —
self-contained, credits.js + feedback.js, honest Qwen4 credit, not registered in
games.js, inventoried in README + index card + DEMO_INDEX; boots with zero page
errors; rAF advancing; acceptance-seed URL restore; planet visible and turning;
all five kinds selectable; oceanic blue sweep; night terminator darkens the
disc; descend→surface→ascend→orbit with altitude holding; gas giant deck
refusal; portrait 390×844 boots clean). Credits card `assist: 'solo'`.
