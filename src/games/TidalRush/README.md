# TIDAL RUSH — jetski slalom on the forge ocean (#3104, rungs 1–3)

## The look (ART.md Rule 1)

- **What the player should remember seeing:** a jetski slalom where the water
  is the game — a bay of live Gerstner swell ringed by ridge-lined headlands
  with a lighthouse on the point.
- **Technique:** full 3D at screen resolution (one of this site's two 3D
  titles, with GRIND CITY); a GPU sea whose vertex shader unrolls the same
  analytic swell table the hull rides; faceted low-poly land, no textures.
- **Palette and light:** sunny bay — deep teal water, indigo-to-pale sky,
  low sun and sun glitter; storm — bruised slate, silver cloud light, rain;
  land is deep green with rock-grey ridges and sand at the waterline.
- **The one thing that gets real care:** the water surface — one sea table
  drives the rendered sea, the ridden hull and the wake, to the tick.
- **What it must not look like:** GRIND CITY (concrete plazas and neon at
  night) or SSX (alpine white and speed lines) — TidalRush is open water and
  horizon under a low sun, never terrain under a night sky.
- **Ours:** riders KAI, MAKO and TUNDRA and our own bays; every mesh, the
  sea shader and the sound are generated in code, never borrowed artwork.

Wave Race 64 (Nintendo 64, 1996) in spirit, our own IP: riders KAI vs MAKO
and TUNDRA, one venue in two weathers — SUNNY BAY and STORM BAY. The issue's
core demand: *the water is the game*. One analytic Gerstner table is the single
surface of truth:

- `water.js` — the sea is a VALUE, not a constant. `WAVES` (4 waves, deep-
  water dispersion ω=√(gk)) still defines the sunny bay; `stormSea(seed, lap)`
  re-rolls a seeded swell per lap (WR64's storm signature, main swell +12 %
  per lap, dirs wander ±26°, overhang-guarded). Rung 3 replaced the whole-bay
  blend with a TRAVELLING squall front: `makeFront` aims a band (`FRONT_BAND`
  34 m) along the new swell's direction, `frontW(x,z,fr)` weighs NEW-sea-ness
  at any point (behind the front 1, ahead 0, smoothstep inside), and
  `frontGains(w)` = {√(1−w), √w} (#3323) scales the two tables' Gerstner slots
  PER WAVE before one sum — `mixHeight`/`mixVy`/`mixWater` cross-fade equal
  power at own phases, so the band BEATS like a real crossing sea (stacked
  crests, glassy counter-phase patches); edges stay byte-exact tables.
  `seaGLSL()` emits four fully-unrolled Gerstner slots fed by uniforms;
  `seaGLSLFront()` emits TWO gain-scaled slot sets (A ×√(1−w) = outgoing,
  B ×√w = incoming, in the CPU's term order) plus
  `frontWeight` — the byte-twin of `frontW` — so the GPU mixes exactly what
  the CPU rides, across the front, every frame (unrolled because array
  constructors are not GLSL ES 1.00 — SwiftShader, #3134 lesson).
- `sim.js` — pure, seeded, 60 Hz, zero Math.random (mulberry32 rides as an
  integer on `gs.rngS`, snapshot/restore byte-exact; the sea table is plain
  JSON too). Hull matched to surface vy; falling faces at speed launch
  (kickers); A spins a 360 (+250), **full-lock steer airborne rolls a BARREL
  (+200)**, **brake ALONE airborne winds a BACK FLIP (+300)**, and **gas+brake
  holds the nose down inverted — HANDSTAND, +150 per 0.16 s inverted chunk,
  cap 3/air (#3276, rung 46)**
  — one trick per air: whichever completes first claims it (a paid handstand
  lands the other verbs inert). Buoy gates alternate RED (pass right) /
  YELLOW (pass left) judged by heading AT THE BUOY'S ABEAM — physical
  passage, never at the judgement circle's rim (rung 12), and never past the
  finish line (rung 13: a finished hull's gates freeze). Miss-policing is
  progress-based (rung 2): past the gate line unjudged — geometrically *or*
  by course arc, at ANY lateral distance — is a miss; the rung-1 18 m corridor
  loophole is closed, and gates only judge in order (no shortcut pre-judging).
  3 laps; standings on unwrapped course progress. **STORM BAY** re-rolls
  `gs.seaTarget` on every lap crossing (`SWELL SHIFT`) and raises a squall
  front `gs.front` that sweeps at `FRONT_SPEED` (26 m/s — deliberately faster
  than physical group velocity so the shift resolves inside a lap); the new
  sea takes over when the band clears the far side, and a re-roll during a
  live front snaps it closed first (never two fronts). `stateOf` reports the
  swell MIXED at Kai's point plus `frontPct`. A landed trick banks an
  **air-time bonus** (+50/s, cap +100, computed from the reported rounded
  air-time so event and score are byte-consistent). Lightning stays seeded;
  rivals split lateral lines (MAKO tight inside, TUNDRA wider). **RAIN IS
  GAMEPLAY (#3191):** `rainAt(gs,x,z)` = stage gate × `frontW` (the same
  weight the sea mix and the shader ride — rain ≡ sea ≡ drawn, spatially);
  inside the band the hull eats extra quadratic drag (`RAIN_DRAG`, v_term
  19→~16.9 m/s) and drifts world-space along the new swell at
  `RAIN_PUSH`·rain·gust (two-sine gusting on `gs.t` — rng untouched, replays
  byte-exact); crossing the band edge pushes a `rain` event; `stateOf.rain`
  carries Kai's rain and the hash mixes it. Gates dim toward storm fog by
  rain at THEIR point (`RAIN_VIS`=0.72 ceiling, art.js `buoyDim`). Sunny and
  unreached water: exact zero everywhere.
- `art.js` — MODERN bar within a phone budget (the SHORE demo's weak spot):
  one 96×96 sea mesh, fresnel + sun glitter + crest foam, gradient sky with a
  low sun and headland silhouettes, procedural ski + leaning rider, pooled
  additive Points for spray/carves/wake (+ a small rain pool), NO shadow maps,
  pixel ratio ≤2. Storm mode: bruised sky colors, thicker fog, wind-slanted
  rain, whole-bay lightning flash (uniform-driven, no extra passes). Rung 3:
  `pushSea(mat, gs)` is the whole bridge — A slots = outgoing table, B slots =
  incoming, `uF*` = live front; and each hull drags a **ribbon wake**
  (`makeWake`): a stitched triangle-strip of stern points that widens and
  fades over ~2.4 s — WR64's solid white trail, additive, no depth write.
  Rung 9: `makeReflection` is the planar mirror rig — mirrored camera +
  oblique-clipped 512×288 RT + the `reflTextureMatrix` uv law, pure-array
  math the checks pin without THREE. Rung 10: the wake **rides the sea** —
  `wakeStep` re-sits every ribbon vertex on `wakeRideY` (the front-mixed
  surface + 6 cm lift) each frame, and the crest ribbon is a ShaderMaterial
  whose per-pixel foam grain (two advected noise octaves, `uGrain` × `uT`)
  is its only fragment term; the emit-time `wakeFoamMod` pools the alpha in
  troughs and stretches it thin on crests. No ctx → the flat pre-rung-10
  law, byte-identical.
- `net.js` — online rooms (#3220) on the shared plumbing: `src/utils/lobby.js`
  (#1039 waiting room + 4-letter code, deployed relay) and `src/utils/
  lockstep.js` (#531 sample-once-D-ahead law, #1705 N-peer referee). Wire pad
  = six bits {l,r,u,d,s,a}; hull i consumes seat i's wire bytes on EVERY box
  (hull 0 rides its mirror, never local analog — the divergence trap). Human
  seats skip `rivalPad` entirely, so the seeded rng stream stays room-wide.
  The sim's only online-facing state: `c.human` (pad source), `c.score` (own
  bank; hull 0 also fills the hero bank `gs.score`), hull-tagged events — all
  inert when nobody joins, which is what keeps offline bytes untouched.
- `index.jsx` — the shell: fixed-timestep loop (one driver), attract driven
  by the SAME autopilot the harness wins with (`autoPad`, wrapped by
  `attractPad` — one scripted BACK FLIP per lap so the preview advertises the
  five verbs; the harness stream, win-pins and DEV hooks stay `autoPad`
  byte-identical), **bay picker**
  (◀ ▶ keys or tap the chips; the attract preview re-rolls live), tap-to-
  start on the root pointer (phones), pause card, VirtualControls (method
  `stick`, analog; B = BOOST), DOM HUD, contract hooks. Buoys bob with the
  full Gerstner motion (height + horizontal flow), staying glued to the drawn
  surface. Series wiring lives here too (#6168, below).
- `series.js` — BAY SERIES law (#6168), pure and harness-pinned: a WR64-style
  championship. `GP_RACES = 4`; `seriesBays(startBay)` alternates the two bays
  (WR64 had four distinct courses; with two bays the honest mapping is bay =
  weather theme, seed = course layout, so `[A,B,A,B]` on four distinct seeds =
  four distinct races — race 1 rides the attract-picked bay); `seriesSeeds`
  derives each race's seed from the season seed with a splitmix finalizer.
  Scoring is WR64's championship table — 1st = 7, 2nd = 4, 3rd = 2 (the field
  is three hulls; WR64's fourth row 1-3-2-1 lives in a comment only).
  **Settlement law:** a race settles when the FIELD settles (every hull
  finished), reusing the room podium's finish order (ties by id); a
  90-world-second cap (`SETTLE_CAP_S`) after the hero's line ranks unfinished
  hulls by progress. The hero's finish shows "FIELD RACES ON" — the sheet,
  standings, NEXT RACE and champion prompt all land at settle. Tie-break
  chain (WR64 never documented it): points ↓ → wins ↓ → best race time ↑ →
  seat ↑; a hull that never finished (best = ∞) loses the time tie.
  `checkSeriesSettle` requires the LIVE play screen — the harness `tick()`
  steps on the over screen too, and without that gate the settled field would
  pay twice.

Play: up/stick = throttle, steer = lean, SPACE/A in the air = spin, full-lock
steer in the air = barrel, SHIFT/B = sprint. Any key or tap starts; `?`
pauses; ◀ ▶ on the menu picks SUNNY or STORM BAY; ▲ ▼ picks RACE or BAY
SERIES (4 races, bays alternate, WR64 points carry — `series.js` above).
THE CUT (slice 2): after race 2 the bottom hull on the carried table is
struck from the championship — a CPU cut shrinks the field for races 3–4,
a hero cut ends the season (ELIMINATED — any key retries the same seed,
◀ ▶ quits to the bay).
The pause menu (slice 3): pausing a live season opens the WR64 championship
sheet — CONTINUE / RETIRE / START FROM BEGINNING / QUIT THE GAME, walked
with ▲▼ and picked with SPACE/ENTER (a plain RACE keeps the shared overlay).
RETIRE abandons the round: it settles at once and the table pays the hero
ZERO (the hull stays on the table, so THE CUT can still reach it); START
FROM BEGINNING reruns the whole GP on the same seed — same schedule, same
field, race 1, table cleared. Best-time records ride the sheet: a finish
that beats the hull's own carried best is badged RECORD ("whenever a record
time occurs, it will be recorded"), and STANDINGS carries a BEST column.
The sea pushes back (slice 4): the hull feels the water it looks at — the
attitude block's own bow/stern chord samples drive three laws in `sim.js`.
Downhill bows gain and uphill bows lose (`SLOPE_COUPLE`, gated off airborne
and before GO); way-on through a turn scrubs speed (`SCRUB`, lean = hull
attitude, not the raw bar); a hull sitting in a deep trough drops toward the
water (`SINK_GAIN`/`SINK_DECAY` — cosmetic: it rides `stateOf`, never the
hash, and the renderer sinks it 0.25 m under the opaque surface with a
bow-punch spray past 0.35). The autopilots feel the same laws and do not
compensate — a human leans into the push. The grade also speaks (#6301 item
2): `c.slope` (the same chord, cosmetic, never hashed) gates a climb strain
groan / downhill whoosh (`CLIMB_GRADE` 0.20, `RIDE_GRADE` −0.18, one voice
per 0.5 s, post-GO only), climb spray on the bite cadence, a bounded one-sided
camera dip up a face and a one-sided FOV widen (cap +5) coming down one.
The pack reads the sea (slice 5): rivals answer the water they are ABOUT to
ride. `readSea` samples the same front-mixed table the attitude rides — a
speed-scaled look-ahead (3.0 m + 0.35 m per m/s, stern anchor 0.4·look) — and
downhill the bar straightens and the run is harvested (`READ_GAIN` 0.30 ×
skill, the tunable ceiling: MAKO sharper than TUNDRA). One-sided ON PURPOSE:
the amplify-on-climbs half was measured to cut a rival into the hero's 2.4 m
bump bubble, where the contact law grinds 17 m/s to a crawl below the launch
gate (30–55 s per rival); `READ_REF` 0.50 keeps sunny reads unsaturated (its
0.393 max chord reads ≤0.79) while storm's 0.561 faces still pay. The read is
pure — zero rng draws, the lockstep stream never moves — and rivals-only: the
hero's pad passes through raw, so the win pins prove the course, not the law.
The pack rides the fall line (#6301 item 5): `readFall` (pure, zero rng)
differentiates the same front-mixed table on the x/z axes at ±`PUSH_E` 1.4 m
and returns the downhill heading `atan2(−hx, −hz)`; in `rivalPad` a rider
leans toward it only while `strain < 0` — downhill. The strain law is
one-sided, so climbs already zero it and the push stays silent there; the
lean is gated further by a skill ceiling ramp `(skill − PUSH_SKILL)/
(1 − PUSH_SKILL)` over `PUSH_SKILL` 0.92 — MAKO (0.985) rides at ceiling
0.81, TUNDRA (0.94) barely at 0.25 — scaled by `PUSH_GAIN` 0.25 per radian
of fall-line error. `autoPad` never calls `rivalPad`, so the win pins still
prove the course, not the law.
The pack reads the SKIP too (rung 51, #7041): `readTrough` (pure, zero rng)
samples the same front-mixed sea for the dip `HOP_SEE` 3 m + 0.3·speed ahead
and the rise `HOP_FAR` 5 m past it — on the straight's own `|d| < 0.25`
signal a grounded, unarmed, un-finished rival past its breath skips a trough
that falls `HOP_DIP` 0.4 m and climbs `HOP_RISE` 0.3 m, through rung 47's
UNCHANGED hop law: the rivals learned WHEN, not better.
CPU landing discipline (rung 8): the field now lands like it means it.
`landingDiscipline` in `sim.js` (pure, zero rng) shapes the rival pad — and
the harness head's — through every descent. `timeToWater` clocks the ballistic
time to the SAME front-mixed surface the hull samples; `discHoldCommit`
releases a trick commit once the bank is made or the wind is unreachable in
the air left (the pays are state-based, so releasing keeps the pay and swaps
the 0.2 bail band for the 1.0 gas band); the gas floors at `DISC_GAS` 0.55
through the descent — unless a flip is winding, because gas over brake-alone
reads handstand (#3280) — and the bar tapers to parallel in the final
`DISC_SETTLE_T` 0.45 s window. Measured over the nine pinned seeds: unpaid
brake landings 6.2%/4.5% → 0.0%/0.0%, mean exit quality 0.746→0.826 (sunny)
and 0.799→0.885 (storm), field speed lost at exits −34%/−40%, hero P1 on all nine
(the law rides BOTH pads — rival-only discipline flipped the win pins). The
attract preview keeps its held-brake scripted flip by design (the wrapper
overrides the pad after the law); race air on the pinned seeds is too short
for a CPU pitch verb (armed τ_max ≤ 0.52 s vs the 0.52 s flip wind), so the
grab contract is pinned on forced long air instead.
Hull reflection (rung 9): the sea finally answers the hull. A REAL planar
mirror (the Reflector.js pattern, adapted — not a fake gradient): a mirrored
virtual camera below the plane y=0 renders the reflection layer (lights, sky,
buoys, scenery, every ski; the sea, spray, wake, rain and gulls stay out)
into a 512×288 RT (4×MSAA, sRGB), its near edge pushed onto the mirror plane
by the Lengyel oblique clip so nothing under the water bleeds through. The
sea shader samples it at the NOMINAL plane point, shears the uv by the
ripple normal (`REFL_DISTORT` 0.045 sunny / 0.065 storm), weights it with a
Schlick fresnel under a 0.6 artistic gamma (pure Schlick hides the mirror at
chase-cam angles; `REFL_STR` 1.0 sunny / 0.62 storm, lerped with stormBlend),
and mixes BEFORE foam so white water occludes — fog still lands last. The
mirror math is pure plain-array exports in `art.js` (`mirrorY`, `reflBasis`,
`mat4Mul`, `mat4Apply`, `reflTextureMatrix`, `obliqueClip` — output uv
already [0,1], the bias row does the NDC→uv map; the camera is mirrored,
never the geometry), pinned by 29 §24 gates against an independent THREE
camera — including the load-bearing identity that hull and its water point
share ONE RT pixel — and six mutants (`reflplane`/`reflmat`/`refloblique`/
`reflmix`/`reflfoam`/`reflstr`) proven red. `?lite=1` skips the RT pass
entirely and zeroes `uReflStr`: CI/SwiftShader timing untouched, water
byte-identical.
Tail (#11917 gap 4): the hull keeps a memory of its motion. Every spray/wake
pool element has a life (≤2.4 s), so at chase distance — and in any frozen
frame after a driven leg — nothing trailed or settled after the hull: it read
as a dark blob with a beige cap. The tail is the element that cannot expire:
per hull, a rope of `TAIL_N` 12 world-space points whose head pins to the
stern each sim tick and whose rest move ONLY when stretched past `TAIL_SEG`
0.5 — the ribbon carries the hull's last ~(n−1)·SEG ≈ 5.5 units of path, so a
pop whips it, a steer cuts the corner through it, and every transient eases
back (the settle). It draws as one tapered foam ribbon (`makeTail`/
`tailFrame` in `art.js`, additive like the wake, width 0.62→0.02, brightness
fading on the same curve so the tip dissolves instead of cutting). The root
flares with the sim's own `pop`/`absorb` windows (read-only) and the ribbon
retracts into the hull below 4 km/h, so a slow restart regrows it from the
stern. Pure cosmetic layer: `sim.js` byte-identical, rest/idle poses
untouched, no pool entry, no texture bake.

## Verify

```
npm run tidalcheck                     # 518 gates: boot, rules, win (both bays), determinism,
                                       #   sea-bridge parity, lightning, barrel, swell re-roll,
                                       #   squall-front spatial law + GLSL twin + air-bonus math,
                                       #   per-wave band cross-fade — equal power, d/dt twin,
                                       #   byte-exact edges, live-band BEAT search (#3323),
                                       #   rain field/drift/drag/dim laws (#3191), gulls &
                                       #   beach caustics (#3218), online: wire bits, seat rng
                                       #   law, 2P/3P hash parity, desync referee, dropout
                                       #   takeover (#3220), BAY SERIES law + wiring (#6168:
                                       #   points 7/4/2, bay alternation, settle-on-field
                                       #   gate, tie-break by best time, points conservation),
                                       #   THE CUT law + grid (#6168 slice 2: midpoint cut,
                                       #   bottom-hull strike, 2-hull back half, 48-point season),
                                       #   pause-menu law + records (#6168 slice 3: retired hull
                                       #   settles last and pays zero, recordRows beats-own-best,
                                       #   menu wiring + BEST column on the sheet),
                                       #   sea-read law (#6168 slice 5: lookahead re-derivation
                                       #   bit-exact, one-sided straighten-and-harvest, skill
                                       #   ladder monotone, front-mixed read, hero pad raw),
                                       #   push-ride law (#6301 item 5: fall-line gradient
                                       #   bit-exact vs independent re-derivation, pure,
                                       #   one-sided lean, skill-ceiling ramp, autoPad raw),
                                       #   landing-discipline law (#6168 rung 8: ballistic clock
                                       #   bit-exact on the mixed surface, bank-or-release
                                       #   corners, gas floor + lean settle through rivalPad and
                                       #   autoPad, forced long-air grab contract, lockstep twin),
                                       #   hull reflection (#6168 rung 9: mirror rig below the
                                       #   plane, one-pixel hull identity, texture-matrix bias
                                       #   honesty, oblique clip purity, shader terms + mix
                                       #   order, layer scheme, LITE skip),
                                       #   riding wake (#6168 rung 10: ride twin ≡ mixHeight +
                                       #   lift wave-for-wave, exact foam-mod table + clamps,
                                       #   wakeStep wiring read-back, fm alpha ratio, flat
                                       #   fallback byte-identity, ShaderMaterial + LITE grain),
                                       #   headland skim (#6168 rung 11: head-on recovers inside
                                       #   1 s yet still pays ≥40% of the impact, 70° glancing
                                       #   skip keeps ≥35%, steer-the-roll escape in ≤3 s, storm
                                       #   parity, source law pin, bay still bounded),
                                       #   rim law (#6168 rung 12: gates judge at the abeam
                                       #   passage, FLIP + mirror passage pairs),
                                       #   finish freeze (#6168 rung 13: the law freezes at the
                                       #   line — zero phantom events/points in a 90 s settle
                                       #   window, all 30 gate judgements observable, coast real)
node scripts/tidalcheck.mjs --mutate=judge   # red-side judgement muted — must go red
node scripts/tidalcheck.mjs --mutate=swell   # per-lap re-roll pinned — must go red
node scripts/tidalcheck.mjs --mutate=front   # squall front frozen — must go red
node scripts/tidalcheck.mjs --mutate=beats   # band flattens back to convex mix — must go red (#3323)
node scripts/tidalcheck.mjs --mutate=gullfreeze  # gulls stop wheeling — must go red (#3218)
node scripts/tidalcheck.mjs --mutate=causticoff  # beach shimmer disabled — must go red (#3218)
node scripts/tidalcheck.mjs --mutate=trickdry    # flat-360 lands without a whoosh — must go red (#3218)
node scripts/tidalcheck.mjs --mutate=rainoff # rain wallpaper again — must go red
node scripts/tidalcheck.mjs --mutate=push    # crosswind drift zeroed — must go red
node scripts/tidalcheck.mjs --mutate=wirefeed # hull 0 fed local analog — must go red (#3220)
node scripts/tidalcheck.mjs --mutate=evidoff # desync keeps no receipts — must go red (#3244)
node scripts/tidalcheck.mjs --mutate=seriespts  # WR64 table pays 7/4/3 — must go red (#6168)
node scripts/tidalcheck.mjs --mutate=seriesbay  # bays stop alternating — must go red (#6168)
node scripts/tidalcheck.mjs --mutate=seriesorder # settle ignores finish order — must go red (#6168)
node scripts/tidalcheck.mjs --mutate=seriestable # standings drop the tie-break chain — must go red (#6168)
node scripts/tidalcheck.mjs --mutate=settlegate  # settle pays on the hero line, not the field — must go red (#6168)
node scripts/tidalcheck.mjs --mutate=cutlaw   # THE CUT strikes the leader — must go red (#6168 slice 2)
node scripts/tidalcheck.mjs --mutate=cutout   # the cut hull lines up again — must go red (#6168 slice 2)
node scripts/tidalcheck.mjs --mutate=retirepay   # RETIRE pays the table — must go red (#6168 slice 3)
node scripts/tidalcheck.mjs --mutate=retireorder # the retired hull settles first — must go red (#6168 slice 3)
node scripts/tidalcheck.mjs --mutate=recordfake  # the RECORD goes to the slower hull — must go red (#6168 slice 3)
node scripts/tidalcheck.mjs --mutate=retireflag  # the settle never flags the hero row — must go red (#6168 slice 3)
node scripts/tidalcheck.mjs --mutate=restartlaw  # START FROM BEGINNING rerolls the seed — must go red (#6168 slice 3)
node scripts/tidalcheck.mjs --mutate=menuattr    # menu buttons lose their names — must go red (#6168 slice 3)
node scripts/tidalcheck.mjs --mutate=slopeoff    # the sea stops pushing the hull — must go red (#6168 slice 4)
node scripts/tidalcheck.mjs --mutate=scruboff    # cornering is free again — must go red (#6168 slice 4)
node scripts/tidalcheck.mjs --mutate=sinkoff     # the trough bite dies — must go red (#6168 slice 4)
node scripts/tidalcheck.mjs --mutate=readoff     # sea-read law dead — waypoints alone — must go red (#6168 slice 5)
node scripts/tidalcheck.mjs --mutate=readflip    # read amplifies climbs — bump-bubble grind returns — must go red (#6168 slice 5)
node scripts/tidalcheck.mjs --mutate=readskill   # skill ceiling gone — every rival reads at full skill — must go red (#6168 slice 5)
node scripts/tidalcheck.mjs --mutate=readblind   # readSea blind — the lookahead never sees the sea — must go red (#6168 slice 5)
node scripts/tidalcheck.mjs --mutate=pushoff     # the push-ride law never leans — must go red (#6301 item 5)
node scripts/tidalcheck.mjs --mutate=pushflip    # the lean flips — rivals steer UP the fall line — must go red (#6301 item 5)
node scripts/tidalcheck.mjs --mutate=pushblind   # readFall blind — the fall line is dead ahead forever — must go red (#6301 item 5)
node scripts/tidalcheck.mjs --mutate=pushceil    # the skill ceiling gone — every rider leans at full — must go red (#6301 item 5)
node scripts/tidalcheck.mjs --mutate=discflat    # rival discipline dead — unreachable commits held to the splash — must go red (#6168 rung 8)
node scripts/tidalcheck.mjs --mutate=discauto    # head discipline dead — no gas floor, no settle — must go red (#6168 rung 8)
node scripts/tidalcheck.mjs --mutate=discflip    # the hold logic dead — no flip can ever bank — must go red (#6168 rung 8)
node scripts/tidalcheck.mjs --mutate=discgas     # gas floor dead — the descent rides the coast band — must go red (#6168 rung 8)
node scripts/tidalcheck.mjs --mutate=discsettle  # lean settle dead — the hull splashes at full lean — must go red (#6168 rung 8)
node scripts/tidalcheck.mjs --mutate=discblind   # ballistic clock blind — every commit releases — must go red (#6168 rung 8)
node scripts/tidalcheck.mjs --mutate=reflplane   # the mirror stops mirroring — the virtual camera never goes under — must go red (#6168 rung 9)
node scripts/tidalcheck.mjs --mutate=reflmat     # bias row off — the sea samples the wrong RT pixel — must go red (#6168 rung 9)
node scripts/tidalcheck.mjs --mutate=refloblique # the clip loses its +1 — the near plane stops being the mirror — must go red (#6168 rung 9)
node scripts/tidalcheck.mjs --mutate=reflmix     # uv shear dead — a still-water mirror lie — must go red (#6168 rung 9)
node scripts/tidalcheck.mjs --mutate=reflfoam    # foam stops occluding — white water turns to mirror — must go red (#6168 rung 9)
node scripts/tidalcheck.mjs --mutate=reflstr     # LITE gate dead — CI rides the reflection pass — must go red (#6168 rung 9)
node scripts/tidalcheck.mjs --mutate=wakeride    # ribbon hangs at emit height again — must go red (#6168 rung 10)
node scripts/tidalcheck.mjs --mutate=wakefoam    # crest alpha ignores the swell it cut — must go red (#6168 rung 10)
node scripts/tidalcheck.mjs --mutate=wakepool    # troughs stop pooling the foam line — must go red (#6168 rung 10)
node scripts/tidalcheck.mjs --mutate=wakegrain   # LITE grain gate dead — must go red (#6168 rung 10)
node scripts/tidalcheck.mjs --mutate=wakerideglow # haze rides above the crests — must go red (#6168 rung 10)
node scripts/tidalcheck.mjs --mutate=wallgrind0 # headland scrub zeroed — must go red (#6168 rung 11)
node scripts/tidalcheck.mjs --mutate=wallrate0  # skim roll dead — must go red (#6168 rung 11)
node scripts/tidalcheck.mjs --mutate=phantomgate # the law races past the line again — must go red (#6168 rung 13)
node scripts/tidalcheck.mjs --mutate=coastdead  # a finished hull keeps full throttle — must go red (#6168 rung 13)
node scripts/tidalcheck.mjs --mutate=resetnever # the last gate's judgement erased in-tick — must go red (#6168 rung 13)
npm run dev -- --port 5178 --strictPort   # then:
CONTRACT_ONLY=tidal-rush npm run contractcheck
DEV_PORT=5178 npm run tidaldrive         # headless Chrome: real keys/taps start-steer-
                                         #   pause-restart, front live, HUD≡state, win P1,
                                         #   BAY SERIES season end-to-end (#6168: mode pick,
                                         #   field settle, THE CUT sheet at the midpoint,
                                         #   2-hull race-3 grid, sheet/standings/champion DOM,
                                         #   points conserve 13+13+11+11=48) plus the
                                         #   pause-menu leg (#6168 slice 3: Slash opens the
                                         #   WR64 menu, ▲▼ walk + Space pick, first crossings
                                         #   RECORD + sheet BEST, QUIT leaves the season,
                                         #   RETIRE pays the hero zero, RESTART replays the
                                         #   same seed with the table cleared) plus the
                                         #   hero-cut leg (#6249 item 2: the sink hook drives
                                         #   KAI last through two races, THE CUT strikes the
                                         #   hero at the midpoint, ELIMINATED sheet + OUT
                                         #   badge, ◀ gives the season back, a fresh season
                                         #   draws a NEW base, RETRY THE SEASON reuses the
                                         #   SAME base full-field)
```

CI: `tidal` scope (scripts/checks.mjs) runs tidalcheck in the browser-free
static job; every pushed commit is commented on #3104.

## Rung 11 — the headland skims, it does not anchor (#6168)

A playtest measured the old boundary law and it was an anchor, not a wall:
the clamp held the hull on the ellipse and then bled a flat ×0.90 every tick
while the heading never moved. A 17 m/s head-on hit AND a 70° glancing hit
both settled at ~1.1 m/s (4 km/h, HUD showing full gas) for 12 s+ with the
nose still pointed into the bank; steering out cost 6 s of crawl — a race in
a 70 s race, and the storm bay's crosswind drift drove riders into it.

The law now reads the hit: `into` is the nose component along the outward
ellipse normal, the scrub is `1 - WALL_GRIND·into` per tick, and the heading
rolls toward the tangent of travel at `SKIM_RATE·into` rad/s (signed toward
the direction of travel, so the roll picks the shore you can race). A glancing
hit (`into ≈ 0.34`) pays a third of the head-on scrub and keeps ~70% of its
way — a skip; a head-on hit is turned along the shore in ~0.5 s and the
throttle climbs back while it skims. Measured after: head-on 4.8 m/s at
contact, 8.5 by +1.5 s, racing speed by +2.5 s; glancing 7.1 at contact and
14.7 by +3.5 s; steer-the-way-the-bank-rolls escapes in ≤3 s off the shore.
The position clamp is untouched — the bay is still bounded — and zero rng is
drawn, so the lockstep stream never moves. Pinned by 6 §26 pins; two mutants
(`wallgrind0`, `wallrate0`) proven red.

## Rung 12 — gates judge at passage, not at the rim (#6168)

A playtest probe (probe12b: 5 bay seeds, bang-bang aim at every gate) measured
the old rim law: a gate judged the tick the hull FIRST TOUCHED the 9 m
judgement circle — up to ~0.56 s / ~9 m upstream of the buoy — reading `side`
at the rim. Two symptoms, one law:

- **A correct passage judged a miss.** Seed 7, gate 3 (YELLOW): contact side
  −0.05 (wrong for yellow) stamped MISS on the contact tick; the hull then
  corrected and passed the buoy at d=0.3 with side +0.3 — clean. WR64 judges
  at physical passage; the rim law was up to half a second early.
- **Gate 0 pre-judged on the grid.** Kai spawns 4 m behind gate 0 — inside
  its radius — so the rim law judged it at tick 0, before GO: a free +100 and
  boost every race (probe: `c0:d4.9/j1` at spawn; rivals sat outside, `j0`).

The law now defers: inside the circle the gate stays armed until `along >= 0`
— the hull reaches the buoy's abeam line (`along = tangent·(craft−buoy)`, the
same expression the skip rule uses) — then `judgeGate` reads the side at that
tick. No new state (armed is derivable from position); the side law, skip
law, in-order law and `gatesOpen` are untouched, and zero rng is drawn, so the
lockstep stream never moves. Measured after: `c0:j0` at spawn on every seed
(gate 0 judges at first physical passage after GO), and zero FLIP cases —
every remaining probe miss is a genuinely wrong-side ride. That is the mirror
pin's point: the rim law stamped those CLEAN at contact, a free pass for a
physically wrong ride. Pinned by 5 §3 pins (FLIP + mirror passage pairs);
mutant `judgerim` (revert to the rim law) proven red — all 5 pins, nothing
else. The 6b trick tests now launch from a gate-inert bay spot: a trick air
crossing a real abeam line rightly pays the gate.

## Rung 13 — the law stops at the line (#6168)

Two artifacts measured off the same probe (`probe13.mjs`, pure Node, both
bays, 90 s settle window after the field crossed):

- **Phantom gates (Artifact B).** The gates-&-laps block kept judging a
  finished hull: it rolled laps, banked `+100` ghosts and re-rolled the
  storm sea *behind the field*. Measured before: one settle window banked
  **+2700 phantom points on the hero** (sunny) / +2600 (storm) — 27/26
  phantom pass events, 2 phantom lap events, `seaRerolled: true` in storm,
  rivals inflated up to +5208 on the settle sheet and the net podium (both
  read `c.score`). The block now freezes at the line via
  `const racing = !c.finished`: `progressAt` still runs (the hull is still
  on the water) but nothing judges, counts, pays or re-rolls after
  `finished`. `nextPending = -1` while frozen makes the existing loop guard
  skip every gate — no re-indent churn.
- **The erased last gate (Artifact A).** The rollover reset
  (`c.judged = new Array(N_GATES).fill(0)`) used to sit at the *bottom* of
  the same tick that stamped the final gate, so gate 9's judgement was
  observable **0× per race** despite firing 3× (transition counts read
  27/30). The reset is now deferred to the *top* of the next tick — gate 0
  arms on the next tick either way, so the race is byte-identical through
  the finish (finishTick 4505 sunny / 4968 storm, scores 8473/8324
  unchanged) and every gate judgement, including the last, is observable at
  the tick boundary like all the others (transitions 30/30, gate-9 seen 3×).
- **The dead coast.** `if (c.finished) { c.throttle = 0.25 }` sat two lines
  above `c.throttle = pad.throttle * cap` and was overwritten every tick —
  finished hulls phantom-raced the gates at full pad speed. The intent is
  now a ternary in drive: a finished hull runs quarter throttle under a full
  pad and sheds speed (vCap ×0.7 and boost-off were already finish-aware;
  steering still answers the pad — the rider watches the field from a
  coasting ski).

Measured after: zero phantom events, zero banked points, sea frozen in both
bays; race through the line byte-identical. Pinned by 4 rung-13 pins (per-bay
freeze with per-hull own-finish bank measurement, observability, coast);
mutants `phantomgate` (racing guard off), `coastdead` (throttle ternary
dead) and `resetnever` (reset back to the bottom) proven red.

## Rung 14 — the gate approach eases, it does not crawl (#6168)

The measured disease (probe14d/f/g, 12 seeds × 2 bays, 24 races): **228 rival
gate misses**, 96% of them YELLOW, **gate 3 alone eating 130** — the hulls
arrive ~10 m wide of the buoy at the major-axis bulge, launch off a crest with
the heading frozen, land wide and ride FULL rudder (steer saturated −1) the
whole window: the corner lift caps the speed but never sheds it, so the line
never converges before the judgment point (224/228 NEVER-CONVERGED — wrong
side ≥1 s before judgment, zero crossings). Steering is ruled out by data
(already saturated); the only lever is speed.

The shapes that lost:

- **Aim-ahead** (target A m past the buoy): worse — Σ228→357–711. Convergence
  happens *past* the judgment point, and corner-cutting pulls hulls inside the
  red gates (probe14e).
- **Continuous wrong-side braking** (the 10 m/s² anchor, released at correct):
  fixed the sides (Σ228→55–75) but crawled the field — finT +27–40 s, gap
  8.5→30–48 s. Release-at-correct oscillates the hull through the whole
  segment; the time cost was ≈2× the miss savings (probe14h).

What shipped is the **bounded ease** (`SQ_EASE_R` 20 m / `SQ_EASE_V` 10 m/s /
`SQ_EASE_F` 0.3): wrong side, inside 20 m of the gate and above 10 m/s, the
rival eases the gas to a 0.3 floor — shed the excess speed once, sleep below
it (the corner lift's coast then holds). Grounded + un-armed only (an airborne
brake IS the flip commit — rung 8 canon); rival-only (the head "never brakes"
is canon and the win pins prove the course with the plain head); zero rng
draws — the lockstep stream never moves here. Measured (probe14i, same 24
races): Σ misses **228→162**, yellow 219→156, gate 3 **130→100**, P1
**23→24/24**, head finT untouched (79.6→79.4), field gap 8.5→15.4 s.

Pinned by 9 rung-14 pins on the pad itself (§20 style): the constants
hand-copied, the fire bit-exact at the floor, never-brake, zero-rng, and five
silent twins — one state term flipped each (correct side, beyond the window,
below the speed gate, airborne, trick-armed). Mutants `sqoff` (law dead),
`sqflip` (side inverted), `sqrange` (window swallows the lap), `sqair` (ease
rides airborne), `sqfloor` (floor retuned up) proven red. The handstand-crawl
verb pin (§ air verbs) is now HEAD-ONLY: the law is bit-identical head-only
(2.6190 both sides — measured), while a pack bump contact moves the near-
stopped hull below the band; contact is rung 7's canon, pinned there.

Honest residue: the ease cuts the misses 29% but does not erase them — the
remainder tracks the airborne-launch anatomy (probe14g): heading frozen off a
crest, the grounded law cannot reach it, and an airborne brake is the flip
commit. A later rung would need an air-side law that does not fight rung 8.

## Rung 15 — the staging law squares the line upstream (#6168)

The rung-14 residue claimed the disease was the airborne-launch anatomy. The
probe said otherwise (probe15, same 24-race protocol, baseline Σ162
reproduced bit-exact): **the air is not primary** — of 134 launched hulls,
117 were ALREADY wrong-side at launch; **149/162 misses were WIDE at
judgment** (outside the gate ellipse, not rim-hugging); gate 3 alone ate 100;
storm ate 120/162; and the rung-14 ease was live in 159/162 — shedding speed
cannot fix lateral error, it only arrives slower. The rivals owned it
(TUNDRA 63, MAKO 55; the head 44): the plain target is a point ON the buoy, so
a wide hull steers at it and crosses the judgment circle still wide.

The shapes that lost (probe15b/c, all on the 24 races):

- **Staging alone** (W1): Σ162→115 — real, but P1 fell 24→23/24; the wide
  hulls still arrive too fast for the corner lift to settle.
- **Ease-35 alone** (W2): Σ171 — WORSE than baseline; a wider window without
  the aim move just bleeds gas on lines that were never wrong enough to need
  it, and the corner geometry still aims at the buoy.
- **Course-line lookahead** (W3, aim at the next gate's line): Σ181 — the
  hulls skip the current buoy entirely.
- **Margin −2 m on judgment** (W5): Σ78 but P1 22/24 — buying misses by
  moving the spec is not a fix (fidelity beats provability).
- **Single offset** STAGE_X=1 (W6): Σ77 but gate 3 back to 43 — the doubled
  offset IS the squaring-up geometry.
- **12 m upstream** (W7): Σ116 — not enough room to square up at 13+ m/s.
- **26 m upstream** (W8): Σ167, field gap 29.6 s — the slingshot overshoots
  and the crawl opens the field.

What shipped is the **staging law** (W4): wrong side (`stCorr < 0`), between
`STAGE_R0` 20 m and `STAGE_R1` 55 m of the gate, grounded — the aim point
moves `STAGE_UP` 18 m UPSTREAM of the buoy on a doubled correct-side offset
(`STAGE_X` 2), so the hull arcs around the buoy and crosses the judgment
circle already squared. Inside 20 m / beyond 55 m / airborne / correct side,
the plain target owns the aim. Rung 14's ease window widens 20→35 m
(`SQ_EASE_R`) — the ease now sheds onto the squared line instead of fighting
lateral error. Rival-only (`rivalPad`): the head keeps the plain line, and the
win pins prove the course with it. Zero rng draws — the lockstep stream never
moves. Measured (probe15 live): Σ misses **162→70** (yellow 156→47), gate 3
**100→28**, wide **151→68**, P1 **24/24 held**, per-rival KAI 44→40 /
MAKO 55→14 / TUNDRA 63→16, head finT 79.4→79.5 (law untouched — the field
moved, not the head), field gap 15.4→8.6 s (narrows; STATE only warned about
widening).

Pinned by 9 rung-15 pins on the pad itself (§20 style): the constants
hand-copied, the fire bit-exact (heading at the staging point ⇒ steer = 0
exactly; heading at the plain target ⇒ residual steer — the move is real),
never-brake, zero-rng, and four silent twins — one state term flipped each
(correct side, beyond the window, inside STAGE_R0, airborne). Mutants
`stageoff` (law dead), `stageinv` (side inverted), `stageup` (point on the
buoy), `stagerange` (window swallows the lap), `stagex` (offset not doubled)
proven red. Suite 435/435.

Honest residue: **red misses 6→23** — a composition shift, accepted: the
outward drift was hurting the yellow gates specifically (the doubled offset
pushes wide hulls around, and red/yellow penalties are symmetric), and Σ is
down 57%. Gate 3 still eats 28 of the 70, and 68/70 remain wide — the
staging law squares the approach but the judgment circle is still the place
the side is read; a later rung that moves the READ (not the rule) is the
next lever, and it must not fight rung 8's air canon.

## Rung 16 — the read-move, measured from both ends; the baseline IS the law (#6168)

The rung-15 residue named the lever: move the READ (not the rule) — the rival
laws read only the lateral projection while the judgment reads heading ×
position (sideJ = along·sin(skew) − sqLat·cos(skew), read at the abeam line
inside the 9 m circle). Rung 16 measured that lever from both ends, and the
probes falsified the lever's premise (probe16, same 24-race protocol, baseline
Σ70 / P1 24/24 reproduced bit-exact):

- **Anatomy of the 70:** 28 skips never enter the circle (mean 14.9 m out,
  every one radially wide, 22 beyond 4 m); 42 are in-circle. Of the in-circle
  misses, 41 are genuinely laterally WRONG at the abeam line — the "laterally
  correct but read wrong by skew" class is **1/70 in-circle**. The probe's
  20/70 skew-read total is 19 skips that were laterally correct and would have
  read CLEAN if judged — wide-correct hulls, not skew victims.
- **The field is steer-saturated:** 35 of the 42 in-circle misses spent >0.33 s
  at full rudder (|steer| > 0.98 inside 25 m) — the hulls already ask for more
  turn than physics gives.
- **Yellow eats, and KAI owns it:** 47/70 misses are yellow, gate 3 alone eats
  28 (the bulge), storm 64/70; KAI — the plain head line, by design — owns 39
  of the 47 yellow-bulge misses. The rivals own 30 total: 22 red + 8 yellow
  bulge.
- **The blind spot is real, but reading it does not pay:** 35/70 misses loiter
  >0.5 s radially wide yet laterally correct — the state no law reads. Rung 16
  read it three ways; all three lost (below).

The shapes that lost (probe17 protocol — Σ / P1 / head finT / field gap;
baseline **70 / 24/24 / 79.5 / 11.4 s**):

- **V1 — staging trigger → the gate's formula, sign-inverted:** Σ129, gap
  25.2. sideNow is judgeGate's side with the lever reversed (gate − craft,
  not craft − gate), so the cut staged the CLEAN hulls and left the wrong ones
  alone. The sign, not the read, was that cut's disease.
- **V1' — same read, sign corrected:** Σ121, gap 22.2, gate 3 28→87. sideJ is
  invariant along the hull's own heading (the cross term vanishes), so the read
  is a valid predictor of the no-correction trajectory — but at 20–55 m the
  along·sin(skew) term dominates and the read is state-dependent: steer moves
  heading, heading flips the read, the aim whipsaws between the plain target
  and the 2× point. It fixed gates 2/6/8 outright (14→0) and spent it all on
  the bulge, where curvature makes the whipsaw fatal. The in-circle skew class
  it targeted is 1/70; the whipsaw cost 51.
- **V2 — ease trigger += radial-wide, uncolored (W=2):** Σ89, gap 19.6. The
  wide half cannot tell TUNDRA's designed wide line (3.6 m outside the buoy at
  red gates) from drift: it floors the wide-line rivals to 0.3 gas, the field
  bunches, contacts make new misses (g8 red 5→18, TUNDRA 16→30).
- **V2b — ease trigger += radial-wide, yellow-only:** Σ109, gap 16.8 — worse.
  At yellow gates the bulge is canon-blocked anyway (hulls there are
  trick-armed/airborne; the ease is grounded + un-armed only), and slowing any
  hull re-rolls the whole field's rhythm through N-body coupling (red g2 5→22
  via the pack; TUNDRA 16→40).
- **V3 — staging trigger += radial-wide, converge at 1× upstream (W=4):**
  Σ95, gap 12.9. The 19 wide-correct skips are real — but converging them to
  the upstream point changes the approach angle (intercept ≠ chord-ride) and
  the hulls arrive skewed (g2 red 5→15, MAKO 14→28).

Why the baseline holds: the field is a chaotic N-body system and every read
widening pays new misses somewhere else in the pack — throttle-side (crawl →
bunch → contact) or steer-side (aim move → approach-angle whipsaw). All five
cuts also opened the field (gap 11.4 → 12.9–25.2 s): the crawl signature. Σ70
is a sharp local optimum, not a plateau to walk off. The cuts agree on one
structural fact: at the bulge the hulls arrive faster than the rudder can
settle them, and rung 8's air canon fences the only settling actuator (the
ease) off exactly where the disease lives.

Honest residue — the next rung's targets, measured not assumed:

- **KAI 40/70** is the harness metric, not player-facing line quality: the
  head runs the plain line by design (autoPad — "the win pins prove the
  course, not the law"). A rival law cannot fix it and must not try.
- **The 19 wide-correct skips** (would have read CLEAN if judged): V3 measured
  the upstream-convergence fix as a loss. The open question is an actuator
  that converges without moving the approach angle — a drift-derivative read
  (wide AND widening) is untested.
- **Gate 3's 28** (6 of them skips): staging squares the approach, the ease is
  canon-blocked at launch, the heading×position read whipsaws at curvature. No
  measured lever reaches the bulge inside the current canon.

No game code changed: `sim.js` is byte-identical to the rung-15 ship; the
suite holds 435/435. The deliverable is the probes (probe16 anatomy, probe17
variant protocol) and this record — the next lever measures the same way.

## Rung 17 — the drift-derivative convergence: wide AND widening gets a law (#6168)

Rung 16 left one untested lever in its residue: an actuator that converges the
19 wide-correct skips without moving the approach angle (V3's disease was
intercept ≠ chord-ride). Rung 17 reads the DERIVATIVE instead of the position:
the hull's own velocity projected on the gate's lateral axis. Wide AND
WIDENING is the disease; wide-and-stable is the designed line; wide-and-
converging is a hull already fixing itself.

The law (`rivalPad`, after the ease block; grounded + un-armed — rung 8's air
canon fences it, same fence timing as the ease; zero rng draws, the lockstep
stream never moves here):

- gate: `!airborne && trickArmed === 0 && dGate < DRIFT_R && sqCorrect > DRIFT_W`
- `widen = speed · drSign · (sin h · lat.x + cos h · lat.z)` — the hull's own
  velocity on the correct-side axis (drSign = +1 red / −1 yellow)
- `widen > 0` ⇒ `steer −= drSign · min(DRIFT_B, DRIFT_K · widen)` — one-sided
  ON PURPOSE: the bias releases the moment the widening stops, so the hull
  converges back to its plain line instead of being slung to a new approach
  angle (V3), and the designed wide line (rate ≈ 0) sleeps (V2).

The shapes measured (probe17 protocol — Σ / P1 / head finT / field gap;
baseline **70 / 24/24 / 79.5 / 11.4 s**):

- **W=5 R=55:** Σ72 — the trigger sits inside the staging ride: TUNDRA's
  staging point is 7.2 m lateral and the ride crosses 5 m while widening, so
  the law fights the staging law.
- **W=7.5:** Σ70 tie — fixes the g2/g4 skips (−3) but pays a MAKO g7 hairline
  (+3) through N-body phase coupling: at 7.5 m storm drift touches the
  designed line. Red-only ≡ color-agnostic byte-identical — the bias never
  fires on yellow in the measured field.
- **K=0.2 / B=0.25:** Σ71 — the softer bias converges too slowly to pay.
- **R=20 (late fire):** Σ77 — close-range pushes breed g8 +8; the widening
  read needs runway.
- **W=9 R=55 K=0.35 B=0.4: Σ69 — P1 24/24, head finT 79.5 held, gap 11.2 —
  BETTER than the baseline's 11.4.** The sweep confirms the peak: W=8 Σ71,
  W=10 Σ70.
- New anatomy: byGate {2:5, 3:28, 4:7, 5:6, 6:4, 7:12, 8:5, 9:2} (g4 9→7,
  g7 11→12), byName {KAI:40, MAKO:15, TUNDRA:14} — TUNDRA 16→14, the worst
  drifters fixed.

Why W=9 wins: it fires only on extreme drift. The skip rows pass at 12+ m
lateral — and the skip-tick snapshot hides the true passage width, because the
progress rule (`progress > targetArc + SKIP_MARGIN`) skips hulls that
converged downstream too late. W=9 sits above the designed line's storm-scale
excursions and below TUNDRA's staging ride (7.2 m never reaches the trigger:
structurally collision-free).

The structural insight for the record: wide-skips and hairline wrong-side
reads are OPPOSING failure classes balanced at Σ70. The designed wide line
(2.3/3.6 m) is read-safety margin — converging one eats the other. Rung 16's
five cuts all tried to converge wide lines wholesale and paid new misses
somewhere else in the pack. W=9 walks the balance instead: it fixes the worst
drifters and halves the coupling damage (g7 +1 vs W=7.5's +3).

Honest residue — the next rung's targets, measured not assumed:

- **KAI 40/69** stays the harness metric: the head runs the plain line by
  design (autoPad) and a rival law must not try to fix it. finT 79.5 held —
  the head is untouched, as the contract requires.
- **Gate 3's 28** stand, 22 of them KAI's. The bulge lever rung 16 named
  (heading×position read) still whipsaws at curvature; no measured lever
  reaches it inside the current canon.
- **Σ69 is the new baseline.** The next rung measures the same way: probe16
  anatomy against 69, probe17 variant protocol, the head's finT must hold.

The suite holds 446/446 — 11 new pins: the constants, a bit-exact fire with
ceiling and proportional-region asserts, five silent twins (converging, inside
DRIFT_W, beyond DRIFT_R, airborne, trick-armed) and the zero-rng proof. Six
mutants own every term of the gate (driftoff / driftinv / driftside /
driftrange / driftw / driftb) — all six caught.

## Rung 18 — gust compensation: the slide is real, and unreachable in the canon (#6168)

probe18 (the anatomy probe, shipped with this record) decomposed the rung-17
residue: the 29 rival misses are ONE disease — lateral displacement at
judgment — with three faces: A-wide-correct 16 (entry −10..−15 wrong-side,
overshoot to +0.7..+12.5, never close the 9 m circle), B-hairline-wrong 9
(entry +7..+12 correct-wide, pushed across to −0.1..−4.1), C-wide-wrong 4
(crossing never finishes). Storm carries 23/29. The root cause measured out:
the squall's POSITIONAL slide (RAIN_PUSH · rain · windGust, ≤ 1.55 m/s,
integrated straight onto x/z) walks hulls off the line, and `widen` reads
HEADING velocity only — every law is blind to it. #3191's "counter-steering
pays" was never learned by the AI. Rung 18 set out to teach it. Six shapes
were measured through the probe17 protocol (baseline **69 / 24/24 / 79.5 /
11.2**); all six lost:

| shape | Σ | P1 | finT | gap | KAI | rivals |
|---|---|---|---|---|---|---|
| steer bias K=0.25, ungated | 103 | 24/24 | 79.5 | 12.6 | 45 | 58 |
| steer bias K=0.25, dGate<55 window | 103 | — | — | — | — | — (bit-identical) |
| steer bias K=0.12 (cancellation pt) | 95 | 24/24 | 79.6 | 12.4 | 45 | 50 |
| current triangle X=1 T=3, grounded | 79 | 24/24 | 79.7 | 11.5 | 44 | 35 |
| current triangle X=1 T=1.5, grounded | 77 | 24/24 | 79.7 | 12.5 | 45 | 32 |
| current triangle, air-inclusive | 77 | **23/24** | 79.9 | 12.0 | 48 | 29 |

The shapes, and what each one measured out:

- **The steer bias** (two-sided `steer −= K·slideLat`, the slide's lateral
  component read pure) fights the P-controller's equilibrium: a persistent
  bias β settles the hull at a heading offset 0.55·β from the aim bearing,
  over-crabbing the slide by speed·0.55·K — at K=0.25 and 15 m/s the hull
  drifts at the slide rate the WRONG way. Exact cancellation wants
  K = 1/(0.55·speed) ≈ 0.12; measured Σ95 anyway — the equilibrium algebra
  misses the transients, and probe18 on the K=0.12 variant shows A-class
  DOUBLING (16→33): the bias does not fix wide-correct skips, it breeds
  more of them.
- **The DRIFT_R window is not a window.** The course is a 74×46 ellipse with
  10 gates — gate spacing ≈ 38 m — so `dGate < 55` covers nearly the whole
  leg. The windowed and ungated bias runs are bit-identical; there is no
  "near the gate" to fence to at that radius.
- **The current triangle** (aim shifted up-current by slideLat·tApp — the
  navigation law: transient, self-limiting, the plain bearing control does
  the rest) is the best shape of the family (Σ77–79) and still loses. With
  T=3 the horizon clamps for most of the leg (38 m at 13 m/s ≈ 3 s), making
  the shift quasi-persistent — the same disease as the bias; T=1.5 restores
  the transient and buys nothing (Σ77).
- **The disease rows are airborne-heavy.** probe18's B rows carry airFrac
  0.3–0.66: a third to two-thirds of the approach is airborne, where the air
  canon fences every steer law but the slide keeps walking (authority ×0.35,
  position integration unfenced). The grounded fence cannot reach the
  disease's own majority — and the air-inclusive fence breaks the head
  contract: P1 23/24, KAI +8 through in-flight bump coupling. Disqualified
  on its face.
- **The N-body re-roll dominates every grounded cut.** All of them pay KAI
  +4..+5 (the head is untouched by law; rivals steering differently move the
  bump contacts under it) and make the RIVALS worse (29 → 32–35): the
  compensation does not fix the slide disease, it re-rolls the pack's
  balance. Gate 3 resists every variant (+5..+8) — consistent with rung 17's
  "no measured lever": any smoothing pass trades KAI's anchoring slides for
  the safe missed hits.

The verdict for the record: **the slide disease is real — B-class hulls are
walked across the line with widen ≤ 0, exactly as probe18 read — and it is
unreachable inside the canon.** The grounded fence excludes the airborne
majority of the disease; the air-inclusive fence costs the head's win pins;
and the pack is coupled enough that no universal rival-path correction pays.
The gust-compensation family is SPENT — do not re-litigate it without a new
mechanism (an airborne-capable law the canon does not have, or a physics
change to the slide itself, which is #3191's gameplay and not the AI's to
reclaim).

Honest residue — the next rung's targets, measured not assumed:

- **Σ69 stands as the baseline.** byGate {2:5, 3:28, 4:7, 5:6, 6:4, 7:12,
  8:5, 9:2}; byName {KAI:40, MAKO:15, TUNDRA:14}.
- The lateral-displacement family is spent. What is left of the rival
  residue: A-class 16 (turn-limited overshoot — the same class as the 6
  sunny rival misses, which the slide law never claimed) and C-class 4
  (crossings that never finish). Gate 3's 28 are 22 KAI's — head, untouchable.
- The protocol is the deliverable, as in rung 16: probe16 anatomy against 69,
  probe17 variant protocol, the head's finT must hold and P1 must stay 24/24.
  The slide is not the next target; the next rung needs a fresh measured one.

## Rung 19 — the overshoot's anatomy: late crossings, wide turns (#6168)

The fresh measured target rung 18 asked for: the A-class 16 (turn-limited
overshoot) and the C-class 4 (crossings that never finish) — 20 rows of the
69-miss baseline. `scripts/probe19.mjs` runs them: 12 seeds × 2 bays, a
300-tick window per rival, judgment state read from the window's LAST entry
(the trap: a probe reading state after `step()` sees `targetArc` already
advanced by `syncTarget`, so `po` reads ≈ −spacing ≈ −38 and every row looks
like a fresh approach — rung 18's probe18 hit the same wall and the fix is
the same).

**One disease, measured from the far side: the crossing is late, so the
recovery turn is turn-limited.** Every one of the 20 rows fires the PROGRESS
skip rule (`along > 14 || progress > targetArc + 14`): at judgment `po` sits
at +13.5..+14.0 — 0.2 m of margin against the 14 m cap — and `along` spans
10.7..14.1, with only 3 rows firing the `along` arm. All 20 complete their
crossings UPSTREAM (`along` −14..−23 at the moment of judgment): the runway
existed; the hull simply crossed too late to be judged. Then the physics
takes over: the hull overshoots wide to +8.5..+13.6 m correct-side, and the
full-lock turn radius `(v+3.2)/TURN_K` ≈ 12–15 m at the 11–14 m/s crossing
speeds exceeds the remaining runway — the hull cannot bring the nose around
before the gate circle closes behind it. 7 of 20 rows pass within minD
9.0–9.9 m with sqCor 8.5–9.6: stalled just BELOW `DRIFT_W` = 9, in the dead
zone where no law fires (rung 17 spent the drift-derivative class; this gap
is below its floor by design). Airborne-heavy: airFrac 0.18–0.7, many
crossings mid-air — every steer law is air-fenced (rung 8 canon), and slide
keeps walking. The drift law fired on all 20 rows (active 14+4, meanWiden
0.8–5.0); staging + ease read every row. Split: A-class 16 (MAKO 8 / TUNDRA
8; storm 13; laps L1:4 L2:5 L3:7), C-class 4 (MAKO 2 / TUNDRA 2; storm 3;
laps L2:2 L3:2).

**The chosen cure: turn-radius ease.** The disease is a geometry problem —
the turn radius is too big for the runway — so the cure shrinks the radius,
not the aim: extend the rung-14 ease law's throttle read to wide-correct
hulls. Gate shape: `sqCorrect > ~4`, `dGate < SQ_EASE_R` = 35, `speed >
SQ_EASE_V` = 10, grounded, un-armed → throttle floor. At 13 m/s the radius
is ≈ 14 m; floored to 10 m/s it is ≈ 11 m, and the post-crossing overshoot
converges inside the runway instead of stalling at minD 9–10. The
`sqCorrect > 4` fence keeps the design-line hulls (MAKO 2.3 m, TUNDRA 3.6 m
off the buoys) untouched — their whole margin is 0.4–1.7 m, and the sweep
decides whether 4 is the right floor. This is not a spent family: gust
compensation (rung 18) and drift-derivative shapes (rung 17, W=5/7.5/8/9/10
all swept) are different mechanisms; the read-move (rung 16) is law, and
this bends speed, not reading.

**The verdict: the ease family is SPENT — two shapes measured, both losses.**
Through the probe17 protocol (24 races; baseline Σ69 / P1 24/24 / finT 79.5 /
gap 11.2):

| shape | Σ | P1 | finT | gap | byGate | byName |
|---|---|---|---|---|---|---|
| `SQ_TURN_W = 4`, floor 0.3, window 35 | **75** | 24/24 | 79.5 | 21.3 | {2:5, 3:30, 4:14, 5:7, 6:3, 7:11, 8:3, 9:2} | {TUNDRA:20, KAI:42, MAKO:13} |
| `SQ_TURN_W = 8`, same floor/window | **93** | 24/24 | 79.5 | 13.6 | sunny 7→26; {2:14, 3:28, 4:13, 5:6, 6:4, 7:11, 8:15, 9:2} | {MAKO:35, KAI:42, TUNDRA:16} |

W=4: the read wakes on EVERY wide-correct hull inside 35 m — including the
4–8 m band of hulls that are converging fine mid-leg. Decelerating them
re-rolls the approach geometry (gate 4 doubles, 7→14) and the N-body cascade
pays KAI +2 through bump coupling — the head bleeds even though autoPad never
reads the law. W=8 was meant to narrow the read to true overshoot; instead it
re-rolled the CALM-water cascade (sunny misses 7→26, MAKO 15→35), where the
overshoot rows barely live. The mechanism is rung 18's disease wearing a new
coat: a throttle floor changes the approach geometry of every hull it reads,
and the reroll dominates the cure — the 7 stall rows below DRIFT_W are real,
but the only canon-reachable cure (speed) costs more field than it saves.

Honest residue after rung 19 — measured, not assumed:

- **Σ69 stands.** The A-class 16 and C-class 4 are still the residue; their
  anatomy is now known (late crossing → turn-limited recovery → stall below
  DRIFT_W), and the speed cure is spent. What is left is either a law that
  reaches the AIRBORNE crossings (the air canon forbids it — rung 8) or a
  physics change to the crossing itself, which is the game's, not the AI's.
- The dead zone below DRIFT_W (sqCor 4–9, converging-or-stalling) is a
  measured gap, not a blind spot with a trigger: W=4 proves a read there
  re-rolls the field. Do not re-open it without a mechanism that reads
  post-crossing state only (the overshoot happens AFTER judgment — every law
  in rivalPad reads the NEXT gate, and the recovery turn is aimed at it).
- KAI's 40 remain untouchable by design; gate 3's 28 are 22 KAI's.
- The protocol is the deliverable again: probe19 anatomy + probe17 variant
  protocol, sim.js byte-identical to the rung-17/18 ship, Σ69 reproduced
  bit-exact after revert.

## Rung 20 — the carry-off keeps its own promise: up, not down (#6168)

The fresh measured target: `LAUNCH_VY` (−1.90) / `LAUNCH_VY_STORM` (−2.35)
are the only launch constants with **inferred** provenance — the storm comment
("a hair higher threshold keeps lines rideable") was never measured off the
sim. `scripts/probe20.mjs` answers the two questions a player would ask: do
the bigger storm seas actually launch the hull MORE than sunny (yes — 2.26×
launches per race per craft on the baseline), and what does the launch LOOK
like when it fires?

**The disease, measured (probe20, 12 seeds × 2 bays): the carry-off formula
breaks its own comment.** The law fires on a grounded fast hull over a
falling face (`surfVy < thr && speed > 7.5`) and sets
`c.vy = surfVy*0.85 + speed*0.18` — annotated "carry off the crest: up, not
down". On storm, 70.5% of those launches throw the hull **DOWN** (carry-off
vy mean −0.61, min −4.79 u/s): real air (≥0.3 s) is 5.6% of launches,
flip-capable air (≥0.517 s) is 0.0%. The marquee weather's "airborne launch
off a kicker" is a skip-and-slam — the hull is driven INTO the water it just
left. Sunny is milder (42.8% down, real air 30.6%) but the same law. The
threshold (−2.35) is not the disease — the bigger sea dominates it; the
CARRY-OFF sum is: on a steep falling face (storm surfVy to −6.7) the
`0.85×surfVy` term swamps the `0.18×speed` crest-kick at every rideable
speed, so the deepest kickers produce the worst launches.

**The sweep: three shapes, two rejected on measured losses.**

| shape | storm down% | storm real-air | ratio | verdict |
|---|---|---|---|---|
| baseline (raw sum) | 70.5% | 5.6% | 2.26 | the disease |
| **floor 0** — `max(0, sum)` | **0%** | **13.9%** | **1.63** | **SHIPPED** |
| floor 0.5 — `max(0.5, sum)` | 0% | 25.0% | ~1.9 | LOSES the storm win-pin |
| suppress (launch only if carry > 0) | 0% | 47.2% | 1.23 | 5.28 s blowout loss, storm#424242 |

Floor 0.5 doubles real-air again — and the win-pins say no: the extra
air-fenced steering (×0.35 authority while airborne, rung-8 canon) makes the
plain head miss gates and **loses storm seeds 1 and 42** (rank 2 on both;
diag: hero air 14.0→24.3 s, misses 3→4 on #42) while the sea-reading rivals
are untouched. The storm is rideable AT the floor-0 air budget, not above
it. Suppression is worse: slam-launches are the storm's escape hatch from
rough-water grind — grounded hulls scrub slower — so banning downward
launches grounds the field and it grinds (5.28 s blowout on the probe hero,
ratio down to 1.23). The floor keeps every launch alive and turns each one
upward-or-level.

**The chosen cure: floor at exactly 0** — the boundary the code's own
comment already promised, so there is no new constant to infer (provenance:
faithfulness repair, not tuning). Measured (probe20, 12 seeds × 2 bays):
down-throws 70.5%→0% storm, 42.8%→0% sunny; real-air 5.6%→13.9% storm,
30.6%→47.2% sunny; the launch census re-rolls with landing timing (sunny
59.0→63.8, storm 133.6→103.9 per race per craft) but the ratio holds at
1.63 — storm still launches more — and no race goes launch-zero. Max
airtime is unchanged or better (sunny 0.58 s, storm 0.42→0.44 s).

Honest residue after rung 20 — measured, not assumed:

- **Flip-capable air DILUTES in sunny** on the 12-seed probe (25.0%→13.9%):
  the floor replaces deep slams with level hops, and the ≥0.517 s band sits
  just under the 0.58 s max airtime, so the fraction is seed-sensitive. On
  the 6-seed pin protocol it is flat (19.1%→18.1% sunny) and storm IMPROVES
  (11.0%→14.8%). Flips stay reachable; the share thins as the census moves.
  Do not "fix" the dilution by re-opening downward carry — that is the
  disease.
- **Storm flip-capable air is still 0.0%** on the 12-seed probe (max air
  0.44 s < 0.517 s needed): the storm's air budget is real-air hops, not
  flip air. A storm flip law would need the air budget itself (a different
  rung's target — the launch threshold family), not the carry-off. **Rung 21
  took the family and the gap is structural**: max launch vy 1.40 vs the
  2.53 m/s flat-water flip floor (VY_FLIP = FLIP_T·G/2) — even the shallowest
  launchable face at max grounded speed (~18) only carries vy ≈ 1.62. Only
  the carry-off coefficients (rung 20's pinned law) could close it — a
  different rung.
- The 7.5 speed gate still blocks ~40% of kicker opportunities in both bays
  (measured census): a slow hull over a falling face gets no launch. That is
  a designed gate, untouched here — **proven benign by rung 21**: speed ≤
  7.5 over surfVy < −1.90 floors the carry-off at 0 anyway, so the gate
  blocks level skips, never real air (0 of 4379 blocked opportunities
  carried a real-air counterfactual; 0 of 5246 re-measured post-cure).
- **Pins**: five rung-20 pins in `tidalcheck` run the probe's own loop on 6
  seeds × 2 bays (win-pin seeds 7/42/99/1234 + disease seeds 6168/424242),
  brackets measured on that protocol (baseline down 46.9%/67.9%, storm
  real-air 19.5%, ratio 2.17; cure 0%/0%, 27.6%, 1.81): no launch throws
  down (exact, both bays), storm real-air ≥ 20%, storm/sunny ratio ≥ 1.5,
  launches ≥ 40/race/craft with no zero-launch races, and the carry-off is
  the hand-copy law. Mutant `--mutate=carrydown` (floor removed → the raw
  sum returns) proves the pins red. 457/457 green with the cure; the
  win-pins are the bracket that rejects floor 0.5.

## Rung 21 — the launch-threshold family: one kicker law, the storm hair retired (#6168)

The fresh measured target after rung 20: `LAUNCH_VY_STORM` (−2.35) was the
last launch constant with **inferred** provenance — "a hair higher threshold
keeps lines rideable", never measured off the sim. And it predated the floor:
when the raw carry-off sum could throw the hull DOWN, the bigger storm sea
meant more down-throws, so the hair suppressed them to keep lines rideable.
With the floor in place, `scripts/probe21.mjs` asks whether the hair still
earns its keep — and what the 7.5 speed gate actually blocks.

**The disease, measured (probe21, 12 seeds × 2 bays, baseline): the hair only
steals air now.** The band between the two thresholds, `surfVy ∈ [−2.35,
−1.90)`, held 1758 grounded-fast-hull episodes; the storm hair stole 562 of
them (the face reversed inside the band, no launch). 70.3% of the stolen
carried a real-air counterfactual (mean vy 0.58, max 1.45) — launches the
sunny law would have flown and the storm hair grounded. Post-cure the band
still sees episodes (the sea makes them) but only 223 of 1504 reverse
naturally — the hair was the suppressor.

**The 7.5 gate stays — proven, not just measured.** Structurally benign:
`surfVy < −1.90 && speed ≤ 7.5` ⇒ `max(0, surfVy*0.85 + speed*0.18) ≤ 0`, so
the gate can only block launches that would floor at zero anyway. Census: 0
of 4379 blocked opportunities carried a real-air counterfactual (0 of 5246
re-measured post-cure). It blocks level skips, never real air — the "~40%
blocked" residue retires with the proof.

**The cure: delete the hair — one `LAUNCH_VY = −1.90` for both bays.** No new
constant to infer; the provenance is faithfulness repair (the rung-20
principle): the law the comment always promised, for both weathers.

**The sweep (probe22, win-pin protocol — 6 seeds × 2 bays):**

| | sunny wins | storm wins | storm launches/race/craft | storm real-air | ratio |
|---|---|---|---|---|---|
| baseline (hair) | 6/6 | 5/6 — loss 424242 | 114.4 | 27.6% (568) | 1.81 |
| **cure (one law)** | **6/6** | **6/6** | **166.2 (+45%)** | **24.7% (740)** | **2.63** |

The cure is a net win: the hero's storm loss 424242 is cured (probe22b — an
8.45 s win; the stolen launches buy the crest), and the storm still launches
more than sunny, now by 2.63×. On the 12-seed anatomy protocol the cure holds:
hero 11/12, ratio 2.41, launches 153.6, real-air 25.5%.

**Honest costs, measured:** the real-air FRACTION dilutes 27.6% → 24.7% — the
cure returns the hair's 562 stolen episodes as launches, some of them marginal
hops — but ABSOLUTE real-air launches rise 568 → 740 (+172), and the ≥20% pin
holds with margin. The 12-seed loss moves 424242 → 2026: a close rank-2,
1.45 s margin, on a non-pin seed. Win-pins stay the sweep-level criterion
(rung-20 convention), not a hard tidalcheck pin — the cure must not lose more
seeds than the baseline: pin protocol 5/6 → 6/6, 12-seed lateral (the loss
just moves).

- **Pins**: two rung-21 pins in `tidalcheck` — the launch law is the hand-copy
  one-liner (`surfVy < LAUNCH_VY && c.speed > 7.5 && !c.finished` present,
  `LAUNCH_VY_STORM` absent), and the hair's air comes home (storm launches
  ≥ 140 per race per craft on the win-pin protocol; hair 114.4, cure 166.2 —
  the floor separates them with margin). Mutant `--mutate=hairback` (storm
  ternary restored, literal −2.35) proves both red. 459/459 green with the
  cure; the five rung-20 pins hold untouched.
- **The storm flip gap is structural — honest residue.** The flip gap rung 20
  flagged (max air 0.44 s < 0.517 s) is not the threshold's fault: the storm
  air budget tops out at max launch vy 1.40 vs the 2.53 m/s flat-water flip
  floor (VY_FLIP = FLIP_T·G/2, FLIP_T = FLIP_BAND/FLIP_RATE) — gap 1.13 m/s.
  Even the shallowest launchable face (surfVy just under −1.90) at max
  grounded speed (~18) only carries vy ≈ 1.62, still under the floor. Only
  the carry-off coefficients (rung 20's pinned law) could close it — a
  different rung's target. The threshold family is done: one law, both bays,
  measured provenance.

## Rung 22 — the crest-kick bonus: the storm sends flip (#6168)

Rung 21's honest residue, cured. The storm air budget topped out at max
launch vy 1.40 against the 2.53 m/s flat-water flip floor (VY_FLIP =
FLIP_T·G/2, FLIP_T = 0.517 s) — gap 1.13 m/s — so a landed storm flip was
structurally unreachable: max air 0.44 s < the flip band. Rung 21 named the
only lever (the carry-off coefficients, rung 20's pinned law); this rung
measures it and pulls it.

**The window, measured (probe23, storm strong tail): empty at baseline, and
the wrong cure fills it.** The strong tail (speed above the storm knee) was
flat-water non-flip air — baseline flip potential 0. The A-family (a uniform
bump on the carry-off sum) is rejected in the window: it inflates storm
strong-tail real-air to 100% — air everywhere, no law. The C-family keeps the
rung-20 floor BYTE-IDENTICAL (its hand-copy pin survives untouched) and rides
an additive bonus above a speed knee: `+ max(0, speed − K) · B`. The knee
sits inside the storm speed census (p75 14.65); K=14 and above inflate
nothing — the bonus never reaches the band.

**The sweep is the verdict (probe24, live sims): one point holds every pin.**
K=12 B=0.4: 207 flip-potential launches — and LOSES the storm win-pin #6168
(hero 5/6) with launches at 137.5, under the ≥140 floor; it repeats the
rung-20 floor-0.5 disease. K=13 B=0.5: wins hold, launches 135.3 < floor —
rejected. **K=13 B=0.4, no cap: shipped.** No cap constant to infer — the
speed governor caps the bonus near 2.4 u/s. The law:
`c.vy = max(0, surfVy·0.85 + speed·0.18) + max(0, speed − 13) · 0.4`.

**What it buys (probe24, both protocols).** Storm flip-band share 13.4% →
15.4% on the 6-seed pin protocol, 14.9% → 17.4% on the 12-seed anatomy; max
launch vy 1.40 → 2.96 (over the 2.53 floor — the gap is closed, not
narrowed); max air 1.38 → 1.45 s; real-air 25.5% → 28.5%; down-throws still
0% (the floor is untouched); storm/sunny launch ratio 2.63 → 2.33 (pin
protocol, floor 1.5) — the storm still launches more. The anatomy loss #2026
is REPAIRED (11/12 → 12/12). Sunny keeps its wins where they matter:
flip-air 18.2% → 20.7%, launches flat 63.8 → 63.0, hero 12/12.

**Pins and mutant.** Rung 22: the flip-band share floor ≥16% on the 12-seed
anatomy protocol (baseline 14.9%, cure 17.4% — the floor separates them) +
the hand-copy of the full law. Mutant `kickoff` (the bonus stripped — the law
reverts to rung 21) goes red on both: flip-air falls to exactly the baseline
14.9%. `carrydown` still caught (sunny min −1.56, storm min −3.47),
`hairback` unchanged. 461/461 green.

**Honest residue.** Landed storm flips are still rare (0.08 → 0.17 per race,
anatomy protocol) — the band is open, but the rival trick-arming (0.4%/tick)
is the bottleneck now: #6570 territory, untouched. Storm launches 166.2 →
147.6 on the pin protocol — the ≥140 margin is 7.6, thinner than rung 21's
26; a future launch-timing rung should re-check it. The knee K=13 is a census
anchor (storm grounded-speed p75 14.65): if the speed census moves, re-anchor.

## Rung 23 — the handstand's window fits the air (#6168)

The hardest commit could not be paid. The handstand banks `HAND_PAY` per
`HAND_STEP` of inverted hold to `HAND_CAP`, and a fully-charged handstand
(3/3) banks the same 0.34 sprint charge the flip pays (#3281 bullet 4) —
but the commitment cost was `HAND_VERT/HAND_RATE + HAND_CAP × HAND_STEP` =
0.164 + 3 × 0.5 = **1.664 s of committed air**, and the game's own air
ceiling is **1.45 s** (storm anatomy max, rung 22's census). probe26
(6-seed pin + 12-seed anatomy × both bays): **zero airs in either protocol
could ever fly the window** — the census's single inverted air was 0.73 s
(one pay). `discHoldCommit` released the rival's brake once the chunk was
unreachable, so the CPU correctly banked at most 2/3 and never the charge:
the 0.34 only ever fired on the forced test (§6e). The **law** was the
wall — not the arming (#6570 stays untouched; arming starves landed tricks
for everyone, which is that issue's ladder).

**The cure is one measured constant:** `HAND_STEP` 0.5 → **0.4** — the
largest 0.1-granularity step whose window (0.164 + 1.2 = **1.364 s**) fits
inside the census ceiling with ≥3 ticks of margin: (1.45 − 0.164 − 0.05)
/ 3 = 0.412. The storm anatomy census flies the window **2×** (pin protocol
1×) — 0.04% of storm airs: the hardest commit stays the hardest, and is
now *reachable* on the biggest sends. Sunny (ceiling 1.17 s) stays
full-charge-less by design — the hardest commit rides the storm sea. The
sweep (probe24 protocol) kept every pin: storm launches 147.6 → **144.4**
(floor 140 — the margin thinned to **4.4**, flagged for the next launch
rung), flip-air 15.4 → **15.7%** pin / 17.4 → **17.6%** anatomy, real-air
26.6/28.7%, down-throws **0%**, hero **6/6 + 12/12** both protocols, ratio
2.14/2.05.

Pinned: the rung-23 census bracket (≥1 storm anatomy air ≥ the 1.364 s
window — baseline 0) + the hand-copy match; the rung-8 `discHoldCommit`
mirror rides the measured constant (`HS` 0.4). Mutant `handstep50` (the
window returns beyond the ceiling) proven red on both the mirror and the
hand-copy pins. tidalcheck **463/463**.

Honest residue: landed CPU handstands stay rare — arming (#6570) puts the
commit on skims, so the cured window is the *player's* prize for now (the
census airs prove the law honest, not the CPU's tricks). The launch-count
margin (4.4) is the thinnest pin on the board — the next launch rung
re-measures it first (probe26's sampler is the tool; the launch-timing
hypothesis itself is dead — probe25).

## Rung 24 — the launch margin heals: carry-off rides the 0.20 law (#6168)

The sampler rung-23 flagged for ships: `probe-tidal-launch-timing.mjs`
(the measurement record is its own docstring). One candidate measured live:
the carry-off coefficient at the launch law — `surfVy * 0.85 + speed * 0.18`
→ `speed * 0.20`. The 6-seed storm protocol census went **144.4 (+4.4 over
the 140 floor) → 153.3 (+13.3)**; every per-seed launch went up except 1234
(157→133 — rivals gained more there than the hero).

The sweep record (8 candidates, node exact-string edit→verify→measure→
restore driver over the sampler): rejected LAUNCH_VY −1.85/−1.80 (hero loses
win pins), K = 12.6 (anatomy hero win), B = 0.35/0.45 (storm under floor),
gate 7.0 (junk skips); the plateau runs 0.19 (hero A 4/6, B 9/12) and 0.22
(129.6 under floor) bracket 0.20 — the sweep's only all-pins point, same
knife-edge discipline as probe24's K = 13 / B = 0.4. The mechanism: 0.18 was
measured at HAND_STEP 0.5; the reachable full handstand charge at 0.4 makes
rival r2 hold brake longer (EXIT_BRAKE band) and bleed way on bailed exits —
seed 99 alone carried the margin loss (194 → 176).

The 0.20 win pins: all §7 win pins hold (sunny [1,7,42,99,1234] + storm
[1,7,42,99]); hero anatomy 12/12 + pin protocol 6/6 both bays; flip 17.6% →
18.3%; full-charge airs 2 → 3 (max air 1.38 s, still inside rung-23's 1.364 s
window); storm/sunny ratio 2.14 → 2.67; storm median launch vy 0.02 → 0.15.

**Pins and mutant.** Rung-24 pins: the census floor ≥148 on the 6-seed
protocol (bracket: the 0.18 law reads 144.4 red, the 0.20 law 153.3 green —
the floor sits under the measured cure because seed 99's share is the whole
risk) + the full carry-off line hand-copy pinned with the measurement record
as its comment. The rung-20/22 source-pin hand-copies carry 0.20 now; the
mutant table moved `carrydown`'s target to 0.20 and gained `carryold` — the
revert-mutant belt-and-suspenders this repo asked for (a reverted coefficient
fails the line hand-copy, not just the census). Mutant `carryold` proven red
on both rung-24 pins. tidalcheck **473/473**.

Honest gaps: the margin is still carried by one law constant at a knife-edge
point (0.19 and 0.22 both fail) — a future sea-law rung that moves exit
speeds re-measures this first, sampler in hand. Arming (#6570) untouched.

## Rung 25 — the sea law: the carry-off is a shortfall-capped deficit

**The disease (the sampler earned its keep).** Rung 24's healed margin was
still pinned by a count floor — and the launch-timing sampler
(`scripts/probe-tidal-launch-timing.mjs`, `npm run launchprobe`) showed the
count was a PROXY. 43.6% of storm launches were `vy === 0` level skips
(med airT 0.02 s — a skip that registers as a "launch"), and real airs per
race per craft were **constant across the entire launch-law family**
(37–41 for every candidate measured): the count could move 40% — hair-era
114.4 up to rung 24's 153.3 — without the air moving at all. The floors were
pinning junk, and the junk was the disease.

**The cure — one term.** When the raw carry-off sum floors at 0 (the hull
would skip), the hull now rises by the water's fall — **capped** so a
cliff-drop cannot launch the hull to orbit:

```js
c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20) + Math.max(0, c.speed - 13) * 0.4
     + Math.min(Math.max(0, -(surfVy * 0.85 + c.speed * 0.20)), Math.max(0, LAUNCH_VY - surfVy) * 1.00)
```

The cap is the rung-20 gate itself (`LAUNCH_VY − surfVy` — how far the water
is actually falling below the launch line): the deficit can never pay more
than the sea offered. No new constant to infer. Structurally, `vy === 0`
launches become impossible under any cap > 0 — the skip share is 0% by law,
which is exactly what the retargeted pins measure.

**The sweep (11 candidates, live-sweep discipline: edit → win-gate → sampler
→ restore, json in the rung record).** The PLAIN deficit bonus (no cap) is
census-fatal at every depth (153.3 → 97–130 launches; def75 also **loses the
storm win**). Shortfall-capped: cap25 loses hero wins (A 5/6, B 11/12);
cap50/75/100 hold **every** win (A 6/6, B 12/12 incl. seed 1) with skip 0% at
all three. **cap100 ships** — the best tail: flip-capable air 23/26%
pin/anatomy, full-charge airs 4/6, realAbs 39.3/37.4, launches 114.2, ratio
2.06 (cap50: flip 21/23%, full 3/4, 117.1 launches; cap75 between).

**The saturation record.** Measured and REJECTED across this chain: gate
family (LAUNCH_VY −1.85/−1.80, speed gate 7.0), coefficient family (0.19/
0.22), kick family (K 12.6/12.8, B 0.35/0.45), plain deficit (any depth),
cap25. The launch law is **saturated** — every family that touches the
kicker is measured; the next rungs measure the SEA, not the kicker.

**The pins, retargeted to the real disease.** The count floors are gone
because the count cannot see the cure:

- **rung 21** (was `storm launches ≥140`): now **≥30 real airs (≥0.3 s) per
  race per craft** on the 6-seed protocol — the air the rung was always for.
  Brackets: hair-era 6.4, pre-rung-20 ~9.3, cure 38.8 (margin +8.8).
- **rung 24** (was `storm launches ≥148`): now **level-skip share ≤0.10** —
  the disease rung 24 was really about. Brackets: 0.18 law 49.2%, 0.20 law
  43.6% (red); capped-deficit 0.0% (green).
- **rung 25**: the **full-line hand-copy** — the old pins were `includes()`
  substrings and could not see an appended term (a double-cap corruption
  shipped past them mid-sweep); the full line, comment included, is the law.
- The old substring pins stay (they pin their own terms); the sampler's
  FLOOR=140 constant became `REAL_FLOOR = 30` + `SKIP_CAP = 0.10` and its
  SWEEP CRITERIA lines now lead with real-air margin + skip share + realAbs.

**Mutants.** `carrycap` (new — the cap term stripped, the law reverts to
rung 24): red on the rung-25 full-line pin AND the rung-24 skip-share pin.
`carryold` (0.20 → 0.18): the deficit term keeps its 0.20, so the
statistical read moves less — the hand-copy pins carry it red (proven).
`carrydown`, `hairback`, `kickoff` unchanged. tidalcheck **474/474**.

Honest gaps: `medAir` is still 0.02 s — the census is bimodal (real airs +
short hops that now carry `vy > 0` but land in 1–2 ticks); a future rung may
want the hop share pinned too. The cap depth (1.00) is the sweep's best-tail
point, not a swept optimum — 0.75/0.50 hold every win and are recorded above
if a future sea rung needs the margin back. Arming (#6570) untouched.

## Rung 26 — the sea anatomy: chatter pays, and the tax is load-bearing

**The disease (the rung-25 handoff, realized).** The sea probe
(`scripts/probe-tidal-sea-anatomy.mjs`, `npm run seaprobe`) measured the
three readings the handoff named — hop share, chain anatomy, exit tax — plus
the band geometry, on both protocols × both bays. The storm census
(6-seed pin protocol) is **bimodal by mass, not by halves**: 60.8% of
launches are chatter (<0.1 s), and the mass is ONE point — **1-tick hops are
58.5% of ALL launches** (2–12 ticks sparse, ~4% combined; >15 ticks 35.7%;
sunny 58.9%). Chains convert the sea well — 28.4 chains/race/craft, 95.3%
holding ≥1 real send, only 24/512 chatter-only — but every hop in a chain
pays the exit law: **mean tax 0.9679 on chatter vs 0.9695 on sends, chains
compounding to 0.8975**. The human-visible harm is real: an uncommitted hull
pays toward the 0.80 floor on a 17 ms hop it cannot see — "the exit law
judges sends, not chatter." Band geometry for the record: the face offers
surfVy down to −6.35 m/s; chains realize at most 3.88 m/s of launch vy.

**The cure, swept and REJECTED (4 candidates, live-sweep discipline).**
`EXIT_HOP` — a touchdown whose whole air is under the threshold pays NO exit
tax (`exitQ = 1`, speed untouched): chatter is terrain, not a mistake. The
thresholds bracket the tick histogram (airT accumulates by `+= DT`; 0.04 =
≤2 ticks, 0.06 = ≤3, 0.1 = ≤5, 0.21 = ≤12):

| EXIT_HOP | exempts | launches (storm A) | hero A | hero B | real-air margin | verdict |
|---|---|---|---|---|---|---|
| — baseline | none | 114.2 | **6/6** | **12/12** | +9.3 | ships |
| 0.04 | ≤2 ticks (59.3%) | 100.7 | 5/6 | 11/12 | +6.6 THIN | dead |
| 0.06 | ≤3 ticks (59.7%) | 101.8 | 5/6 | 11/12 | +6.8 THIN | dead |
| 0.10 | ≤5 ticks (60.4%) | 102.4 | 5/6 | 11/12 | +7.3 THIN | dead |
| 0.21 | ≤12 ticks (62.7%) | 106.9 | 5/6 | 11/12 | +6.9 THIN | dead |

**All four die the same way**: seed 42 flips on BOTH protocols (the systematic
loss, not a flake) and the real-air margin thins under the alarm at every
depth. The near-identical deaths are the histogram's shape telling on the
family: the mass is one point (1-tick hops), so EVERY threshold that touches
it exempts ~59–63% of launches — there is no "small" exemption.

**The mechanism is field-level, not per-craft.** The hero pays the MOST
chatter tax (472 chatter landings × 0.399 m/s lost each over the 6 pin
races — mean 0.9642, the deepest per-landing loss of the three hulls), yet
removing the tax makes the hero LOSE time: seed 42 storm at depth 0.21, hero
89.33 → 90.22 s while the rivals run 92.98 → 87.40 and 103.50 → 96.53 s.
The launch census drops 6–12% and the whole sea economy re-shuffles around
the faster hulls (contact lines, gate approach, air-fenced steering). The
chatter tax is **load-bearing balance** — it is not waste sitting in the law,
it is one wall of the economy the win-pins ride. A cure that removes one wall
moves every wall.

**The saturation record.** The exemption family is **saturated**: any
threshold that touches the 1-tick mass loses the pinned race at the win
criterion. Do not re-sweep EXIT_HOP depths (or absorb gates on the same
mass) without a NEW measured disease. The remaining cure space for the
human-visible harm is NOT the tax: it is presentation (make the hop visible /
commit it — the air-event spam below is the same surface) or arming (#6570's
scope, AWAITING — do not ship before Jon answers).

**The pins.** The rung-26 pin hand-copies BOTH exit lines as a block — the
rung-25 full-line lesson applied to the pair: an exemption wrapper between
them, an exempted `exitQ`, or an appended term all break the match. No census
pin: the sim is deterministic per seed, so freezing the law freezes the hop
share — a share pin would be redundant with the hand-copy. The hop share and
the tax readout live in the probe (`npm run seaprobe`) as the regression
record any future sea rung re-measures against.

**Mutants.** `hopexempt` (new — the plausible cure shape: soft landings,
`absorb < 0.02`, exit clean): the mutation run reddens THREE pins — the
rung-26 block pin plus two pre-existing ones: `gas+brake settles at a crawl`
(the exempted soft handstand landings never crawl down under brake) and
`autoPad WINS storm (P1) too` (seed 42 flips — the same systematic loss the
live sweep found; the win pin has always lived in tidalcheck/CI, seeds
[1,7,42,99], not only in the advisory sampler). The record, corrected: an
earlier draft of this section claimed the old check was blind to the
exemption — the mutation proof overturned it. The exemption was never
mergeable; the CI win pin guarded it all along. The block pin's job is the
source-level guard that NAMES the law (an exemption wrapper between the two
exit lines, an exempted `exitQ`, or an appended term all break the match),
not the first witness. Clean run: tidalcheck **475/475**; the mutant run
reports `mutant caught`, exits 0, and mutateguard restores the tree.

Honest gaps: the human-visible harm (0.80 floor on an invisible hop) is
measured and real, but the tax is load-bearing — the cure space is
presentation or arming, not the law. The presentation side spams: ~70
launches/race each fire an `air` event (`sfx.air()` per launch, index.jsx),
and the AIR HUD reads `p.airborne` directly — a hop-aware presentation pass
is a future rung's seed (it is the same surface as "make the hop visible").
The band-geometry read (face offers −6.35 m/s, chains realize 3.88 m/s of
vy) is a SEA-side observation, not a kicker constant — the kicker family
stays saturated (rung 25). Arming (#6570) untouched. The hop-aware
presentation pass named above **CLOSED by rung 27** (below).

## Rung 27 — the sea announces landings, not takeoffs (#6168)

Rung 26 measured the chatter tax in the law; this rung fixes the PRESENTATION
the tax exposed: the sea talked nonstop. Every airborne segment — including
the ~70 launches/race that are 1–5-tick chop kicks — fired the same launch
whoosh (`sfx.air` on the `air` event), landed with the same full slam
(26+10 droplets, `skiJolt = 1`), and lit the AIR chip from the first tick of
air. A real send was indistinguishable from noise. Presentation-only rung:
**`sim.js` untouched** (law), tidalcheck stays 475/475 (the pins count `air`
EVENTS from the sim, which still fire — only the reaction changed).

### Measurement first (`npm run hopvizprobe` — probe-tidal-hopviz.mjs)

Storm bay, gas held, real sim segments bucketed by airtime:

- **`pop` is dead for this split.** The shortfall cap saturates the pop
  window: every airtime bucket's median pop was **1.000**. It cannot separate
  chatter from sends. (Rung 25's saturation record, re-confirmed.)
- **`vy` overlaps badly.** Chatter launches reach up to **3.28 m/s**; real
  sends launch as low as **0.003 m/s**. A `vy < 0.6` gate catches 83% of
  chatter but silences **12–26% of real sends** — worse than the status quo.
- **Airtime is cleanly bimodal at the sea's own scale.** Chatter segments
  median ~**3 ticks** (0.05 s); real sends median ~**11 s**. And airtime is
  only KNOWN at touchdown — where the segment is over and the water under it
  is settled. So hop-awareness lives at TOUCHDOWN, counted in ticks. No
  mid-air guesswork, no signal that has to be guessed while it is still true.

### The change (index.jsx only)

- `airTicks[c.id]` — per-hull airborne tick count, incremented in `simTick`'s
  spray forEach, read and zeroed in the landing block.
- `SEND_TICKS = round(0.1 / DT) = 6` — the census boundary. Chosen at 0.1 s:
  chatter medians ~3 ticks, and the shortest real sends clear 6 with room.
- **Launch whoosh retired**: `sfx.air` removed (definition + the `air`
  consumer in `drainEvents`). The sea no longer announces takeoffs.
- **Touchdown slaps**: a plain SEND landing gets `sfx.sendLand()` — a quiet
  descending slap (760→260 Hz + short noise), seat-only. Chatter landings are
  silent; trick landings keep their own voices (`lastLand` flip/handstand
  branches untouched).
- **Spray + jolt scale by the census**: chatter throws one small 9-particle
  sheet at `skiJolt 0.45`; a send keeps the full 26+10 slam at `skiJolt 1`.
- **AIR chip gate**: `HUD_TICKS = 3` — `draw()` gates the chip on
  `p.airborne && airTicks[mySeat()] >= HUD_TICKS`, so a 1–2-tick chop hop
  never flashes it.
- **Census counters** (DEV probe only, zeroed by both reset paths):
  `hopViz.{hopLandings, sendLandings}` per landing (all hulls) and
  `hopViz.{chipLit, chipSuppressed}` per HUD-gate transition (seat only) —
  the chip counters read the SAME `HUD_TICKS` constant the HUD gates on, so
  the proof can't drift from the presentation it claims to prove.

### Proof

- tidalcheck **475/475** (sim untouched); eslint + the three scoped lints +
  build green.
- `tidaldrive` new leg: storm bay, gas held, 120 s of world time
  fast-forwarded through `__tidalTest.step(60)` ×120, then
  `hopLandings > 0 && sendLandings > 0 && chipLit > 0 && chipSuppressed > 0`
  — > 0 gates over 120 s, never values pinned at seed-derived counts. The
  census is stable across seeds (11/3/7 all land 150+ of each class, chip
  counters fire both ways).
- **Proven it can fail**: `HUD_TICKS` hand-broken to 9999 → `chipLit` drops
  to 0 and `chipSuppressed` swells (155 at seed 11) → the leg goes red. Gate
  restored, green again.

Honest gaps: the census boundary (6 ticks) is chosen from this measurement,
not from a law — if the sea's chop scale ever changes, the boundary is one
constant. **#11174 re-measured (2026-12-25, `npm run censusticksprobe` —
probe-tidal-censusticks.mjs):** a second seed set — 8 seeds never used to
draw the line, both bays, 3,475 touchdown readings — re-reads the same
histogram: storm chatter 53.3% (median 1 tick) vs send 46.7% (median 38
ticks), the 4–9-tick boundary band 1.8% of landings (sunny 4.3%); the pin
set reproduces the original read (storm band 2.8%, send median 38). The
6-tick line sits in the valley on unseen seeds — "one measurement set" is
now two; re-anchor SEND_TICKS only if the sea's chop scale ever moves.
The AIR chip still reads my seat only (a CPU send over the bow is
silent by design). Arming (#6570) untouched.

## Rung 28 — hop visibility: the wake carries the cost (#6168)

Rung 26 measured that chatter pays the send tax in the law; rung 27 silenced
the noise. But the COST half of rung 26's gap was still invisible on the
water: the bow rooster (slice 6's reward tell, `q > 0.7 && speed > 5`) fires
on only 82–85% of chatter landings, and what it shows is the REWARD, not the
price — a bail and a clean chop-kick looked identical behind the hull. This
rung gives the tax a surface: a **settle knot** rides the stern ribbon,
pinching the next stitches narrower and dimming their foam by the law's own
retention. Presentation-only rung: **`sim.js` untouched** (law), tidalcheck
stays 475/475.

### Measurement first (`npm run hoptellprobe` — probe-tidal-hoptell.mjs)

Four bay×weather cells (A/B × sunny/storm), real sim segments bucketed by
rung 27's touchdown census:

- **Chatter is frequent**: 0.34–0.70 chatter landings per hull-second
  (sunny ~0.34–0.35, storm ~0.59–0.70). Any per-hop text or voice would
  rebuild the spam rung 27 removed — the tell has to be continuous, not
  event-driven.
- **Chatter arrives in dense bursts**: gap median **2 ticks**, **80–85%** of
  gaps ≤2 ticks, 88–95% ≤6. Sends are isolated (gap median 61–127). So the
  surface must read two ways: a *band* through a burst, a *notch* for one
  hop.
- **The tax is small per hop but real**: normalized loss (the law's own
  retention between `EXIT_MIN`..`EXIT_MAX`, renormalized to 0–1) median
  **0.14–0.19**, p90 **~0.33**, max **~0.62**. A clean chop-kick keeps ~96%
  of its way in; a bail keeps ~80%.
- **The ribbon is the only always-present surface**: measured **100%** of
  chatter landings have a live ribbon (`speed > 4` at stitch time), where
  the rooster covers 82–85% and never shows cost at all.

### The change (index.jsx only)

- `settleKnot[c.id]` — per-hull impulse, set exactly where the census
  classifies a **plain chatter** landing (rung 27's `!send` gate, in the
  plain branch). The impulse is the law's own retention renormalized:
  `retention = EXIT_MIN + q·(EXIT_MAX − EXIT_MIN)`,
  `knot = (1 − retention) / (1 − EXIT_MIN)` — `q = 1` (perfect exit) → 0,
  bail → 1. Computed through the law's constants, so if the law ever moves
  the tell follows. Sends never knot — they announce via slam + slap
  (rung 27). Trick landings keep their own vocabulary.
- **Spent at the stern stitch** (`speed > 4`, every 2 ticks): the next
  stitch gets width `× (1 − min(0.6, 3.0·kn))` and foam
  `× (1 − min(0.92, 4.5·kn))`; the impulse decays **×0.82 per stitch** and
  retires below 0.02 (~12 stitches from a typical 0.15 ≈ 0.4 s).
- **Why those constants**: at the measured median kn ≈ 0.15 that is −45%
  width / −68% foam. The ribbon's natural foam modulation spans 0.45–1.55
  (pooled troughs to stretched crests) and varies over the swell's ~2–4 s
  wavelength, so a localized −68% dip on a few stitches reads as an anomaly,
  not weather. The first pass (−30% / −45%, ×0.7 decay) was screenshot-
  tested and was too shy: the ribbon's far end is already perspective-narrow
  and the neck vanished into it. The caps keep a worst-case bail (kn = 1)
  at 40% width / 8% foam for ~0.4 s — the sea visibly eats it, then the
  ribbon heals — never a permanent erase that would read as a rendering bug.
- **Bursts and notches fall out of the decay**: a burst (80–85% of gaps
  ≤2 ticks) re-knots before the previous impulse retires, so the whole
  recent band stays pinched — a dim band trailing the hull reads "the sea
  eats you here"; an isolated hop reads as one notch healing downstream.
- **No sound, no text.** Rung 27 silenced chatter deliberately; the pop
  line is score vocabulary. The knot is geometry + alpha on the hull's OWN
  trail: it withholds light from stitches the hull is laying now and adds
  nothing to the sea elsewhere (additive-wake law #3337 — wake adds light,
  never stains; the knot stains nothing already there).
- **Census counter** `hopViz.taxTells` increments at the exact place the
  knot is set — same gate, same impulse — so the proof cannot drift from
  the presentation it claims to prove. Both reset paths zero `settleKnot`
  and `taxTells`.

### Proof

- tidalcheck **475/475** (sim untouched); eslint + the three scoped lints +
  build green.
- `tidaldrive` census leg extended: `taxTells > 0 && taxTells <= hopLandings`
  — structural bounds, never seed-derived. A knot fires only where the
  census says chatter, so it can never exceed `hopLandings`; an inverted or
  removed gate knots sends too and breaks `≤`. Seed 11, 120 s of world
  time: `taxTells = 134 = hopLandings` (every chatter landing is plain in a
  throttle-only run — the bound is tight but true; an inverted gate would
  read 96, a removed gate 230).
- **Proven it can fail**: hand-broke the `!send` gate away (knot every plain
  landing) → `taxTells` swelled to 230 > 134 → the leg went red. Gate
  restored → green again.
- **Screenshot-tested** with the contract loop lock (`__game.step({}, 0)`
  freezes the sim while the loop keeps drawing — zero capture drift): a
  frame frozen 2 ticks after a hero landing shows the pinched, dimmed neck
  at the stern healing downstream; the control frame (same seed, frozen 40
  ticks after the same landing, knot retired) shows the full-width bright
  band from the stern.

Honest gaps: the knot only reads where the ribbon is alive (`speed > 4`) —
measured 100% of chatter landings, but a hull crawling under 4 lays no
ribbon and a hop there is silent (by design: the ribbon IS the surface).
The pinch/dim pair is tuned from this measurement plus one screenshot round,
not from a law — one pair of constants if the sea's scale changes. The
burst-band reading is inferred from the measured burst density (80–85% of
gaps ≤2 ticks re-knotting every stitch) plus the notch still; the band
screenshot was confounded by hull wander mid-turn, so the still that proves
the mechanism is the notch. In the throttle-only census run every chatter
landing is plain, so `taxTells == hopLandings` there and the `≤` bound is
not exercised against trick chatter. Arming (#6570) untouched.

## Rung 29 — the splash pays for the fall (#6168)

Rung 27 made the sea announce sends; rung 28 gave chatter its quiet
receipt. Neither touched the INSIDE of the send class: every touchdown read
the SAME — 26 flecks, jolt 1 — whether the hull met the water at a soft arc
or flat out of the sky. The sim already knew better: `c.absorb =
clamp(-vy/6)` at touchdown (kept for its own voom and the exit law). The
read just never looked at it.

### Measurement first (`npm run slamreadprobe` — probe-tidal-slamread.mjs)

Sim-level probe (autoPad races, both bays, census seed 11 + twelve anatomy
seeds): records `c.absorb` at every landing and classifies at the census
boundary (SEND_TICKS = 6).

- **span** — send absorb p10 0.21–0.31, med ~0.79–0.81, max 1.0 across
  every seed/bay pair: the read collapsed that whole span into one sheet.
- **saturation** — 29–38% of sends pin the 6 m/s clamp (absorb == 1): the
  disease's hard ceiling lives inside the cure's top end.
- **chatter** — absorb med 0.000, max 0.136: chatter is never a slam by
  construction; the quiet sheet stays under every plain-send read.
- **cured mapping** — slam = 0.35 + 0.65·absorb; sheet = round(14 + 16·slam)
  → 20..30 (med 28); tail = round(5 + 7·slam) → 7..12; jolt =
  0.55 + 0.5·slam → 0.725..1.05. Median-preserving: the typical send
  (absorb ~0.8) reads near the old sheet (26 → med 28 — the read brightens
  a notch; the spread is the point). Envelope from constants: chatter 9 <
  plain floor 20 ≤ med 28 ≤ ceiling 30 < trick reads (flip jolt 1.15,
  handstand 1.35 — trick absorbs run ~1 anyway, and trick identity lives in
  its own sheets + ring, not in the plain scale).

### The change (index.jsx only)

- `CHATTER_SHEET = 9` hoisted out of the chatter branch (now a census
  field), plus `SLAM_FLOOR = 0.35` / `SLAM_SPAN = 0.65`. sim.js untouched —
  the cure READS the sim's own capture, it adds no new one.
- Send branch: main sheet + tail scale with slam; spread/speed/life
  constants (3.4/5.0, 0.45/6.4, life 0.85) untouched — count + jolt only.
- Plain jolt: `send ? 0.55 + 0.5 * slam : 0.45` (was `send ? 1 : 0.45`).
- Trick reads untouched — a flip's sheet carries the flip; scaling it would
  re-encode trick identity into the impact axis the plain read now owns.
- Census fields on `hopViz`: `slamCount`, `slamLo/Hi` (min/max emitted
  main-sheet counts), `slamLoA/HiA` (absorb at those extremes),
  `chatterSheet`. Both reset paths zero them.
- Sound untouched — the slap already announces the send (rung 27); the
  splash's SIZE is now the impact's receipt.

### Proof

- tidalcheck **475/475** (sim untouched); eslint + the three scoped lints +
  build green.
- `tidaldrive` census leg extended: `slamCount > 0 && slamHi > slamLo &&
  slamHiA >= slamLoA && slamLo > chatterSheet` — structural bounds from the
  constants, never seed-derived. Seed 11, 120 s of world time: 96 sends,
  `slamLo = 20` (absorb 0.065) … `slamHi = 30` (absorb 1.0) — the read
  varies, rises with impact, and never reads below the chatter sheet.
- **Proven it can fail**: hand-broke the scaling back to a constant sheet
  (the rung-29 disease) → `slamLo == slamHi == 26` → the leg went red while
  every other leg stayed green. Restored → green again.
- The plain < trick envelope is structural via the constants — the
  throttle-only census has no trick landings (autoPad never brakes), so it
  is documented here rather than asserted live.

Honest gaps: the median read brightens 26 → 28 — the mapping is
median-preserving only at quantization level (the old constant sat between
two integer sheets; 28 is the new "typical"). The floor means even the
softest send reads 20 flecks, never near chatter's 9 — a send is a send;
the spread is WITHIN the class. Monotonicity is asserted only at the
extremes (`slamHiA >= slamLoA`): a non-monotone mapping with correct
extremes would pass the leg — ~~the full-series proof is the probe, not
the census~~ **CLOSED by rung 30** — the census now records the emitted
series and the drive leg proves zero inversions over the whole of it.
The raw absorb series is not shipped (the probe measures it
sim-side); the EMITTED series is (rung 30). Arming (#6570) untouched.

## Rung 30 — the full-series receipt: monotone over the WHOLE series (#6168)

Rung 29 made the splash read the impact, but its own honest gap named
what the proof could not catch: the census asserted monotonicity only at
the EXTREMES (`slamHiA >= slamLoA`). A mapping correct at both ends but
bowed in the middle — the exact disease the gap described — would pass
that leg green. The probe measured the sim's absorb series; nobody had
ever looked at the EMITTED (absorb → sheet) series as a whole.

### The change (index.jsx census only — no presentation, no sim)

- `hopViz.slamSeries` records every plain-send landing's emitted pair —
  `[clamped absorb, sheet]`, the mapping's own input and output, in
  emission order — up to `SLAM_SERIES_CAP = 512` pairs; `slamSeriesCapped`
  flags the cap so a long session's sends never grow it. Both reset
  paths clear it (race restart + harness reset).
- Spray, jolt, sound and `sim.js` untouched: the rung adds a RECEIPT,
  not a read. No new pixels ship.

### The proof (tidaldrive, two new legs)

- `slam series covers every send` — series length equals the census's
  `slamCount` (or exactly the cap when capped): no send escapes the
  receipt.
- `slam read is monotone over the full emitted series` — the pairwise
  inversion count over the WHOLE series is zero (a pair inverts when
  absorb order and sheet order disagree), every absorb inside [0,1],
  every sheet inside the constant-derived band round(14+16·0.35)=20 ..
  round(14+16·1)=30. Structural bounds, never seed values.
- Seed 11, 120 s of world time: 96 sends, `inversions=0`, series absorb
  span [0.000, 1.000] — the whole clamp range exercised — GREEN.

### Proven it can fail (the rung-29 gap, made live)

Hand-break: the mapping bowed with a sine bump that vanishes at BOTH
ends — `round(14 + 16·slam + 3·sin(2π·(slam−0.35)/0.65))` — so the
extremes stay exact (20 at absorb 0, 30 at 1) and every sheet stays
inside [20,30], while the middle bows. The rung-29 extremes leg PASSED
under it — the gap, demonstrated — while the new leg went RED at
`inversions=506` over 93 sends. Restored → GREEN; the 134/96 census
split reproduces (the hand-break run's 138/93 was countdown-timing
noise — which is exactly why the legs pin structural bounds, never
those values).

Honest gaps: the receipt proves the EMITTED series over the census run —
the mapping is a pure function, so zero inversions over a sample that
spans the clamp range (this one did: [0,1]) is the full-series proof the
mapping itself admits. The cap means a >512-send session receipts only
its first 512 pairs — flagged, never silently truncated. The soft-send
floor band (rung 29's other gap) stands: a send is a send; the spread is
WITHIN the class. Arming (#6570) untouched.

## Rung 31 — the jolt receipt: the second impact read (#6168)

Rung 29 made the landing read its impact TWICE: the sheet counts
(`round(14+16·slam)`) and the camera jolt (`0.55+0.5·slam` →
0.725..1.05, "under the flip (1.15) and handstand (1.35)"). Rung 30
receipted the sheet over the whole emitted series. The jolt was still
a blind spot: no leg read it, so a mapping bowed in the middle with
exact extremes — the exact disease rung 30 cured — would pass every
leg green.

### The change (index.jsx census only — no presentation, no sim)

- `hopViz.joltSeries` records every plain-send landing's emitted pair —
  `[clamped absorb, jolt]`, the value `skiJolt` actually receives, the
  mapping's own input and output in emission order — up to
  `SLAM_SERIES_CAP = 512` pairs; `joltSeriesCapped` flags the cap.
  Both reset paths (race restart + harness reset) clear it, with
  `joltCount`.
- Trick landings are excluded on purpose: their jolt is a constant
  (1.15 / 1.35), not the mapping — the band leg carries their side of
  the hierarchy law.
- Spray, jolt curve, sound and `sim.js` untouched: the rung adds a
  RECEIPT, not a read. No new pixels ship.

### The proof (tidaldrive, two new legs)

- `jolt series covers every plain send` — series length equals
  `joltCount` (or exactly the cap when capped): no plain send escapes
  the receipt.
- `jolt read is monotone over the full emitted series, under the trick
  jolts` — pairwise inversions over the WHOLE series are zero; every
  absorb inside [0,1]; every jolt inside the constant-derived band
  0.55+0.5·0.35=0.725 .. 0.55+0.5·1=1.05, and strictly under the
  flip's 1.15 — the hierarchy law rung 29 stated but never proved.
  Structural bounds, never seed values.
- Seed 11, 120 s of world time: 96 plain sends, `inversions=0`, jolt
  span [0.725, 1.050] — the whole band exercised (every send in this
  census run was plain; `joltCount == sendLandings == 96`).

### Proven it can fail (the blind spot, made live)

Hand-break: the jolt bowed with a 30%-of-band sine bump vanishing at
BOTH ends — `0.55 + 0.5·slam + 0.1·sin(2π·(slam−0.35)/0.65)` — so the
extremes stay exact (0.725 / 1.05), every value stays inside the band
and under the trick jolts. Every pre-rung-31 leg PASSED under it —
the coverage leg, the band, the hierarchy, rungs 29/30's own legs —
the blind spot, demonstrated, while the new leg went RED at
`inversions=830` over 96 sends (the span still read [0.725, 1.050]:
only inversions can catch a bow with exact ends). Restored → GREEN;
the 134/96 census split reproduces.

Honest gaps: the receipt proves the EMITTED series over the census run
— the mapping is a pure function, so zero inversions over a sample
that spans the band (this one did: [0.725, 1.050]) is the full-series
proof the mapping itself admits (rung 30's argument, second read). The
cap behaves identically to rung 30's — flagged, never silently
truncated. Trick-jolt constants (1.15 / 1.35) are carried by the band
law, not the series. Arming (#6570) untouched.

## Rung 32 — the cap receipt: the memory guard, proven at a scaled threshold (#6168)

Rungs 30/31 capped the emitted series at `SLAM_SERIES_CAP = 512` pairs
and flagged the cap — a memory guard for "a long session's sends".
Measured before this rung existed (probe, seed 11, storm bay, the
contract's own `step`): the guard can never fire in play. A 3-lap race
tops out ≈104 sends and ends ≈184 s of world time in; attract
accumulates but plateaus ≈67–69 once the demo hulls finish their 3-lap
demo (`lap:3, done:true` — launch is gated by `!finished`); and the
census is per-race (`startRaceWith` and the harness reset both clear
it, so a season cannot accumulate either). The ">512-send session" the
rung-30/31 gap prose imagined cannot occur — what the guard exists for
is the pathological grow-uncapped session, and that path had never been
exercised: no leg could reach it, so neither reset-after-cap nor the
truncated series' own validity had ever been proven.

### The change (index.jsx census only — no presentation, no sim)

- The two guards read a mutable `seriesCap` (default
  `SLAM_SERIES_CAP`); a DEV-only `__tidalTest.cap(n)` hook scales it
  (clamped ≥1, non-finite → default). The hook is a session-level
  override — resets clear the SERIES, never the cap. The mechanism is
  threshold-independent: the cap path is the cap path at any n.
- Spray, jolt curve, sound and `sim.js` untouched: the rung adds the
  cap path's proof, not a read. No new pixels ship.

### The proof (tidaldrive, seven new legs at cap(48))

A 100 s census (≈83 sends) at `cap(48)`:

- `census cap fires at the threshold` — both series stop at exactly 48
  with their capped flags set, while `slamCount`/`joltCount` continue
  to 83: the count is the truth, the series is the receipt.
- `the truncated series stays monotone in band` (×2, slam + jolt) —
  zero inversions over the whole truncated series, the rung-30/31
  structural bounds: the cap truncates the receipt, it never bows it.
- `the cap survives the race ending` — on the `over` screen the capped
  state is still the record of the session that produced it.
- `race start clears the cap state` / `harness reset clears the cap
  state` — both reset paths proven AFTER the cap (a refill-to-cap leg
  between them): a reset that forgets the capped flag would poison the
  next session's coverage read (`capped ? length===512 : length===count`
  would take the wrong branch).
- Seed 11: 83 sends past the 48 cap; `inversions=0` on both truncated
  series; the refill leg re-caps at 48 before the harness reset.

### Proven it can fail (two hand-breaks, one line each)

- The flag dropped (`slamSeriesCapped = true` removed): silent
  truncation — three legs RED (the cap leg reads `capped=false` with
  48/83, the survival and refill legs with it), while the series itself
  stayed perfectly monotone: the disease is the missing FLAG, not the
  data. Restored → GREEN.
- The length guard removed (`< seriesCap` → `< 1e9`): the series grew
  past the cap — 85 pairs at the read, 107 on the `over` screen (the
  memory disease the guard exists for), while rung 30's coverage leg
  stayed GREEN (96/96 — a bigger series still "covers every send").
  Only the cap leg sees it. Restored → GREEN; the 83-send census
  reproduces.

Honest gaps: the proof is at a scaled threshold — the 512 constant
itself is proven only by the measurement above (no natural session
reaches it; the guard's job is to stop a pathological one, and that
path is now proven at 48 where the mechanism is identical). The cap is
still never silently truncated: the flag is the receipt's contract.
Trick-jolt constants remain carried by the band law, not the series.
Arming (#6570) closed at Σ69 — untouched.

### #7083 — the cap goes per-series: the binder stops gating the proof

#7083 filed the rung-32 leg RED on a clean tip: the knot census
(plain chatter landings) had drifted to 22 inside the forced 100 s
window against the shared `cap(30)` — the knot series is the binder of
all five, and every landing-law change moves it (60 → 39 at rung 42 →
22 at the filing's tip). Re-measured at the live tip across five drive
runs: the window counts came back **slam=95 jolt=94 exitQ=128 knot=34**
(two runs, byte-identical, on the old shared cap), **81/80/88/8** under
heavy CPU load, **95/94/128/34** idle on the first per-series run, and
**85/84/100/16** on the shipped run. The census moves with the run in
ways the landing laws do not explain — the adjacent rung-33 window
measured 63/63/63 across all of them — so the threshold must sit below
every observed census, not just the filing's. One shared threshold let
the thinnest series gate the other four's cap proof, and each drift
re-litigated the whole leg — the calibration treadmill #7083 exists to
end.

The fix is the filing's option B — the DEV hook is **per-series**:

- `cap(n, key)` scales ONE series (`slam|jolt|exitQ|knot`; unknown keys
  ignored); `cap(n)` keeps the old shape — scales all five AND clears
  any override, so the leg's restore call is unchanged. Non-finite /
  nested-zero → the 512 default, as before.
- The four guards read `capOf(key)` — the override, else the shared
  default. Resets still clear the SERIES, never the cap or its
  overrides (session-level, as rung 32 defined it).
- The production cap 512 is untouched; the mechanism is
  threshold-independent, so the scaled values are calibration, not law.

The leg now sets `cap(30)` for the three abundant series (observed floor
80 across every run, 2.7× margin) and `cap(5, 'knot')` for the binder —
below every observed census: the filing's trough of 22, the live tip's
windows of 34 and 16, race-end 34–39, and the floor of 8 the loaded run
read. A census under 5 — a would-be collapse, never observed — still
goes red. The assertions are strict equalities, so a dead or misplaced
cap still goes red at any threshold. The race-end census is the second
constraint on any knot threshold (the survival leg requires the binder
capped BY race end); the raw `knotCount` now rides that leg's detail so
every run re-measures it.

Proven it can fail: {FAILPROOF}

## Rung 33 — the exitQ receipt: the third player-visible read (#6168)

Rungs 30/31 receipted the two impact reads — the sheet and the jolt.
Slice 6's exit quality `q` is the third: the settle knot's retention,
the rooster plume gate (`q > 0.7`) and the sound split (`q > 0.7` /
`q <= 0.7`, absorb thresholds 0.18/0.35) all consume it at touchdown,
but nothing proved the consumed number was the law's. The law's brake
term is input-side — per hull, per path (`EXIT_BRAKE` 0.2 under brake,
`EXIT_COAST` 0.5 under coast, gas 1) — so it is excluded from the
receipt: what the receipt records is the craft-side triple the law read
(throttle post-penalty-cap, lean, clamped absorb — none of the three
moves between the landing tick and the read) plus the consumed `q`.

### Measurement first (`node scripts/probe-tidal-exitq.mjs`)

12 natural races (seeds 7, 11, 42, 99, 1234, 6168 × sunny/storm), the
contract's own `step`: 3031 landings, 3027 plain (4 trick). Healthy
read: 3027/3027 sit exactly on the law's commit grid —
`q === clamp01(0.55·commit + 0.35·level + 0.10·(1−absorb))` for some
commit ∈ {0.2, 0.5, 1}, `level = 1 − min(1, |lean|/0.62)`, EPS 1e-12 —
over q ∈ [0.3763, 0.9999]. Discrimination on the same 3027: stale read
(one-tick decay, −2.2·DT) 0/3027, constant 0.85 0/3027, multiplier
instead of quality (0.80 + 0.20·q) 0/3027. Variation needs no separate
leg: a constant read fails the grid — the rung-29 disease, third read,
subsumed.

### The change (index.jsx census only — no presentation, no sim)

- `hopViz` gains `exitQCount` / `exitQSeries` / `exitQSeriesCapped`.
  The recording sits right after `const q = c.exitQ` in the non-trick
  landing branch: every landing that CONSUMES the read is receipted —
  chatter and send alike — under the same mutable `seriesCap` guard as
  rungs 30–32.
- Trick landings are excluded by design: the sim sets their `exitQ` but
  the presentation never consumes it (their landing reads through the
  jolt band, rung 31). Both reset paths (`startRaceWith` and the harness
  reset) clear the three fields; the cap itself is never cleared
  (rung 32's contract).
- `sim.js` untouched; no new pixels ship.

### The proof (tidaldrive, three new legs + four rung-32 legs extended)

Seed 11, 120 s of world time (309 consumed reads):

- `exitQ series covers every consumed landing` — uncapped,
  `series.length === exitQCount` (309/309); capped, the flag and 512.
- `every consumed exit-Q read sits on the law commit grid` — the leg
  re-derives the grid from hand-copied constants (the tidalcheck §21
  discipline applied to the presentation read): gridFails=0, every q
  in [0,1].
- `exit-Q receipt ties to the settle-knot census` — taxTells (207) is
  a proper subset of consumed reads (309): sends consume q too, they
  just never knot. Structural, never seed values.
- The four rung-32 cap legs (cap fires, survives race ending, race-start
  clear, harness-reset clear) now assert the exitQ fields too — the cap
  path is proven for the third series at the same scaled threshold.

### Proven it can fail (two hand-breaks, one line each)

- Stale read (`const q = c.exitQ` → `Math.max(0, c.exitQ - 0.04)`):
  the grid leg RED, gridFails=309/309 — every receipted read off the
  grid. The coverage and tie legs stayed GREEN (the count is still the
  truth): the disease is the VALUE, and only the grid sees it. Restored
  → GREEN.
- Constant read (`const q = 0.85`): grid leg RED, gridFails=309/309.
  Restored → GREEN; the 309-read census reproduces.

Honest gaps: the grid leg proves the consumed read is the law's output
for the craft-side triple it was read with — it does not re-derive the
sim's internal brake decision (sim-side, pinned by tidalcheck §21). The
receipt rides the same 512-pair cap: a pathological >512-landing
session receipts the first 512 and flags it (proven at cap(48) by the
extended rung-32 legs). Trick landings remain carried by the jolt band
(rung 31), not this series. Arming (#6570) closed at Σ69 — untouched.

## Rung 34 — the knot receipt: the fourth player-visible read (#6168)

Rung 28 pinned the settle knot's COUNT — `taxTells`, one per plain
chatter landing — but never its VALUE. The knot is the fourth
player-visible read: the law writes it from the consumed `q` through
the retention renormalization (`EXIT_MIN` 0.80 / `EXIT_MAX` 1.00), and
the stern stitch consumes it at touchdown (ribbon = KNOT_L · knot).
The receipt records the pair `[q, knot]` exactly as written, so the
tell can no longer drift from the law that produced it.

### Measurement first (`node scripts/probe-tidal-knot.mjs`)

12 natural races (seeds 7, 11, 42, 99, 1234, 6168 × sunny/storm), the
contract's own `step`, the probe mirroring the presentation's
classification exactly (plain = `!send`, trick via `lastLand`): 3031
landings, 1833 plain-chatter receipts, 0 law failures — every written
knot sits on `(1 − (EMIN + q·(EMAX − EMIN)))/(1 − EMIN)` for the q it
was written from, hand-copied constants, EPS 1e-12, over q ∈ [0.3763,
0.9999]. Knot median 0.1545, p90 0.3315, max 0.6237 — the read varies.
Discriminators on the same 1833: stale write (one-tick decay) 1821/1833
fail, constant 0.15 fails, drift disease (`0.4 − 0.4q`) 1833/1833 fail,
inverted q 1833/1833 fail. Trick landings never knot: 0 trick-chatter
across all 12 races while 4 trick-sends occurred — structural (the
trick branch has no knot path), measured anyway. The probe refuses to
run if the sim's law constants move off 0.80/1.00 (exit 2), so the
hand-copied formula can't silently go stale.

### The change (index.jsx census only — no presentation, no sim)

- `hopViz` gains `knotCount` / `knotSeries` / `knotSeriesCapped`. The
  receipt sits at the write site — right after the `settleKnot[c.id]`
  assignment and `taxTells += 1`, inside the plain branch — under the
  same mutable `seriesCap` guard as rungs 30–33.
- The cap threshold is session-level and never reset (rung 33's
  precedent); both reset paths (`startRaceWith` and the harness reset)
  clear all three knot fields INCLUDING the capped flag.
- `sim.js` untouched; no new pixels ship.

### The proof (tidaldrive, three new legs + four rung-32 legs extended)

Seed 11, 120 s of world time (138 written knots):

- `knot series covers every written knot` — uncapped,
  `series.length === knotCount` (138/138); capped, the flag and 512.
- `every written knot sits on the retention law` — the leg re-derives
  the FULL renormalization from hand-copied `EXIT_MIN`/`EXIT_MAX`
  (tidalcheck §21 discipline applied to the written value): today the
  formula is algebraically 1−q, but the formula is what's pinned — the
  tell follows any law move. lawFails=0, n=138. The `length > 0`
  guard means an empty series fails the leg instead of passing vacuously.
- `knot receipt ties to the settle-knot tell` —
  `knotCount === taxTells && taxTells > 0`: the receipt rides exactly
  where the tell fires; the only catcher of a silently dropped receipt.
- The four rung-32 cap legs assert the knot fields too: cap fires at
  the scaled threshold (`knot=48/130 capped=true`), the cap survives
  the race ending (`knotN=48` on `over`), and both reset clears zero
  the knot fields including the flag.

### Proven it can fail (two hand-breaks, one line each)

- The value disease (drifted floor: `retention = 0.92 + q·0.08`,
  denominator still 0.20): the law leg RED, lawFails=102/134 — not
  134/134, because q=1 pairs write knot 0 under BOTH formulas (the 32
  perfect-exit pairs agree); the leg still catches the disease on every
  other pair. Coverage and tie stayed GREEN (the count is still the
  truth): the disease is the VALUE, and only the law sees it. Restored
  → GREEN.
- The absence disease (whole receipt gated off): all three rung-34
  legs RED — coverage on `series=0 written=0`, the law leg caught by
  the length guard at `n=0` (vacuity is a failure, not a pass), tie on
  `knotCount=0 taxTells=138` — while the rung-28/33 taxTells legs
  stayed GREEN: the count survives, the value is gone. Restored →
  GREEN; the 138-knot census reproduces.

Honest gaps: the law leg proves the WRITTEN pair is the law's output
for the consumed q — it does not re-derive the sim's internal brake
decision (sim-side, pinned by tidalcheck §21). The 512-pair cap
truncation is proven at cap(48) where the mechanism is identical; no
natural session reaches 512. Trick exclusion is structural (the trick
branch has no knot path) and was measured (0 trick-chatter, 4
trick-sends), not derived from sim internals. The knot VALUE receipt
does not re-prove the knot COUNT (rung 28) or the exit-Q consumption
(rung 33) — it rides beside them. Arming (#6570) closed at Σ69 —
untouched.

## Rung 35 — the pad's wire: the default touch pad reaches the sim (#6777)

### Measurement first (`/tmp/forge/probe-tidal-touch.mjs`, CDP touch)

Phone viewport 420×800, real `Input.dispatchTouchEvent`, DEFAULT pad
(no `?padtype` override): stick-up 2.5 s moved the hull **0.81 m** of
swell drift (speed 0.68→1.15) while keyboard ArrowUp covered **9.82 m**
at 6.7 m/s. `?padtype=full` worked (11.4 m) — its stick writes
`padState`. Root cause: the registry declares `method: 'stick'` (#420),
so VirtualControls takes the HOLDER path (`setStickVec` → the onePad
`held`, `setDirCodes`/`setActCode` → press codes) — but `readPad` read
only `keys` + `padState` and never the holder. The whole default touch
pad was a knob with no wire: no steer, no throttle, no brake, no SPIN,
no BOOST, and the handstand commit (frozen law: `pad.brake ∧
pad.throttle > 0.5` airborne, #3276/#3281) unreachable, because the
stick's sectors are exclusive — gas and brake cannot coexist on one
pointer.

### The change (index.jsx only — sim frozen, pad shape frozen)

`readPad` merges THE one pad (`held` from `onePad`): the analog branch
overrides steer/throttle from `held.x/y` when the stick is live; the
digital branch adds `held.right/left` and `held.up` as full throttle;
`brake/a/b` OR with `held.down/held.a/held.b`. Pad shape stays
`{steer, throttle, brake, a, b}` — #3244 item 6 law — and the six-bit
wire already carries these bits, so the lockstep hash referee covers the
touch path for free. The handstand commit gets its second held code from
the `thirdAction` BRAKE rail (#2324 contract: own pointer, fires
unconditionally): code `ArrowDown`, no collision — the stick's down
sector writes `held.down`, a different channel. DEV hook `pad()` exposes
the committed pad for harnesses.

### The proof (`scripts/tidalpadcheck.mjs`, `npm run tidalpadcheck`)

Post-fix probe: stick-up 2.5 s = **11.41 m at 6.94 m/s** — identical to
the full pad; touch throttle reads ~0.71 (40 px of the 56 px travel)
against the keyboard's digital 1.0, the designed soft-rail/hard-throw
feel. The check drives the default pad with real CDP touch, five legs:
stick-up throttle (speed > 4 ∧ `pad.throttle` > 0.5, measured 6.69 m/s,
dx 10.6 m), the two-pointer handstand commit bytes (brake ∧ throttle >
0.5 in one sample — tidaldrive proves the law on keys, this proves the
touch path into it), stick-left steer (|Δheading| > 0.15 rad, measured
0.94), SPIN/BOOST landing on `pad.a`/`pad.b`, and the BRAKE rail alone.
Advisory lane tool — not wired into `run-checks.mjs` (rule 6: the suite
stays short; `tidalcheck`/`tidaldrive` already gate the sim and the keys
path).

### Proven it can fail

Revert the readPad merge (`git checkout HEAD~1 -- index.jsx`): the check
goes clean RED — seven FAIL lines (pad draw + all six legs), no crash,
exit 1; the defensive hooks and element lookups report missing wires as
FAIL lines rather than stack traces. Restore → GREEN.

Honest gaps: the steer threshold (0.15 rad) is calibrated against one
measured throw (0.94) — a gentler dead zone would need its own
measurement; the analog-vs-digital throttle difference is feel, not a
bug, and is not asserted; CPUs and the autopilot never read the holder,
so this rung changes nothing for them; the wire is untouched — remote
riders' pads were always committed bytes.

## Rung 36 — the lights were theater: a false start now pays the choke (#6788)

### Measurement first (`/tmp/forge/tidal-rung36-probe.mjs`)

During the 1.4 s reds (84 ticks), `step()` forced every pad to `NO` —
the sim comment admitted it: "WR64 hauled you back; we just hold the
boats." Measured consequence: a seat holding full throttle through the
reds arrived at GO byte-identical to one that sat on its hands. The
countdown is visible UI (three red dots + GO flash), so the game was
teaching a law it did not have — the lights were theater, and the start
of every race carried zero input weight in a game whose identity is
"the sea pushes back".

### The change — the law ("JUMPED THE GUN")

`JUMP_TH = 0.5`, `JUMP_T = 1.1` (sim.js, exported): during the reds a
seat whose raw pad throttle exceeds `JUMP_TH` is marked `c.jumped`; at
the first GO tick the mark pays `c.penalty = max(penalty, JUMP_T)`
through the existing choke machinery (`PENALTY_CAP` 0.35 floor, DT
decay), emits `{type:'jump', id}`, and clears. The shell arms the law in
`startRaceWith` only (`gs.jumpArm`) — the attract preview and the
harness `reset` hook stay disarmed; `autoDrive`/`sink`/`prognose`
disarm for their steps (the autopilot is not a seat — its rival pads
hold throttle > 0.5 by skill and would false-positive). The law reads
synced pad bits only (id 0 → `padIn`; human seat → `seatPads[c.id]`),
zero rng draws, so the lockstep stream never moves. Payment lands
before `stepCraft` in the GO-tick forEach: the choke bites on GO itself.
The mark survives a release before GO — you cannot dodge the bill.
Shell: detuned 147/139 Hz saw buzzer + "JUMPED THE GUN — CHOKE AT GO"
pop on the jumper's own cabinet (`drainEvents` id filter).

### The proof (`scripts/tidalcheck.mjs` rung-36 section, 12 pins)

Constants are the measured shape; held-through-reds pays (penalty 0.83
at tick 100 = `JUMP_T` 1.1 minus 16 ticks of DT decay from GO at tick
84 — the full law, decayed like every choke); a clean seat (throttle
from tick 84) pays nothing; **the bite is real** — clean hull 1.95 m/s
vs jumper 0.65 m/s at tick 100, 1.30 m/s slower off the line, choke
ends tick 149 (~1.1 s after GO); release-before-GO still pays; an
unarmed gs never marks; the field is untouched (CPUs/autopilots read
no law); a wire seat (id ≠ 0, human) pays the same law; 240 armed
ticks stay byte-identical under `stateHash`; two source pins —
`startRaceWith` is the only `gs.jumpArm = true` site, and the hooks
disarm exactly twice. `tidaldrive` first leg holds ArrowUp through the
reds and asserts `probe().penalty === true` past GO, then the unchanged
speed pin still builds (~12 m/s at read).

### Proven it can fail

`node scripts/tidalcheck.mjs --mutate=jumpgun` (anchor: the pay gate
`if (c.jumped && gatesOpen) {` → `if (false && ...)` — the law never
pays): the rung-36 pins go RED, the other 474 stay green, exit 1;
mutateguard restores the tree clean. Restore → 486/486 GREEN.

Honest gaps: `JUMP_TH` 0.5 / `JUMP_T` 1.1 are analytic picks (the
analogue of WR64's haul-back, sized against the existing choke shape) —
not measured against player thumb-weight, and a soft-touch player just
below 0.5 escapes free; the pop cue shows only on the jumper's own
cabinet, so a rival's jump is invisible until the standings say so; the
transition-trap (holding the start key into the race) buys the choke —
CLOSED by rung 52 (#7070): the seat press is a start, not an input.

### Rung 49 — the rocket start ("ROCKET START — MAX POWER") (#12733)

`GO_T = 1.4`, `ROCKET_W = 0.45`, `LAUNCH_T = 1.2`, `LAUNCH_MUL = 1.75`
(sim.js, exported): the REWARDED half of the same lights. The WR64 manual
(Nintendo, 1996): "Press the A button at the timing when the start signal
light turns green. If timed correctly, the engine's power level rises
(Level Up) up to Max Power." The bay had only the punishing half (#6788).
A raw A **edge** (`rawA && !c.aRawWas` — the raw memory tracks through the
reds, so an A HELD through them is not an edge at GO) inside `ROCKET_W`
after GO on a hull that did not jump sets `c.rocket = LAUNCH_T`; the press
is consumed (`c.aWas` stamped — the same press cannot also hop); `c.rocket`
decays by DT every tick and multiplies THRUST while positive
(`stepCraft`'s thrust line), so a rocket is a start-only thrust window —
never a cruise change. The box runs BEFORE the jump pay: the pay clears
`c.jumped` on the GO tick and a jumper must never be levelled — the guard
reads the mark while the mark still lives. Seat pads only (id 0 → `padIn`;
human seat → `seatPads[c.id]`), zero rng draws, lockstep-safe; the
autopilots read no pre-GO pad and are never levelled. Shell: a 330→990 Hz
square climb over the GO sting's family + "ROCKET START — MAX POWER" pop on
the rider's own cabinet; the legend teaches the press ("PRESS A AT GREEN =
ROCKET START · MAX POWER") once per start like every verb.

### The proof (`scripts/tidalcheck.mjs` rung-49 section, 12 pins)

Constants are the manual shape; an A edge at GO levels (bit-exact: the clock
reads `LAUNCH_T` minus the 46 decay ticks 84..129) and pays the event; the
press is consumed (no hop in ticks 84..88); the levelled hull is faster off
the line than the clean one (>1.0 m/s at tick 130); an A edge past the
window never levels — late is a hop, not a rocket; an A HELD through the
reds is not an edge — the GO hop stands, no rocket; a jumper is never
levelled — the choke stands alone (penalty 0.83 at tick 100); an unarmed gs
never levels; the field is untouched; a wire seat's own stamped bytes read
the same law; 240 armed ticks stay byte-identical under `stateHash`; the
pop and the legend string pin the shell voice. Organic leg on real keys:
the clock reads 0.617 at GO+0.5 s, 6.42 m/s vs 3.67 clean, P1 at 2 s, the
toast on the pop row, zero pageerrors.

### Proven it can fail

`--mutate=rocketflat` (the levelled thrust never bites), `--mutate=rocketany`
(the window dies — an A edge at any tick levels), `--mutate=rockethold` (the
edge law dies — a hold through the reds levels): each turns its own pin RED,
the rest stay green, exit 1; mutateguard restores the tree clean.

Honest gaps: `ROCKET_W` 0.45 / `LAUNCH_T` 1.2 / `LAUNCH_MUL` 1.75 are
analytic picks sized against the start straight (the levelled hull leads the
field off the line and the lead decays with the drag) — not measured against
WR64 footage of the boost's length, and a masher who taps A anywhere in the
window levels too (the window IS the timing law; WR64's own cheese is
similar). The landscape sprint meter still rides the pad lift onto the hero
hull — filed OPEN in the first Honest gaps section below.

## Rung 37 — the jam cull: rival hulls dissolve inside the chase cam (#6790)

### Measurement first (`/tmp/forge/probe-tidal-cam.mjs`, `probe-tidal-jamradius.mjs`)

Replicating the chase-cam math frame by frame: the countdown grid forms BEHIND
the leader while the cam hangs behind the player, so the rival a slot back sits
at the camera itself — within 3.5 m on 1.3–9 frames on average (jam rate
135–900% sunny, 180–713% storm), hiding the racing line and the control hints;
race frames jam 2.2–14.5%. The radius probe splits occluders (head projects
into the frame's bottom band, ndcY < -0.15) from peers (center band):
countdown occluders sit 3.7–4.2 m from the cam (p50 3.7, max 4.2), race
occluders p50 5.2 / p90 10.6 — but side-by-side peers come as close as 3.3 m
(p1). A distance-only band cannot separate the two: jammer and passing hull
overlap at 3.3–4.2 m. Screen position is the honest discriminator.

### The change (index.jsx only — sim frozen, cam frozen)

Per rig, the material list is collected once (`jamMats`, `baseOpacity` /
`baseTransparent` captured). Each frame every rival's head (c.y + 1.5) is
projected through the PREVIOUS frame's camera matrices into NDC; inside the
bottom band (|ndcX| ≤ 1, ndcY ∈ [-1, -0.15)) and within 7 m, `jamFade` damps
toward `(jd - 4.5) / 2.5` — fully gone under 4.5 m (covers the countdown
occluders' 4.2 m max), fully solid past 7 m — else toward 1. Material opacity
scales by `jamFade`; `root.visible` drops below 0.02. The hero's own hull is
never touched (`i !== mySeat()`); center-band peers never fade at any radius,
so side-by-side passes stay solid.

### The proof (A/B frames, `tidalcheck`, `tidaldrive`)

`drive-and-see.mjs` before/after at 1280×720: the countdown frame's bottom
rival hull (before) is gone (after) — hero, racing line and hints fully
visible; race frames keep the near peer solid (frame 08: the green ski beside
the gate buoy, fully opaque) and no far hull pops (occluders past 7 m stay
solid). Revert the cull and the before frame returns — that is the failure
proof. `tidalcheck` 486/486 (sim untouched), `tidaldrive` GREEN.

Honest gaps: the band constants are calibrated on six seeds × two bays × two
drivers; the race-occluder tail past 7 m (p90 10.6) stays solid by design —
far, not filling the view — fading it would pop distant hulls. The cull is
render-layer only: collisions, rank and the sim never see it. A hull sitting
exactly on the band edge can flicker one frame of opacity through a fast cam
swing; the 10/s damping keeps the step below visible.

## Rung 38 — the pop's spring: the takeoff pop grades on the crest kick (#6808)

### Measurement first (`/tmp/forge/probe-popspring.mjs`, `probe-censusty.mjs`)

#3351's pop law `min(1, max(0, (vy − surfVy) / 2.5))` is structurally ≥ 0.76 on
EVERY launch (census, seed 5, idle, 4200t: 78 launches, all ≥ 0.76, median
1.00; vy p10/p50/p90/max = 0.08/0.38/2.44/3.35) — ~1 pop/s of wallpaper, and
61% of launches are chatter at full pop, so the sound and pose saturate and
honest big air stops reading as big. The pop is cosmetic (stateHash mixes no
pop), so the cure is free: grade it on the hull's own spring — the crest kick
IS the push the rider springs from.

### The change (sim.js only — consumers untouched)

`pop = max(POP_FLOOR, clamp01((vy − POP_LO) / (POP_HI − POP_LO)))` with the
named band `POP_LO = 1.2`, `POP_HI = 2.8`, `POP_FLOOR = 0.12`: chatter sits at
the floor, honest air climbs the band, and the rising-edge sound (`pop >= 0.3`,
index.jsx) fires only at vy ≥ 1.68. Measured: sound firing 100% → 22%, chatter
100% → 8%, small 9%, real 49%, big 61% (956 launches, 12 seeds × 2 bays);
census weak launches (vy ≤ 1.6) all silent, pop > 0 always true. Zero
index.jsx changes: the sound is a rising edge, the pose is amplitude-scaled,
the rung-27 hop-viz excludes pop, and the hash never mixes it — win pins and
determinism untouched.

### The proof (`tidalcheck` pins + the `popflat` mutant)

The seed-5 idle bay now logs every launch's (vy, pop): three graded pins —
every launch obeys the band law exactly (1e-9), the sound crossing is honest
(pop ≥ 0.3 ⟺ vy ≥ 1.68), and saturation is cured (chatter pops the floor,
full pop is a minority — the old law put every launch at ≥ 0.76). The
`popdead` mutant re-anchors to the new law line; the new `popflat` mutant
(constant pop) takes the graded pins red. `tidalcheck` 489/489, `tidaldrive`
GREEN.

Honest gaps: the band (1.2..2.8) is calibrated on the census + the 12-seed
spring probe; a launch landing exactly on a band edge crosses the sound
threshold one tick either way — deterministic per seed, invisible in play. The
floor (0.12) keeps "every launch pops" (#3351) true: the pose never dies, it
just stops lying.

## Rung 39 — the seed lays the course: four distinct races, finally (#6847)

### Measurement first (`/tmp/forge/probe-course.mjs`, `probe-gp.mjs`, `probe-old.mjs`, `probe-seed11.mjs`)

`series.js` promises the season is "four distinct races" — `[A,B,A,B]` bays on
four distinct seeds — but `buildCourse` only ever used the seed as `seed >>> 0`:
gates sat at fixed base angles, so EVERY seed laid the same ellipse (baseline
probe: 8 seeds → 1 layout; every GP base → 1 layout). The header claim was
provably false, and the idle-kick read it (`KICK TIDAL RUSH 0 weak`).

### Design: angular-only jitter on the SAME ellipse

Radial variation was rejected: the prop, bay-bound and world-decoration systems
are hard-coupled to the fixed ellipse. Instead gates 1..9 slide along the SAME
ellipse inside their slot — `a_i = base_i + jit[i−1] · 2 · GATE_JITTER · slot`,
`jit ∈ [−0.5, 0.5]` drawn from a chain LOCAL to `buildCourse`
(`(seed >>> 0) ^ 0x9e3779b9` → `rnd`): zero new draws in `gs.rngS`, and
`stateHash` never mixes geometry, so lockstep and determinism do not move. Gate
0 stays pinned at −π/2 (the start/finish "off the beach"), so the grid
(`g0 − 4/−9/−14`) and every lap-1 line never move. `< 0.5` keeps the cyclic
order for every seed — a gate can never reach its neighbour's base angle.

**GATE_JITTER = 0.08 is the MEASURED envelope, not the math max.** Win/loss is
chaotically sensitive to gate geometry (pin scan: 0.24 fail, 0.20 pass, 0.16
fail, 0.12/0.08/0.04 pass), and a broad 25-seed × 2-bay sweep (autoPad as the
drivability proxy) wins 50/50 with zero pathologies at 0.08 — while 0.10–0.24
each grow a stuck-in-the-chicane race (e.g. seed 11 storm lap 3 orbits a
jittered gate ~25 s at 0.24; seed 11 storm was ALREADY a Kai loss pre-jitter,
so those regressions are real, not baseline noise). 0.08 still lays genuinely
distinct courses: gap spread 14–24 m per course vs the old uniform 38 m chord,
GP race times 75–90 s, 8 seeds → 8 layouts, and every GP base → 4 distinct
races.

### The change (sim.js only — consumers untouched)

`buildCourse` draws N_GATES−1 jitter values from the local chain and slides
gates 1..9; the exported `GATE_JITTER` lets the checks bound the envelope. The
arc index folds the negative beach wrap onto the far polyline side; spawns hang
off the pinned gate 0, so nothing downstream moves.

### The proof (`tidalcheck` §1b pins + the `courseflat` mutant)

Nine pins: the jitter constant stays under the order limit; the same seed lays
the same course twice; gate 0 is pinned for every seed; the grid never moves;
every gate rides the fixed ellipse; gates 1..9 stay inside their slot envelope;
the cyclic order holds with bounded gaps (interior ≥ (1−2·GATE_JITTER)·slot,
wrap onto gate 0 ≥ (1−GATE_JITTER)·slot); distinct seeds lay distinct courses;
and every GP base (0..63 verified) lays four distinct races. The `courseflat`
mutant flattens the jitter — exactly the two distinctness pins go red.
`tidalcheck` 507/507.

Honest gaps: 0.08 is measured with autoPad as the drivability proxy over 25
seeds × 2 bays — a human line can differ, and win/loss is chaotically
sensitive, so any future geometry change re-runs the sweep before it merges.
The jitter varies the RHYTHM on one ellipse; WR64's four courses also varied
layout family.

## Rung 40 — TIME TRIALS: the clock attack on a fixed course (#6846)

WR64's mode list is Championship, **Time Trials**, Warm Up/Stunt — the manual:
race a course solo in an attempt to get the best time, and the times are
recorded in the game's data. The cabinet had RACE and BAY SERIES but no clock
attack. This rung adds it with **zero new sim law**: every piece already
existed — THE CUT's out law, `buildCourse(seed)`, the series record language —
the mode just names them.

### Design: a fixed course IS a fixed seed

The course is `buildCourse(seed)`, so WR64's fixed TT course is a chosen seed
constant: `TT_SEEDS = { sunny: 0x74740001, storm: 0x74740002 }` ('7474' is
'tt' in ASCII — the seeds announce themselves). Constants, not draws: the
lockstep stream and every existing pin stay byte-identical. The solo grid is
THE CUT's law — `makeGame(seed, bay, [1, 2])` strikes both rival seats into
one hull: you and the clock.

### The change

- **sim.js** (+6): the `TT_SEEDS` export only. No sim law touched.
- **index.jsx**: the attract picker cycles RACE → BAY SERIES → TIME TRIAL
  (▲ forwards, ▼ backwards, both wrap — the `order` walk in the keydown law).
  `startRace` rides a TT branch: the bay's FIXED seed, `out=[1,2]`, the
  series' `net.active` guard (solo mode). In TT the rank chip becomes the
  **BEST chip** (there is nothing to rank against); the line reads the book
  fresh — never a stale cache — so a record only ever improves; the book is
  `localStorage` behind the house try/catch (private mode just doesn't
  persist). The finish sheet is the clock's sheet: NEW RECORD with the margin
  shaved (▼ delta — the series sheet's record language), or BEST + the delta
  you were off by. RACE and BAY SERIES paths, the lockstep stream and every
  existing pin stay byte-identical.

### The proof

- `tidalcheck`'s #6846 section (8 pins): the out law strikes both rivals —
  one hull lines up; each bay carries its own fixed seed; the same seed
  rebuilds the same course; a different seed is a different course; autoPad
  takes P1 on both bays' fixed courses with a sane 45–140 s clock; the two
  bay seeds differ. 515/515.
- Proven it can fail: flattening `TT_SEEDS` (both bays one seed) — exactly
  the distinctness pin goes red (514/515), restored.
- `tidaldrive`'s TT leg: real keys walk the 3-mode picker (▼ visits all
  three, ▲ wraps back), start the run on the bay's FIXED seed (solo field,
  seed matched off `TT_SEEDS`), the BEST chip opens at `BEST —`, run 1 writes
  the book + the NEW RECORD sheet, run 2's chip carries the record and the
  book never regresses.

Honest gaps: the book is per-machine (`localStorage`), where WR64's times
lived in the cart's data — there is no house leaderboard to post to. TT rides
the two bay courses only; WR64's trials varied course families per cup. The
record is the run's race clock (`gs.t`) — penalties and DNFs obey the same
race law as any mode; a DNF simply never writes the book.

## Rung 41 — the miss penalty is graded: a graze at the buoy is not a dropped gate (#6865)

### Measurement first (`node scripts/probe-tidal-miss-census.mjs`)

The BAY SERIES chain's open tail demanded a fresh measured target. The
census ran 12 races (the six protocol seeds × both bays, autoPad) and
counted every hull's gate verdicts by transitions of `c.judged` (events
are hero-only), splitting each miss geometrically: inside `GATE_R` at the
verdict tick = a wrong-side graze AT the buoy, beyond = a full skip.
Result: **hero misses 30/36 wrong-side grazes vs 6 skips** (all hulls
7.2% miss rate), hot at gates 3/7/5 — gate 3 the same rival-side hotspot
rung 14 healed with a bounded floor. The law billed both modes identically:
`PENALTY_T = 1.5 s` of choked throttle (cap 0.35) — the common near-miss
paid the same as the gate the hull never even reached. (The census probe
also caught its own trap: a finished hull's `judged` never resets, and the
first draft re-counted phantom verdicts every post-finish tick — 767 "misses"
on one run before the guard.)

### The change (`sim.js`, one constant + one branch)

`PENALTY_GRAZE = 0.75` — half the skip tier. A wrong-side clip at the buoy
(passage judged, `judgeGate`) pays the graze choke and keeps its existing
−0.25 boost; a full skip (past the line unjudged) still pays `PENALTY_T`.
The rule is untouched — a miss still chokes the throttle to `PENALTY_CAP`,
the HUD chip still lights, the false-start law (`Math.max`) still overrides.
Sweep over the suite: 1.2/0.9/0.75 green, **0.6 trips the rung-13
phantom-points pin** (settle-window timing shifts) — 0.75 is the lightest
green tier, and a clean half-ratio. Hero finish mean over the census 81.57
→ 81.00 s; every autoPad win gate holds (P1 sunny + storm).

### The proof

- 3 bit-exact pins in §3: the graze tier reads `0.75 − DT` (judgement runs
  before the drive's decay inside the step — the first observable value is
  one tick post-decay, bit-exact), the full skip still `1.5 − DT`, and the
  tier bites (graze < skip). 518/518.
- Proven it can fail: `--mutate=grazeflat` (graze billed at 1.5 again) —
  the two tier pins go red (516/518), the win gates untouched: the flat law
  is recoverable but the pins own the tier.

## Rung 42 — GATE-SETTLE CONVERGENCE: the hull settles onto the line (#6870)

### Measurement first (`node scripts/probe-tidal-gate3.mjs`)

The Σ-drift chain's gate-3 rung demanded anatomy, not another threshold.
The probe ran the census protocol (6 seeds × both bays, autoPad head) and
traced every gate-3 verdict with the state at the judgment tick plus 1.5 s
of lateral history before it. Result: **gate 3 is the field's top miss
hotspot — 65 of the 148 Σ misses (44%) — and they ride the WRONG
(outboard) side**: the major-axis bulge throws hulls wide upstream, the
storm crosswind shoves them further out, and at judgment they sit 5–20 m
outboard and still open (the hero's own gate-3 census: 15 pass / 21 miss).
The pack already settles — ease slows it, staging re-aims it, the rung-17
drift law pulls a wide-CORRECT hull back — but the head and the rider keep
the plain line and arrive wide with nothing steering them back.

### The change (`sim.js`, four constants + one block in `stepCraft`)

THE GATE-SETTLE CONVERGENCE — the wrong-side mirror of the drift law. Any
human-ridden hull (`c.id === 0 || c.human`) wrong-side (`csq < 0`) within
`CONV_R0 = 5 < cd < CONV_R1 = 30` of the next pending gate, grounded and
`trickArmed === 0`, takes a bounded rudder bias toward the correct side:
`c.steer += csign · min(CONV_B, CONV_K · −csq)` with `CONV_K = 0.05` per
metre of wrong-side and the ceiling `CONV_B = 0.35` — a nudge, never a
re-aim. `csign = (red ? 1 : −1)` because +steer drives toward +lat and
the correct side flips with the gate's colour. Blind inside `CONV_R0`: a
hull already at the buoy is past the law (the tight wrong-side miss-pins
at ~3.6 m never wake it). Grounded + un-armed only — the air canon fences
it exactly like the ease and the drift (rung 8). Zero rng draws: the
lockstep stream never moves here, so every determinism pin stands.

### The scope decision — the pack stays tuned (measured rejection)

The all-hull variant (the law rides rivals too) was built and measured:
gate 3 65→33, the best single-gate number — but Σ only 148→146, because
the tuned rivals lose their lines downstream: TUNDRA 40→54, MAKO 39→45,
KAI 69→47, and the field gap crawled 14.6→19.0 s. A fourth law disturbs
a tuned pack. The settle belongs to the head and the rider: they keep the
plain line, so they are the ones that arrive wide with nothing steering
them back. Head + human only — measured, Σ148→131 with the rivals held.
A speed-floor variant of the law (`c.speed > 5`) was measured too: it made
the crawl sample WORSE (1.8158 vs 1.9873 — closer to the dead-stop
anchor); reverted.

### The crawl-pin recalibration (documented in the pin)

The gate-settle law rides the HEAD by design, so the crawl pin's
"#6168 bit-identical" premise ends here: the bias shifts the cruise line a
few metres, the crawl sample lands on a different swell phase, and the
measured crawl moved 2.6190 → 1.9873 — under the pin's old `> 2` floor.
The floor moves 2 → 1.5 with a rung-42 comment in the pin; the contract is
unchanged: a dead-stopped hull anchors at ~0.01, two orders of magnitude
under the band. The verb is pinned, the pack is incidental.

### The proof — 13 pins, seat discipline first

Pin seats keep `along < 0` (up ≥ 1) so the judge loop stays armed — a seat
at `up = 0` has `along = 0 ≥ 0` and `judgeGate` fires mid-pin (wrong-side
→ MISS), flipping `judged` and corrupting later pins (`GATE_R = 9`,
`SKIP_MARGIN = 14`). Surgery on `judged` carries the target: `targetIdx` /
`targetArc` set alongside `judged[0] = 1` — the judge loop reads
`targetArc` BEFORE `syncTarget` re-arms it, and a stale target turned gate
1 into a phantom miss. Single-step steer pins assert hand-copy equality
(`c.steer === clamp(0 + L.bias)`) with `law()` mirroring sim.js ops
verbatim from the seated PRE-step state — clamp-immune and float-exact.
The 13: the constants pin; (a) wrong-side in the window takes the bias
bit-exact; the fire state clears the ceiling at `CONV_B` exactly; the rng
lockstep stands still; (b) below the ceiling the bias is proportional
(`CONV_K` × wrong-side, 0.2 at 4 m); (c) inside `CONV_R0` the law sleeps
(seat at cd 3.16); (d) beyond `CONV_R1` it sleeps (cd 41.2); (e) the
correct side stays plain — one-sided; (f) airborne stays plain; (g)
trick-armed stays plain; (h) the yellow gate mirrors to −`CONV_B`; (i)
thirty neutral steps settle the hull onto the correct side (csq −8.000 →
−7.547); and the Game B scope fence — MAKO (skill 0, no plain-target) at
a seat 17 m out in the window keeps the pad exactly: no bias, no re-aim.

- 531/531 (518 + 13). Live shape over the Σ protocol: Σ148→131 (the stale
  QA bar was 136), gate 3 65→46, KAI 69→53, head finT 80.4→78.5 s, field
  gap 14.6→16.9 s, P1 win gates 24/24 held; the hero's gate-3 census flips
  15/21 → 24/12. Gate 9's +9 (3→12) is accepted: pack-chaos
  redistribution — Σ still down, the win gates untouched.
- Proven it can fail — seven mutants, one per fence, each measured red:
  `convoff` (the law never fires — the four bias pins die, 527/531),
  `convinv` (the bias pushes the wrong way — the four bias pins, the two
  P1 win gates and rung 11's grind pin die, 524/531: an inverted settle
  cannot be ridden to a win),
  `convair` (the law rides airborne and trick-armed — pins (f)/(g) die,
  529/531), `convblind` (`CONV_R0 = 0` — constants + the blind pin die, and
  the wake ripples into slice 5 + rung 23, 527/531), `convrange`
  (`CONV_R1 = 200` — constants + the beyond pin die, rippling into the three
  slope-law pins, 526/531), `convb` (`CONV_B = 1.0` — constants + the
  ceiling + the mirror die, 528/531), `convscope` (the law rides the pack
  again — the scope fence dies and the pack's launches ground, rung 20,
  529/531: the measured Σ146 / gap-19 world). The fence pins own the law;
  the ripples are the downstream anatomy it disturbs.
- The browser drive's rung-32 cap threshold moved 48 → 30 (documented in
  the drive): a settled hull chatters less — the knot census dropped
  60 → 39 inside the forced window and tops out at 41 over the whole race.
  The cap mechanism is threshold-independent (production cap 512,
  untouched); all five receipt series stay past the cap on every leg.

## Rung 43 — the sprint multiplier is honest: V_BOOST² (#6886)

### Measurement first (`node scripts/probe-tidal-boost-census.mjs`)

The boost-economy census (6 seeds × 2 bays, autoPad, 12 races) read the meter
axis the way rung 41 read the choke: where does boost time go, and what does
the promised multiplier actually deliver? The lie was arithmetic: `V_BOOST =
1.32` claims a boosted cap of 17 × 1.32 = 22.44 m/s, but the drive terminal is
`sqrt(THRUST/DRAG)` ≈ 18.9 — the cap sat ABOVE anything the engine could reach,
so it never bound. Measured: **boosting-at-vCap 0.0% on all 12 races**. The
sprint bought terminal 17 → 18.9 (+11%), not the promised +32%; the rest was
charge waste at the 1.0 cap. Rejected targets from the same census: the 48.2%
deadband (a head artifact — the `.2–.3` refusal bucket is the pad's own
settings, and `sim.js` allows boosting at any charge > 0; not a law), the
miss-penalty floor-eating (rung 41 explicitly kept the flat −0.25 — a
re-derivation, not a discovery), and the scrub/drag tax (tuned earlier).

### The change (`sim.js`, one constant + one branch)

In quadratic drag a speed promise costs **thrust squared** (terminal ∝
`sqrt(thrust)`). So `V_THRUST = V_BOOST * V_BOOST` (1.7424) and the drive leg
reads `THRUST * (c.boosting ? V_THRUST : 1)`: the boosted terminal lifts to
`sqrt(7.5 × 1.7424 / 0.021)` ≈ 24.95 — above the 22.44 cap, so the cap binds
and the multiplier is real. The cruise leg is untouched: terminal ≈ 19 stands,
the 17 cap still binds. Post-change census: Σ race-time 948.2 → 921.9 s,
boosting-at-vCap 0 → 1.0% (charge-limited bursts — the hull rides exactly
22.44 whenever the meter feeds it).

### The proof — 5 pins, the airborne window

The grounded steady state is NOT bit-exact mirrorable (slope coupling puts the
equilibrium at ~22.438 with a transient overshoot to 22.4511), and the start
lights gate the throttle ~1.4 s — so the pin rides the `expectLanding`
pattern: the drive leg is not airborne-gated, but slope/scrub are, which
strips the airborne hull down to exactly the hand-copyable force law. Verified
bit-exact (===, not ≈): sprint from cruise 17 → 17.11665; overspeed 22.5 eases
onto the promised cap and lands at 22.44 EXACTLY (the ease-off floor); cruise
untouched at 17.0 EXACTLY (plain THRUST, the 17 cap binds). Plus the
derivation pin (`V_THRUST === V_BOOST²`) and the strengthened seed-7 race pin:
maxV moves from the meaningless `> 17` to the honest window (20.4, 22.89] —
measured 22.406, under the old law ~17.8.

- 545/545 (540 + 5). Win gates held: sunny [1, 7, 42, 99, 1234] + storm
  [1, 7, 42, 99], all P1; finish-time sanity pins untouched.
- Proven it can fail — `sprintflat` (`V_THRUST = 1`, the old law): the
  derivation pin and the race-speed pin die (543/545). The three mirrors stay
  green BY DESIGN — they hand-copy the formula with the imported constants;
  the formula/constant split is deliberate: a formula change reddens the
  mirrors, a constant change reddens the race pins.

## Rung 44 — the ballistic clock is honest: root-find the moving water (#6892)

### Measurement first (`node scripts/probe-tidal-air-census.mjs`)

The landing-discipline law (rung 8) trusts `timeToWater` to say how much air
is left — and the census measured the lie. The frozen-surface quadratic
(`(vy + √(vy² + 2Gh)) / G`) assumes the water holds its current height, but
launch only ever happens over a FALLING face (surfVy < LAUNCH_VY): the
surface keeps dropping away under the hull, so the real air outlasts the
estimate. Measured on the 12-race census (3 hulls): static τ₀ read
**0.00–0.34 s** on the armed-2 airs that had **0.42–0.70 s** of actual air —
`discHoldCommit` released every armed pitch commit at its first evaluation,
so BACK FLIP +300 and HANDSTAND 3/3 **paid zero across 12 races × 3 hulls**
while flat spins paid 93. The disease in one fixture (seed 42 / storm, tick
370, hull 1): h = 0.302 m over a falling face (surfVy = −2.22 m/s, rain = 1)
— the static clock reads 0.490 s, the honest clock 1.003 s.

Two candidate cures were replayed against every recorded air before shipping
(pre-registered rule: ship tauLin if it tracks tauRoot closely, else
tauRoot). It does not: |tauLin − tauRoot| med 0.218 s / mean 0.232 s, and
tauLin systematically overestimates (medTauErr +0.23/+0.16, p90 |err|
0.45/0.47 — surfVy oscillates). The hold replay settled it: tauLin holds a
quarter of the airs to bank the same flips tauRoot banks from a fraction of
the held air — the extra holds are wasted, and every wasted hold is
mid-flip landing risk in the live sim. tauRoot tracks the recorded air
(medTauErr −0.01/−0.00, p90 0.02/0.03). **tauRoot ships.** Arm-3
(handstand) banks zero under every law — air-starved, not tau-starved (below).

### The change (`sim.js`, `timeToWater` rewritten)

Root-find the true crossing: hull projected on its frozen velocity
(`sin(heading)·speed + windAt·RAIN_PUSH·rain·windGust` — the same law
stepCraft integrates), surface re-sampled at the projected (x, z, gs.t + t)
with the front advanced at FRONT_SPEED, walked at DT/2 to the FIRST sign
change (robust against the surface rising back through the path), then
bisected 30 iterations, capped at 4 s. The `h <= 0 → 0` early return is
preserved. Zero rng, deterministic, lockstep-safe — every input is state the
tick already carries. (Harness note: the probe's `surfAt`/`vyAt`/projection
capture their row/table locals first — direct `row.seaN` property access as
a `mixHeight` argument hits a deterministic phantom TypeError in this
node; documented in the probe, do not re-probe.)

### The proof — 551/551, the disease pin and the red side

Post-law census (the definitive test): RIVAL1 FLIP-armed airs bank **6/9**
(was 0/9), airT p50 0.25 → 0.75 s, ≥flip-window 10% → 66.7%; RIVAL2 banks
**2/26** (was 0). Unbanked charge per race drops 2.07 → 1.19 and 2.69 →
1.98; the windline's τ₀ now reads 0.45–0.99 s and flips wind at tick 2–3.
The pins: a bit-exact hand-copy mirror of the root-finder (a mirror that
catches constant drift must catch logic drift too), the front pin re-aimed
at the ADVANCING mixed band, and the disease pin above (margin > +0.4 s).
Win gates untouched — autoPad P1, nine seeds × both bays. One documented
recalibration: the rung-20 launch floor moves 40 → 38 (measured 39.1) — the
honest tau shifted the air-throttle coupling (flipWind holds longer, less
DISC_GAS leaks into the trajectory); the pin's intent holds, and the law
never moves to fit a pin. Proven it can fail — `frozensurf` (the projection
freezes wave time: the clock decays back toward the frozen estimate) and
`discblind` (tau ≡ 0) both redden the suite.

Handstand stays an honest gap, now measured: it needs 1.364 s of committed
air, the post-law max armed air is 0.70–0.72 s — air-starved, not
tau-starved, and the launch law is off limits (rung 20–25 saturated). Chunks
1+ pay now (handPartial 2/rival) where 3/3 never will.

## Rung 45 — the contact-economy tail: one episode, one budget (#6894)

### Measurement first (`npm run contactcensus` — probe-tidal-contact-census.mjs)

The contact census (6 seeds × 2 bays, autoPad) read the rung-7 bump law the way
rung 41 read the choke: law events as ground truth (the `bumpLaw` stream),
episode geometry with a 1 mm epsilon (post-push separation lands at EXACTLY
`BUMP_R`, so geometric contact needs `CONTACT_EPS`), and a sink histogram per
episode. Two findings:

- **Sunny bay: ZERO contact.** The closest pair across all 12 races was 4.20 m
  — the hulls never enter the 2.4 m bubble; the AI lines never converge. That
  is course/line behaviour, not a law disease: the honest residue is to report
  it and NOT force contact (fidelity beats provability — do not invent a rule
  the original does not have).
- **Storm bay: the grind pathology's SHAPE survived rung 7.** 756 law events
  in 13 sustained episodes (all > 5 ticks); the longest ran 4.03 s / 239 hits.
  The worst single episode ground **7.81 m/s of sink out of one hull** — ~46%
  of racing speed, and unbounded in principle. Not fatal (0 grounded) but a
  tail: the per-hull ledger read MAKO absorbing 16.45 m/s across the census
  (1.37 m/s per race).

The disease mechanism is the sink>toll asymmetry: `BUMP_SINK` 0.015 vs
`BUMP_TOLL` 0.005 per impact. The absorber slows MORE than the rammer, so the
closing speed never reaches zero — the lock self-sustains and compounds. The
rung-7 premise ("contacts self-resolve") is broken by its own constants.

### The change (`sim.js`, one constant + one pure function + a ledger)

`BUMP_EP_SINK = 1.5` m/s — the max sink ONE hull pays per contact episode.
`bumpEpLoss(paid, loss)` is pure (scalars in, no rng): it clamps the tick's
sink to the episode's remaining budget and returns the toll untouched.
`bumpPass` keeps a per-pair ledger (`gs.bumpEp`, keyed `i*16+j`): contact
ticks accumulate, graze ticks keep the budget alive, and a pair that separates
drops its entry — the next bump pays a fresh budget. The value is read off the
census histogram: the 6 light episodes (< 1.0 m/s) are untouched, the heavy
grinds floor at 1.5 (worst 7.81 → 1.5, −81%). Toll never caps (the rammer
keeps paying for every hit), the positional push is untouched, and the ledger
never enters the referee hash (`stateOf`/`stateHash` use fixed field lists).

Post-cure census: max episode sink **1.50** (histogram <0.5: 3 | 0.5–1: 3 |
1–2: 12 | 2+: 0), GROUNDED 0, sunny unchanged at zero. Side effect, measured
and accepted: locks last LONGER (max 5.28 s / 317 hits, storm events 756 →
1304) — harmless, because the sink is bounded: the victim keeps its speed, so
the pair stays locked but the economy is capped.

### The proof — 11 pins, three arms

- **5 pure mirror pins** — `bumpEpLoss` hand-copied bit-exact: full sink while
  the budget lasts, clamp to the remaining budget, spent budget → sink 0 with
  the toll still paid, `null` loss stays `null` (a graze never touches the
  ledger), and the arity pin (2 scalars in — no game state to draw rng from).
- **3 wiring pins** — a forced SUSTAINED contact (`grindRun`: hull 1 rams hull
  0 and holds the gas; both human so `rivalPad` never runs): ≥ 100 law hits in
  one episode, `sinkSum <= BUMP_EP_SINK + 1e-9`, and `sinkSum > BUMP_EP_SINK
  − 0.1` — the cap actually BINDS (measured sinkSum: exactly 1.500).
- **3 episode-reset pins** — the ledger fills to the cap during the lock;
  separation ends the episode (ledger → 0); a fresh episode pays again (the
  cap is per-episode, not per-race).

- 562/562 (551 + 11). Win gates held with the cap in place: sunny
  [1, 7, 42, 99, 1234] + storm P1 on every seed; storm seeds 42/99/1234 carry
  contact where the cap binds, yet P1 holds.
- Proven it can fail — `bumpepcap` (`const capped = loss`, the cap bypassed)
  and `bumpepnobud` (the ledger never accumulates). Both are WIRING mutants:
  `bumpEpLoss` stays intact, so only the wiring pins can see them — that is
  the point; the tail lived in the ledger, not in the law.

## Rung 46 — the handstand's window fits the honest air (#6921)

Rung 44's honest clock cured the tau lie and left the handstand measured and
open: the committed air a FULL charge costs was 1.364 s (0.164 s nose-down +
3 × 0.4 s steps) against a post-law armed ceiling of 0.70–0.72 s
(probe-tidal-air-census: RIVAL1 max 0.72, RIVAL2 max 0.70, p50 0.02). The
window never fit again — the advertised 3/3 handstand (+450 and the 0.34
sprint charge #3281 promised for the hardest commit) paid ZERO across 12
races; only chunks 1–2 ever landed. The launch law was off limits (rungs
20–25 saturated), so the cure is rung 23's own shape at the new ceiling: one
measured constant.

### The change (`sim.js`, one constant)

`HAND_STEP 0.4 → 0.16` — the largest 0.01-granularity step whose window
(0.164 + 3 × 0.16 = **0.644 s**) fits the 0.70 s armed ceiling with ≥3 ticks
(0.05 s) of margin: (0.70 − 0.164 − 0.05)/3 = 0.162. Trick economy holds:
0.644 > spin 0.598 > flip 0.517 — the hardest commit is still the longest
wind-up. Launch, sea and exit laws untouched; zero rng (the step is a
constant, the lockstep stream never moves).

### The proof — 567/567, the mutant and the census

Post-cure census (`probe-tidal-air-census.mjs`, mirrored `HAND_STEP` 0.16):
the full charge pays — hand-armed 3/3 banked **3 across 12 races** (RIVAL1 1,
RIVAL2 2; the old law paid 0, partials only), and 25.3%/20.8% of rival airs
now fly the window. The pins (tidalcheck): the arithmetic window-vs-ceiling
pin (hand-copied census constants: 0.644 ≤ 0.65), the forced-skim wiring pin
at the measured ceiling (vy=2.8/lift=0.6 → a 0.767 s air pays 3/3 and banks
the 0.34 — under the old step this same air paid ONE chunk), the hand-copy
match, and the rung-8 mirror re-fit at `HS = 0.16`. Win gates held — 567/567,
the autoPad P1 gates on both bays included. Proven it can fail —
`handstep40` (the step back at 0.4: window 1.364 s > the 0.70 s armed
ceiling; the rung-23 mutant `handstep50` retires into it) reddens 4 pins,
the wiring pin reading pays=1 boost=0.00 — the disease, exactly.

## Rung 47 — THE HOP: A was dead on the water (#6969)

Wave Race 64's jetski has two verbs on the water and this bay shipped one.
`pad.a` was read in exactly one place — inside `if (c.airborne)` (the spin) —
so on flat water the A button did nothing at all. The controls line promised
"SPACE / A in the air", the sunny bay rarely launches (crest-kick airs need
speed > 7.5 over a falling face), and the scoring half of the game read as
broken to anyone who never caught a crest. A previous session's idle-kick
declined this as a phantom; the field says otherwise — the verb is simply
absent, and WR64's trough-skip is the second half of the water law.

**The law.** One press = one hop, and nothing else:

- **Edge-triggered**: `c.aWas` remembers the pad's A at tick end, so a held
  button is one hop, not a lever (`hopedge` mutant: the edge dies, held A
  hops forever — red).
- **GO-gated and finish-gated**: `gs.lightPhase >= 1 && !c.finished` — the
  false-start lights hold, the coasting hull stays down.
- **`HOP_VY = 2.2` m/s** — apex ~0.25 m, ~0.45 s of air on flat water. The
  kicker launch keeps priority: the hop is an `else if` after the launch
  branch, so a fast hull over a falling face still sends higher.
- **`HOP_CD = 0.55` s**, set at ANY touchdown (hop or send) and burned on
  the water — the re-hop is a breath, not a stutter.
- **The skip is not the send**: `c.hopAir` rides the whole pay chain — the
  handstand chunks, the flip/spin/barrel pays, the sprint-charge banks and
  the hang-time bonus all read `!c.hopAir`, and `lastLand` stays `'plain'`.
  A flag, not a tuning: real-water air varies (a falling face lengthened the
  probe's max hop air to **1.317 s**, past every trick window 0.324–0.598 s),
  so the pay gate cannot live in the windows. `hopairpay` mutant: the spin
  gate forgets the flag — the hop banks a trick, the skip becomes the send —
  red.
- **Chatter-grade pop** (`POP_FLOOR`), a `{t, type:'hop', id}` event for the
  hull-0 voice, zero rng, `stateHash` untouched — `hopAir/hopCd/aWas` never
  ride the stream.

**Harness safety, proven not argued**: `autoPad` sets `a` only mid-air,
`rivalPad` keeps it false grounded, `landingDiscipline` returns the pad
untouched grounded — so every win/lockstep pin rides byte-identical streams.
The 602 baseline pins passed unchanged before the 10 new hop pins were added
(612/612), including the autoPad-never-presses-A-grounded invariant and the
rivals-never-hop census.

**The field** (`npm run hopprobe`, 12 seeds × 2 bays, 24 races a mode):

- a calm rider tapping A every 1.5 s fires **30.0 hops/race**; air mean
  0.414 s, median 0.383 s, max 1.317 s (the troughs float);
- the exit law bills hop landings like any touchdown — mean loss **3.3%**,
  median 2.4%, max 12.5%, CHEAPER than the same races' natural landings
  (3.9% / 3.2%): the skip is a cheap verb, not a punishment;
- the race cost: tap riders finished **mean +2.54 s slower** (median +1.31 s,
  slower on 21/24 pairs) — air-fenced steering (×0.35 authority) means a hop
  is a LINE tool, not a speed tool; hop the trough, not the chicane;
- the masher (A every 5 ticks) tops out at 60.7 hops/race — exactly the
  cooldown's 2× over the calm rider — and 24/24 spam runs re-hash identically.

**Presentation**: `sfx.hop` — a dry spring blip under a thin spray, smaller
than the launch pop (the send keeps its voice); no HUD pop line (a verb, not
a score); the attract ticker leads with `TAP A ON THE WATER = HOP · SKIP THE
TROUGH`; the registry controls + description name the verb.

**Honest gaps**: the hop lands on the plain splash — a hop-specific spray is
polish, not law; ~~rivals and attract never hop (the hop is the player's
verb until a rung earns it a rival)~~ **CLOSED by rung 51 (#7041)** — the
pack skips the trough through this same law; the pop/absorb pipeline gives
the hop its generic rise, no hop-specific pose nuance yet.

## Rung 48 — THE QUIET SKIP: the wind-up learned the pay gate (#6980)

Rung 47 gated every PAY branch on `!c.hopAir` — but the WIND-UP still ran.
Inside `if (c.airborne)`, held A kept adding `TRICK_RATE * DT` to `c.spin`,
pinned steer kept adding barrel, brake kept committing flip/handstand, and
the renderer follows those fields: a player holding A through a hop watched
the hull yaw ~**225°** across its 0.414 s mean air (**717°** on the probe's
1.317 s max) and banked nothing — a trick that could never score, drawn in
real time. The never-dry rung filed this as the weakest stage on the board
(score 2): the skip was dry on the books and wet on the screen.

**The law.** WR64's own verb — the ski winds no tricks in hop air. One gate:
the whole airborne trick block (spin, barrel, flip, handstand, grab) now
sits inside `if (!c.hopAir)`. Send air is untouched — a kicker launch still
winds all of it — and the redundant inner `!c.hopAir` on the handstand pay
check stays (belt over the gate's braces).

**Proof it can fail.** tidalcheck pin block 12, five pins: held-A hop winds
zero spin (12a); pinned steer through the hop winds zero barrel (12b); the
brake+gas combo winds zero flip/handstand and leaves `grab` 'none' (12c);
and the SAME inputs on a forced SEND air still wind spin + barrel +
handstand + grab (12d/12e) — the gate is hop-only, not air-only. Baseline
630/630 (625 + the 5 new pins). `spin/rollSpin` DO ride `stateHash`, so the
byte-identity of the old pins is a construction, not a hope: every stream
rides autoPad, which never presses A grounded, so `hopAir` never rises there
and the gate is inert on all 625. Mutant `hopwind` (`if (!c.hopAir)` →
`if (true)`) reddens the block — caught, tree restored.

**Browser leg (advisory).** The DEV hook drives it: one synchronous evaluate
owns the clock (`T.press`/`T.step` — a real keydown is async, and the rAF
loop races between our own samples). The wrinkle the seed retry answers: a
hop on a steeply RISING face is swallowed — the surface climbs past the
2.2 m/s pop within a tick — so each seed is a fresh wave field and the proof
retries until a seed yields real air. Seed 7 gave 10 air ticks: maxSpin /
maxRoll / maxFlip all **0** with A held and brake+steer pressed through the
air, `grab` stayed 'none', landing `lastLand` 'plain', hop census 1, score
0, zero page errors. (`sendLandings` is GLOBAL across crafts — reported,
never asserted; a rival's send would contaminate it.)

**Side effect, intended**: the spin-driven splash gate (> 0.3 rad) no longer
fires on the quiet skip — the hull lands plain, and hop landings keep their
own `sfx.hopLand` voice (#6972 item 5).

**Honest gaps**: hop physics untouched — the wind-up was cosmetic input on
top of a launch the gate never touches; ~~rivals and attract still never hop
(the #6972 QA backlog owns those)~~ **CLOSED by rung 51 (#7041)**; the
`craft()` hook now reads `spin/rollSpin/grab` so this leg can watch the hull
stay quiet.

## Rung 49 — the breath remembers one press: the hop cooldown stops eating inputs (#6985)

Rung 47 shipped the hop with `HOP_CD = 0.55 s` burned **on the water** at any
touchdown ("the re-hop is a breath, not a stutter"). The hop branch read
`pad.a && !c.aWas && (c.hopCd || 0) <= 0`, so a press that landed **inside the
breath was silently dropped**. The rider who tapped A the instant the hull
touched — the most natural timing there is, they just watched it land — got a
dead button; the hop only came if they happened to press again after the full
0.55 s. Rung 47 measured the masher's *rate* cap (60.7 hops/race ≈ the
cooldown's 2×) but never counted the **eaten presses**: every press inside a
breath was input the player made and the game threw away.

**The law.** The breath remembers one press — one slot, no timer, no new
constant:

- **Arm**: a grounded, GO-gated (`lightPhase >= 1`) press edge that arrives
  while `hopCd > 0` stores itself in `c.hopBuf` (one slot; a later press
  replaces — the breath remembers ONE press, not a count).
- **Fire**: the hop branch now reads `((pad.a && !c.aWas) || (c.hopBuf || 0) > 0)
  && (c.hopCd || 0) <= 0` — a fresh edge OR a stored press fires the hop when
  the water is ready; firing clears the slot (`c.hopBuf = 0`).
- **Every rung-47 law survives byte-for-byte**: edge-trigger (one stored press
  = one hop, never a lever — `aWas` still consumed), GO-gated at arm AND fire
  (false-start presses stay eaten), grounded-only (the arm branch lives in the
  grounded `else` — air presses belong to the air, they spin/trick and are
  never buffered into a hop), skip-not-send (the buffered hop lands like any
  hop; `hopAir` still rides the whole pay chain). `hopBuf` joins
  `hopAir/hopCd/aWas`: not hashed, never rides the wire, `|| 0` snapshot-guarded.

**Harness safety, proven not argued**: `autoPad` never presses A grounded and
`rivalPad` keeps it false grounded (rung 47's own census, pins 8+9) — so
`c.hopBuf` is 0 in every baseline stream and the fire condition reduces to
rung 47's original edge test. The baseline win/lockstep pins pass unchanged;
tidalcheck is 634/634 with pin 5 rewritten (the breath now DEFERS an instant
re-press and fires it with no new edge) and four new pins (13 slot-clears /
not-a-lever, 14 one-slot-not-a-count, 15 reds-never-arm, 16 air-belongs-to-
air). Two mutators prove the check can fail: `hopbuflever` (the stored press
never clears — one press hops forever → red) and `hopedge` (the edge dies —
held A hops forever → red, retargeted to the new fire condition).

**Honest gap**: the buffer honors the press; it does not change the hop's
economics. The breath is still 0.55 s between hops, so hopprobe's numbers (tap
riders finish slower, air-fenced steering) still hold — the buffer only stops
eating inputs that were already legal, it never adds a hop the cooldown would
not have allowed.

## Rung 50 — the squall's passing is heard: `frontDone` gets the bay's closing voice (#7017)

**The disease (the silent-sim-event class, #6981/#6986/#6992).** TIDAL RUSH's
squall cycle is a four-beat bookend and three beats spoke: `swell` (inbound —
the rising 90→210 Hz sweep + `SQUALL INBOUND — LAP N`), `rain` (the hull in
the band — the wind sweep + `IN THE SQUALL`), `flash` (lightning — thunder).
The fourth — `frontDone`, the front clearing the far side and the sea table
actually swapping (`gs.seaCur = gs.seaTarget`) — had **no consumer**: the
drain loop's own comment listed it among "the bay's own voice", the attract
text taught the law ("A SQUALL CARRIES THE NEW SEA ACROSS THE BAY") — and
then the promise landed in silence. The moment the water underneath the hull
becomes different water is the one moment that is quiet.

**The cure — one branch, render-only.** `drainEvents` answers `frontDone`
with `sfx.frontClear`: the inbound rise played in reverse (210→90 Hz sine,
0.9 s) at a release gain (0.11, under swell's 0.16) — the squall leaves the
way it came, quieter — plus the closing pop line `SQUALL PASSED — THE NEW
SEA` that answers swell's inbound one. No sim change: `frontDone` was
already in the event stream, unconsumed — seeded replays stay bit-exact.

**Harness safety, proven not argued**: the branch is render-only (drain
side-effects, never the sim), so every pinned stream is byte-identical by
construction — the shape #6992's gold-wall clank used. Two pins: the
section-15 storm race now counts `frontDone` and proves every one lands on
the swap tick (front gone, live sea byte-exact the new table — a front
force-completed by the next lap's re-roll emits nothing, "never two fronts",
so the count is fronts-that-crossed, not fronts-raised); and the renderer
source-pin proves `drainEvents` carries the branch (voice + pop), the
arkanoidcheck/#6992 shape. Red-proven by hand: the branch removed → the
source-pin reddens, restored → green.

**Honest gap**: the voice marks the NATURAL crossing. A front force-
completed by the next lap's re-roll (sim.js:930, "deterministic snap, never
two fronts") stays silent — that moment's announcement is the re-roll's own
`swell` (the new front carries the new sea), so there is no second law to
hear. The closing pop does not carry a lap number (the event is untaged —
the bay's voice, like `flash`); the inbound line keeps the lap.

## Rung 51 — the pack learned the skip: rivals hop the TROUGH (#7041)

Rung 47 shipped the hop as the player's verb, and its honest gap named the
residue: rivals and attract never hop. The never-dry board scored the stage
on it (#6972 backlog item 2, shipped via #7041): the water had one grammar
the CPU never learned. WR64's own rider hops troughs on the straights — the
skip is part of the water, and a pack that reads the sea for attitude and
line but never for the dip ahead was disciplined and blind at once.

**The law.** `readTrough(gs, c)` — pure, zero rng draws, the lockstep stream
never moves — samples the SAME front-mixed table the attitude laws ride: the
dip `HOP_SEE` 3 m + 0.3·speed ahead, the rise `HOP_FAR` 5 m past the dip.
In `rivalPad`, on the boost condition's own straight signal (`|d| < 0.25`),
a grounded, unarmed, un-finished rival past its breath (`hopCd <= 0`) skips
when `drop > HOP_DIP` 0.4 m AND `rise > HOP_RISE` 0.3 m — the SHAPE decides:
a fall alone is a crest face to steal speed from, the rise is what makes it
a trough to skip. Everything after the press is rung 47's UNCHANGED hop law
(`pop = POP_FLOOR` 0.12, `vy = HOP_VY` 2.2; the GO gate, the edge, the
breath and the hopAir pay gate untouched); the `trickArmed === 0` fence
keeps rung 48's quiet-skip discipline — the hop never steals a winding
trick. The rivals learned WHEN, not better.

**Send vs hop (the rung-38 split).** Rung 38's launch log pinned the SEND
band law on every launch — once rivals hop, the same airborne rising edge
carries both verbs and the send pins redden. The log now tags
`hop: c.hopAir`; the law/crossing/saturation loops iterate `sends` only,
and a new pin holds the split: every hop rides `pop === P_FLOOR &&
vy === HOP_VY` exactly. The send stays the rival's marquee air.

**Measurements** (census pins, full races on the win-pin stream): 7–13 skips
per rival per race — seed 42 sunny measures 7/8, seed 7 storm 9/12; the band
[5, 18] carries both. The shape-blind read explodes to 23–45 and reddens
the band. Hero P1 on every census run; the win pins' rank + time bounds held
in the 652 run — the pack's new verb never costs the player the win. (The
design probe measured hero times byte-identical on 8 of 10 runs; the other
two moved where a hopping rival shares the hero's water under the contact
law — rank 1 on all ten.)

**Proof it can fail.** tidalcheck block 9 (section 30), baseline 652/652:
9a the READ — bit-exact against an independent water.js re-derivation with
hand-copied constants, pure (zero rng draws), and under a live front the
read is the MIXED table, not either: the leg re-rolls `seaTarget` (the
sim's own lap-cycle shape) and parks the hull mid-band (w ≈ 0.5, where
`mixHeight` is the crossfade, gains √(1−w)/√w) — the mixed drop must differ
from BOTH outgoing and incoming tables by > 1e-6, or "mixed" is untestable
(the first front leg died exactly there: `seaCur ≡ seaTarget` bit-identical
makes the w ≥ 1 path return pure next). 9b the FENCES on a deterministic
replay of the first hop's PRE-PRESS state (the post-hop state is blind —
`!airborne` masks every fence): a fresh replay per leg (`rivalPad` draws
throttle jitter), `trickArmed = 0; vy = 0` so each leg reads the law's
guard, not wave luck — armed, airborne, finished, in-breath and off-straight
legs all stay silent, and the unmutated state fires. 9c the CENSUS band on
both bays with rank === 1; 9d the constants are exported law. Mutants:
`hopshape` (the shape dies — any drop fires) → the census reddens (23–45)
plus the expected air-dependent collateral, 644/652; `hopfence` (the
unarmed fence dies) → exactly one failure, the fence leg, 651/652. Both
caught, tree restored.

**Attract**: `attractPad` wraps `autoPad` for slot 0 only and the law rides
`rivalPad` — the attract preview's rivals hop too, through the same fences;
no attract pin moved.

**Honest gaps**: the census band [5, 18] is measured, not derived — a future
sea change that legitimately shifts rival counts reddens it, and that is the
pin's job; the law reads only the dip-and-rise PAIR (a one-sided trough is
never skipped — WR64 grammar: the rise is the skip's promise); rival hop
audio is the player's own `sfx.hop` (correct — same verb, same voice); and
the law rides the straight's boost signal, so a rival mid-corner never
skips — the counts are straights-only by construction, not by census.

## Rung 52 — the seat press is a start, not an input (#7070)

Rung 36's honest gap named the residue: the transition-trap — a player who
starts the race with the gas key holds it through the reds and pays the
choke for an input the game itself solicited. Every menu says `TAP / PRESS
ANY KEY`, and on the attract screen `KeyW` (plus `KeyS`, `KeyA`/`KeyD`,
`Space`, `Shift*`) falls through to `startRace()`; on the over screen the
#6168 menu intercepts are attract-only, so `ArrowUp` starts the retry AND
lands in `keys` as throttle; on the series sheet any key but ◀ ▶/Tab starts
the next race (or retries the eliminated season). WR64's haul-back punished
holding the GAS at the line — it never punished the button that entered the
race. The lights were right; the shell was handing them the wrong press.

**The law.** `swallow` — a Set beside `keys`, shell-side, zero sim surface.
At a seat press — the attract/over `startRace()` call, the `seriesAdvance`
path when the sheet's voice actually started a race (`screenRef === 'play'`
separates it from the ◀ ▶/Tab consumes and the quits-to-the-bay paths), and
the DEV `press` hook — every key held at that moment joins `swallow`.
`readPad`'s keys legs read through `down(code) = keys.has(code) &&
!swallow.has(code)` — the one gate; the touch-holder legs never needed it
(VirtualControls is `visible={play && !paused}` — the pad is not a start
vector). `onKeyUp` (and the DEV `release`) clear the code. Key-repeat cannot
resurrect a swallowed press: repeats re-add to `keys`, but the screen is
already `play` and `down()` keeps filtering until the physical lift. A fresh
press after the seat is input again — deliberate throttle through the reds
still marks and still pays. `JUMP_TH`/`JUMP_T`, `jumpArm`, `startRaceWith`:
untouched (#6792 precedent — game-side only).

**The proof.** `tidaldrive`'s #7070 leg (world-time chunk-step, leg 1's
shape, after the HUD check): start with `keyboard.down('KeyW')` on attract
and hold through the reds + GO — `pad().throttle === 0` while held and
`penalty !== true` past GO; lift + re-press — `pad().throttle === 1` and
speed builds (the eaten key returns as gas); start again, lift mid-reds,
fresh re-press before GO — `penalty === true` (the law is untouched by the
swallow). Leg 1 (#6788) is unchanged and stays green: its click-start
swallows nothing, and ArrowUp is not the start code there. `tidalcheck`
gains three shape pins: the three seat-press sites sweep the held keys, the
lift clears the swallow (keyup + DEV release), and `keys.has(` survives
exactly once — the swallow gate itself.

**Honest gaps**: #6513 closed the tap half of this gap — the tap sites
(`startRaceRef.current`: the series sheet's voice and the offline start)
now sweep exactly like their keyboard twins, so TAP / PRESS ANY KEY never
hands the lights a menu-steering key either (the pin counts five sites).
The net-room lobby paths keep the lights' law, and that is the verdict,
not an oversight: the net kickoff is a network ceremony — a 'go' that
lands on each box asynchronously, not a local seat press — and a sweep at
`startOnline` would change lockstep input law that only a two-box net
harness can prove. A swallowed press held through the whole reds reads as
no gas even if the player meant it as gas (the lift is the re-declaration
— the lights teach it); and the sweep eats EVERY key held at the seat
moment, not just menu keys — a player resting `KeyS` while pressing Enter
to start gets a brake-free first tick, the intended trade of "the seat
press is transition".

## TT split times (#6861 item 2) — the book learns your gates

WR64's read trials split against the book **during** the run; the cabinet's
book only knew a final time. Item 2 teaches it the gates. No sim law touched —
the ledger rides events the sim already emits:

- **The ledger**: only FINAL-lap clean passes in TT mode write `runSplitsRef[i]
  = e.t * DT` (the event's integer tick × the sim clock), guarded by the same
  `finalLap` test the chip's delta rides — one declaration, two readers
  (#10286 rank 3). The book is a like-for-like ledger: a gate passed clean on
  an earlier lap but missed or skipped on the final lap keeps NO entry, because
  the old last-pass-wins ledger kept the stale earlier-lap entry and the next
  run's final-lap delta read against it — a lap-scale phantom (framed:
  G3 +23.90 / G4 −29.58 on a ~26 s lap while every other gate sat inside ±4 s).
  A gate with no final-lap pass stays a hole; a hole survives into JSON as
  `null` and the loader's `every(finite && > 0)` rejects the array — a record
  run with skips banks its time but not its splits, never a poisoned book. A
  clean run is a no-op: every gate has a final-lap pass, so the guarded write
  books all ten.
- **The book**: `tidalrush.tt.splits.<course>` holds the record run's ledger,
  written under the SAME `if (record)` guard as the best time (#6861 item 9's
  DNF law), and `clearTTBest` erases both keys together. An old book (record,
  no splits) loads as `null` — the chip then shows raw gate numbers, never
  deltas.
- **The chip**: a new `hud.split` chip under the rank/BEST chip — TT-only by
  construction (the write is inside the TT guard; outside TT it stays at
  opacity 0, the series-chip idiom). Green `#6ee7a0` at or under the book,
  red `#ff8d80` over, its own 2.2 s fade so it never fights the pop.

Proof: tidalcheck's "#6861 item 2: split times" section (15 pins) — the
loader validation, the same-guard write, erase-clears-both, one ledger
writer, one book load at the TT start, the chip's TT-only write and restart
clear; plus per-bay sim legs on the fixed courses: passes carry integer
ticks, gate seconds strictly increase, all 10 gates land in the ledger, and
**the last pass IS the clock** (|last − finishT| < 1e-6 — the line is a
gate, measured 3e-12 on both bays). The `ttdnf` mutant (the record guard
dies) reddens the ledger pin alongside the DNF pin. 590/590. The "#10286
rank 3: the final-lap book law" section carries the fix's pins and the
repro: the guarded-write pin (one finalLap, two readers), and storm sim legs
that force the skip on the sim's own law (the hull placed past the line,
G3 judged −1 with no pass event), measure the old law's stale lap-2 entry
(loader-accepted) against the new law's hole (loader-rejected → raw times),
print the lap-scale phantom the old book would show the next clean run, and
prove the clean-run no-op. The `ttsplitlap` mutant (the guard dies) reddens
the write pin.

## Ghost of the best run (#6861 item 1) — the record runs beside you

WR64's trials read the book *during* the run; the cabinet now races it.
Presentation only: zero sim-law, control or difficulty change.

- **The trace**: a record-candidate TT run pushes the hero hull's
  `{x, z, y, heading}` every sim tick into `ttTraceRef` (memory only, capped
  at `TT_GHOST_MAX` = 30000 ticks ≈ 8 min). DNF/quit never writes — the
  capture gate is `playing && !net.active && !series`.
- **The book key**: on the record branch only (the same `if (record)` guard
  as the time and the splits), the trace is quantised (pos ×100, heading
  ×1000) and saved to `tidalrush.tt.ghost.<course>`; `clearTTBest` erases it
  with the other two keys.
- **The replay**: at the TT start the ghost loads once into `ttGhostRef`
  (parsed flat arrays, never re-parsed per frame) and one translucent hull
  (`makeSki`, opacity 0.35, no flame, reflection layer excluded) follows the
  trace at `gs.tick - 1`, hiding at the trace's end or whenever TT stops.
- **The proof**: tidalcheck's "#6861 item 1: ghost" section (12 pins) — the
  capture gate, the one save site inside the record guard, the erase-clears-
  trio, the parse-once load, the tick-indexed replay. The `ghosterase`
  mutant (erase loses the ghost key) and `ttdnf` (record guard dies) each
  redden the section.

## #6861 item 5 — the third water: STORM II, the measured third TT course

Rung 40's honest gap: TT rides the two bay courses only. Item 5 adds a third
fixed course — **not** a third weather bay (that would need new sky/sea
tables re-measured, builder-scale art work): a third measured `(bay, seed)`
entry in a flat `TT_COURSES` list, worn by the same picker.

### Method first — the rung-39 measured envelope (the issue's binding law)

The issue forbids deriving a seed constant from the math (the GATE_JITTER
lesson: non-monotonic pin scans). The probe swept **64 seeds
(0x74740003–0x74740042) × both bays** with autoPad as the drivability proxy:
128/128 finished, 123 clean; the pathology signature is a >9.6 s worst-gate
silence. Winner: **seed 0x74740017 on storm** — clock 74.2 s, worst gate
silence 4.0 s (shipped baselines: sunny 73.9 s / 6.35 s, storm 77.5 s /
6.57 s), 30 passes, 0 misses, and a gate layout distinct from both shipped
courses. Distinctness is pinned on the gates' x/z, never on `stateHash` —
stateHash mixes sea/rng but NOT geometry, so a shared-bay pair proves nothing
through it.

### The change

- **sim.js**: `TT_SEEDS` → `TT_COURSES` — three `{ key, bay, seed, name }`
  entries: `sunny`/SUNNY, `storm`/STORM, `storm2`/STORM II. The first two
  entries are byte-identical to the old bay seeds, so the existing book keys
  (`tidalrush.tt.sunny`, `tidalrush.tt.storm` and their `.splits.`/`.ghost.`
  siblings) carry over untouched; STORM II opens `tidalrush.tt.storm2`. No
  sim law touched — `buildCourse(seed)` already took any seed.
- **index.jsx**: the book/ghost/splits key functions take the COURSE key and
  `clearTTBest` erases all three. In TT mode the picker's bay chips become
  the three course buttons and ◀▶ cycles courses (race/series keep the
  two-bay law; a net room keeps the bay law too). The preview, the record
  book (three columns), RESET (erases every course, two taps) and the finish
  sheet all read the chosen course; the sheet keys off `ttCourseRef`, not
  `gs.stage` (which stays the bay for rendering). `pickMode('time')` lands
  on the first course of the bay the picker already shows. New DEV hooks:
  `pickCourse` + `ttCourse`.

### The proof — 610/610

- tidalcheck's TT section loops over `TT_COURSES`: per-course seed/bay pins,
  rebuild determinism, per-course autoPad P1 + 45–140 s clock, and the
  splits/ghost legs labeled per course — plus the two new item-5 pins: the
  three seeds distinct, the three gate LAYOUTS distinct (x/z). The `ttdnf` /
  `ghosterase` mutants were rewritten against the course keys and still
  redden their sections.
- tidaldrive's TT leg: real keys cycle ◀▶ through all three courses (the
  preview follows the chip), race SUNNY on its fixed seed (the book writes
  `tidalrush.tt.sunny`, run 1 + run 2 + the DNF sibling), then the new
  STORM II leg clicks the third chip, verifies seed 0x74740017 on a solo
  field, races it under the autopilot, and the book's third column writes.

## QA #6907 item 2 — the contact economy READS: no line is forced

The rung-45 census left sunny bay at **zero contact** — the AI lines never
converge, and the honest residue is to report that, never to force contact
(fidelity beats provability: a staged lock would be a course/line change). The
presentation answer has two surfaces, neither touching law, course or lines:

- **The attract cycle teaches the law.** One new line rides `AttractMessage`:
  `RAMMING PAYS · ONE LOCK, ONE BUDGET · THEN FREE`. Sunny's preview can never
  stage a lock, so the copy carries the rule; storm's preview shows the real
  thing (storm carries contact naturally — the census's 13 episodes).
- **The HUD names the flip.** The throttled `bump` event now also writes the
  pop line on a **capped-state flip** — never on every tick, so a 5 s grind
  says it twice, not 25 times: the first hit reads `RAMMED — TOLL PAID`, the
  spent-budget shove reads `SHOVED — NO DAMAGE`. It mirrors item 1's capped
  voice; "shoved, no damage" reads as the rule on the eye too. **No
  episode-budget meter** (item 3's open question, decided here): the voice,
  the pop and the feel carry the economy — a meter would imply a precision
  the game shows nowhere else.

**The proof — tidalpadcheck leg 8, extended.** A MutationObserver on the pop
element (`data-hud="pop"`) records every tell written during the touch-driven
forced lock — the game overwrites the pop channel with gate/trick lines, so
polling would race it. The leg now fails unless BOTH states appear; the PASS
line carries `HUD tells=<n> (paid=… free=…)`. `sim.js` untouched — no law or
gameplay change; the census and the 11 rung-45 pins are unaffected.

## Honest gaps (rung 3)

- **BAY SERIES (#6168) — honest gaps, later slices:** ~~no WR64-style
  qualification/elimination~~ **CLOSED by slice 2 (THE CUT)** — after race 2
  the bottom hull on the carried table is struck (`theCut` in `series.js`;
  hero cut = ELIMINATED screen, retry on the same base seed; CPU cut = races
  3–4 run with 2 hulls); ~~no season pause menu~~ **CLOSED by slice 3**
  (WR64's Continue/Retire/Restart/Quit ride `PauseOverlay` — `Slash`/`?`
  opens the championship menu, ▲▼ walk, Space picks; RETIRE settles the
  round at zero for the hero, START FROM BEGINNING replays the GP from race
  1 on the same seed with the table cleared, QUIT returns to the bay);
  ~~no best-time records~~ **CLOSED by slice 3** — a finish beats the
  hull's own carried best (`recordRows` in `series.js`), the sheet carries
  a BEST column and a RECORD badge; retired/DNF never record;
  ~~touchdown was a flat 0.985 whisper~~ **CLOSED by slice 6 (THE EXIT)** —
  the splash now pays for the hull's state at touchdown (`exitMultiplier`
  in `sim.js`, pure): commit (throttle/brake — post-penalty, so a missed
  gate also costs the clean exit), level (lean) and softness (the captured
  impact) blend into a quality that keeps ~~92–100%~~ 80–100% of the way
  (#6168 floor rung — the measured bite, below). Gas held and
  the hull straight drives out with ALL of it (WR64: "land parallel to the
  water, gas on"); a brake bail, a hard lean or a slammed descent hands the
  water the difference. Zero rng — the lockstep stream never moves. Pinned
  by 19 §21 pins: bit-exact corners and ladders against hand-copied law
  constants, plus two forced landings verified against a full float-op
  mirror of the touchdown tick; six mutants (`exitflat`/`exitnobrake`/
  `exitflip`/`exitnolevel`/`exitmin`/`exitwhisper`) proven red — two of
  them also break the autoPad storm win, the law genuinely carries
  winnability.
  ~~the autopilots have no landing discipline~~ **CLOSED by rung 8** —
  `landingDiscipline` in `sim.js` (pure, zero rng) shapes BOTH heads through
  every descent: the ballistic clock (`timeToWater`, the same front-mixed
  surface the hull samples) releases a trick commit once the bank is made or
  the wind is unreachable in the air left, floors the gas at 0.55 through the
  descent (a winding flip keeps its eased gas — gas over brake-alone reads
  handstand), and tapers the bar to parallel in the final 0.45 s window.
  Measured over the nine pinned seeds: unpaid brake landings 6.2%/4.5% →
  0.0%/0.0%, mean exit quality 0.746→0.826 sunny / 0.799→0.885 storm, field
  speed lost at exits −34%/−40%, hero P1 on all nine (rival-only discipline
  flipped the win pins, so the head learns the same law). Pinned by 22 §23
  pins plus the forced long-air grab contract (race air on the pinned seeds
  is too short for a CPU pitch verb by design); six mutants
  (`discflat`/`discauto`/`discflip`/`discgas`/`discsettle`/`discblind`)
  proven red. ~~the ballistic clock lies about crest airs~~ **CLOSED by
  rung 44 (#6892)** — `timeToWater` assumed the water holds its height, but
  launch only ever happens over a falling face, so the real air outlasts the
  estimate: static τ₀ read 0.00–0.34 s on armed-2 airs with 0.42–0.70 s of
  actual air, and every armed pitch commit released at its first evaluation
  — BACK FLIP +300 and HANDSTAND 3/3 paid zero across 12 races × 3 hulls
  while flat spins paid 93. The honest clock root-finds the true crossing
  (hull projected on frozen velocity, surface re-sampled at the projected
  point with the front advanced): median |err| 0.01 s, p90 0.02 s against
  recorded air. Post-law the rival flip airs bank 6/9 and 2/26 (were zero),
  unbanked charge per race drops to 1.19/1.98, and the rung-20 launch floor
  is recalibrated 40 → 38 (measured 39.1 — the honest tau shifted the
  air-throttle coupling; the pin's intent holds). Pinned by a bit-exact
  hand-copy mirror + the disease pin (static 0.490 s vs honest 1.003 s on a
  measured crest air); `frozensurf` + `discblind` proven red. ~~Still open:
  the handstand — air-starved, not tau-starved (1.364 s of committed air
  needed, max armed air 0.70–0.72 s post-law), and the launch law is off
  limits (rung 20–25 saturated).~~ **CLOSED by rung 46 (#6921)** — the cure
  is the trick economy, never the launch: `HAND_STEP 0.4 → 0.16` puts the
  window (0.164 + 3 × 0.16 = 0.644 s) inside the 0.70 s armed ceiling with
  3 ticks of margin, and the advertised full charge pays (census: 3 full
  3/3 handstands across 12 races, was 0; the 0.34 sprint charge banks).
  Rung 46 section above.
  ~~Honest gap: the 92%
  floor is inferred from the manual, not measured off WR64 footage~~
  **CLOSED by the floor rung (#6168)** — footage cannot measure it (the
  original shows no explicit landing-scrub mechanic), so the floor is OURS,
  measured off the sim and pinned: at 0.92 the bite never fired (nine
  pinned seeds: mean exit loss 0.152 m/s ≈ 1.3%, worst real landing
  q=0.404 lost 4.8%, the theoretical worst corner — brake + full lean +
  slam, q=0.11 — only 7.1%; landings were free). The measured
  counterfactual sets the law at **0.80**: the worst corner now scrubs
  17.8% (~2 s of race), a sloppy tail ~12%, mean loss doubles to 0.302 m/s
  (max 1.63) — and 9/9 hero wins both bays hold, the disciplined middle
  (q≥0.85) stays within 3%, a clean exit still keeps ALL (EXIT_MAX
  untouched — the manual's rule). Owned, pinned, never inferred again: two
  rung pins bracket the window (too deep reddens the balance pin, too
  shallow the bite pin) and `exitwhisper` proves the old whisper returns
  red. The exit's visual
  signature already shipped (#6396: a bow rooster scaled by (q−0.7)/0.3,
  plus a seat-only drive-out tone), so a disciplined field visibly roosters
  its clean exits; ~~what stays open is the hull's reflection on the water
  plane~~ **CLOSED by rung 9** (a real planar mirror — engine note above).
  ~~the GP promises four distinct races and ships the same ellipse four
  times~~ **CLOSED by rung 39 (#6847)** — `buildCourse` ignored the seed's
  layout and every seed raced one fixed ellipse; gates 1..9 now slide along
  the SAME ellipse inside their slot (angular-only jitter, GATE_JITTER = 0.08
  — the measured envelope; 0.10+ grows stuck-in-the-chicane races), gate 0
  stays pinned so the grid never moves, and the jitter chain is local to the
  course (zero new draws in the lockstep stream). Pinned by 9 §1b pins + the
  `courseflat` mutant; every GP base lays four distinct races.
  Still missing: nothing queued on the #6168 chain beyond rung 13 — rung 11
  took the headland anchor, rung 12 the rim judgement and rung 13 the
  post-finish phantom gates, all off playtest/probe measurement (above);
  ~~the next rung again needs a fresh measured target (README + playtest)~~
  **CLOSED by rung 41 (#6865)** — the miss census measured the fresh target
  (hero misses 30/36 wrong-side grazes) and the graded penalty shipped: a
  graze at the buoy chokes 0.75 s, a full skip keeps 1.5 s (engine note
  above). Series is
  solo-only — locked out while `net.active`; ◀ ▶ die on series sheets (the
  GP fixes the bays; on the ELIMINATED screen ◀ ▶ quit to the bay). The law
  is `series.js`; wiring is pinned in `tidalcheck` (15 mutants)
  and driven end-to-end in `tidaldrive`.
- ~~No online rooms~~ **CLOSED by #3220** — `?net=host` / `?net=join&room=CODE`
  on the shared lobby (#1039, deployed relay): seat i rides hull i (KAI/MAKO/
  TUNDRA), open seats fly the autopilot, the host's bay pick rides the start
  payload. Wire pads are six bits (throttle/lean×2/brake/spin/boost) on the
  #531 sampling law with #1705 N-peer roster; hash referee every 30 ticks
  freezes on desync (never silent). See `net.js`.
 - **Survivable rejoin (#3244 item 3)** — a drop starts an 8 s HOLD, not a
   coast: lockstep stalls every sea at the dropped seat's first missing pad,
   the field frozen at one identical state, roster unchanged. Pads are a
   rider's proof of life AND identity — when they resume at the stalled tick
   the race continues with the hull back (`RIDER BACK — GO`). The droppee
   climbs the #546 backoff ladder under the same code; its welcome (same room,
   same seat) rides straight back in. Both sides replay the pads the dead wire
   swallowed — a window of PAD_DELAY+1 ticks each way around the stall,
   absolute per tick so late bytes are harmless. Past the window the old
   takeover fires (ski coasts / solo finish, unchanged). Honest gap: the
   deployed relay mints a fresh id per connection, so reclaiming the same seat
   needs it still free — a rejoin onto another seat is not you: the hold
   expires and the ski coasts as before.
 - ~~**Desync carries receipts (#3244 item 5)**~~ **CLOSED by #3247** — every
  30-tick boundary records tick + my hash + every peer hash into an 8-row ring
  (`createEvidence`, `net.js`); when the referee bites, the diverged row is
  marked and the block + COPY REPORT button appear under the
  banner, so a reported freeze ships with numbers. Ring wipes at kickoff.
  (Shipped the day #3276 began; the entry was left unstruck and phantom-kicked
  an idle session — rule 8 caught it.)
 - ~~**Room finish + rematch (#3244 item 4)**~~ **CLOSED by #3253** — when
  every hull crosses, the host broadcasts `pod` (SSX precedent): seat/time/
  score/rider rows; every cabinet paints a ROOM PODIUM and the host calls the
  rematch from the line. The rooms other tails closed too: spectate #3265,
  survivable rejoin #3257.
- **BLOCKED** — not builder work (#3280, rule 8): the wire is digital by
  design (six lockstep bits): local analog stick/lean feel stays local —
  remote riders' skis carry committed leans, not fractional ones.
  Analog-over-wire needs a pad-shape change to the SHARED pipeline, and
  #3244 item 6 is the standing law: "do NOT half-mitigate inside this game
  alone." The pad-shape discussion lives on #3244 (waiting-jon); a game lane
  cannot honestly build this gap, so it declines rather than phantom-kick.
- **BLOCKED** — QA's job, not builder work (#3280): three-hull rooms are
  proven in Node over an in-memory pipe (tidalcheck); the open item is a real
  three-human relay run — phones on the QR code, live dropout. That needs
  physical devices (QA lane territory, #3244 item 1).
- FIVE airborne verbs since #3276 (flat 360 +250, barrel +200, BACK FLIP +300 —
  brake ALONE airborne winds the nose over the tail and banks the biggest charge,
  HANDSTAND — gas+brake holds the nose past vertical for +150 per 0.4 s inverted (rung 23 — was 0.5, a window the air could not fly),
  cap 3/air). A fully-charged handstand (3/3 pays) banks the same 0.34 sprint
  charge the flip pays — the hardest commit pays the meter, not just points. The pitch verbs ride the SAME six bits the wire already carries
  (flip = d, handstand = u+d) — zero pad-shape change (#3244 item 6 law), so the
  lockstep hash referee covers them for free; autopilots never brake, so a flip
  is always a committed input. ~~Honest gaps: no grab poses (the hull just
  pitches), an inverted splash equals a flat one, and CPUs flip (armed 2,
  ~45 % of their tricks) but never handstand — the autopilot holds gas in the
  air by design.~~ **CLOSED by #3280:** riders GRAB while a pitch verb turns —
  brake alone takes the rail (flip), brake+gas reaches the bow (handstand),
  derived from the commit bit the wire already carries (zero pad-shape change,
  #3244 item 6 law), released on the water; CPU flips grab too. Landings now
  read BY TRICK: a flip sprays corkscrew bursts off both rails with a deep
  thunk, a handstand drives a narrow column + expanding ring, flat keeps the
  wide sheet. That stage also caught a real #3276 bug: rival skills hold gas
  ≥0.94 in the air, so armed-2 was ALWAYS a handstand commit under the law
  (68 pays, zero flips across six seeds) — the rival pad now lifts the
  throttle (≤0.4) under flip-arm, so CPU flips wind over for real. And the
  drive leg caught the anchor trap: brake (10 m/s²) outruns THRUST (7.5), so
  holding the handstand commit across a landing dead-stopped the hull — under
  throttle the anchor now caps just below the thrust line and the dual-commit
  settles at a ~11 km/h crawl (coasting brake keeps its full anchor).
  ~~Honest gap: CPUs still never handstand — armed 2 is flip intent~~ **CLOSED
  by #3281:** armed 3 is handstand intent — brake+gas, the gas stays on
  (never eased like a flip), so the commit IS the handstand verb (~25 % of
  CPU tricks). The old flip share (~45 %) and the spin head (~30 %) stay.
  **CLOSED by #3281 again (bullets 4 + 5):** bullet 4 — a fully-charged
  handstand banks the send's sprint charge, same 0.34 the flip pays (pinned
  by tidalcheck, mutant handstcharge); bullet 5 — the attract preview
  commits one scripted back-flip per lap (brake alone, gas ≤0.4) through
  `attractPad`, one lap per flip, persistence handled by a lap marker + armed
  flag, with the harness stream untouched (mutant attractflip).
- **CLOSED by #3191** — rain is gameplay now: extra drag in the band
  (v_term −10 %), seeded crosswind drift along the new swell, spatial drops
  at Kai's hull, gates dimmed toward storm fog, wind cue at the band edges.
- ~~The squall front mixes two whole-bay tables linearly across the band~~
  **CLOSED by #3323** — the band now cross-fades PER WAVE: `frontGains(w)` =
  {√(1−w), √w} scales every outgoing/incoming Gerstner slot before the sum
  (equal power, ga²+gb²≡1), both swell trains ride at their OWN phases and
  BEAT — stacked crests and glassy patches the convex blend physically could
  not make; edges stay byte-exact tables, GLSL twin mirrors the term order
  (mutant `beats` proves the pins bite).
- ~~The front is swell-only weather: sky darkening and rain ramp at the GO of a
  re-roll, not as the front passes overhead (sea first, sky later).~~
  **CLOSED by #3348:** weather is the sea you ride. `rainAt` now answers the
  outgoing table's storm-ness cross-faded into the incoming one by the SAME
  `frontW` the sea mix and shader ride (`gs.seaWas` books which stage the
  outgoing table was rolled under): storm→storm re-rolls keep the bay wet on
  both sides of the front — no rain snap at GO, no mid-lap drag release — and
  a future sunny↔storm flip rides in WITH the front instead of at the stage
  flag. The sky/fog/light dimming (`wantStorm`) keys to that same hull-side
  weather mix, so sea and sky cross together. Pinned by 4 new tidalcheck
  pins + `rainfront`/`skyflag` mutants.
- ~~Wake ribbon is flat-shaded additive; the WR64 trail also darkens the water
  beside it (open — #3218 tail).~~ **CLOSED by #3337:** the ribbon is a shaded
  **FOAM V** — five lanes per section: bright crest LINES at the arms (spreading
  with age), shoulders falling inward, a quiet channel between; brightness rides
  the emit-time width (speed + boost read in the trail), crests cool white→cyan
  as the bubbles die, and a deterministic per-point twinkle breaks the
  along-trail banding (seq-assigned phase, no Math.random downstream — buffers
  byte-identical across replay). The darkening strip is **gone**: the
  disturbed-water hint is now a slightly wider, very faint **additive** glow, so
  the wake can only ever add light to the bay, never stain it (pinned: both
  ribbons AdditiveBlending + depthWrite false; mutants `foamflat`/`glowdark`
  prove the pins bite). **Emphasised by #3342:** at the shallow chase angle the
  cross-section compresses to pixels, so the shoulder falls off harder (0.34→0.22
  of crest) and the channel is quieter (0.10→0.07) — and the long-life wake SPRAY
  now rides the V arms instead of stitching the centreline (`wakeSpray`, ±arm
  toggle on the spray pool, heading math — placement deterministic, only the
  churn jitter random). Two foam lines resolve from the drive seat and at
  `?lite=1` (mutants `shoulderwash`/`centrestitch`). ~~Honest gap: the V is geometry
  shading, not per-pixel
  foam texture — crests ride the stern path, they don't sample the swell they
  cut through.~~ **CLOSED by rung 10 (#6168):** the foam now RIDES and SAMPLES
  the swell it cut. `wakeRideY` is the SAME front-mixed surface the hull
  samples (`mixHeight` wave-for-wave, + 6 cm lift), so every ribbon vertex
  re-sits on the live sea each frame — the V breathes with the bay instead of
  floating above it (measured: a point's ride swings up to 4.1 m sunny, 5.7 m
  in a storm over its 2.4 s life; ribbon ride-σ 0.66 m sunny / 2.25 m storm).
  `wakeFoamMod`, sampled once at the stern at emit time, pools the bubbles in
  troughs (fm → 1.55) and stretches the sheet thin on crests (fm → 0.45),
  clamped so a freak stack can't blow the additive budget (fm σ 0.27 sunny,
  0.49 storm, and the mid-front mix reads 1.27 mean — troughs pool harder
  where the squall beats the old swell). The crest ribbon is now a
  ShaderMaterial: two octaves of world-space value noise advected by world
  time give per-pixel foam grain — the additive law untouched, grain only
  takes ADDED light away; `?lite=1` zeroes `uGrain`, CI timing untouched.
  Pinned by 19 §25 pins (independent ride twin, exact foam-mod table,
  wiring read-back, flat-fallback byte-identity) + mutants
  `wakeride`/`wakefoam`/`wakepool`/`wakegrain`/`wakerideglow`.
- ~~Rider has no separate jump/land poses beyond crouch + lean/jolt with
  head-lag (open — #3218 tail). The flat 360 landing does carry a whoosh-in
  now (#3218).~~ **CLOSED by #3351:** the two MOMENTS have poses. At launch
  the sim records the **crest kick** — `(vy − surfVy)/2.5`, how much faster
  than the falling face the hull springs (vy alone is often NEGATIVE at
  launch; the face drops faster still — the early vy-based read zeroed most
  honest crests and the every-launch-pops pin caught it). The rider answers
  with a TAKEOFF pop: legs extend off the hip hinge, the body springs up the
  heels, the head lags behind the rise; the window decays ~0.4 s. At
  touchdown the sim captures the **sink** in the tick where `vy` is wiped
  (the #3280 lastLand reason): `clamp(−vy/6)` — knees take the slap, torso
  and scale compress, the head dips and recovers; hard 6 m/s drops absorb
  fully, a kiss barely bends, and trick poses/grabs/jolt/spray all still read
  on top. Both windows are cosmetic sim state (#3280 kind): pads, wire, hash,
  tables, rng untouched — pinned by hand-set-and-rehash. ~~Honest gap: the
  limbs are two-bone hinges with fixed angles — a fast pop and a big drop
  share the same knee geometry, only its depth varies.~~ **CLOSED by #6168
  (rider-limb chain):** the leg is a real hip → knee → ankle chain now and
  each moment pays through a DIFFERENT joint: POP = hip push + toe-off point
  with the knee STRAIGHT (extension, not fold); ABSORB = knee fold + heel
  kick (compression), the hip only supplementing; TUCK folds the knee into
  the bike-tuck instead of swinging the whole leg. The rest silhouette is
  identical to the old single hinge (knee collinear on the hip→ankle line,
  all angles 0) and the total leg motion is LARGER than the hinge's, never
  smaller. #3357's chase-cam readability floors are re-owned to the
  distributed law (hip ≥ 0.14, rise ≥ 0.15, toe ≥ 0.35, fold ≥ 0.25, tuck
  ≥ 0.4, and the knee carries NO pop term), proven in-browser by a
  pose/joints read-back leg in tidaldrive (drawn mesh == logical state; the
  two moments differ at the KNEE, rest settles to zero). Mutants:
  `popweak` (retargeted to the hip push), `toeflat`, `kneefold`.
   **Extended by #6581 (the arm chain):** the arms are a real shoulder →
   elbow chain now (`mkArm` in art.js returns the `elbow` group; collinear
   at rest, so the idle rider is byte-identical) and the elbow pays the
   pitch verbs the shoulder can't — TUCK folds deep with the bike-tuck,
   FLIP folds off the rail, HANDSTAND keeps a light reach-bend, ABSORB adds
   the landing's squeeze; POP keeps the arm straight (#6168's law: extension,
   not fold). Proven in-browser by the same pose/joints read-back (tidaldrive
   #6581 leg: fold ranges per verb, pop straight, rest settles to zero).
- In-bounds scenery shipped with #3159: seeded moored sloops and a bell buoy
  ride the drawn sea (no colliders — decorations never touch the rules).
  **CLOSED by #3218** — a seeded flock of three gulls now wheels over the
  anchorage (flap, glide, bank, dim in the squall), and the outer bay carries
  beach caustics + a warm sand push toward the headlands. ~~Hulls still have
  no reflection on the water plane~~ **CLOSED by rung 9 (#6168)** — a real
  planar mirror pass (mirrored camera into a 512×288 oblique-clipped RT,
  fresnel-weighted, foam-occluded; `?lite=1` skips it).
- ~~Score HUD sits under the shared chrome pill at ?lite=1 widths (chrome overlap,
  not game layout) — flagged for the QA polish pass.~~ **CLOSED by #3389:** the bug was
  the safe-area case, not the CI width — every shared pill positions with
  `calc(x + var(--sat/sal/sar))` while the two HUD columns used raw offsets, so a
  notched phone (standalone PWA, sat > 0) pushed ARCADE/FEEDBACK onto the score panel
  (24–29 px measured) and PAUSE/PADS onto speed/rank/clock. Both columns now compose
  the same vars (`calc(4.75rem + var(--sat,0px))` + `--sal`/`--sar` — the house
  pattern, 9 other games): at inset 0 the layout is byte-identical to the old pixels
  (desktop/CI unchanged); on notched devices the HUD rides down WITH the chrome.
  Pinned by 4 tidalcheck pins (both columns, no-raw-offset law, chrome-anchor truth) +
  mutants `hudlowsat`/`hudrosat`, and measured live in tidaldrive (rects vs the real
  pills at sat 0 and sat 59).
- ~~Rain renders as axis-aligned white squares: a bare `PointsMaterial` with no
  map, and a map-less point rasterises as a square sprite — STORM BAY's sky filled
  with white confetti instead of falling water.~~ **CLOSED by #5558:** the drop
  bakes one 64×64 canvas needle — a radial falloff from the pinned pure-data
  `RAIN_STREAK_STOPS` profile (alpha-0 ends, single core at 0.5, rise-then-fall)
  collapsed horizontally (`g.scale(0.17, 1)`) so every sprite reads as a falling
  streak. Still one pooled Points draw, still `depthWrite: false`, and the shell's
  opacity law (`0.30 + 0.28 * rainVis`) drives it unchanged — the phone budget is
  untouched, only the pixels inside each sprite changed. Pinned by 4 tidalcheck
  pins (profile shape, needle collapse, no `Math.random` in the bake, pooled-draw
  wiring) + mutants `rainsquare`/`rainribbon`.
- ~~**On a landscape phone the sprint meter rides the pad lift onto the hero**~~
  **BUILT (#12754, scout round 33, same session).** Round 32 filed this under
  the handflip section where the picker could not see it — its scout note
  claimed the first Honest gaps section, and it never landed there. Measured
  at both short sizes this round: at 844×390 the padLift seat lands the bar
  (y182–194, x294–550) on the rider's head — the pad's top edge IS hull
  height (y202) — and at 568×320 the lifted stack (y112–124) lands on the
  gate/pop/count band (y76–145). The stack now keeps a class seat on short
  viewports instead of the lift: `[@media(max-height:500px)]:bottom-28 w-36`
  puts the bar in open water at 844 (y266–278, x350–494 — 44 px under the
  hull, inside the pad's centre gap: stick ends x192, BRAKE starts x550) and
  in the stick/BRAKE/actzone gap at 568 (y196–208, x212–356 — 10 px under the
  hull, 20 px over BRAKE, 14 px left of the A/B zone); the padLift effect
  declines to lift at ≤500 px so no inline style overrides the seat. This is
  the fix round 32 asked for — the bar yields to a place that is not the read
  surface, no new lift. Tall viewports never fire the media query: portrait
  still lifts 220 px and desktop keeps the class seat with no pad, both
  byte-for-byte untouched (measured). Render-only — the sim, the laws and the
  hash never see a className. Gates: eslint + lint×3 clean, tidalcheck
  759/759, build ✓; zero pageerrors on the three phone legs; measured
  clearance probe at both short sizes.
- **Spray reads as confetti at phone scale: discrete white specks parked
  across half the bay instead of one stream knitted to the foam V.** Round
  34's 390×844 leg (real CDP touch, stick held through a weave) shows the
  roost as scattered ticks beside the hull — the hidden rounds 4–6 bullet
  re-confirmed at the size a phone player actually sees: at chase distance
  on a small screen the droplet columns (#4569's granular sprite, #8760's
  stitched base, #9884's roost-direction law) still read as stickers dotted
  on the water, not as one thrown curtain. The 1280×720 storm leg shows the
  same fan across the bay. The pinned laws shape launch direction and sprite
  grain; what is missing is the read at distance — the particles never knit
  into a coherent roost the way WR64's bow wake does.~~ **CLOSED by #12891
  (slot d, this PR)** — the read at distance was never a grain problem: points
  do not knit, because additive blending only accumulates where particles
  overlap and a scattered 2–8 droplet fan does not overlap. WR64's bow wake
  reads as one thrown sheet because it IS one surface. So the hull now throws
  one: the ROOST CURTAIN — per craft a small pool of vertical triangle-strip
  quads (the tail rope's #11917 family: additive, depthWrite false,
  DoubleSide, vertex-level only, phone-cheap; LITE rides 10 sections vs 16,
  the wake's own 30-vs-44 economy), pushed by the SAME three roost emission
  sites that fire `roostSpawn` (sponson carve fan, transom roost, landing
  nose sheet) with each burst's own launch direction and strength. A section's
  base rides the stitch rail on the water (#8760's own root), its top throws
  along the burst and leans further aft as the arc falls, and its brightness
  fades tip-first on the wake's (1−t)² law (#3337) — consecutive sections
  overlap along the hull's path into one continuous thrown sheet knitted to
  the foam V, with the grain (#4569 column, #8760 stitch, #9884 fan, #8775
  sheet alpha) riding ON TOP as texture, byte-identical. Two passes of feel
  work are in the law: the first drawn the sheet in world space and the chase
  cam saw a carve's plane edge-on (the rail spans fore-aft, the throw lateral
  — the plane contains the view axis), so the width axis now billboards
  around the vertical to face the lens (`curtainStep` takes the cam; the
  camera-less Node fixtures keep the world plane), and each section wears the
  droplet sprite's own soft radial falloff so overlapping sheets melt into one
  mist instead of a fan of hard-edged quads. The storm tint rides the spray
  pool's headroom law (#3368) so the sheet never saturates over whitecaps;
  attract-solo hides a rival hull's curtain with the hull (#12276); both race
  resets park every section beside `sprayClear` (#10005's law, the curtain's
  twin). Renderer-side only: the sim, the laws, the hash, the spray pool's
  spawn counts, census and eviction counters and every pinned source string
  are untouched. Pinned by 6 tidalcheck legs (the root spans its rail; the
  throw leans further aft with age; a dead section carries zero brightness —
  the dissolve is light, not geometry; the section ring recycles bounded;
  `curtainClear` parks every section; the cabinet drives exactly the three
  emission sites, steps with the lens and clears at both resets) and one
  mutant (`roostcurtain`, the throw dead — the sheet stands vertical) proven
  red at 764/765. Gates: eslint + lint×3 clean, build ✓, tidalcheck 765/765;
  the 390×844 phone leg and the 1280×720 storm leg on one seed both show one
  thrown curtain instead of the tick field.
- **The couch split reads the same sea as two different liquids.** At
  1280×720 in a 2P race the left eye paints the water pale teal and the
  right eye deep blue — same frame, same sea table, same weather (round 34's
  couch leg). WR64's split keeps one water read per frame; here the seam
  cuts the bay in half like weather instead of like a split screen. The sim
  is one sea (the room hashes agree); the divergence is render-tone between
  the two eye passes. CLOSED by #12921 — the sea fragment's three per-eye
  tone levers (the `fres * 0.72` sky-mix, the glitter spec/sheen add, the
  mirror `reflW`) step back toward the shared jewel base under `uCouch`
  (`mix(1.0, X, uCouch)` at 0.22 / 0.30 / 0.22 — byte-identical at
  uCouch=0, so the 1P read never moves); the foam/kicker laws and the
  summit protection are untouched, so the kicker white still reads. A
  frozen-frame A/B on one couch frame (uCouch forced 0 vs 1, noise floor
  1.1) shows the levers step back toward the base read; the residual band
  split is water-area content (each craft's own wake/foam patch sits under
  its own eye) plus far-band horizon geometry — neither is tone. tidalcheck
  765/765.

## Spectate (#3244 item 2) — no seat, all sea

`?net=watch&room=CODE` joins a live room as a **watcher**: it takes none of
the three racing seats (room cap 4 = 3 riders + 1 watch slot), sends no pads
and referees nothing. It rides the truth instead: on `spec` the host answers
with `sv0` (seed, bay, tick, rider roster) plus `sh` history chunks — every
pad byte applied since kickoff, packed 1/seat/tick in the pump window
(pads k..k+D ride along, so the join tick itself has no hole). The watcher
fast-forwards its own deterministic sim to the live tick and continues on the
relay's pad flood — bit-identical to the race, proving tidalcheck's spectate
gates (149/149, incl. replay-hashes-equal and the pump-window hole gate).
Honest gaps: one watcher per room; the live-follow step in the cabinet gates
on pads exactly like a rider (10 s coast on a dead seat) but tidalcheck's
in-memory mock only proves replay + buffer equality, not a full live race
against the relay; a watcher that drops climbs the rejoin ring below (#6168).

## Watcher rejoin ring (#6168 — #3257 twin) — the view comes back

A watcher whose wire dies mid-spectate no longer "just watches no more": the
ring holds the view and climbs back. `net.watchHold` is the ring's state —
while it is up, the spectate branch of the tick loop returns BEFORE the pad
gate, so the sea freezes on the last truth: it never coasts on a dead wire,
and the stall counters never blame a rider that left when it was MY wire that
died.

Two drop cases, one ring (the room.js contract keeps them exclusive —
`onDrop` fires only while the phase is `racing`, `onClose` otherwise):

- **saw the kickoff** (room phase `racing`): `onDrop` → `watchRingClimb()` —
  a game-owned #546 ladder (8 tries, `retryDelay` backoff) reclaims the same
  code;
- **joined mid-race, no `go` yet** (phase `waiting`): `onClose` →
  `watchRingHold()` only holds the view — the **lobby's** ladder (maxRetry 6)
  does the climbing.

**Rebuild**: every re-welcome re-announces `spec`, and the host — still
racing — answers with `sv0` + the WHOLE history. `beginSpectate` then rebuilds
from scratch (`startRaceWith` clears the mirrors, so no stale pad bleeds in),
fast-forwards to the live tick, and `rejoin: net.watchHold` picks the
`RE-SYNCED — BACK IN THE VIEW` banner over the fresh one. The pad hole the
dead wire left is irrelevant: the history is whole (the pump window rides on
it), and sv0's humans heal any roster drift.

**Honest dead ends** — the ring never lies about being alive: the ladder runs
out (`SIGNAL LOST — THE VIEW IS GONE`), the room goes `offline`/`refused`
(same banner), a re-welcome gets no `sv0` within 5 s (grace expires —
`THE RACE IS OVER — THE VIEW IS GONE`, the race ended while we were away), a
fresh `go` clears the hold (the next race carries the watcher from tick 0),
and the host sailing home clears it too (`THE HOST SAILED HOME`).

**Proof**: tidalcheck 471/471 — the ring pins run drop/rejoin on the real
engine (join → live wire → drop → the held sea never moves while the field
races 200+ ticks on → the hole is real → the rebuild lands on the host's LIVE
tick with hashes bit-identical from tick 0 → the live wire rides on), plus
source pins tying every door, banner and dead end to the component, plus the
`watchhold` mutant (`if (net.watchHold) return` → `if (false) return`) taking
the suite red. Honest gaps: the proof is in-memory (two boxes + a watcher over
the real sim), not a full live relay race; the grace window is 5 s; the ladder
caps are 8 (game-owned) / 6 (lobby); a drop BEFORE spectating begins (the
wire dies during sv0/sh assembly) is not ringed — the fresh-join path simply
never completes.

Verify: `npm run tidalcheck` (all gates) · `node scripts/tidalcheck.mjs
--mutate=watchhold` (must go red).

## The sink hook + the hero-cut leg (#6249 item 2)

`tidalcheck` pins THE CUT's *law* purely: midpoint, bottom-hull strike, 2-hull
back half, points conservation. What it cannot pin is the **browser** end-to-end
chain — a real season actually settling on the field, the cut actually striking
*the hero*, the ELIMINATED sheet actually rendering, and RETRY THE SEASON
actually reusing the base. That chain needs a way to make the hero finish last
on demand; the autoPad drives KAI to P1, so the cut would always take a CPU.

The DEV hook `sink(n = 60*60*5, skill = 0.3)` (next to `autoDrive`) fills that
gap. It sets `gs.crafts[0].skill` low and drives **seat 0 only** with
`step(gs, hero.finished ? NO : rivalPad(gs, hero))` — the rivals keep racing
under `step`'s internal `rivalPad` (which handles countdown + lightPhase, so
the hook is safe mid-race). Each tick it drains events and checks
`checkSeriesSettle()`, breaking when `sr.results.length` grows, then restores
the hero's skill in `finally` and returns `stateOf(gs)` (null if no series).
Because RIVALS run at 0.985/0.94 and the hero is pinned to 0.3, KAI always
finishes last → 2 pts → bottom of the table → `theCut` returns id 0.

The **hero-cut leg** in `scripts/tidaldrive.mjs` (between the slice-3 block and
`zero page errors end-to-end`, so its page errors count) uses the hook to walk
the whole chain on real keys: a fresh season → sink race 1 (hero last, 2 pts,
nobody out) → real Space → sink race 2 (cut takes KAI, `out=[0]`,
`eliminated=true`) → assert the ELIMINATED sheet DOM (season voice, struck KAI,
OUT badge, RETRY button) → ArrowLeft back to attract → real Space → a fresh
season on a **NEW** base → sink to the same midpoint cut → real Space RETRY →
the **SAME** base, race 1, full field, table cleared → sink retry race 1 (no cut
at race 1). Between every sink race the leg presses real Space (NEXT RACE) so
the next sink lines up a fresh race rather than re-stepping a settled one.

## The handflip — the input boundary turns the steer (#6168)

Jon played it by hand and said so: *"look at direction / controls, I think
there is a bug."* He was right. The chase cam sits at `p − f·behind` looking
at `p + f·5.5` with `f = (sin h, cos h)`, and the mesh is `rotation.y =
heading` — so under THIS camera world **+X projects to screen LEFT** (a
three.js replica of the cam block puts +X at NDC x = −0.38 facing +Z;
`judgeGate` agrees, its "right side" being the −X side). The sim turns
`heading += steer·TURN_K·…`, so a POSITIVE steer swings the nose toward +X =
screen LEFT. Every human input path fed the sim's raw sign: ArrowRight, the
phone stick dragged right, the held-pad right — all turned the ski
**screen-left**, inverted against the keys, the stick and the rest of the
arcade. One mapping across all paths, consistently wrong.

The fix is ONE sign flip at the input boundary, in `readPad`:
`padRef.steer = clamp(-steer)`. It covers keys (`padState`), the analog
stick (`padState.x`) and the held-pad buttons at the single point where all
three legs merge, before `shapeAirSteer` (sign-preserving). Deliberately NOT
in the sim: `step`'s contract is sim-space, so the sim bytes, the replay
recordings (sim-space pads fed straight to `step`), `autoPad`/`rivalPad`
(world-space), the six-bit lockstep wire (`toWire(readPad())` — both peers
run the same flipped code) and the harness `tick(pad)` hook (injects
sim-space pads) all keep their exact semantics. Only human→sim turns.

Proof chain (`scripts/probe-tidal-steer.mjs`, screenshots in
`scripts/.shots/steer-*.png`): pre-fix ArrowRight → `pad.steer = +1`,
Δheading **+0.69** (nose toward +X = screen-left — the bug); post-fix
ArrowRight → `pad.steer = −1`, Δheading **−0.815** (screen-right), stick
drag-right → −0.663, hop-air leg (edge-triggered Space held past a tick;
×0.35 air authority) and the post-penalty choke leg both answer the same
sign. Regression pin: `tidaldrive`'s #6168 leg drives real ArrowUp+ArrowRight
and demands `steer === −1` AND `Δheading < −0.2` — mapping and screen turn in
one leg; the #6513 re-press leg's sign moved with the flip.

- ~~**The start lights punish but never reward**~~ **SHIPPED by scout round
  32 (#12733, rung 49)** — the WR64 manual's rocket start ("press the A
  button at the timing when the start signal light turns green… the engine's
  power level rises (Level Up) up to Max Power") was missing whole: the bay
  had only #6788's choke, so the most-rehearsed moment of every race carried
  a bill and no reward. A raw A edge inside `ROCKET_W` 0.45 s after GO on a
  hull that did not jump levels the engine — `LAUNCH_T` 1.2 s of `LAUNCH_MUL`
  1.75 thrust, consumed press (no hop on the same press); an A held through
  the reds is not an edge (its GO hop stands); a jumper is never levelled.
  Seat pads only, zero rng, lockstep-safe. Pinned by 12 tidalcheck pins +
  three mutants (`rocketflat`/`rocketany`/`rockethold`) proven red; organic
  leg 6.42 m/s vs 3.67 clean at GO+0.5 s, P1 at 2 s, "ROCKET START — MAX
  POWER" on the pop row. Engine note above.
- ~~**On a landscape phone the sprint meter rides the pad lift onto the hero**
  — on a 390 px-tall viewport the stack's `padLift` (#9141) lifts the bottom
  band into mid-frame and the boost bar lands on the hull and rider it
  describes: the round-32 scout frame shows the cyan bar crossing the rider's
  head at cruise, exactly the seconds a player reads the bar to decide a
  sprint.~~ **SHIPPED by scout round 33 (#12754, same session).** The bar
  yields to a class seat on short viewports (`bottom-28` + `w-36`, and the
  padLift effect declines to lift at ≤500 px) instead of another lift;
  measured clear at 844×390 and 568×320. Filed in the first Honest gaps
  section where the picker reads it.

## Honest gaps

Scouted 2026-12-14 by FORGE slot e (`SCOUT TIDAL RUSH`, #7294 — the written
rung list was spent, so the lane played the bay as a player would: attract,
real-key race legs, a storm squall run, phone-size touch, BAY SERIES settle,
TIME TRIAL boot; five headless pages, zero page errors). Player-visible only.

1. ~~**The solo race ends without a field result.** Cross the line in RACE mode
   and the over screen books the hero alone — `BAY CHAMPION · time · score`
   plus one taunt line. Where MAKO and TUNDRA finished is invisible: no place
   list, no times, nothing. Wave Race 64 books the race for the whole field at
   the line (the finish order is the race), and this cabinet already owns the
   sheet idiom twice — ROOM PODIUM for online rooms (`podiumRows`, net.js) and
   the championship STANDINGS at series settle — while the sim already carries
   `c.finished`, `c.finishT`, `c.score` and `rankAt` for every hull. A player
   who finishes cannot answer "did I beat Mako, and by how much" without
   leaving the screen. Gap: the solo RACE over screen shows the hero row only.~~
   **CLOSED by #7342 (slot e)** — the solo RACE over screen now books the WHOLE
   field at the hero's line: a FIELD RESULT sheet in ROOM PODIUM's row idiom —
   finished hulls by `finishT` (seat tie-break), hulls still on the water by
   progress with NO invented times (they read their lap instead), YOU on the
   hero row. The book is the pure `fieldRows(gs)` export in `sim.js` — rankAt's
   own law widened to every hull — captured at the finish tick and frozen (the
   field races on behind the screen; the book at the line does not move).
   Pinned by tidalcheck on real races (the won race with the field still out,
   the settled book, a hero that never crosses — plus the `fieldflip` mutant,
   proven red) and a tidaldrive DOM leg.
2. **CLOSED (#7470)** — **The phone stick zone reads faint.** At 390×844 the default touch pad's
   stick area is a barely-visible outline under the "PAD · STICK" chip while
   BRAKE/BOOST/SPIN sit as solid discs — a first-time thumb hunts for where
   steering lives. The chip names it and the wire is proven (#6777), but the
   zone itself never asks to be found. Readability, not mechanics.
3. **The wake ribbon reads as a flat paper sheet up close.** At the start —
   and whenever the hull rides near the camera — the wake's triangle strip
   draws as a hard-edged flat white wedge with straight geometric edges
   (scout r31 phone leg, 390×844 at GO): a paper sheet laid on the surface,
   not churned water; the ribbon's per-pixel foam grain (#6168 rung 10) does
   not read at that range. Scale the grain with proximity or break the edge
   in a later pass. Readability, not mechanics.
4. **A crack runs through the headland domes.** The seeded ridged relief
   leaves a V-notch seam at the crown of some ring domes — visible at
   1280×720 in cruise frames, and the bay's landmarks read cracked (scout
   r31). Smooth the crown seam in a later pass. Readability, not mechanics.
5. ~~**The phone picker offered a couch mode the device cannot play.**~~
   (scout r39, #13478, slot d — played as a player on desktop 1280×720 and
   phone 390×844/844×390: attract aliveness both sizes, an organic real-key
   storm run, the contract fast-forward to the FIELD RESULT sheet, the mode
   walk over STUNT / TIME TRIAL / BAY SERIES, the `?` pause card, and the
   phone leg on trusted CDP touch — tap-to-start on open water, the stick
   drag building 1.6→13.1 m/s, the BRAKE/BOOST/HOP faces, landscape.) At
   390×844 the picker carried the `2P · OFF` chip like every other seat: one
   tap flipped it to `2P · ON` and printed the P2 keyboard row (I GAS ·
   K BRAKE · J/L STEER · U TRICK · O SPRINT) on a device with no keyboard
   and no second pad — a mode that looks seatable and never answers a
   touch. **CLOSED by #13478 (slot d):** on a coarse pointer the chip is
   unmounted and the verb line reads `TAP CHIPS TO PICK · 2P SEATS ON A
   DESKTOP KEYBOARD` instead of teaching R and C; the predicate is the
   PRIMARY pointer on purpose, so a touchscreen laptop keeps its chip and
   its C. Desktop couch untouched (the C-seat and split legs are green).
   Pinned by five tidalcouchcheck phone pins, proved red on the predicate
   mutant (chip mounted + verbs teaching R/C = two FAIL, check RED).
6. **STORM BAY's sea reads as a pale ice field.** (scout r39, open.) Every
   storm frame whitens the whole swell slope to a pale blue-white with a
   regular corduroy ripple, against the sunny sea's deep teal and sun
   glitter — WR64's wet course is dark chop with whitecaps on the crests,
   not snow on the slopes. The storm tuning carries a pinned history
   (#4125 moved it off near-black; #9831/#11905/#11917 patched the foam),
   so this is an art & fidelity conversation with the look page, not a
   scout ship. Readability, not mechanics.
7. **At GO on the phone aspects a rival ski rides between the chase camera
   and the hero.** (scout r39, open.) Portrait and landscape put the bottom
   quarter of every race start in a rival's back — half off-frame, the
   hero's own ski and the gate line crowded above it; the desktop chase
   eye reads the same start pack as three skis in frame. Aspect camera
   framing, rung-7 family. Readability, not mechanics.

## Honest gaps

Scouted 2026-12-14 (slot c, #7294 protocol): played as a player would —
attract, a full Sunny Bay run on desktop (1280×720) AND at phone size
(390×844, tap-to-start), held against Wave Race 64 and docs/ART.md's MODERN
bar. Player-visible findings, oldest-first; the struck bullet is this
session's ship, the rest are the work list:

- ~~The rider and the ski read as an upright mannequin standing on a flat
  slab: torso vertical, arms a horizontal plank whose hand never reached the
  bar, legs a standing straight diagonal on one wide deck box; no sponsons,
  no grips, no seat — and a hard carve barely bent the silhouette at the
  chase cam.~~ Shipped in this slice (#6168 scout): seated crouch — knees
  folded into two footwells, torso pitched over the bar, chin up over the
  bow; the bar rides close and low with risers and bright grips so the hand
  closes ON a grip (arm reach now matches); the hull carries sponson pods,
  stern fins and a raised seat instead of one slab; carve roll/lean amplified
  so a hard steer reads in the silhouette.
- **CLOSED (#7458)** — **Spray is popcorn, not roost.** The pooled droplets sit as scattered soft
  blobs along the wake; WR64 throws water in SHEETS — a directional roost fan
  off the sponsons in a carve, a transom roost under acceleration, a nose
  sheet on touchdown. Nothing arcs off the hull at 60 km/h.
- **CLOSED (#7463)** — **Sun glitter is a diamond lattice — SHIPPED (#7444 item 3).** At grazing
  angles the glitter used to resolve into a regular screen-door grid on the
  water (right of frame in every sunny shot). The fragment sea now domain-
  warps the ripple field (coarse wind-drift wander, wavefronts off parallel)
  and gates the tight specular lobe with a seeded two-octave noise field, so
  sparkle lands as scattered points instead of tiling. Render-only: heights,
  the ridden surface and every pin untouched.
- **CLOSED (#7478)** — **Phone-width toasts collide with the side HUD.** A long toast ("MISS —
  THROTTLE DOWN" at 390 px) paints across the SCORE and SPEED boxes; the top
  band needs its own row or a width cap at phone widths.
- **The horizon is empty.** The headlands are flat untextured grey domes and
  the shore band carries nothing — no shore detail, buildings, boats, crowds
  (Jon's #6168 item 4: "surrounding models/graphics"). **CLOSED by #7689** —
  the bay got a shore this slice: ridged headlands with rock/veg/sand tint
  and a treeline speckle, plus the lighthouse, pier and huts below.

## Honest gaps

Scouted 2026-12-15 by FORGE slot d (`SCOUT TIDAL RUSH`, #7294 — the picker
answered a scouting kick; the bay was played as a player would: attract on
desktop, a mode walk over RACE / BAY SERIES / TIME TRIAL, a bay flip, a
squall run at rain=1, a side-aimed desktop race leg to lap 3, and the
390×844 phone leg). Player-visible only.

1. ~~**The horizon is empty.** The headlands are flat untextured grey domes
   and the shore band carries nothing~~ **CLOSED by #7689 (slot d)** — the
   bay got a shore: the nine ring domes carry seeded ridged relief (the rim
   breathes in azimuth, the flanks bump) with per-vertex rock / vegetation /
   sand tint and a treeline speckle, and the beach arc gained the shore the
   gap named — a lighthouse on its rock point (slim, the tallest thing on
   the skyline, so it reads as a landmark and not as one more headland), a
   pier reaching off the beach and two huts behind it. Render-only: the sim,
   the sea table, the gates and every pin untouched; tidalcheck 660/660.
   Before/after: the attract frame's smooth placeholder domes are ridge
   lines with a landmark against them.
2. **The shore cluster reads as specks at racing distance.** The lighthouse
   carries the slice; the pier's deck is a hairline and the huts dissolve in
   the distance haze at 210 m — a player turning the bay sees the landmark
   and almost nothing else on the shore. Scale or simplify the pier and huts
   (or bring one closer to the course) in a later pass. Readability, not
   mechanics.

Housekeeping in the same PR: the four shipped-history bullets above gained
their CLOSED markers (#7470 stick-zone, #7458 roost, #7463 glitter, #7478
toasts) so the written list stops reading shipped work as open work (#6989
shape), and the look page (ART.md Rule 1) is written at the top of this
README. Note for the picker's owners: `parseGaps` stops at the first
`## Honest gaps` heading boundary, so a README carrying more than one such
section hides the later ones — named here, not fixed by this lane.

## Honest gaps

Scouted 2026-12-16 by FORGE slot b (`SCOUT TIDAL RUSH`, #6168 — the picker
answered SCOUT; the bay was played as a player would: attract and the mode
walk over RACE / TIME TRIAL / BAY SERIES with ▼ wrapping backwards, a bay
flip, a real-key Sunny race leg, pause, the fast-forwarded finish sheet, a
storm squall run, a TT run, a series start, and the 390×844 phone leg —
19 frames, zero pageerrors). Player-visible only.

1. ~~**The sunny bay's water is stuck with white star stickers.** At race
   speed the sea scattered round white puffballs across the whole bay — and
   up close they were the spray sprite: #4569's ring of six lobes around a
   fat core, which at chase-cam distance reads as a white star sticker
   plastered on the water, and every hull wore them along its wake~~
   **CLOSED in this PR** — the spray bake is now a droplet COLUMN: the six
   lobes stack down the sprite's vertical axis (the screen-space wake stream
   toward the chase cam) with the seeded jitter only across it, and the core
   shrinks 26→15 so the column stands proud. A near particle reads as water
   shrapnel flung down-stream, never as six star points. The sea's own
   `cap` term got the same treatment in the same pass (below). Render-only:
   sim, gates and HUD untouched; tidalcheck 662/662 with the column law
   pinned (`sprayring` mutant proves the pin can fail). Before/after: the
   wake's star blobs are streaming droplet streaks.
2. ~~**STORM BAY's sea whitens into an ice field.** In the squall the whole
   water went pale — crest foam plus slope foam sheeted every wave face into
   a uniform white plane with the star stickers on top~~ **CLOSED in this
   PR** — same recipe as the foam: the whitecap `cap` term is now
   wind-stretched streaks (streak space along the wind axis, threshold
   gated on wave height, distance-faded) instead of three-sine interference
   hotspots, the storm crest gate backs off, and the slope term keeps a
   small storm growth (`uStorm * 0.08`) instead of a sheet. The storm sea
   reads as water again: dark troughs, white crests, rain through it.
   Mutants `capblob` (stretch gone) and `stormsheet` (ice field returns)
   prove both pins.
3. ~~**The choke alarm lies about the cause.** Every choke — grazing a buoy,
   missing a gate, blowing a jump window — raises the same static
   "WRONG SIDE — CHOKED" toast, so a player who clips a buoy is told they
   went the wrong way and one who missed a gate is told nothing actionable.
   The toast should name the rule actually broken (buoy / gate / jump), the
   way the miss toast already names the miss. Readability, not mechanics.~~
   **CLOSED by #8006 (slot d)** — the sim now stamps a cosmetic `penCause`
   at each choke pay site (`side` = wrong-side graze, `skip` = dropped gate,
   `jump` = false start) and the chip rides it: "WRONG SIDE — CHOKED",
   "GATE MISSED — CHOKED", "JUMPED THE GUN — CHOKED" — the pop row above and
   the chip finally agree. Cosmetic only: never hashed (lockstep-safe),
   cleared with the burn, a pre-#8006 snapshot falls back to the original
   string. Pinned by seven tidalcheck pins plus the `penmute` mutant (proven
   red).

Note for the picker's owners: this section sits after the first `## Honest
gaps` heading, so `parseGaps` does not see it (the quirk slot d named above)
— the bullets stand for human readers and for this lane's log, not the
picker.

## Honest gaps

Scouted 2026-12-16 by FORGE slot d (the warden's re-kick on an empty board,
#7294 — the bay was played as a player would: attract, a desktop race leg
with all three choke modes driven live (a skipped gate, a false start, a
wrong-side graze), the finish sheet, a storm squall run caught at 42% on the
front meter, and the 390×844 phone leg with the pad; zero pageerrors).
Player-visible only. Slot b's bullet 3 (the choke alarm) was re-verified
live this session — every choke still read the same WRONG SIDE string — and
shipped as #8006 in this PR; the rest is the work list:

1. ~~**No music bed anywhere.** The race, the menu and the attract all run on
   the engine hum and SFX alone. Wave Race 64's identity is its soundtrack —
   the bay themes are the game's memory — and this is the one cabinet in the
   arcade with no music at all. A synthesized bed over race and attract
   (AudioController tones only, the house law — no assets) would give the bay
   a voice. Presentation, not mechanics.~~ **CLOSED by #8016 (QA gpu3090)** —
   `MUSIC.tidal`, an original A-major arpeggio bed (square lead, root/fifth
   triangle pump, light kick-snare; synthesized tones only, no assets, no
   borrowed notes), now runs over the race at full gain and over the attract
   at 0.45, with the step duration lifting with hull speed so a flat-out run
   rides a tighter pulse. Pause and the results screen fall silent; a bed
   start mid-race re-lights the engine hum the same frame (startMusic's
   internal stopMusic would otherwise mute the motor).
2. ~~**The sea reads as corduroy at distance.**~~ **CLOSED (#8470).**
   A distance-domain break-up now gates the ripple tilt, the crest glow,
   the crest foam and the whitecap streaks: a coarse two-octave
   value-noise field (cells ~110/48 m, second wind axis) fades in from
   40 m and by 160 m breaks the far foam into irregular patches instead
   of full rows. Inside 40 m nothing changes — the kicker stays readable.
   Intensity only: heights, the analytic gradient and the ridden table
   are untouched; no new uniform.

Note for the picker's owners: this section also sits after the first
`## Honest gaps` heading, so `parseGaps` does not see it either — the same
quirk, named not fixed. The choke fix shipped from slot b's section went to
an issue WITHOUT a `gap:` line for the same reason (no picker index exists
for bullets in later sections; the claim script confirms fail-open).

## Honest gaps

Scouted 2026-12-17 by FORGE slot c (the warden's scout kick on an empty
board, #7294 — the bay was played as a player would: attract, a desktop race
leg on real keys with a gate approach and a committed air, a storm squall
leg caught at 25% on the front meter, the finish and BAY SERIES sheets, and
the 390×844 phone leg in portrait and landscape with the pad live; zero
pageerrors). Player-visible only. Bullet 1 is the top gap: filed #8461 and
built + shipped in this PR; 2 and 3 are the work list.

1. ~~**The wake reads as a glass sheet at chase-cam and phone distance.**
   The dominant view is the shallow chase cam, and there the FOAM V
   compresses: the crest lines collapse to sub-pixel while the shoulder and
   channel fill span many pixels at near-uniform alpha, and the ribbon ends
   on its quad's cut edge — one wide translucent quad with hard straight
   borders, plastic glass laid on the water, where Wave Race 64's identity
   trail is churning white foam and this README's own look line promises
   "bright crest LINES at the arms" over "a quiet channel between" (#3337).~~
   **CLOSED by #8461 (slot c, this PR)** — two laws inside the existing
   additive-only contract: the crest ribbon gained one zero-alpha FEATHER
   lane outside each arm (5 → 7 lanes per section), so the crest line falls
   off into the water instead of ending on a cut edge (crest/shoulder/
   channel ratios untouched), and a COARSE foam-grain octave at ~1.2 m world
   patches rides under the two fine octaves (2.6 / 6.3 per metre, which
   vanish at distance) under the same law — `uGrain`-gated (`?lite=1` flat),
   deterministic world-point hash, never a new blend. Pinned by tidalcheck
   (feather zero-alpha gate, coarse-octave pin) with the `wakefeather` and
   `wakecoarse` mutants proven red.
2. **Hull spray reads as scattered disconnected white tick marks at chase
   distance.** The roost #7458 shipped (sponson fan, transom roost, nose
   sheet) resolves at 50-60 km/h into loose white dashes around the hull
   instead of one coherent fan — the sheet does not knit at the distance the
   game is watched from, the same compression read as bullet 1 on the wake
   ribbon. A distance-domain cohesion (wider stitch overlap, or a sheet
   alpha that thickens with compression) in a later pass. Readability, not
   mechanics.
3. **The headland relief does not survive at distance.** The ridged domes
   #7689 shipped breathe in azimuth up close, but at the chase-cam and phone
   distances the nine ring domes read as smooth featureless humps against
   this README's own look line — "a bay of live Gerstner swell ringed by
   ridge-lined headlands" (line 6). The relief amplitude needs to survive
   the horizon compression (a silhouette ridge line, or contrast that rises
   with distance) in a later pass. Readability, not mechanics.

Note for the picker's owners: this section also sits after the first
`## Honest gaps` heading, so `parseGaps` does not see it either — the same
quirk, named not fixed. #8461 was filed WITHOUT a `gap:` line for the same
reason (no picker index exists for bullets in later sections; the claim
script confirms fail-open).

## Honest gaps

Scouted 2026-12-18 by FORGE slot c (the warden's scout kick on TIDAL RUSH,
#7294 — the bay was played as a player would: attract on real keys, a
desktop race leg on SUNNY BAY at speed (53 km/h, P1, gates judged), a STORM
BAY leg with the squall front, rain and lightning live, BAY SERIES to the
WR64-style sheet, TIME TRIAL to the record sheet, and the 390×844 phone leg
portrait + landscape with the stick and the BRAKE/BOOST/SPIN pad on the real
touch path; zero pageerrors). Player-visible only. Bullet 1 is the top gap:
filed #8560 and built + shipped in this PR; bullet 2 is the work list.

1. ~~**The rider reads as a dark unidentifiable mass at chase-cam
   distance.** The dominant view is the shallow chase cam, and there the
   rider — the thing the player's eye lives on — was a shadowed stack: the
   near-black yoke (0x141a20) and the near-black suit (0x20272e) merged into
   one mass against bright water at ~40-60 px tall, while #4129's bright half
   of the two-tone jersey faces the CHEST and never reached the camera
   (the phone and storm legs read fine; the desktop chase leg did not).
   WR64's rider is an identifiable leaning figure in a coloured suit; this
   README's own look line promises "procedural ski + leaning rider".~~
   **CLOSED by #8560 (slot c, this PR)** — material-only, the pinned limb
   chains and the sim untouched: the suit lifted to a mid slate (0x4d5a66) so
   the sleeves and shins read as limbs instead of merging with the hull, and
   a thin unlit-bright back panel (0xe8eef2) on the yoke's camera-facing face
   gives the shoulder mass its second tone from behind — #4129's two-tone
   intent on the side the camera actually sees. Before/after chase-cam crops
   in the PR; tidalcheck + scoped lint + build green.
2. ~~**The storm-bay control hints are illegible over storm foam.**~~
   RESOLVED 2026-12-19 (#8775 item 1): the #8564 b1 plate (bg-black/50 +
   cyan border, the chip idiom) is on the legend and re-verified legible in
   three STORM BAY frames at 1280×720×1 — start-line calm, planing with the
   roost trailing, and a squall-foam moment with the crest band mid-frame.
   The bullet's "cyan type with no backing" described the pre-#8564 build;
   no further fix needed. Readability, not mechanics.

Ruled out by play, not filed: a naive bearing driver's 95 s "stuck hull" was
the driver's own inverted steer (the input boundary flips the sign once — the
#6168 handflip law); a correct-direction turn keeps its authority and the race
runs clean. TT splits ride a live delta chip during the run and the finish
sheet shows the total + RECORD by design (#6861 item 2). The false-start
choke is #6788 by design. The phone stick/BOOST/BRAKE/SPIN pad, tap-to-start
and the landscape leg all work. The storm squall front, rain and lightning
all read. The two bullets left open by the 2026-12-17 scout (hull spray
reading as disconnected ticks at chase distance; headland relief not surviving
the horizon compression) were re-confirmed by this scout's shots and stay
open above.

## #8564 bullet 3 — the headland skyline is the silhouette (fix)

FogExp2 at 210 m eats 57% (sunny, 0.0044) to 96% (storm, 0.0085) of a dome's
internal relief, so the only signal that survives the horizon is the outline —
and the old outline was a smooth arc: the three-term ridge aliased its a*13
term away at 18 azimuth segments. `mkHill` now builds at 40×12 segments and
adds a `ridgeFine` triplet (a*9/a*15/a*19, under the new Nyquist of 20
cycles/turn, incommensurate periods so the rim never repeats), riding
**one-sided** (peaks only — a two-sided fine term cut V-notches out of the cap
that read as cracks, not crags) with the coarse ridge's yN weight shape.
Seeded-hash law untouched; screenshot-verified before/after at 1280×720 in
the storm bay.

## Honest gaps

Scouted 2026-12-18 by FORGE slot e (SCOUT TIDAL RUSH, #7294 rotation): the bay
was played as a player would — a full desktop SUNNY race on real keys to the
finish (3 laps, P1), a desktop STORM leg with the squall front live (rain and
swell on the probe, front spent by the leg's end), the BAY SERIES and TIME
TRIAL menus, the pause card, and the 390×844 phone legs in portrait and
landscape on the real touch path (stick + BOOST tapped, hull driven at
45 km/h); zero pageerrors. Player-visible only. Bullet 1 was the top gap:
filed #8760 and shipped there; bullet 3 closed by #8775 (QA lane); 2 and 4
remain the work list.

1. ~~**The roost never knits — the hull spray reads as loose white ticks at
   chase distance.**~~ Open since the 2026-12-17 scout and re-confirmed on all
   three surfaces by this scout's legs: the desktop chase cam at 52–61 km/h,
   the storm leg and the phone portrait leg all show the #7458 roost as
   scattered disconnected dashes — each burst is 2–6 droplets off ONE point
   every 2–3 ticks, so the curtain never closes into a sheet. ~~**CLOSED by
   #8760 (slot e, this PR)** — `roostSpawn` gained a `line` stitch: the
   emission base leaves along the hull's contact rail (a lateral segment
   perpendicular to the launch direction) instead of one point, so consecutive
   bursts overlap into a continuous curtain root — the bullet's own first
   option ("wider stitch overlap"). The sponson fan and the transom roost take
   the stitch (1.0 m / 1.2 m rails) plus a modest count bump (2+4·hard →
   3+5·hard, 2+3·t → 3+4·t); the nose sheet stays pinned to the event ring —
   the money moment keeps its single origin. Renderer-side only: launch
   velocities, cone, rings and the lockstep stream untouched. Pinned by 5
   tidalcheck laws (stitched spread ≥ 1.0 m vs the point base ≤ 0.55 m; the
   cabinet stitches exactly the two water sites; census evictMoney 0 and
   ambient peak 302 of 544 slots < 420) and one mutant (`roostplain`, the
   stitch rail dead) proven red; the chase cam at 52–56 km/h reads one water
   curtain instead of a tick field.~~
2. ~~**The stitch knits the root, not the whole curtain.** At chase distance the
   individual 0.30 m droplets still resolve as dashes inside the fan — denser
   and more coherent than before, but not yet WR64's sheet. The bullet's
   second option, a distance-domain sheet alpha that thickens under
   compression, is the later pass. Readability, not mechanics.~~ **CLOSED by
   #8775 (QA lane)** — the bullet's own second option, a distance-domain sheet
   alpha: the spray pool's points now carry a vec4 color attribute (the wake
   pool's #3337/#6168 path), born all-1s, and `sprayStep` writes each
   droplet's alpha from its distance to the cam — 1 inside 8 m (the player's
   own spray band, untouched), ramping to a 2.1 gain at 24 m, where the
   additive overlaps of a compressed fan accumulate into one coherent sheet
   instead of loose white ticks. Additive blending makes gain > 1 legal light
   — the ramp only adds, never stains (#3337 law intact) — and death resets a
   recycled slot's alpha to 1. Renderer-side only; the camera-less step never
   writes alpha and renders byte-identical. Pinned by 6 tidalcheck laws (near
   band at 1; mid fan rides the linear ramp; past the rim full gain; a dying
   droplet resets clean; camera-less writes nothing; a col-less fixture skips
   the ramp without crashing) and one mutant (`sheetalpha`, the ramp dead)
   proven red.
3. ~~**Roost droplets from a hull passing within a few metres of the low chase
   cam project above the horizon** and read as stray white ticks in the sky
   (seen this session when a rival rammed past at the camera's shoulder). The
   projection is physically right — the cam sits two to three metres over the
   water — but the read is noise. A near-camera fade or a lift clamp would
   settle it. Readability, not mechanics.~~ **CLOSED by #8775 (QA lane)** —
   the bullet's own first option, a near-camera fade: `sprayStep` takes an
   optional `cam` (the chase cam's world position) and droplets within 5 m of
   the lens burn their remaining life faster — the closer, the harder, zero
   burn at the rim, so the handoff is seamless and the droplet dissipates
   before it can balloon into a sky tick. The player's own spray fires from
   the hull ~8 m ahead of the chase cam, outside the radius — untouched.
   Renderer-side only: no launch velocity, ring or lockstep-stream change, and
   the camera-less step is byte-identical (fixtures, census and hash laws all
   ride it). Pinned by 4 tidalcheck laws (near-lens droplet burns out; rim and
   beyond age by dt only; no-cam is the old step; a far cam is byte-identical)
   and one mutant (`nearspray`, the dissolve dead) proven red.
4. ~~**The phone legs carry layout wrinkles.** Portrait: the stick ring sits hard
   against the left edge at 390 px. Landscape: the bottom hint band floats
   mid-frame and the pad pill overlaps the bay label. The touch path itself
   works (stick + BOOST drive the hull). Layout, not mechanics.~~
   **CLOSED in pieces (2026-12-19 slot-b scout, #9141).** Portrait ring:
   measured on a trusted-touch leg (CDP `Input.dispatchTouchEvent` — synthetic
   `TouchEvent`s are untrusted and never start the race; the #9141 driver note) —
   the fixed stick ring occupies x 12..152, y 696..836 on a 390×844 frame,
   the whole circle on screen with the knob inside: not hugging the edge.
   Pad pill: ruled out earlier as #8775's top-docked cycle button. The
   landscape hint band is real and sharper than this wording — it became
   bullet 1 of the #9141 section below, built the same session.

Ruled out by play, not filed: the BAY SERIES / TIME TRIAL fast-forward legs
never entered the race this session — the driver clicked through to the intro
screen, driver-side; the sheet flow is proven by the 2026-12-18 slot-c scout
and tidalcheck's laws. A "14 km/h" read on one leg was the probe's m/s field
against the HUD's km/h, not the hull. The storm-bay hint plate (#8564 b1) and
the ridge-lined headland skyline (#8564 b3) both read on this scout's shots.

## Honest gaps

Scouted 2026-12-19 by FORGE slot e (SCOUT TIDAL RUSH, #8898, #7294 rotation —
the picker only arrived here after the COMET DRIFT HD phantom bullet retired,
#8897): the bay was played as a player would — a desktop SUNNY race taken on
real keys and driven to the flag (organic side-aware lap first, then the
game's own autopilot; the results card and FIELD RESULT table read), the
STORM BAY leg with the squall live on the probe (rain 1.0, front 54%,
swell 2.06), the BAY SERIES leg settled to its standings sheet (RECORD
column, carried points), a TIME TRIAL run (splits on the hook, the book empty
on first sight), the pause card, and the 390×844 portrait phone legs on the
real touch path (tap seats, the keys-path throttle drives at 52 km/h with the
pad rendered). The drivers' own API slips (no touchStart/viewport helper on
the harness page) ended the legs before an error tally — the post-fix boot
probe in this PR's evidence carries the pageerror count. Player-visible only.
Bullet 1 is the top gap: built and shipped this session. Bullet 2 joins the
2026-12-18 round's work list (its bullets 2 and 4: the curtain-sheet alpha,
the phone-leg wrinkles — stick ring at the portrait edge, the landscape hint
band and pill over the bay label — this round re-confirms the phone band
still wrangles, bullet 1 being its sharpest portrait form).

1. ~~**The pad's type chip rides inside the bottom stack's band — on a
   portrait phone the legend renders under the chip.**~~ The VirtualControls
   cycle button ("PAD · STICK ▸") bottom-docks ~10px above the pad bar's top
   edge, centre-screen; #8775 item 4b had lifted this game's bottom stack
   (misjudge toast / sprint bar / legend) 8px above the same edge, so the
   chip's ~22px landed INSIDE the stack: on a 390×844 portrait the legend's
   second line rendered under the chip and the AIR/SPRINT hints garbled
   mid-race ("AIR — [PAD · STICK ▸] …NDSTAND"). ~~**CLOSED by this PR (slot
   e, #8898 build track)** — the stack's `padLift` now measures whichever
   chrome edge is HIGHER, the bar top or a bottom-docked chip's top
   (`[data-vc="typecycle"]`, ignored when the chip top-docks per #8775), and
   the chip joins the ResizeObserver; the portrait leg re-shot after the fix
   reads the legend clear of the chip.~~
2. ~~**OPEN — the gate flag and buoy own the screen at the pass moment.**~~
   **CLOSED — measured, then shipped, then re-measured.** #8903 filed it and
   #8907 (4010d1b) shipped the camD scale-down; this round's scout (2026-12-19,
   #8978) re-shot the judgement moment five ways — an organic pass at hull
   2.17 m and a controlled series at hull 8 / 4 / 2.5 m — and the marker reads
   clean every time: buoy ≈90 px on a 2560 px frame, flag legible, no corner
   wedge, no sphere owning the bottom. The chase cam rides 8–11 m behind the
   hull, so at judgment camD ≈ 8–11 m and #8907's shrink (kNear needs camD
   < 4 m) clamps to full size: the fix is dead code in normal play — and the
   symptom it targets cannot occur at judgment either, because the camera
   never gets close enough to bloom the flag. Nothing player-visible remains
   here; the OPEN wording was stale the moment #8907 merged.

## Honest gaps

Scouted 2026-12-19 by FORGE slot e (SCOUT TIDAL RUSH, #8978, #7294 rotation):
the bay played as a player would, then the one sharp gap measured and built in
the same session. Legs: a desktop SUNNY race taken on the keys path (the
sim's own line math, real press/release), the judgement moment shot five ways
(organic pass at hull 2.17 m; controlled hull 8 / 4 / 2.5 m — the #8907
surface), a STORM BAY leg (rain 1.0 on the probe; the squall front never
crossed inside a 100 s world budget, so the bay label takes its SWELL path —
by design, the label has both arms), the finish card + FIELD RESULT table, the
attract screen, and both phone legs on the real touch path (390×844 portrait,
844×390 landscape). Player-visible only; 0 pageerrors across every leg.

Ruled out by measurement, recorded so no round re-hunts them:
- **The GO callout "sticks" through the race.** Harness artifact. The flash
  decays per rAF frame (`goFlash` 1.1 → 0 in ~1.1 s of real time; the wrapper's
  computed opacity measures 1 at t=2.0 and 0 at t=5.0 and t=10.0 on a live
  clock). A synchronous DEV `T.step` chunk freezes rAF, so chunk-driven frames
  keep GO on screen; a player never blocks the thread. An earlier probe of
  this round also measured the wrong element (`closest('div[style]')` matched
  the GO text's own textShadow, not the faded wrapper) — both slips fixed in
  the probe before the verdict.
- **The portrait gate chip shows one side ("▶ YELLOW LEFT").** By design:
  `narrowUI` (viewport width < 480) blanks the second-gate preview so the rule
  chip fits the narrow band. Not clipping, not a gap.
- **The gate flag blooming at the pass moment.** Cannot occur: measured clean
  five ways (above). See the closed bullet in the previous round.
- **A >14 m/s straight.** Driver's gate, not a game fault: sustained speed
  without BOOST tops out ~12–13 m/s; sprint is the boost mechanic by law.
- **The landscape "PAD · STICK ▸" pill top-docked over the bay label.**
  #8775's designed case: the pill is the VirtualControls type-cycle BUTTON
  (interactive), and a top-docked chip lives in the top band by that fix's own
  law. It reads as chrome, not as a label collision. Not a gap.

1. ~~**OPEN — on a landscape phone the race-start countdown stack paints over
   the gate chip and the hint band.** The countdown wrapper (dots row + a
   text-8xl GO, `top-[24%]`) and the gate-rule chip share the top band on a
   390 px-tall viewport: in a clean real-time landscape frame at t=0.7 the two
   lit dots sit ON the chip's words ("RED RIGHT ●● ELLOW LEFT"), and through
   the 1.4–2.5 s GO window the glyphs land on the split bar and the
   SPRINT/AIR legend band — exactly the two seconds the player is reading
   which side to pass. Portrait (844 px tall) has the room the column needs;
   landscape does not. Fix: on short-height viewports lay the wrapper out as
   one horizontal row (dots beside a text-5xl GO) so the whole stack fits the
   free band between the chip (~20% down) and the bar (~37.6% down).
   Render-only — the sim, the laws and the hash never see a className.
   Readability, not mechanics.~~
   **CLOSED by #8987 (8ac30e2)** — the short-viewport row layout is in
   `index.jsx` (`[@media(max-height:500px)]:top-[29%] flex-row`, dots beside
   a text-3xl GO). Re-verified on this session's trusted-touch landscape leg
   (844×390, #9141): the GO frame shows the row in the free band, chips clean,
   nothing painted over.

## Honest gaps

Scouted 2026-12-19 by FORGE slot b (SCOUT TIDAL RUSH, #9141, #7294
rotation): the bay was played as a player would — attract, a full desktop
SUNNY race on the keys path (rank 1, 1:16.7, 8697 pts), a desktop STORM BAY
race with the squall live (rain 1.0, rank 1, 1:21.7), and both phone legs on
TRUSTED touch input (CDP `Input.dispatchTouchEvent` + `page.touchscreen.tap`):
390×844 portrait (rank 3, 1:33.5) and 844×390 landscape (rank 3, 1:32.8),
fixed stick gripping and steering the hull to the flag, pad hidden on the
finish card. 0 pageerrors across every leg; finish card + FIELD RESULT read
on all four.

Driver note for the next scout, so no round re-learns it: synthetic
TouchEvents dispatched via `dispatchEvent` are UNTRUSTED and produce no
pointer events — tap-to-start never fires, and such a leg silently watches
the ATTRACT demo while its telemetry looks alive. Two phone legs this
session were that before the fix. Phone legs must use trusted input; start
detection = the "PRESS ANY KEY" paragraph gone AND `gs.lightPhase >= 1`
(`snapshot()` is raw `gs` JSON — there is no `screen` field; `lightPhase`
cycles during attract too).

1. ~~**On a landscape phone the teachware legend plate lands on the hero
   hull.**~~ **BUILT (#9141, same session).** Worse than the old phone-legs
   bullet recorded: on an 844×390 frame the pad bar + lift eat the lower
   half, and the SPRINT/AIR legend plate (bottom of the HUD stack) sits at
   y≈163–190 — ON the craft (hull ≈190–230) and the waterline right ahead
   of it, exactly the seconds a player is reading the gate line. The
   registry `controls` list rides the PAUSE card on every device, so short
   viewports (max-height 500 px, the same media query the countdown row
   already uses) hide the in-race plate and yield the teachware to the
   playfield; tall viewports keep the band untouched. Render-only — the sim,
   the laws and the hash never see a className. gates: eslint/lint×3 clean,
   tidalcheck 686/686, build ✓.

2. ~~**OPEN — the finish card can show two times for the same race.**~~
   **BUILT (#9165, same evening).** The header time (and the saved TIME TRIAL
   best, which booked from the same read) was taken from `gs.t` at the moment
   the finish event was DRAINED, while the FIELD RESULT rows correctly printed
   the booked `finishT` from the crossing tick. On catch-up frames the drain
   landed ticks late and one race showed two times: measured 1:14.8 header vs
   1:14.7 row on a desktop leg; intermittent (a later portrait leg straddled
   clean), but real and player-visible — the finish card is the one screen the
   player re-reads. The drain now reads the event's own hull's `finishT`
   (`her.finishT`, the sim's single source of truth) once, and the header,
   `saveTTBest`, `ttBestRef`, the settle-cap anchor and `setResult` all book
   from it — one source, every reader, so the straddle cannot recur on any
   frame rate. Same block carried a latent NaN: the record pill's ▼margin read
   `result.tt.t`, which the tt object never carried — every TT record on a
   machine with a prior best printed "▼NaN UNDER YOUR BEST"; the tt now carries
   the booked `t`. Render/booking only — the sim, the laws and the hash never
   see it. gates: eslint/lint×3 clean, tidalcheck 687/687 (new #9165 pin:
   header/TT-best/margin read finishT, never drain-time gs.t; the ttdnf and
   DNF-guard anchors moved with the booked time), build ✓.

## Honest gaps

Scouted 2026-12-19 by FORGE slot a (SCOUT TIDAL RUSH, #9206, #7294
rotation): the bay was played as a player would — attract, a desktop SUNNY
race on the keys path (rank 2, 1:22.3, 5806 pts), TIME TRIAL twice (rank 1,
1:19.4, NEW RECORD 1:18.64, then a ghost run for the record), a desktop
STORM BAY race with the squall live (rain 1.0 the whole leg, fronts at 77%
and 43%), a full BAY SERIES ride to champion (KAI 28 pts, 4 wins, done), and
both phone legs on TRUSTED touch (CDP `Input.dispatchTouchEvent`): 390×844
portrait and 844×390 landscape, stick throttle driving 4.97 → 12.65 m/s.
0 pageerrors across every leg; the finish card and FIELD RESULT read clean.
The display chain was the story of this round: with DOM instrumentation the
GO banner was caught still up mid-race three times (t=12.5 on the desktop
race, through the squall shot, into the TT ghost run) with ZERO style writes
on the count container while the HUD clock kept advancing — and a 61 km/h
chase frame rendered the hero hull as a small dot mid-frame.

Driver note for the next scout: gating debug logs on `gs.tick % N` LIES
under software rendering — the sim advances 5-15 ticks per render frame
(catch-up bursts, measured), so a `% 60` gate can be skipped entirely; count
FRAMES, not ticks. And to prove a HUD element's lifecycle, a MutationObserver
on its style attribute is the clean instrument — zero writes is a finding,
not a null result.

1. ~~**OPEN — the GO banner and the chase camera were frame-rate-locked: on
   a slow phone the "1.1 s" GO flash hung for seconds over the race, and at
   speed the hero read as a dot.**~~ **BUILT (#9206, same session).**
   Measured: after GO the HUD block ran every frame and `hud.count` was
   truthy, yet the container's style saw zero mutations — `goFlash -= DT`
   decayed one 1/60 per RENDER frame while the sim ran 5-15 ticks per frame,
   so the "1.1 s" flash took ~9 s of wall clock at 7 fps and never decayed
   at all when ticks ran without frames (fast-forward). The same lock hit
   the chase cam: `k = 1 − e^(−4.2·DT)` per frame put the steady-state lag
   at ≈30 m on a 7 fps phone (≈4 m at 60) — the hero-as-dot frame, scaled by
   the device. The fix makes both ride SIM time: the GO tick stamps
   `goUntil = gs.t + 1.1` and the banner paints `gs.t < goUntil ? 1 : 0`
   (clears 1.1 sim-seconds later at ANY frame rate; after a fast-forward it
   is already gone on the first frame drawn), and the camera position + FOV
   ease by the ticks the frame actually ran (`frameTicks × DT`, counted in
   the loop, clamped 0.25 s) — identical feel at 60 fps (k ≈ 0.067; the old
   0.06/frame FOV step was also silently doubling on 120 Hz screens).
   Proof: the repro driver's MutationObserver now records exactly ONE write,
   opacity '0' between t=2.32 and t=3.5 (was: zero writes through t=12.5);
   a full-throttle camcheck frame at 40 km/h shows the full rider, spray and
   wake trail (was: a dot at the same speed). Render-only — the sim, the
   laws and the hash never see it. No new harness pin: the bug is DOM-layer
   and tidalcheck is zero-DOM by design; the repro drivers + shots are the
   record. gates: eslint clean, tidalcheck 687/687, build ✓.

2. ~~**OPEN — BOOST is a dead button until the sprint meter is earned, and
   nothing in the game teaches the charge.** On the portrait leg the player
   held BOOST through the opening and the probe read `boost=0` the whole
   time: the meter only charges from clean gate passes (+0.10) and handstand
   paydays (+0.34) — a correct sim law — but the in-race legend just says
   "SPRINT — HOLD BOOST", the HUD bar starts empty, and pressing B on an
   empty meter lights the button and does nothing with no feedback at all
   (no empty-flash, no hint; the coach line system teaches flip and
   handstand but never the charge). The dead-button window is exactly the
   early-race / missed-gate run, when a new player is learning the controls;
   the desktop legs scored through gates so the meter filled and the button
   came alive — in practice the empty-meter experience lands on phones and
   new players first.~~ **BUILT (#9229, FORGE slot d, 2026-12-20).** The
   dead button answers back, render-only: while B is held on an EMPTY meter
   the bar wrapper glows — a decaying `boxShadow` + border stamped in SIM
   time (`boostPulseUntil = gs.t + 1.2`, the #9206 law — a display never
   counts frames), retired with one write when the stamp passes — and the
   race's FIRST empty-B press fires the one-time coach line "SPRINT EMPTY —
   CLEAN GATES CHARGE IT" through the existing `coachSay` machinery. The
   glow re-arms on every empty press and fades the moment a clean gate
   charges the meter under a held B; the line never repeats inside a race
   (restart and back-to-bay re-arm both). The sim law is untouched:
   `sim.js` hears zero bytes, `boost` stays 0 on the press, the hash never
   sees the fix. Repro-first: real `ShiftLeft` held on the empty meter read
   coach opacity 0, bar 0%, no glow, boost 0, 0 pageerrors (the finding);
   post-fix the headless driver reads 10/10 — line fires, glow lit, glow
   retired on release, line silent on the second press, a fresh race re-arms
   both, boost 0 throughout. Touch shares the same `padRef.b` the sim reads
   (tidalpadcheck's "BOOST button lands on pad.b" leg), so the phone answer
   is the same code path. No new harness pin — the same design note as
   bullet 1: the DOM layer has no harness by design (Rule 6); the repro and
   verify drivers are the record. Gates: eslint clean, the lint trio green,
   tidalcheck 687/687, build ✓.

## Honest gaps — scout round, slot e (#9267, 2026-12-20)

Scouted as a player would: attract + the menu walk, a full desktop RACE on
real keys with the field (rank 2, 87.7 s, tricks landed, one honest side-miss
choke), a TIME TRIAL to the record card (1:40.1, NEW RECORD, the book's
splits read), the pause card, STORM BAY with the squall live (rain 1.0 at the
hull, lightning seen, swell 1.79), and both phone legs on trusted CDP touch —
390x844 portrait drove the whole pad (tap-to-start, stick throttle 0 -> 10.4
m/s, steer turns the hull, BRAKE/BOOST/SPIN chips land, 0 pageerrors); the
landscape first tap landed on a menu chip (chips stop propagation by design —
a second tap on open water starts; ruled not a gap). Ruled out by play, not
filed: the dark attract sky is the sun-away side of the view-dependent
gradient (the race frame carries the look page's sun and glitter); music is
present (the #8016 bay theme bed); the boost-empty answer (#9229) did not fire
in the phone probe because the probe pressed B on a CHARGED meter — correct
behaviour, not a dead button.

1. ~~**OPEN — the bay picker was a one-way door: after any race every key on
   the finish card raced again, and no key, button or menu led back to the
   RACE / BAY SERIES / TIME TRIAL picker — a player wanting another mode had
   to reload the page.**~~ **BUILT (#9267, same session).** Measured first:
   the route probe pressed Escape / Backquote / Slash / Tab on the finish card
   (race AND time-trial variants) — the screen stayed `over`, dead; ArrowUp /
   ArrowDown / Enter / Space restarted the race; the card carried no button of
   its own; a plain race's pause sheet rendered only RESUME (the four-row WR64
   sheet is series-only, #6168 slice 3). Wave Race 64 returns you to the menu
   from every surface. Built: the finish card carries a **BACK TO BAY** button
   (its pointerdown stops propagation — the root tap-to-start eats an
   unpinned card button and races again; the first click proved that trap) with
   an `ESC / `` hint line; Escape / Backquote on the card calls `endToMenu`
   (Slash stays dead — it is the rules' key); the pause sheet's pinned-actions
   machinery now carries CONTINUE / QUIT TO BAY for a plain race and time
   trial, the pause cursor walks and picks it (ArrowUp/Down, A/Enter), and the
   cursor resets to CONTINUE on every open so a stale season selection can
   never light a row the two-row sheet does not have; the championship sheet
   keeps its four rows byte-identical. Render + handler only — `sim.js` hears
   zero bytes and the hash never sees the fix. Proof: `scripts/tidalbaycheck.mjs`
   (`npm run tidalbaycheck`), 13/13 — the button leg, the Backquote leg, the
   Escape leg, the plain-race sheet rows + cursor pick, the championship
   regression and zero pageerrors; proved red by dropping the button's
   stopPropagation (the click was eaten by tap-to-start, screen=play) — the
   exact bug the first run hit, restored green.

2. **OPEN — the cabinet has no couch two-player.** Wave Race 64's headline
   mode is split-screen two riders on one machine; this bay's multiplayer is
   online rooms only (net.js, #3220). Jon's multiplayer law keeps CPU rivals
   the default and names two players a desktop keyboard option — that option
   does not exist here: no second pad mapping, no second camera or viewport,
   no shared-screen race. A player with a friend on the same keyboard has
   nothing to press. Not built this session — a second camera/viewport/pad/HUD
   pass is bigger than one scout box — the next round owns it.

## Honest gaps — scout round, slot a (#9375, 2026-12-20)

Scouted as a player would: attract auto-drive, a full desktop RACE on
real keys with gate-seeking hands (SUNNY, three laps to the line, score
7336, Escape backs out to the bay), two TIME TRIAL runs to the record
card (2:14.94 — first run on this machine — then 2:07.91, ▼7.03 under),
the couch leg (C seats P2, the split renders two viewports with the P2
readout live, pause sheet), and both phone legs on trusted CDP touch —
390x844 portrait boots clean, tap starts, the pad renders and survives
landscape, and the fixed stick with a second thumb on A reads steer
0 -> 0.94 and swings the nose. Zero pageerrors across every leg. The
OPEN couch bullet above is resolved by #9279's ship — the split leg
passed clean this round; the "RAMMED — TOLL PAID" toast at the start is
the collision law working (the rival hit the stationary P1), not a seam
artifact. Ruled out by play, not filed: the first phone steer driver
hunted a per-direction d-pad child that does not exist by design
(#1221/#4323: one whole-box zone — the fixed stick is the phone's
steering, and it steers); a stationary hull does not swing on steer
alone — water flow is the throttle's job, two thumbs like a player.

1. **The record book did not know a streak.** Two CONSECUTIVE record
   runs on SUNNY and the finish pill still read `NEW RECORD · ▼7.03
   UNDER YOUR BEST` while the picker's row still read `SUNNY 2:07.91`
   in the same plain style as a months-old best — the ledger celebrated
   the moment but never the run of records behind it. WR64's trial book
   carried the improvement, not just the last time; a player chasing a
   streak got no mark that they were on one. **BUILT by this PR** —
   consecutive record runs book a per-course streak
   (`tidalrush.tt.streak.<course>`): the pill gains `· STREAK ×N` from
   the second consecutive record on, the book row gains an emerald `×N`
   chip, a run that does not beat the book zeroes the ledger, and RESET
   BOOK erases the streak with the book — one ledger, one erase.
   Presentation only: the sim, the pad and the hash never see a byte of
   it. Proof: `tidalstreakcheck` (19 gates — first record no chip,
   ×2/×3 on card and row, non-record zeroes, RESET BOOK erases, race
   mode writes no streak byte).

## Honest gaps — scout round, slot c (#9780, 2026-12-21)

Scouted as a player would, eight legs, zero pageerrors across every one:
a desktop SUNNY RACE on the keys path with gate-seeking hands (three laps
to the line, rank 2, score 6076, Escape backs out to the bay), a STORM BAY
air leg (58 airs, spins ~+300, barrels ~+240–334, score 10451), a SUNNY air
census that killed the round's opening hunch (14 airs in 75 s, 7 of them
barrels — the trick verbs are reachable on a clean sunny line; the earlier
"zero air" reading was my logger missing yaw-spin air, not the game), the
finish card + FIELD RESULT book, the pause/rules carousel (all five pages),
the couch 2P leg (C seats P2, the split renders two viewports, the IJKL pad
rides MAKO live at 30 km/h), the TIME TRIAL surface (picker book, course
ring, RESET BOOK, a run to the NEW RECORD card), mid-race desktop frames in
both bays against the look page, and the phone leg on trusted CDP touch —
390×844, tap-to-start, the fixed stick driving throttle/steer into the sim,
and the landscape rotation surviving with the ring intact.

Ruled out by play, not filed: the FIELD RESULT non-finisher row reading
`LAP 3/3` where finished rows show a time is the #7342 law ("hulls still on
the water read their lap — no invented times"), and the row is visually
distinguished; the trick landings are self-teaching (named pop — "BARREL
ROLL +200" — plus a first-time coach line); the phone chip buttons are real
elements inside the actzone (the zero-rect "FULL BOOST" button is a hidden
accessibility twin, not the live chip).

1. **The phone's BOOST button was dead, and SPIN latched the sprint on.**
    Measured on the real touch path, then stack-traced to its source: the
    actzone's `fieldOf` mapped *every* non-Space code — including `null` —
    to the holder field `'b'`. Two player-visible failures fall out of that
    one line. (a) A fresh BOOST tap never pressed: `setActCode('ShiftLeft')`
    with `prev = null` computed `pf = fieldOf(null) = 'b'` and
    `nf = fieldOf('ShiftLeft') = 'b'`, so `pf === nf` and the press was
    skipped — `held.b` stayed false and the sprint never fired. (b) Every
    release latched B: releasing SPIN ran `setActCode(null)`, whose
    `nf = fieldOf(null) = 'b'` pressed `held.b = true` — one trick left the
    sprint permanently on, draining the meter the player never asked to
    spend. The old `tidalpadcheck` BOOST leg missed both because it pressed
    A *first* — A's release latched `b`, and the B tap then read the stale
    latch, proving the latch instead of the button. **BUILT (#9780, same session — and found twice).** The fix itself had
    already shipped hours earlier by lane b: EMBERWOOD's scout round 9
    (#9774 → PR #9791, `25a3757`) traced the same latent defect
    independently — their words: `fieldOf(null)` mapped to `'b'` whenever
    secondAction was declared, "so a BOMB press compared pf===nf and never
    fired, and an ACT release pressed B (a phantom bomb). null now maps to
    null" — and their null-guard (`c == null ? null : …`) is on main. This
    PR's merge resolution takes that fix verbatim (on the reachable inputs —
    actCode only ever takes null / 'Space' / secondAction.code — it is
    identical to the stricter declared-code mapping this round drafted);
    what this PR adds is TIDAL RUSH's proof. Two lanes, one day, the same
    one-line defect, found by playing two different cabinets — the strongest
    confirmation it was real and player-visible. Proof: `tidalpadcheck`
    re-ordered so BOOST runs *first* on a fresh pad, with two new release
    gates (proved red pre-fix — "BOOST … b=false", "SPIN release … b=true"
    — green under the null-guard): 15/15, the storm lock's advisory flake
    rerun once per the harness rule and green. Sim, hash and the six-bit
    wire never see a byte — this is the input boundary, the same place
    the #6168 steer flip lives.

## Honest gaps — scout round, slot a (#9831, 2026-12-21)

Played as a player, end to end: attract on desktop and on a 390x844 phone, the
menu by keyboard and by trusted touch, a sunny race to the BAY CHAMPION card,
an auto-driven four-race SERIES to the standings sheet, a TIME TRIAL to the
NEW RECORD card, couch 2P (C seats P2, split screen, IJKL rides live), and
eight chase-distance water frames across both bays at 1x and full res, zero
pageerrors. Two opening hunches died to the pad: the phone pad is NOT missing
(the fixed pad hides on the first trusted keydown by design — VirtualControls),
and the menu modes are NOT keyboard-dead (▲▼ pick, Enter starts). What the
player actually sees:

1. **The storm sea rendered as pale silver SNOW DUNES.** At chase distance the
   storm swells whitened from crest to mid-face — the crest gate's low edge sat
   under half of every ridge's visible face (storm `vH` peaks ~2.5 m against a
   0.65–0.8 m band edge), so `crest*0.85` plus the slope term sheeted the whole
   ridge toward `uFoam`, and the parallel whitecap rows added corduroy
   striations over every water face. The worst surface in the game was the sea
   itself, on a look page that promises water "real care". Sunny bays kept the
   sheet milder but the same recipe.
   **BUILT (#9831, same session).** Render-side only, `art.js` fragment: a
   wind-drifted two-octave value-noise patch field (cells ~13 m with ~4 m
   detail) now gates the slope foam, the whitecap streaks and the near-field
   ripple tilt at EVERY distance — #8470's distance gate kept the near field
   rowed inside 40 m, this patches it — while a summit band (vH above ~1.9 m)
   keeps the kicker tops fully white, because the kicker the player has to see
   is the top of the next swell, never its skirt. The #6168 crest law and every
   pinned string are intact: `tidalcheck` 687/687, spray still lives on the
   crests, the sea body keeps its bruise between them, heights/sim/hash
   untouched. Before/after in `$FORGE_SCRATCH/a/20261221-163406/`
   (`water-fullres.png` → `after2-water-fullres.png`).
2. **The wake reads as popcorn.** Owned by #9884 (the QA polish pass). Behind
   the rider the trail is a row of bright dots and a thin streak rather than
   churned water — at chase distance it looks stickered on, not dragged through.
   NOT built this round: the wake ribbon is
   pinned law (the `wakeride`/`wakefoam`/`wakepool`/`wakegrain`/`wakerideglow`
   mutants own it) and the readability fix lives in how the ribbon samples and
   ages, which is sim-adjacent — a future round with the ribbon owner's eyes on
   it, not a shader-side nudge.
3. **SHIPPED (#9863, TT gate splits — the `tidalrush.tt.splits.<course>`
   ledger).** **The TIME TRIAL finish card carries the total but no per-gate
   splits.** A player who just beat their record cannot see WHERE the time
   moved; the race and series cards book every gate, the TT card books only the
   clock. The scout round recorded it; #9863 shipped the splits from #9848's
   bullet list.
4. **SHIPPED (#9863, buoy cap/stroke).** **Buoy domes fuse with their poles.**
   At chase distance a gate buoy reads as one mushroom blob behind the rider's
   head — dome and pole share a silhouette and the rim light does not separate
   them. Readability of the gate line matters more than the buoy's model; the
   scout recorded it for the model pass and #9863 shipped it.
5. **SHIPPED (#9863, phone chip grid).** **The phone chip row wraps unevenly.**
   On a 390-wide phone the mode chips wrap to a second line with a ragged left
   edge; every chip is reachable and tappable (verified by trusted touch), it
   only looks unfinished. The scout recorded it; #9863 shipped the grid.

## Honest gaps — scout round, slot c (#9868, 2026-12-21)

Played as a player, not as a harness: attract on desktop, a full sunny race on
the keys with gate-seeking hands to the finish card, a STORM BAY leg through
the squall, and the whole thing again on a 390x844 phone on trusted touch —
tap-to-start, fixed stick driving throttle and steer, pad buttons live. Zero
pageerrors on every leg. Two opening hunches died on contact: the touch pad
showing in desktop frames is the harness's untrusted `press` (the pad hides on
the first trusted keydown, by design), and the absence of medals is the
deliberate reward design (placement + BAY CHAMPION + FIELD RESULT + TT splits).
What the player actually sees:

1. **The teachware legend sits over the playfield for the whole race.** The
   center-screen plate (`SPRINT — HOLD BOOST / AIR — BRAKE FLIP · BRAKE+GAS
   HANDSTAND`) is a start-of-race teach, but on any viewport tall enough to
   keep it (#9141 only hid it under 500px) it parked over the water and the
   rider's own hull for all three laps, desktop and phone alike — the one
   screen element a player never asked to keep and the first thing their eye
   learns to ignore. **BUILT (#9868, same session).** Render-only: the plate
   now carries a 700ms opacity transition and the frame loop yields it ~5s
   into every race (`gs.tick > TEACH_FADE_TICKS`, 300 ticks at the 60Hz sim
   clock); a fresh race resets `gs.tick`, so the teach rides each start once
   and the sim never sees a style — heights, hash and every pinned string
   untouched (`tidalcheck` 687/687). Before/after at a fixed seed:
   `$FORGE_SCRATCH/c/20261221-185827/shots/legend-early.png` (tick 193,
   plate up, over the hull) → `legend-late.png` (tick 614, playfield clear).
2. **The wake still reads as stickered-on droplets at chase distance.** The
   remaining half of #9831's bullet 2: the ribbon churns, but the spray arms
   are discrete white specks parked across the water well beyond the hulls —
   loudest on the phone frame, where they dot the whole bay. This round
   measured the lever instead of guessing it: the droplet point size
   (`size: 0.30`) is pinned law — the `balloonsize` mutant (#4569) proves
   inflating it to 0.42 covers the shot with near-camera orbs — and the
   aging/sheet/burn lines around it are pinned too, so the fix cannot live in
   the sprite. It lives in how the ribbon samples and ages the trail
   (sim-adjacent, owned by whoever holds the ribbon): still NOT built, now
   with the pin map as the reason rather than a hunch.

## Honest gaps — scout round, slot c (#9920, 2026-12-22)

Played as a player, not as a harness: attract on desktop, a full SUNNY race on
the keys with gate-seeking hands to the finish card, a STORM BAY leg at full
resolution through the squall with the pause card, then 390x844 portrait on
trusted touch (fixed stick + BRAKE/BOOST/SPIN chips) and rotated to 844x390
landscape. Zero pageerrors on every leg. Two opening hunches died on contact:
the black pole and red/white disc beside the attract rider are the next gate's
flag buoy and its pale judgment disk — the same pair the race frames show — and
the "no music" hunch died in the code: the bay-theme bed (`MUSIC.tidal`,
speed-reactive step), the 52 Hz engine voice and the per-action SFX are all
alive. What the player actually sees:

1. **The sea still wears corduroy at play distance.** #8470 named the disease
   (plane-wave ripple interference into regular rows at chase-cam distance)
   and gated its breaker past 40 m; #9831 patched foam *intensity* with a
   patch field. Neither touched the floors: the ripple tilt kept a 0.45
   multiplier and the whitecap streaks a 0.30 floor on ONE wind axis, so at
   chase distance the rows ran unbroken across every swell face in both bays —
   the scout's sunny scale-1 frame read brushed satin, the storm full-res frame
   worst of all (fine parallel striations over every face, like brushed
   cloth). The look page calls the sea "the one thing we put real care into";
   it was wearing a ruler. **BUILT (#9920, same session).** Render-only, three
   moves: a second, finer noise field (~10 m cells, wind-crossing) gates the
   ripple *gradient* inside the alias floor's reach (`rowKill` scales `rgrad`
   before the pinned tilt line reads it — cold field at play distance kills
   the rows, hot field keeps them); a noise phase gradient bends the whitecap
   streak axes off the single ruler (`sA/sB/sC += bend * sp.y`, after the
   pinned `sp` line); and the cap floor gains a hot-field dim. Past 150 m
   #8470's breaker owns the sea again. Heights, the analytic gradient and the
   ridden table untouched — the sim never hears of it (`tidalcheck` 689/689;
   two new pins plus the `rowkill` and `streakbend` mutants prove the laws can
   fail). Before/after at fixed seed 7 on the same autopilot line:
   `$FORGE_SCRATCH/c/20261221-223010/shots/before-water-storm.png` (rows
   unbroken) → `after-water-storm.png` (rows broken into patches).
2. **Spray still confetti-bursts across the bay.** #9894 shaped the WAKE-arm
   droplets into a stream, but the isotropic emitters — slam sheets, bow
   spray, chatter, trick bursts (the `spraySpawn` calls around index.jsx
   1398-1576) — still launch evenly on both horizontals, so each
   single-particle emit parks as one white tick on the water and the field
   dots the whole bay; loudest on the phone-portrait frame, where uniform
   commas cover the sea. The droplet point size stays pinned law (round 3's
   pin map); the lever is per-event launch shaping on the emitters (roost-style,
   aft-and-out, the way #9884 did for the wake arm). Recorded, not built —
   this session's care went to the sea.
3. **The headlands are smooth pale domes.** The lighthouse island and both
   storm headlands carry zero silhouette detail — no rock facets, no texture,
   no vegetation at any distance; they read as plaster domes against the sky
   and the sea's horizon has nothing rough to break against. On a look page
   that gives the sea real care, the land is the backdrop the water's edge
   reads against, and it is the flattest surface in the frame. Recorded, not
   built.

## Honest gaps — scout round, slot a (#10005, 2026-12-22)

Played as a player again, this lane the machine: desktop 1280×720 full-res — a
full SUNNY race on real keys with gate-seeking hands (a spin verb on every
flight) through to the finish card, then a STORM BAY leg through the squall to
its own card — then 390×844 portrait on trusted CDP touch (fixed stick +
BRAKE/BOOST/SPIN chips), rotated to 844×390 landscape. Zero pageerrors on every
leg. The round-4 corduroy fix holds at play distance in every frame taken (no
row regrowth in either bay), and one hunch died on contact: the sunny sheet's
two CPUs showing an identical 2600 is coincidence, not placeholder data — the
storm sheet separates them (3300 / 3500). What the player actually sees:

1. **Spray still confetti-bursts across the bay (round-4 bullet 2, re-confirmed,
   now with the card frames as evidence).** The sunny finish card's own backdrop
   is dotted with white commas across the whole lower frame, and the phone-portrait
   GO frame dots the sea around the rival field: the SPARSE isotropic emitters —
   the chatter sheet (index.jsx 1433, which fires on every carve landing tick),
   the skip sheet (1431), the flip rails (1437–1438), and the per-tick bow,
   trough-bite, climb and boost streams — launch evenly on both horizontals, so
   a 2–18 droplet burst leaves as popcorn and stray droplets park as one tick on
   the water beside the hull. The dense families already read right (the #7444
   nose sheet, the #9884 wake stream, the #8760/#8775 roost curtains), which is
   the proof the fix is launch shaping, not the sprite. The countdown frame's
   ticks are a SECOND, separate mechanism: the pools were never cleared on race
   reset, so the attract drive's foam (1.6 s life) outlives the 1.4 s countdown
   — those ticks are stale, not fresh. **BUILT (#10005, same session): every
   repeated and dragged burst now leaves as a ±cone fan on the existing #9884
   stream law — chatter/skip sheets and the boost puff aft along the heading,
   the flip rails out of their rails, the bow churn, trough bite and climb spray
   forward off the nose, the settle flick outward-and-aft along its rail; the
   impact crowns (the send's slap sheet, the handstand trio) stay isotropic on
   purpose — a hull landing flat or nose-first throws a radial crown, and the
   ring flash backs the handstand's. The countdown fix is a pool clear:
   `sprayClear`/`rainClear` park every slot where the steps park a death, on
   both the natural restart and the harness reset. Render-only: the sim never
   reads the pools, and all 689 pins stay green.**
2. **The headlands are still smooth pale domes (round-4 bullet 3, re-confirmed).**
   The countdown frame is the cleanest look yet: the lighthouse island and the
   near headland read arctic-white — faceted, sure, but plaster-white against
   the look page's "land is deep green with rock-grey ridges and sand at the
   waterline", and the look page's own must-not line names SSX's alpine white.
   The storm card's backdrop domes carry the same read at every distance, so
   the horizon never has anything rough or green to break against. Recorded,
   not built — this session's care went to the water's edge.

## Honest gaps — scout round, slot c (#10049, 2026-12-22)

Played as a player again, this lane the machine: desktop 1280×720 — a full
SUNNY race on real keys with gate-seeking hands (the `craft()` probe mirroring
`autoPad`'s math) through to the finish card (P3, 1:29.5), then a STORM BAY leg
on the same hands to its own card — then 390×844 portrait on trusted CDP touch
(fixed stick up-line throttle, steer lean both ways), rotated to 844×390
landscape. Zero pageerrors on every leg; `tidaldrive` re-ran green on the same
server first. What the player sees: the water is the game and it reads — swell,
crest foam, sun glitter, the #10005 cone-fan spray holds at race distance in
both weathers, the wake trails, the storm squall and rain, the cards and the
field result. **Found 0 new player-visible gaps.** What the round RE-CONFIRMS
at play distance, in every frame family taken (sunny countdown, sunny race,
storm race, both cards, phone portrait + landscape):

1. **The headlands are still smooth pale domes (round-4 bullet 3, re-confirmed
   round 5).** The lighthouse island and the near headland read arctic-white —
   faceted, sure, but plaster-white against the look page's "land is deep green
   with rock-grey ridges and sand at the waterline", and the look page's own
   must-not line names SSX's alpine white. The cause this round measured: the
   shared FogExp2 grid (#4129, tuned to ~57% at the headlands) eats the palette
   before it reaches the eye — at 210 m sunny, 57% of a dome's signal is pale
   haze, so even a correct deep-green vertex colour arrives as arctic white.
   **BUILT (#10049, same session): the headland and island-rock materials now
   ride the SAME grid at 0.62× density (art.js's LAND fog law — ~28% haze at
   210 m sunny, ~71% in storm) via an `onBeforeCompile` replace of the stable
   `fog_fragment` include plus a distinct program cache key; the sea fogs by its
   own formula and stays untouched, and buoys, pier and beach props keep the
   full grid byte-identical. The palette runs deeper (veg 0x1e4634 / 0x173a2c /
   0x0f271c, ridge rock 0x5f6a61; the sand waterline band stays bright), and the
   #8564 fine ridge rides at double gain so the skyline reads as crags, not a
   smooth arc. Before/after at the same views: arctic-white domes in, deep-green
   ridge-lined headlands with a sand waterline out; storm domes go from pale
   floats to bruised-slate silhouettes. Render-only: the sim, the sea table and
   the HUD never read the land, and all 690 pins stay green.**

## Honest gaps — scout round, slot e (#10104, 2026-12-22)

Played as a player again, this lane the machine: desktop 1280×720 — a full
SUNNY race on real keys with gate-seeking hands (the `rivalPad` aim math, red
=> the buoy rides your right) through countdown, gate 1, an air leg, mid-race at
60 km/h P1 and the lap-3 approach to the line; then a STORM BAY leg on the same
hands with the squall live (SQUALL 17%, rain 1.0) and a caught lightning flash;
then 390×844 portrait AND 844×390 landscape on trusted CDP touch gripping the
fixed stick base (#420 — this round's first phone attempt anchored on open
water and drove nothing; the ring is a fixed widget, the ruled-out note below
carries it so round 8 does not re-learn it). Zero pageerrors on every leg;
`tidaldrive` re-ran DRIVE GREEN on the same server first. The water still reads
as the game in both weathers — swell, crest foam, the #10005 cone-fan spray,
wake ribbons, the hull reflection, the squall front and rain, the lighthouse
island and ridge-lined headlands holding the look-page land law. What a player
would notice:

1. **THE LINE HAD NO IDENTITY OF ITS OWN ON THE WATER.** The lap-3 approach was
   shot in both bays: the gate that ENDS the race (gate 9 — the gate whose
   passage completes every lap) is a yellow buoy — cap, mast, flag, white ring —
   pixel-identical to every yellow gate since gate 1, and the gate chip answers
   with the pass rule alone ("▶ YELLOW LEFT"), never with what the gate IS. The
   only cues that the line is near are the HUD lap chip and the beach landmark
   behind it; the crossing itself pays a jingle and then the card, with no
   visual event on the water at the moment the race ends. WR64 framed its
   start/finish with its own structure — this port's biggest moment arrived
   wearing the costume of the tenth gate. Readability, not mechanics: the rule
   book is untouched, the fix is render-only. **BUILT (#10104, same session,
   verified on a staged final lap): the last gate wears a finish gantry — two
   dark posts either side of the buoy and a checkered crossbar strung between
   them (alternating light/dark quads, geometry only, no textures), squared to
   the course tangent and kept live as a re-rolled seed slides the gate along
   the ellipse, riding the buoy's own bob, roll, rain-dim and reflection layer
   as its child; and on the last lap the chip names the gate:
   "▶ YELLOW LEFT · THE LINE". Render-only — the sim, the laws and the hash
   never see the mesh. Proven red once by hand: the lap condition broken takes
   the chip pin red (692/693), restored 693/693.**
2. **CLOSED (#10115, mini QA) — the rider select rode the picker.**
   ~~OPEN — no rider select. WR64 let the player pick their rider at the menu;
   here KAI is the only seat~~ — the picker now carries a RIDER row (KAI ·
   MAKO · TUNDRA chips wearing the fleet's own ink; `R` on the keyboard
   cycles the same row) and the seat is worn at the line: hull 0 takes the
   picked rider's ink, the swapped rival takes KAI's, and the booked field
   takes the swapped names. Cosmetic in the original and here — the sim, the
   laws, the hash and the wire never read colour or name; rooms keep the
   net.js seat canon and the couch 2P seat owns MAKO (the cycle skips it
   while 2P is seated, and seating 2P retires a MAKO pick). Known follow-up,
   filed as its own polish pass: the picker's demo hull still previews the
   KAI ink — the chips carry the pick until the race.

Ruled out by play, recorded so round 8 does not re-hunt them:
- **The corner-hulled rival at the start scramble (phone portrait + landscape,
  t=3.1).** The #6790 jam cull is a measured law (hulls vanish under 4.5 m of
  the chase cam; countdown jammers measured 3.7–4.2 m); the corner hull sits
  outside the radius as a passing hull, for the seconds the start packs in.
  Signed surface, not re-hunted.
- **The spray/glitter speck field at race distance.** The #10005 cone-fan and
  #9884 stream families, re-confirmed by round 6 at play distance; this round's
  frames carry the same accepted look.
- **The stripe rows on storm swell faces at mid distance.** The #9920
  play-distance row break, signed at chase distance.
- **The portrait start-scramble overlay stack (t≈3.1: event pop + penalty chip +
  control legend + pad chip in one column).** Portrait-only at the start; the
  same moment on landscape is clean. Observed, not filed.
- **The phone stick "dead" leg.** This round's own driver error, not a game
  fault: the fixed stick base must be gripped (`[data-vc="fixedstick"]`); an
  anchor on open water drives nothing (speed 0.3 m/s for 45 s). The re-run legs
  grip the ring and drive (7.4 m/s at t=3.1, score 463).
- **The pad on a desktop click-start.** #290 by design (the pad hides on a
  keyboard start, shows on a pointer start).

## Honest gaps — scout round, slot a (#10185, 2026-12-22)

Played as a player again, this lane the machine: desktop 1280×720 — a full
SUNNY race and a full STORM BAY race on real keys with gate-seeking hands
(rank 1 on both legs, 6228 and 6769, zero pageerrors, zero nudges), the
finish sheet (BAY CHAMPION, 9681, FIELD RESULT P1 KAI YOU), then 390×844
portrait AND 844×390 landscape on trusted CDP touch gripping the fixed stick
base (both tap-to-start → play → running at 6 m/s, zero pageerrors), the
rider-ink frames for all three picker chips, and a real lap-3 line approach.
The water still reads as the game in both weathers — swell, crest foam, the
#10005 cone-fan spray, wake ribbons, the hull reflection, the squall front and
rain, the lighthouse island and ridge-lined headlands holding the look-page
land law. What a player would notice:

1. **STORM BAY HID THE RULE IT WAS TEACHING.** The rain law (#3191) dims every
   gate material 72% toward the storm-fog navy while the fog density nearly
   doubles — correct as a surface law, fatal as a rule teacher: at mid
   distance the red flag reads dark maroon and the yellow flag dull olive, and
   the course ahead stops answering the chip ("▶ RED RIGHT · YELLOW LEFT"). The
   round's storm frame shows an empty course at the exact moment the rule is
   being learned, while the sunny leg reads clean at the same distance; a
   player races on memory of where the colors were, not on what the water
   shows. The dim law is not wrong — what was missing is an anchor the rule
   hangs on: a channel light is not a surface the rain falls on. **BUILT
   (#10185, same session): every gate now wears a masthead beacon — a bead of
   the gate's own hue at the masthead (emissive, and exempt from the buoyDim
   traverse, so it keeps its hue through the squall where the flag drains)
   plus a small additive halo that is fog-exempt and fades out on its own
   against the bright storm sky at distance. Proven with a controlled
   before/after pair — same seed 11, same tick budget, identical water: the
   storm leg's gates read red-right/yellow-left at 43 km/h in the rain while
   the surfaces stay drained (the #3191 law untouched); the sunny leg stays
   un-blown (a bead, not a lamp); on the finish gate the bead reads as the
   light mounted at the gantry's centre. Render-only — the sim, the laws and
   the hash never see the mesh; tidalcheck 693/693.**
2. **CLOSED by play — the rider ink follow-up (#10104 bullet 2).** ~~The
   picker's demo hull still previews the KAI ink~~ — observed resolved on all
   three chips: the demo hull wears the picked ink (KAI teal · MAKO red ·
   TUNDRA gold, frames 10/11/12 of the round's capture set). No issue was
   open for it; nothing to close but the note.

Ruled out by play, recorded so round 9 does not re-hunt them:
- **The portrait rule chip dropping its "· RED RIGHT" half.** Intentional: the
  narrow column keeps the first clause and the wide UI carries both
  (`hud.gateThen`, index.jsx). Not a contrast bug.
- **Faded chips in the storm frames.** Mid-fade opacity states of the pop
  layer, not a readability law.
- Round 7's ruled-out list stands unchanged (#6790 corner hulls, #10005/#9884
  spray, #9920 stripe rows, portrait start-stack, the fixed-stick grip law,
  #290 pad-on-desktop).

## Honest gaps — scout round, slot a (#10249, 2026-12-22)

Scout pass: desktop SUNNY leg to the finish sheet on real keys, desktop STORM
leg across two squall fronts, phone 390×844 portrait and 844×390 landscape on
trusted CDP touch; attract frames for both bays, countdown reds and GO, a
storm-front catch at 12% and 55%, lightning strikes caught on camera. Four
driver runs, zero pageerrors. Found 2, built both (render-only):

- **The storm's lightning ate the bay masthead.** sim.js strikes every 5–14 s
  and the flash paints the whole bay white for ~0.3 s (#3348's sanctioned
  drama). The masthead — the race's own title line — was bare pale text on the
  sky, so every strike swallowed it while the scrimmed chips (rule, score,
  speed) kept reading. Caught on camera at squall 56%: masthead gone, trick
  card washed. Built: the masthead wears the pop line's hard-shadow idiom (a
  1 px black offset plus a soft dark glow), so it reads on the dark storm sky
  AND on a flash-lit white one. Proof, same sky and one variable:
  `29-wash-before.png` (bare pale line, swallowed — the squall-56% swallow
  again) vs `28-wash-after.png` (shadowed, reading). The pair is pinned by a
  DEV-only `__tidalTest.flash(v)` hook, same family as `cap()`/`step()`: it
  holds the shader's own `uFlash` at strike strength because no capture
  latency fits the natural 0.31 s wash — measured: shot latency 230–280 ms,
  CPU throttle stays above the catch-up floor or starves the renderer, and
  `captureScreenshot` waits on the main thread, so a spin-freeze cannot feed
  it either. A pinned frame is the sanctioned art at full strength, not a new
  effect.
- **The portrait attract tagline orphaned its last word.** At 390 px the race
  tagline wrapped as "… 3 LAPS · ◀ ▶ TO / PICK" — one word alone on its own
  line under the chip stack, on every portrait visit. Built: `text-balance`
  splits the two lines evenly at phone width and is a no-op once the line
  fits, so desktop is untouched. Proof: the portrait attract frame (before)
  vs `21-portrait-attract-balanced.png` (after).

Ruled out this round (do not re-hunt):

- The attract's dusk sky in both bays — the intentional menu mood, not a
  weather bug (sunny has no rain, storm carries streaks, same sky law).
- The "green dome" in the portrait frames — a rock islet with a gate buoy's
  mast and bead peeking behind it; scenery in the #6790 family.
- The dark bar mid-screen on a landscape phone — the sprint bar riding 8 px
  above the pad band (#8775(b)'s measured law), not a floating HUD orphan.
- SPIN missing from the race-start legend and the AIR card — taught by the
  attract tagline ("HIT A CREST · HOLD SPIN · BANK THE TRICK"), the registry
  controls list and the pause card; the legend is a ~5 s plate (#9868).
- The rule chip's clauses re-ordering mid-race — the ▶ arrow marks the NEXT
  gate, not a rule change.
- The rock islet hiding the player's own hull at the ram moment — WR64's
  rocks occlude the same way at chase distance, and the RAMMED toast carries
  the toll.
- Round 8's ruled-out list stands (portrait chip second clause, storm-frame
  chip fades, #6790 corner hulls, #10005/#9884 spray, #9920 stripe rows,
  portrait start-stack, fixed-stick grip law, #290 pad-on-desktop,
  rider-ink chips).

## Honest gaps — scout round, slot d (#10272, 2026-12-23)

Played as a player again, this lane the machine: desktop 1280×720 — the attract
picker in all three modes, a false-start choke caught on camera (gas held
through the reds: WRONG SIDE — CHOKED + MISS — THROTTLE DOWN), the countdown
reds, a trick air and a clean-pass sprint charge (CLEAN +100, the bar filling
cyan), the pause pager, then a full STORM BAY race won on the contract hands
(rank 1, 9277, squall front live 2→31%, three swell laps) to the finish sheet
(STORM MASTER, FIELD RESULT with the field still on the water); phone 390×844
portrait on trusted CDP touch gripping the fixed stick base (6.2 m/s under the
drag; pad, stick ring and legend reading clean). Zero pageerrors on every leg.
The water, the weather, the sheet and the pad all read as the game. What a
player would notice is the menu's own silence:

1. **THE PICKER NEVER TAUGHT ITS SEAT VERBS.** The taglines teach ◀ ▶ (bay /
   course) and ▲ ▼ (mode), the start legend teaches the race verbs, the couch
   line teaches P2's in-race keys — but R (cycle the rider seat) and C (seat
   the couch 2P) were taught NOWHERE in-app: not the tagline, not the legend,
   not the pause card's controls list (the registry entry names every other
   attract verb and stops short of these two), and the couch line only speaks
   AFTER the seat is taken. A keyboard-only player at the picker — where the
   settled decisions make 2P a desktop keyboard option — sees the RIDER row
   and the 2P · OFF chip with no way to learn the keys, while WR64's menu
   spoke taught every verb on screen. **BUILT (#10272, same session,
   render-only): the picker wears a legend line while the rows are on screen —
   `R CYCLES RIDER · C SEATS 2P`, the couch line's own ink, one short line so
   portrait never orphans a word — and the registry's attract controls entry
   names both verbs so the pause card teaches them too.** Proven by
   tidalcouchcheck's browser legs (the legend in the DOM, C seats and unseats,
   R moves the seat, the seat and rider put back for the solo legs) plus two
   tidalcheck source pins; the legend line broken by hand took both red
   (694/695 + the DOM gate FAIL), restored 695/695 + GREEN.

Ruled out this round (do not re-hunt):

- The start-scramble hulls sitting at the chase cam (frames 21/22: a jammer
  hull under the camera, translucent then opaque after GO) — the #6790 jam
  cull family, signed at the scramble.
- The RACE finish sheet freezing the field rows at the hero's line (P2/P3 read
  `LAP 3/3`, no times) — #7342's decided law: booked at the crossing, still on
  the water by progress, no invented times.
- The AIR card naming BACK FLIP and HANDSTAND but not BARREL or SPIN — the
  #9868 family; both are taught by the attract tagline and the registry list.
- The sprint bar reading empty before the first clean pass — it charges and
  fills correctly (CLEAN +100 frame); the legend plate and the attract teach
  the verb.
- The storm attract's dark sky and the whitecap stripe rows — the #9920 and
  attract-mood rulings stand.
- Round 9's ruled-out list stands (masthead swallow, tagline orphan, dusk sky,
  green dome, landscape sprint bar, rule-chip re-order, rock-islet occlusion,
  and everything before it).

## Honest gaps — scout round, slot c (#10384, 2026-12-23)

Played as a player again, this lane the machine, five legs and zero pageerrors
on every one: desktop 1280×720 on real keys — attract dwell in BOTH bays with
the ◀ ▶ flip, the picker walk (modes, bay, R seat, C 2P, the round-10 legend
line), then a 100 s organic race with gate-seeking hands: a deliberate wide
miss on the first gate (MISS — THROTTLE DOWN toast + the WRONG SIDE — CHOKED
chip, then the catch-up to rank 2), hop taps on the water, all four air verbs
cycled by lap (SPIN, the full-lock BARREL, the brake-alone BACK FLIP, the
brake+gas HANDSTAND with its FIRST coach line), BOOST off a lit meter, the
pause card's 1/5 pager mid-beat, and the contract finish to the card + FIELD
RESULT with the YOU badge on the hero's own row; BAY SERIES sunk twice with
the hero last so THE CUT struck the HERO — the SEASON OVER / ELIMINATED card,
its any-key retry on the same seed (seriesState's schedule byte-identical) and
the ◀ ▶ quit, then a fresh season's 6-page championship pause sheet with
RETIRE's zero-payout settle (the KAI RET row — the hull stays on the table)
and START FROM BEGINNING's same-seed rerun; TIME TRIAL's course ring (◀ ▶
sunny→storm), a live run with the G-chip splits, the NEW RECORD card with its
two-column gate-split ledger, and the picker's RECORD BOOK / RESET BOOK line;
STORM BAY on real keys — the squall front crossing, the SWELL SHIFT lap
re-roll toast under the SQUALL % header, rain at Kai's point through the whole
leg, the STORM MASTER card; and phone 390×844 on trusted CDP touch —
tap-to-seat, a 45 s stick-grip drive with A taps (the thumb leaves the stick
and re-grips — the tidalpadcheck single-touch shape), one mid-race rotation to
844×390 and back with the stick re-gripped at its new home, and the contract
finish to the phone-sized FIELD RESULT. **Found: 0.** Every surface a player
touches reads, every feedback loop fires, and the picker teaches exactly the
verbs each mode implements.

Ruled out this round (do not re-hunt):

- The checkered gate gantry (two masts, the crossbar, the side bead, the
  judgment disk) reading mid-lap in both bays — the gate line's own furniture,
  consistent at every lap and weather, taught by the ▶ chip.
- The landscape sprint bar mid-field — round 9's ruling stands: the #8775(b)
  pad-lift law rides it 8 px over the pad band; this round's 844×390 frame
  shows the same measured position, not a floating orphan.
- The ELIMINATED card's "THE SEASON ENDS AT RACE 2" — the eliminated hull's
  own season ending at the cut race; the standings and the schedule lines carry
  the four-race season. Wording, not a rule.
- TT RESET BOOK absent from the record card — it lives on the picker's RECORD
  BOOK line by design (#9375's streak chip rides the same ledger); the card's
  job is the run.
- RACE mode riding one course per bay — it does not: freshSeed() re-rolls the
  layout every race; the fixed-course law is TIME TRIAL's alone.
- The storm whitecap stripe rows on the crests and the attract storm sky —
  rounds 9/10 rulings stand (#9920, attract mood).
- Phone-portrait race toasts wrapping to two lines ("SHOVED — NO DAMAGE") —
  the toast band is the game's own upper-centre ink at phone width; the text
  stays legible and never covers the hero. #10249's text-balance law owns the
  picker tagline, not the race toasts.
- Online rooms being URL-only (?net=host / ?net=join&room=CODE, net.js #3220)
  with no picker chip and no registry description/controls line — every
  sibling multiplayer title documents its room codes in the registry
  (BLOB BATTLE, IRON RING, VIPER PIT, SKYWARD); TIDAL RUSH is the outlier.
  Noted for the polish pass as a catalog line, NOT filed as a scout gap: it
  is a docs surface a player meets in the menu, never mid-play, and the
  original (WR64, 1996) has no online mode to be missing.
- Rounds 10/11 ruled-out lists stand (jam cull at the scramble, #7342 field
  rows, the static opacity-0 penalty chip, ttSplits final-lap by design, the
  SERIES 4/4 chip preview, couch field:3, split-eye water tones, the sprint
  bar before the first clean pass, the storm sky, and everything before it).

## Honest gaps — scout round, slot c (#10357, 2026-12-23)

Played as a player again, this lane the machine: desktop 1280×720 on real
keys — a clean RACE-mode win (gate-follow beat, a BARREL ROLL +200 landed in
real play off a held steer key, CLEAN toasts, the pause card's 1/5 pager), the
finish sheet carrying the field rows #7342 decided (P2 MAKO / P3 TUNDRA booked
at the hero's line, `LAP 3/3`, no invented times); phone 390×844 on real CDP
touch — a stick-grip win, the next-gate glow ring and the side chip reading
clean in portrait; a STORM BAY live leg (rain at full, whitecap stripes, the
jam-cull hull under the chase cam at the scramble); BAY SERIES three races to
the settle (THE CUT took MAKO — the `OUT` chip on the standings — points 7/4
carrying, the next-race card naming GATE RHYTHM · STORM BAY); TIME TRIAL live
(the `BEST —` / `G2 6.83` split chips, the miss choke paying); couch 2P (the
picker seat, then the split eyes with the `P2 · MAKO` chip); the rider seat
cycled to MAKO (the hull and the roster shift with it). Zero pageerrors on
every leg. **Found: 0.** Every surface a player touches reads, and the picker
teaches exactly the verbs it implements: the RIDER row and the
`R CYCLES RIDER · C SEATS 2P` legend ride RACE mode only — in SERIES / TIME
TRIAL those keys are the screen's own "PRESS ANY KEY" seat-take, and each
mode's tagline names that mode's verbs.

Ruled out this round (do not re-hunt):

- The `ttSplits()` DEV ledger reading `{book:null, run:[]}` mid-lap — by
  design: the run ledger writes the FINAL lap only (the gate judge's
  `finalLap` arm, #6861); the player-visible split chips are alive.
- The `SERIES 4/4` HUD chip on the race-3/4 settle sheet — the chip previews
  the next race (`sr.race + 1`), agreeing with the sheet's own RACE 4/4 line.
- Couch 2P leaving `field: 3` — the seat converts the MAKO hull into P2's
  human hull (the `P2 · MAKO` chip); the roster shifts, it does not grow.
- The two split eyes' water reading different tones mid-race — view-dependent
  sea lighting at two course positions, not an eye bug.
- `WRONG SIDE — CHOKED` inside a finish sheet's innerText with no penalty
  lit — the pen chip is a static opacity-0 DOM node carrying the #8006
  fallback string; innerText counts opacity-0 text. No phantom choke.
- Round 10's ruled-out list stands (jam cull at the scramble, whitecap
  stripes, the sprint bar before the first clean pass, the storm sky, and
  everything before it).

## STUNT MODE — #10438, the fourth menu mode (scout round 13, slot e)

WR64's menu is Championship / Time Trial / **Stunt Mode** / 2P vs / Options,
and the stunt mode is the one the world-of-nintendo FAQ calls "probably the
most popular feature": a points run whose record is a number ("3000 point
record at Glacier Coast"), fed by rings and ramp stunts. This cabinet had
cited "Warm Up/Stunt" once (the WR64 mode list) and never declined it — a
genuine unowned mode gap, and round 13's find.

**The ride is pure — zero new sim law.** Stunt lines up on the trials'
shape: `startRaceWith(course.seed, course.bay, false, null, [1, 2])` — the
course's fixed seed IS the fixed water (the rung-39 measured drivability
inheritance), and THE CUT's out law strikes both rivals into a solo field.
The picker walks to it as the fourth mode (`▲▼` order `race → series →
time → stunt`), wears the trials' course ring and fixed-course preview, and
shows a **POINTS BOOK** row (per-course best, read fresh every render; no
reset button this round — the erase affordance stays the trials').

**The end law lives in index.jsx only.** The sim keeps looping laps; the
run ends on the **horn** — `STUNT_CLOCK = 120` seconds, checked at the tail
of `simTick` (`gs.t >= STUNT_CLOCK → settleStunt()`), so the HUD clock
chip counts DOWN (`1:56.2` at the gun) and the sheet says "the horn is the
only judge". A lap-3 crossing before the horn settles through the same
`settleStunt()` (guarded by `stuntSettledRef`) — the run ends on POINTS,
never on the line. Two minutes was chosen so the run is two laps of banked
tricks with a hair of a third: enough air for the trick economy to speak,
short enough to chase.

**The book is points, per course.** `tidalrush.stunt.<course>` in
localStorage (house try/catch — private mode just doesn't persist), integer
points, read at the horn so a record only ever improves. The HUD's rank
chip becomes `REC —` / `REC 1284` (the trials' BEST-chip idiom); the lap
chip reads `STUNT`. The sheet speaks the trials' record language with
points going UP: `NEW RECORD · +N OVER YOUR BEST`, first run on the machine
says so, a short run reads `BEST n · YOU m`.

**Proven live** (scratch stuntcheck leg, screenshots 18–22): picker STUNT
chip + course ring + POINTS BOOK; run starts on the solo grid with the
countdown HUD; horn cuts at t=121; book banks 1284; second run's sheet
reads `BEST 1284 · YOU 537` and leaves the book untouched; fresh page's
picker shows the booked points. `tidalcheck` pins the ride (solo grid, horn
call, double-cut guard, book key, mode walk, countdown chip, sheet
language) beside the trials' section.

## Honest gaps — scout round, slot e (#10438, 2026-12-23)

Played as a player again across seven legs on desktop 1280×720 real keys and
phone 390×844 / 844×390 on real CDP touch; zero pageerrors on every leg. The
attract bay breathes with a live demo hull and the picker's chips walk clean
(TIME TRIAL → BAY SERIES → RACE, the bay ring SUNNY → STORM, the 2P seat
chip). RACE live: a real-key throttle spin-up (5.8 m/s), a gate-follow beat
running gates 0→9 at ~17 m/s with clean/miss states legible on the judged
strip, and **all four air verbs landing in real play** — a held-A flat spin
through 105 airborne ticks paying and landing as `spin`, a full-lock barrel
(+200), a brake-commit back flip (`flip 1.65 rad`, land `flip`), and a
brake+gas handstand (land `handstand`), each with its score payment and land
name on the toast. The hop visual lights six gates, the pause card opens over
a live race, the teachware legend fades out ~5 s in as #9868 composed. STORM
BAY raced under its own sky; BAY SERIES race 1 ran with the championship
sheet one Escape away mid-race; TIME TRIAL's course ring cycled and a trial
ran to its splits; the phone read a real stick drag (steer −1 on a right
drag, post-handflip sim space — correct) with the SPIN A-chip and a clean
landscape rotation; couch 2P seated at field 3.

**Found: 1 — WR64's STUNT MODE is missing.** The original's menu is
Championship / Time Trial / **Stunt Mode** / 2P vs / Options, and the
stunt mode is the one the FAQ calls "probably the most popular feature":
a points run against a clock-free course where rings and ramp stunts feed a
point record ("3000 point record at Glacier Coast"). This cabinet cites
"Warm Up/Stunt" exactly once (the WR64 mode list, line 2209) and has never
considered or declined it — a genuine unowned mode gap, and the one this
session builds (#10438).

Ruled out this round (do not re-hunt):

- **The player's hull off-frame in a mid-trick screenshot** — harness
  artifact, not a gap. The chase cam eases in RENDER-frame sim time
  (`frameTicks × DT`, index.jsx chase-cam block); a synchronous `T.step()`
  loop starves rAF, `camDt` stays 0 and the camera never moves while the
  hull flies. A real-time settle puts the hull back mid-frame (retaken
  shot); in real play the cam orbits the hull through a spin because the
  look-at rides the heading. Verified by mechanism, then by re-shoot.
- `done: false` on the scout driver's long drive legs — the driver's gate
  target does not wrap laps; the sanctioned `autoDrive` hook (tidaldrive)
  owns the finish proof. Not a game bug.
- The touch pad on desktop 1280×720 — `VirtualControls` is `visible={play
  && !paused}` on every screen by design; additive plumbing, not a WR64
  gap.
- `paused screen: play` after Escape — pause is an overlay over the play
  screen; the card reads (shot 06). Not a stuck screen.
- Round 12's ruled-out list stands (ttSplits mid-lap ledger, SERIES 4/4
  chip preview, couch field 3, split-eye water tones, the opacity-0 choke
  string in innerText).

## Honest gaps — scout round, slot a (#10532, 2026-12-23)

Played as a player again: desktop 1280×720 on real keys and phone 390×844 /
844×390 on real CDP touch; zero pageerrors on every leg. Desktop: the
picker's STUNT chip clicked — the player action the tagline invites — the
run started with Space, and a gate-follow beat rode a REAL STUNT run: the
REC — chip, the 120 s clock counting 1:59.3 → 0:00.0, the lap chip STUNT,
an organic full-lock barrel off a crest paying BARREL ROLL +200 · +35 AIR
for 564. Mid-run the card was paged open to read the rulebook, then every
key released and the WORLD clock run to the horn: the sheet came up clean —
STUNT · SUNNY · FIXED COURSE · 120s · POINTS · 564, **NEW RECORD — FIRST
RUN ON THIS MACHINE**, the REC chip now reading REC 564. Phone: the fixed
stick base under a real drag (throttle 0.98, steer −0.63), the SPIN chip
paying `a: true` on the pad, the PAUSE pill opening the card, a clean
landscape rotation, and the STUNT chip tapped by text into a real phone
STUNT run (REC —, 1:50.9 on the clock, 100 banked by t=9, airborne). The
picker walk was re-probed with exact tagline extraction: six discrete
presses, every one advancing exactly one mode — ▲ walks RACE → BAY SERIES →
TIME TRIAL → STUNT, ▼ the mirror, both wrap. What a player would notice is
the rulebook's silence about the fourth mode:

1. **STUNT WAS INVISIBLE IN THE RULEBOOK.** The picker grew STUNT (#10438)
   and its tagline shouts POINTS RUN, but the registry text that PauseOverlay
   renders as the in-game rulebook never learned the mode's name: the
   description walked RACE, BAY SERIES and TIME TRIALS mode by mode and
   stopped; the controls' mode-walk line read "▲ ▼ walks RACE, BAY SERIES …
   or TIME TRIAL"; there was no scoring row for the points run. A player who
   pressed ? mid-STUNT to ask "what am I doing here?" got the race rulebook —
   nothing about the 120 s clock, the horn, the points or the book — and the
   only STUNT text on the card was the QUIT line's mode-name list. (The
   arcade menu's tagline is a first-sentence teaser by design — `tagline()`
   splits the description at the first period — so the pause card is the only
   surface that renders the full mode list, and it was silent.) **BUILT
   (#10532, same session, registry text): the description gains a STUNT RUN
   sentence — THE CUT striking the field to a solo rider, 120 s on the clock,
   the horn the only judge, points against the per-course POINTS BOOK; the
   controls gain a STUNT scoring row, and the mode-walk line now names all
   four modes.** Proven in live play, not by source pin: the pause card paged
   mid-STUNT — page 2/5 (description) carries the STUNT RUN sentence, page
   4/5 (controls) the scoring row, page 5/5 the four-mode walk line — and the
   horn sheet closed the loop.

Ruled out this round (do not re-hunt):

- **▼ walks the mode list BACKWARD** (RACE → STUNT → TIME TRIAL → BAY
  SERIES) while ▲ walks it forward — a direction convention, not dropped
  keys: the attract handler steps ArrowDown by `order.length − 1` and
  ArrowUp by 1, both wrapping; six discrete presses advanced exactly one
  mode each, and the taught order (RACE → BAY SERIES → TIME TRIAL → STUNT)
  is ▲'s. This round's first driver read three ▼ presses as "only one
  landed" — it measured against the wrong direction; the walk was correct
  all along.
- **The horn sheet flashing ~0.35 s and the run re-starting as RACE** —
  driver artifact, not a game bug: the sheet and the picker take ANY key
  ("TAP / PRESS ANY KEY — RUN IT AGAIN"), and the scout driver's steering
  keydowns leaked into the sheet's handlers and ended up re-seating a fresh
  RACE run (the P1/3 rank chip; the picker's mode starts at RACE and does
  not persist across a return to the bay). Re-shot with every key released
  before the horn — the sheet above; and the clean contract verified on its
  own: Space on the horn sheet re-ran STUNT (REC 564 on the book, 1:59.1
  counting down — the same mode, not a reset).
- Round 13's ruled-out list stands (off-frame hull mid-trick, `done: false`
  on long drives, the desktop touch pad, `paused screen: play`), and round
  12's with it.

## Honest gaps — scout round, slot d (#10585, 2026-12-24)

Played as a player again across six legs: desktop 1280×720 on real keys —
attract dwell (tick 11→162, the demo hull and its glow ring live), the picker
walked with real ▲▼ (four modes, the tagline rows read), a FULL organic RACE
to the line (70 s of gate-follow steering on real keys with the air verbs
tried on real air, the pause card paged mid-run over a live race with a
WRONG SIDE — CHOKED lit, then lap 3 and the finish sheet's field rows —
P3, an honest driver's place), a 38 s STUNT leg on the fixed course (the REC
chip, 1:20.7 counting down, points banking on the horn's clock), STORM BAY
under full rain (rain 1.0), and phone 390×844 + 844×390 on real CDP touch
(tap-to-start seats, the stick drag paying throttle 0.98 / steer −0.75 on
the pad the sim reads, BRAKE/BOOST/SPIN chips on the portrait pad, a clean
landscape rotation); zero pageerrors on every leg.

1. **STUNT RUN HAD NOTHING TO COLLECT — THE RINGS ARE MISSING.** The picker
   walks to STUNT on a POINTS RUN tagline and the POINTS BOOK row promises a
   record, but the fixed course carries ZERO collectibles: the water holds
   only the same buoy gates RACE judges, so the mode's points are fed by the
   race economy alone. The original this mode is modelled on — WR64's Stunt
   Mode, which this README's own round 13 (#10438) cites from the
   world-of-nintendo FAQ as "probably the most popular feature", "fed by
   rings and ramp stunts" — is built on rings the rider passes through while
   the clock runs; a player who knows the cabinet rides the POINTS RUN and
   sees race water: nothing to collect, nothing that marks the mode as its
   own. Verified two ways: no ring entity exists anywhere in `sim.js` or
   `art.js` (the grep is empty), and the STUNT leg's frame shows gate buoys
   and crest spray only. The air half of the original's feeding exists here
   (crests launch, the trick economy pays); the ring half does not.
    **BUILT (#10585, same session): the ring line ships.**
    `buildStuntRings(course)` seats two hoops per gate gap on the course's own
    arc table (20 rings, none within 5 m of a gate); the sim judges a
    pass-through band over the swell — a skim or a low hop takes the hoop
    (+100, the event rides the drain), a crest fly over it takes nothing —
    and the render side rides the same Gerstner mix the gates bob on, facing
    the course tangent, swelling and fading once a ring is taken. The HUD's
    lap chip carries the ledger mid-run (`STUNT · 3/20 RINGS`), the horn
    sheet counts the rings, and the registry text names the collectible.
    Gates: tidalcheck §rings 9 pins (the line, the gate clearance, the pay,
    the event, the state read, the honest band, the wide miss, the fresh
    race's null water) with the `ringoff` mutant proving the check can fail
    (716/719 red under it). Live proof: a hull seated on ring 0 by the
    #6907 `place()` hook collects on real ticks with the `RING +100` pop at
    the collect moment and the ledger chip on the HUD, 0 pageerrors; shot 14
    is the hoops standing in the water at the gun. (The scout driver's own
    throttle held through the reds pays the false-start law — `JUMPED THE
    GUN` overwrites the pop a heartbeat later, correct game behavior, a
    driver artifact like the rest of this round's list.)

Ruled out this round (do not re-hunt):

- **The scout driver's air beats landing as `barrel`/`plain`** — driver
  artifact, not a game law: the steering keys held through an air ARE the
  full-lock barrel law, and a sub-second air cannot complete a back flip's
  wind-up; round 13 proved all four verbs pay in real play.
- **The organic run finishing P3** — the driver's skill, not a rule: the
  sheet's field rows (MAKO 1:23.4, TUNDRA 1:29.6) are the field's honest
  times and the finish law is untouched.
- **The STUNT leg still wearing the RED RIGHT · YELLOW LEFT banner** — round
  13's design: clean passes bank points in stunt, so the judge stays; the
  gap is the missing collectible, not the banner.
- Rounds 12–14's ruled-out lists stand (off-frame hull mid-trick, `done:
  false` on long drives, the desktop touch pad, `paused screen: play`, the
  ▼ walk convention, the horn-sheet re-seat).

## Honest gaps — scout round, slot d (#10607, 2026-12-23)

Played as a player again on three passes, real keys and real CDP touch,
zero pageerrors on every leg: desktop 1280×720 — attract dwell, the picker
walked with real ▲▼ through all four modes with Enter AND chip clicks as
two starts, a full BAY SERIES season on the autopilot (four races, THE CUT
at race 2, points carrying 7→14→21→28, the GP COMPLETE crown), RACE under
the storm front (rain 1.0, swell 1.91), the couch 2P split-screen with both
riders under throttle on the real two-hand keyboard (P1 arrows + P2 IJKL,
60 s in, both viewports live with the P2 chip paying); phone 390×844 +
844×390 on real touch — the fixed stick drag paying throttle 1.0 on the pad
the sim reads, steer −0.08 on the right-drag, the BOOST and SPIN chips
each firing their code.

1. **THE PICKER STACK SQUINTED OVER OPEN WATER.** At desktop height the
   picker's lower rows reach past the #4129 veil onto bare swell: the mode
   tagline, the seat-verb rows and the RECORD BOOK ledger were cyan/45–60
   on mid-teal water — the shot that proved it was a sunny-bay picker with
   "SLALOM UNDER SUN · 3 LAPS · ◀ ▶ TO PICK" dissolving into the wave
   highlights, and the ledger rows reading as ink-on-swell. The mode a
   player is about to pick is the one screen that must never be hard to
   read. **BUILT (#10607, same session, one law):** every water row of the
   picker wears a dark shadow under the glyphs and one step more ink
   (/55→/80, /60→/85), and the record-book card itself gains a `bg-black/50`
   backing so its rows read as ink-on-card. After-shots: the tagline, the
   verb row, the ledger and the storm phase all read clean; the scene keeps
   its veil. Pinned by tidalcheck #10607 (4 source legs: tagline, verb row,
   2P row, ledger backing — 723/723 ok).

2. **COUCH 2P HAS ONE SPRINT METER, AND IT STRADDLES THE SEAM.** The split
   screen itself is real and correct — two viewports, the P2·MAKO chip
   paying its own speed/lap/rank — but the sprint bar is a single meter
   centered on the screen, which in split is the seam between the two
   viewports: it reads as P1's (it is P1's), and **P2 rides blind** — no
   sprint charge visible to the player on the arrows, in a mode whose whole
   point is two hands on one keyboard watching two hulls. WR64's 2P keeps a
   per-rider HUD; the fix shape is a second bar under the P2 viewport (or
   one bar per side), fed from the same `gs.sprint` read the P1 bar uses.

   **FIXED (#10615, QA studio).** One bar per side: the bottom stack (pen
   chip / sprint bar / legend) rides the LEFT eye with the centre cluster
   (#9346's law, `hud.stack.style.left` 25% in the split), and the P2·MAKO
   chip grew a second bar in MAKO's ink (`#ff5a3c`), fed in the same draw
   block from the seat-1 hull's own meter. The scout's `gs.sprint` shorthand
   names no field — the sim carries the meter PER CRAFT (`gs.crafts[i].
   boost`, the same read the P1 bar makes), so the P2 bar reads
   `gs.crafts[1].boost`. `tidalcouchcheck` pins two bars in the split (one
   per eye; the P2 bar live-fed through the DEV `place` hook — two writes,
   two reads), one in solo, and the retire back to one. Proven killable:
   mutant (stack back at the seam + dead feed) → 3 pins red, rest green.

Ruled out this round (do not re-hunt):

- **The "STUNT menu Enter launches SERIES" anomaly** — scout trace error,
  not a game law: pass 1's walk mislabeled its own ▲ presses (ArrowDown
  from STUNT walks back to TIME TRIAL, and the driver shot the sheet while
  the picker still read STUNT). Pass 2 audited with ground truth: Enter
  from the STUNT menu launches STUNT (`STUNT · 0/20 RINGS` chip, rings
  bank, 9/20 on the autopilot line), and chip clicks launch all four modes
  identically. The mode law is sound; do not re-hunt the picker's mode
  dispatch.
- **C on a non-RACE picker starts that mode's race** — the picker takes
  ANY key to start (the horn-sheet convention, round 15), and the "C SEATS
  2P" verb row is gated to `mode === 'race'`, so the key is never taught
  where it does not seat. Convention, not a lie.
- **A finished season's ref riding into the next plain race** — real state
  hole (`startRace`'s RACE fall-through never nulls `seriesRef`), but
  harness-only: every PLAYER exit from a season sheet clears it (champion
  any-key, ELIMINATED ◀▶, pause QUIT THE GAME); the repro needed the
  `setMode('attract')` DEV hook. Filed as hardening #10610, not a
  player gap.
- **The phone stick missing the pad on the first tap recipe** — driver
  geometry (pass 2 tapped the menu's start text, never entered play, so no
  pad existed to read); the pass-3 recipe (tap to start, then the
  `fixedstick` box) pays throttle 1.0 / steer −0.08 on both orientations.
- Rounds 12–15's ruled-out lists stand (off-frame hull mid-trick, `done:
  false` on long drives, the desktop touch pad, `paused screen: play`, the
  ▼ walk convention, the horn-sheet re-seat).

## Honest gaps — scout round 17, slot d (#10663, 2026-12-24)

Played as a player again on the modes round 16 did not tour, real keys,
real clicks and real CDP touch, zero pageerrors on every leg: desktop
1280×720 — attract dwell (the demo hull auto-drives, the copy cycles),
the picker walked with real ▲, a real-key throttle leg, a STUNT run to
its settle sheet (`STUNT · 13/20 RINGS`, the course record banked), a
FULL TIME TRIAL run to the record (seven splits on the sheet, BEST
1:13.91), a finished plain race to the finish card and the card's own
keys, the plain-race pause sheet (QUIT TO BAY) and the series
championship menu; phone 390×844 — the 2×2 picker grid (#9848),
tap-start into STUNT and into TIME TRIAL, the pad on the water, both
sims running. The first STUNT attempt started a BAY SERIES race instead
— the driver walked ▼ three stops expecting the forward order and landed
on the backwards one, the same misread rounds 12's first driver wrote
down; the corrected walk (▲ forwards) played the run above.

1. **THE FINISH CARD'S ◀ ▶ WERE THE DEAD KEYS #9267 THOUGHT IT KILLED.**
   On a plain RACE / TIME TRIAL / STUNT finish card, ◀ and ▶ fell through
   the `attract || over` key block into the bay-pick law and silently
   rerolled the preview sim under the still-up card — measured: `gs.t`
   74.27 → 0.7 with the screen staying `over`. The player pressed ◀ (the
   universal back) and the screen did nothing. #9267's own comment on the
   handler — "the finish card was a one-way door — every key but ◀ ▶ raced
   again and these were dead … Back out to the bay instead" — only ever
   wired Escape and Backquote to `endToMenu`. **BUILT (#10663):** ◀ ▶ on
   a plain over card now open the same bay door as Escape; the bay-pick
   block is gated to the attract screen so a finished card can never
   reach it. The series sheet keeps its intentional ◀ ▶ death (the GP
   fixes the bays) and a live room keeps the room's law. `tidaldrive`
   carries the leg — finish a race, press ◀, the card must fall to the
   picker — and it fails on the old code: the card stayed.

- Rounds 12–16's ruled-out lists stand (off-frame hull mid-trick, `done:
  false` on long drives, the desktop touch pad, `paused screen: play`, the
  ▼ walk convention — re-walked this round and reaffirmed: a direction
  convention, measured and documented, not dropped keys — the horn-sheet
  re-seat, the STUNT-Enter anomaly, the dead-season ref leak #10610).

## Honest gaps — scout round 18, slot c (#10751, 2026-12-24)

Played as a player on fresh ground. Round 17 toured the attract dwell, the
picker walk, STUNT, TIME TRIAL, a plain race and the portrait phone; this
round took what it did not: a FULL BAY SERIES season (four races on real
keys with autopilot middles — THE CUT striking both rivals after race 2, the
field thinning to P1/2, the GP COMPLETE crown over the carried BEST column),
a STORM race to the finish card under full rain (rain 1.0, the STORM MASTER
voice, the FIELD RESULT book), couch 2P on both key sets (C seats MAKO, the
P2 chip paying I/K/J/L/U/O, the contact toll reading RAMMED — TOLL PAID),
and the landscape phone 844×390 on real CDP touch (tap-to-start, the stick
drag paying throttle 0.76 on the pad the sim reads). Zero pageerrors on
every leg; the picker's hidden-HUD text (STUNT · 0/0 RINGS, BEST — 0:01.7)
is opacity-0 chrome outside play — invisible, ruled out, not a gap.

1. **THE CABINET FORGOT A PLAIN RACE — THE RECORD VOCABULARY STOPPED AT
   RACE'S DOOR.** Every other surface speaks the machine's memory: TIME
   TRIAL keeps a per-course book (best, splits, ghost, streak) with the
   RECORD BOOK ledger on the picker; STUNT keeps a POINTS BOOK in the same
   card idiom; the BAY SERIES pays RECORD badges and a champion BEST
   column. But the mode the cabinet opens on — a plain RACE on a bay — had
   no memory at all: a first-ever race and a personal-best race greeted the
   player with the identical silent card, nothing persisted across sessions,
   and the picker showed no book. WR64's law is that the machine remembers;
   a player's best lap of the bay met silence. **BUILT THIS SESSION** —
   the bay book: `tidalrush.race.<bay>` keeps each bay's best finish time
   (house try/catch pattern), read at the line and never cached stale, so a
   record only ever improves; only a booked solo crossing records (the seat
   filter + `her.finished` gate it — DNF writes nothing, the season keeps
   its RECORD-badge law, rooms keep their podium, the sim never sees a
   byte). The finish card speaks it in the trials' ceremony: first crossing
   slams `BAY BOOK OPENED — FIRST RACE ON THIS MACHINE`, an improvement
   `NEW BAY RECORD · ▼N.NN UNDER YOUR BEST` with the droplet fan, and a
   race that stood reads the book quietly (`BAY BOOK m:ss.ss · YOU +N.NN`)
   so the memory is on the sheet even when it wasn't beat. The picker grows
   a BAY BOOK ledger — two ruled rows read fresh every render, the picked
   bay's row lit — in the #10568 card idiom. No reset button this round:
   same call as the STUNT points book (#10438), the erase affordance stays
   with the surface that grew it. Pins: seven new tidalcheck gates plus the
   DNF sting count widened (the sting now has four guarded call sites —
   TT, the bay book, STUNT, the series — and no unguarded one).

2. **FILED, NOT BUILT — the AIR hint box collides with the lifted sprint bar
   in phone landscape.** On 844×390, before the first jump, the airborne
   trick hint (AIR / BRAKE = BACK FLIP · BRAKE+GAS = HANDSTAND) floats over
   the sprint bar while the bar is lifted mid-sprint — two transient readouts
   sharing one strip of frame. Cosmetic and narrow (landscape only, hint
   clears on the first jump, the bar settles), but it is a readability
   collision a player sees. Filed as its own issue for a polish pass rather
   than rushed inside the book session.

- Notes, not gaps: the STUNT/TT picker preview water stays the race course
  (the mode tagline and the FIXED COURSE ledger row carry the identity —
  WR64's menu never previewed a mode's water either); the couch 2P book
  records the hero's crossing only (P2's line is seat-filtered out of the
  settle — the machine's book is the machine's, one row per bay); the
  rounds 12–17 ruled-out lists stand, re-walked where this round touched
  them (the picker key law consumed ◀▶▲▼CR exactly; tap-to-start seated on
  both phone orientations; the finish card's back keys open the bay door).

## Honest gaps — scout round 19, slot b (#10985, 2026-12-24)

Played as a player on the surface the round before did not walk: four legs
of a plain race off the designed line on real keys at desktop 1280×720 —
drifting wide of the first gate, spiralling out past reading distance,
clipping a headland that bled the hull's speed (15.9 → 4.8), then a full
speed wrong-way run with the throttle pinned. Zero pageerrors on every leg;
the probe read honest throughout (score climbing off-line, rank dropping
far-off, speed crashing at the headland, no penalty for the wrong way). The
round found one gap, and built it the same session.

1. **OFF THE LINE, THE CABINET WENT SILENT ABOUT THE WAY BACK.** On the
   designed line the buoys are the guide — the next gate stands in frame and
   the hull reads its own way. Step off that line and the bay went quiet:
   for seconds no gate was in frame, and nothing told the player which way
   the race went. The hint chip named the gate's colour and course side
   (`▶ RED RIGHT`), never its direction from the hull; the banner never
   pointed. A player adrift had to guess, turn, and guess again — the one
   moment the cabinet should speak, it said nothing. WR64's law is that the
   machine guides a player home; adrift, it stayed mute. **BUILT THIS
   SESSION** — the way-home marker: the next gate projected through the eye
   (`_v3j.set(...).project(camera)`, #6790's NDC law). While the buoy itself
   is on screen and near, the marker sleeps — the buoy IS the guide and a
   second chevron would be noise. Off the designed line, behind a headland,
   or beyond reading distance, the chevron wakes at the frame's edge, points
   through the water at the gate and carries the distance in metres
   (`25m`). Wrong way reads honestly: behind the eye the projection flips
   through the lens, the marker un-flips it, and the chevron sits behind the
   hull pointing the way to TURN — the hull turns around, the chevron sleeps.
   The colour is the gate's own (#10104's chip vocabulary — `#ff8d80` red,
   `#ffe08a` yellow), so the marker and the hint chip speak one language.
   Reading distance follows the squall at Kai's hull like the gates' own dim
   (#3191): a storm hides a buoy near 85 m, so the marker wakes earlier than
   the sunny 130 m — the guide never outlives the gate it points at.
   Render-only, to the letter: the sim, the laws and the hash never see a
   chevron (#10755's law held — tidalcheck 730/730, the state read untouched).
   The play HUD's fade carries it, so attract and pause sleep it for free.
   Proof: attract asleep (opacity 0); on-line asleep while the red buoy was
   the guide; off-course awake at the edge, 12 m, pointing at the red gate
   just off the right edge; wrong-way awake behind the hull, 72 m,
   rotate(250°). tidaldrive DRIVE GREEN, build green, lint gates 0 errors.

- Notes, not gaps: couch 2P and netplay keep the marker on the single HUD
  (the same one-HUD limitation as `hud.score` — a second eye's marker would
  need a second overlay, a surface round 19 did not claim); STUNT with no
  gates sleeps the marker (`giG < 0` → hidden, by design); the storm's
  marker-visibility rule stays uniform — #3191 hides the markers on purpose,
  and the chevron is direction guidance, not marker visibility. The rounds
  12–18 ruled-out lists stand, untouched where this round did not reach them.

Scouted 2026-12-25 by FORGE slot d (SCOUT TIDAL RUSH, #11108 — the warden's
rotation kick on a bay that had moved since round 19: the way-home marker
shipped 04:47Z). Played as a player would: the attract card and all four
menu modes on desktop 1280×720, a full solo RACE on real keys (three laps,
gates 0–9 judged clean every lap, one air trick paid and landed plain, the
over card), the BAY SERIES grid with the field lined up, a STORM BAY run
with the squall live on the probe (rain 1, swell 2.0), and the 390×844 /
844×390 phone legs on trusted CDP touch (tap-to-start, stick-held gas to
11 m/s, the A-button hop airborne, landscape refit); zero pageerrors on
every leg. Player-visible only.

1. **The championship fields one field forever.** WR64's spine was the
   championship run in classes — Normal, Hard, Expert — each rung its own
   field and the pace climbing with it; take the crown and the next rung is
   waiting. This cabinet's BAY SERIES fielded the same MAKO/TUNDRA at the
   same skill and the same hull cap every season, so winning once ended the
   cabinet with nothing left to take. ~~**CLOSED by this PR (slot d)**~~ —
   the series picker grew a FIELD row (NORMAL / HARD / EXPERT chips, T on
   the keyboard cycles the same row) and the season's four races are built
   at the picked class: a tier is a SETUP law read at the grid, scaling the
   rivals' skill and their hulls' speed cap (`c.top` at `vCap`); the hero's
   hull is always the base law, the sea tables the wire and the hash never
   see the tier, and the default call stays the pre-tier field byte-equal.
   The HUD's series chip names the class for the race. Proof: tidalcheck
   734/734 with four new pins (default = normal byte-equal, the climb at
   hard/expert, the expert field outrunning the normal on the same seed,
   determinism through the tier field) and a `--mutate=tieroff` plant that
   turns the suite red.
2. **The way-home chevron lands on the HUD stack in landscape.** #10985's
   marker projects the next gate to the frame's edge; on an 844×390 phone
   with the gate off the right, the projected point landed inside the right
   HUD column and the chevron plus its distance metre sat on top of the
   SPEED readout — both unread at once (round-20 shot 52). CLOSED by the
   safe-margin build (round-21 leg, #11156): while the marker is awake the
   chip columns' rects are read (the same per-frame layout read the guide
   already pays for), and a marker that would land on a column slides left
   of it with the house 8px margin — the chevron keeps its #6790 edge-
   direction angle, it is only seated clear of the chips. Four pins in
   `tidalphonecheck` (wakes off the line at 844×390 and 568×320; awake
   marker intersects no chip column; 8px margin kept; rotation kept and on
   screen) — proved red on the pre-fix build (27/46 samples on the column
   at 844×390) before the fix turned them green (0/42, 0/58; marker right
   736 vs column x 747).
3. Notes, not gaps: reverse courses, engine classes (50/100/150cc) and the
   training arena stay unmapped WR64 furniture over the documented partial
   mapping (bay = course, three cosmetic riders — the look page's own law);
   the `side` choke at gate 0 in the probe's own race log was the probe's
   line crossing the finish buoy off-side, not a law — a clean line passes
   gate 0 every lap in the node run (tidalcheck's judgement legs); a key
   held at the seat being eaten is #7070's law, worked by the probe, not
   the game.

## Honest gaps — scout round 21, slot b (#11156, 2026-12-25)

Scouted 2026-12-25 by FORGE slot b (SCOUT TIDAL RUSH round 21, #11156 —
the rotation's scope: the surfaces round 20 never played through). Played
as a player would: STUNT and TIME TRIAL as full sessions on desktop
1280×720 real keys (a 120 s points run driven to the horn, a TT clock
attack steered until the probe let go), the couch 2P seat and its split
viewports with both pads live, the pause card's walk (CONTINUE, then QUIT
TO BAY back to the bay), the books and cards the surfaces carry (the
POINTS BOOK on the stunt picker took the run's 300 onto SUNNY the same
session, the BAY BOOK on the race picker, the TT book's two-tap RESET
BOOK), and the phone legs on the new routes — 390×844 STUNT and TT on CDP
touch, 844×390 landscape race with the gate swung off the right edge;
zero pageerrors on every leg. Player-visible only.

Zero new open gaps: the surfaces round 20 left unplayed all held. The one
bullet still open from round 20 reproduced on a fresh 844×390 leg — the
way-home chevron and its 39 m metre landed on the SPEED chip and the P2/3
chip together, both unread at once — and this PR builds it: the marker
keeps a safe margin off the chip columns at landscape aspect.

Ruled out by play, not filed:

- The beached hull (TT 3:25, 1 km/h, clock running) is the probe's line,
  not a law gap: brake/reverse is a documented verb (the air-trick hint
  line teaches BRAKE, the pad carries a BRAKE button, the coach lines name
  it in play) and WR64 ships no rescue buoy and no stuck meter — fidelity
  beats provability.
- The POINTS BOOK carrying no erase is the ghost's law: #6861's two-tap
  erase exists because a bad TT best becomes the ghost you race forever;
  the stunt book races no ghost, so a low best gates nothing.
- The TT clock running past a DNF line is clock attack by design — your
  time is your time — and the pause card's QUIT TO BAY is the escape.
- The portrait gate chip's short form ("▶ YELLOW LEFT" with no
  second-gate preview) is `narrowUI`'s own law, not a clipped word.
- Blind Space taps paying one ring is the hold-A law (the spin only runs
  while A is held airborne); a held-air trick pays, the tap does not.

## Honest gaps — scout round 22, slot e (#11305, 2026-12-25)

Scouted 2026-12-25 by FORGE slot e (SCOUT TIDAL RUSH round 22, #11305 —
the rotation's scope: the surfaces round 21 never played through). Played
as a player would: a full RACE session in both bays on desktop 1280×720
with real keys (a throttle-held player leg that choked its way through
lap 1 on MISS feedback, then the game's own autopilot to the finish card
and its BAY BOOK line), a STORM race to the STORM MASTER card, the whole
BAY SERIES season on real keys (four races settled on the FIELD, THE CUT
striking TUNDRA at the midpoint with its OUT chip and struck-through
standing, the gate-rhythm preview, the champion card), and the phone legs
on CDP touch — 390×844 portrait with the stick ring dragged to 59 km/h
and 844×390 landscape racing, plus a real-time phone STORM leg to see
what a thumb actually gets. Zero pageerrors across every leg.

**Built this session — the storm rain rode the render frame, not the sea
(#11305 gap 1).** `rainSpawn`/`rainStep` charged once per rendered frame,
so the swaddle's density was a frame-rate product: a 30 fps phone got half
the rain of a 60 fps desktop, a throttled phone a whisper, and every
fast-forward capture — rAF blocked inside an `autoDrive` chunk —
photographed a bone-dry storm at `rain = 1.00` (the round's own storm
screens all read dry while the sim said storm). The cure is #6301's own
law applied to the bay: `pumpRain` charges spawn budget and fall step per
DT tick of ELAPSED SIM time, capped at 2 s of catch-up, and `autoDrive`
pumps it per tick so a capture never lies about the weather. 60 fps
real time is byte-identical to the old frame charge (one tick per frame);
a slow phone now swaddles like a fast one. Proof: the same fast-forward
storm capture that was dry before the charge shows the streaks after it.

**Open — the squall often never rains on the rider in a RACE storm
(#11305 gap 2, not built here).** `rainAt` is the front band's weight at
the hull (#3191's law: the band edge is where the weather starts and
stops), and the front crosses slow: on some seeds `frontPct` sat under
12 for a whole three-lap race, so STORM BAY wore a dry sea and the
STORM MASTER card landed over a bay that never showed the squall; the
rain only goes global once the front EXPIRES, which on those seeds is
after the flag. WR64's storm bay is the squall. Fixing this is a sim-law
change (front schedule or a rainAt ramp) and the rain field feeds the
hash surface, so it wants a rung with the hash re-bless, not a scout box.

Ruled out by play: the GO-banner ghost seen in fast-forward shots is a
capture artifact only — a real-time 24 s race keeps the banner at opacity
0 from t=3.6 on (the sim-time law holds); the landscape popup stack
(pen chip → boost bar → legend) and the portrait gate arrow beside the
rule chip are the designed stack and a legal adjacency, no keep-out
violation; phone STORM rain in real time renders full-density streaks.

## Honest gaps — scout round 23, slot c (#11443, 2026-12-26)

Scouted 2026-12-26 by FORGE slot c (SCOUT TIDAL RUSH round 23, #11443 — the
warden's tick answered SCOUT TIDAL RUSH; the ladder walked first and claimed
nothing). Played as a player would: attract on real keys (auto-drive tick
86→693, the picker walk RACE→BAY SERIES→TIME TRIAL→STUNT and wrap, the bay
flip), a full RACE on SUNNY BAY on real keys (throttle held, steer to the
next gate, a side miss with its cause chip, lap 1→2 at t=25.5 s, peak
17 m/s, then the game's own autopilot to the BAY CHAMPION card and the ◀
exit door), a STORM BAY race (rain read 1.00 at the hull for the whole 18 s
leg — a full squall on this seed, the round-22 charge holds), the BAY SERIES
season's first race (tier NORMAL, the SERIES chip reading "SERIES 1/4 ·
NORMAL", race 1 settled on the FIELD with standings and the next-race voice,
Escape to the bay), TIME TRIAL (Space start, the BEST chip and the G-splits,
the over card, Enter rematch onto the ghost), STUNT (rings on the water, the
countdown clock, the points card), the pause card mid-run (Slash both ways),
and the phone legs on trusted CDP touch — 390×844: tap-to-start below the
menu stack, fixed-stick drag to 13.4 m/s, stick-left steer, the
BRAKE/BOOST/SPIN rail, an A pulse. Zero pageerrors on every leg.
Player-visible only.

**Built this session — the TIME TRIAL picker stole the tap-to-start verb
(#11443 gap 1).** The RECORD BOOK's two-tap RESET sat as a free button under
the ledger card, and on the TIME TRIAL picker the whole menu column reached
the frame's centre — exactly where the cabinet says "PRESS ANY KEY OR TAP".
A centre tap armed the erase; a second centre tap (the player still trying
to start) wiped all three course records. The erase verb now rides in the
ledger's own masthead (y≈273 at 1280×720, y≈437 at 390×844 — out of the tap
corridor in both), the card's rows bubble to the container and still start,
and the two-tap law is untouched. Proof: elementFromPoint(640,360) reads
CANVAS where it read BUTTON, a centre click reaches play where it read
attract, the masthead button still arms and erases, and the phone tap at
(195,620) starts.

**Open — the pack has no tow (#11443 gap 2, not built here).** WR64's pack
racing rewards sitting in a rival's wake; ours only punishes contact (the
"SHOVED — NO DAMAGE" coach) and following a rival is dead water — pack
racing reads as racing alone in traffic. A draft term is sim law: it moves
speed, so it moves the hash surface and wants a rung with the hash re-
blessed, not a scout box (the round-22 law).

**Open — the course never offers speed (#11443 gap 3, not built here).**
WR64 lays boost strips on the water; our sprint meter is earned only from
gates and tricks, so no place on the bay itself pays a burst. Course pads
are sim law the same way (a pad touch charges the meter) — same rung, same
re-bless.

Ruled out by play, not filed: the TT ghost is on the water (the code law and
#6861's pins stand; at t=9 the ghost of the record line is the far speck
near the headland, not a broken verb); the phone tap that "did nothing" in
the first probe drive was the probe's own coordinate landing on a picker
button's stopPropagation — the tap line below the menu stack starts every
mode; STUNT settling before the 120 s horn is #10438's law (a lap-3 crossing
settles on POINTS); the storm's rain density held at a full squall on the
played seed; the SERIES chip is not missing — tidaldrive's regex is stale
against the tier suffix the chip has carried since #11108 (a harness note,
not a player gap).

## Honest gaps — scout round 24, slot d (#11565, 2026-12-26)

Scouted 2026-12-26 by FORGE slot d (SCOUT TIDAL RUSH round 24, #11565 — the
warden's tick answered SCOUT TIDAL RUSH; the ladder walked first at session
start and claimed nothing: no steer, no player-feedback bug, no game-queue,
no `bug` issue open). Played as a player would, real keys and trusted CDP
touch only, zero pageerrors on every leg, attract at a full 60 fps: attract
on real keys (the picker walk RACE → BAY SERIES → TIME TRIAL → STUNT and the
wrap, the bay flip, the rider row, the BAY BOOK), a SUNNY BAY race on real
keys from the reds into lap 2 at the probe's time cap, a STORM-picker leg
with the pause card mid-run, the BAY SERIES first race, a TIME TRIAL leg,
and the phone legs at 390×844 (tap-to-start below the menu stack, the
fixed-stick drag, the BRAKE/BOOST/SPIN rail). The gate slalom is the one
verb this session's probe driver never landed with real keys — three
steering laws tried, all probe artifacts; the win proof stays the harness's
own autopilot pins (tidaldrive), which this session did not touch.

**Built this session — the wake spray dotted the ridden water with white
confetti (#11565 gap 1).** In every sunny frame that looks across the water
— the attract preview, the chase cam in a trough, and worst at phone size —
the spray pool's wake-arm ticks (isWake, 1.6 s life, full isotropic jitter)
survived as discrete white specks scattered over the whole wake V: confetti
on the surface the player reads for kickers and gates, laid over the ribbon
the game's own wake law already owns the streak with (#3368: "ribbon wake:
the WR64 signature streak — not dots"). Runtime hides named the pool: hide
the two Points pools and the specks vanish with the water; delivery-verified
zeroing of the sea shader's glitter lobe, the whitecap cap and the
crest/face foam terms leaves the specks untouched. The fix keeps the ticks
on their arm and lets them die close to the hull: horizontal launch jitter
×0.45 and ambient wake life 1.6 → 0.75 s. Renderer-side only — nothing
feeds the hash, and the census pins hold (evictMoney 0, ambient headroom
under 420 at the shorter life; the wake spawn-geometry pins are untouched).
Proof: the seed-42 phone pair — before, specks over the whole surface;
after, a tight foam plume at the hull with clean water and a readable
ribbon — and the matching desktop attract pair; tidalcheck 745/745.

**Open — none new this round.**

Ruled out by play, not filed: the headland reflections' dark smudge (the
grazing-angle mirror physics #6168 rung 9 put there, not a broken verb);
sun glitter as the confetti source (the delivery-verified lobe/cap/foam
zeroing left the specks — the pool hide named the spray); the gate-miss
cascade in the probe drives (the driver's bearing-chase law, not the game —
the autopilot pins win the race); the series settle sheet never landing (the
same driver never crossed the line; the pause card and the quit paths proved
on their own legs); the phone rail read (the probe's own touchEnd mistake —
tidalpadcheck pins the rail).

## Honest gaps — scout round 25, slot b (#11634, 2026-12-26)

Scouted 2026-12-26 by FORGE slot b (SCOUT TIDAL RUSH round 25, #11634).
Played as a player would: desktop 1280×720 on real keys and phone 390×844 on
trusted CDP touch, zero pageerrors on every leg, attract at a full 60 fps
desktop / 64 fps phone. Two probe legs went past frames: a clean pursuit
driver (real keys steered at the next gate's tangent, throttle held) and a new
DEV-only read-only `fleet()` hook on `__tidalTest` (rival seat/x/z/speed/rank —
the `place()`/`contact()` family, sim law untouched) answered the question
frames cannot: is the pack ever on screen?

**Found — the pack is invisible (#11634 gap 1).** Telemetry on seed 42: at the
drop both rivals sit ~18 m out and ON screen; by t+6 s the pack has split to
~54 m off the chase cam's axis and stays 40–110 m ahead for the rest of the
lap — never in frame again, only the P3/3 chip says the field exists. WR64's
pack racing is pack racing because you can SEE the pack. The cost is not
cosmetic: the tow law (#11452) pulls the hull through rival wakes the player
can never see, and a rival closing from behind has no cue at all. The water
fog is not the culprit — at `1 - exp2(-(dist*0.0052)^2.2)` a hull at 100–200 m
still renders; the pack is genuinely off-axis, not culled.

**Built this session — the pack marker (#11634 gap 1).** The #10985 gate-guide
marker's own law applied to the field: project each rival hull, sleep while it
is on screen and near (the hull and its spray are the guide), wake at the
frame's edge in the rival's own seat colour with the distance in metres once
it is off-axis or beyond reading distance. Reading distance follows the squall
like the gate marker (#3191): a storm hides a hull sooner, so the marker wakes
sooner. Behind reads honestly, like #6790's gate marker. Solo fields only —
couch seats and the net rival own their hulls, and a chevron over a player's
own ski is noise. A stack pass walks every marker landing on the same edge
point down the column: the pack runs in a line so the two rivals share a
bearing, and the guide wakes at the same edge when the gate is off-axis —
measured, the raw pair collided into one unreadable blob and the guide's
label joined the pile. Render-only: the sim, the laws and the hash never see
a pack marker (#10755's law). Proof: the probe legs — t+0 sleeps at the drop
(rival on screen at 8 m), t+7 wakes at the edge at 105–107 m, t+13 shows the
stacked column 71 m / 83 m with the guide's 150 m in its own slot, and the
storm leg wakes at 91 m under a full squall; tidalcheck 745/745.

**Open — the toast stack crowds the lower third (#11634 gap 2).** Four
messages land at once mid-race (MISS — THROTTLE DOWN, the AIR/BRAKE tutorial,
SPRINT EMPTY — CLEAN GATES CHARGE IT, GATE MISSED — CHOKED) and read as one
wall; a readability note, not built this session.

Ruled out by play, not filed: the storm bay "flip" from pause (ArrowRight in
the pause card does not flip the bay — the attract menu is the flip surface;
probe 1's sunny "storm" frames were that mistake, probe 2 picked the bay at
the attract); the fog/cull law as the invisibility cause (measured above);
the tow law as broken (#11452's pins hold — the tow reads once the pack is
visible); the P chip as a pack cue (it is a rank chip, not a presence cue).

## Honest gaps — scout round 26, slot e (#11684, 2026-12-27)

Scouted 2026-12-26 by FORGE slot e (SCOUT TIDAL RUSH round 26, #11684).
Played as a player would: desktop 1280×720 on real keys (menu walk, storm bay
flip, a race leg to the over card — rank 3, 3 laps — plus a probe leg that
isolates the throttle from the steering) and phone 390×844 on trusted CDP
touch (tap-to-start, stick drag, every pad face and rail chip audited) plus an
844×390 landscape reseat. Zero pageerrors on every leg. The r25 pack markers
read live in the DOM census (distance labels stacked down the left edge).

**Found + built — the phone A face lies about its verb (#11684 gap 1).** The
only button on the touch pad that hops read **SPIN** — the air-trick word — on
every touch surface, because the registry's static `aLabel` carried it. SPIN
is what brake-alone *in the air* commits (sim.js's FLIP law); the verb on the
water is HOP. A player tapping A on the water got a hop from a face that
never said so, and the controls prose was the only place HOP existed. Built:
the registry label is HOP at rest, and the padVerbs store (#8296 — born of
Jon's own iPhone remark, TenDeep's publisher shape) carries the air word —
the game's frame loop publishes `SPIN` while the hero hull is airborne and
clears on landing and on unmount, edge-deduped so one change is one event.
Render-only: the sim, the laws and the hash never see a button face (#10755).
Proof: tidalpadcheck's new §6b pins the face at rest (HOP), in the air (SPIN)
and back on the water (HOP); the trusted-touch wire for pad.a was already
pinned in §4; PADCHECK GREEN, tidalcheck 745/745.

**Open — full throttle against a bank pins the hull at walking pace
(#11684 gap 2, top gap).** Measured: throttle held with full-lock steering
into a bank, the hull sits at 4.0–4.9 m/s for 66 seconds (t≈9→75) while gates
1–4 all skip as CHOKED; the same throttle on a no-steer straight reaches
17 m/s in 6 s, so the engine is fine — the trap is contact-specific. The
frame reads as a stuck ski, not a grinding hull: the rider is sprawled
sideways across the deck, nose-down in the trough (shots 15-race-25s,
23-steer-end). The law points at `WALL_GRIND = 0.10` applied per tick with no
DT scaling (sim.js:1466, `c.speed *= 1 - WALL_GRIND * into`): at a glancing
bank angle the multiplicative grind cancels THRUST = 7.5 exactly at the
measured 4.4–4.9 m/s band, and it is the only mechanism that does — SCRUB
= 0.14 alone pins at ≈47 m/s, far above the cap. A sim law with rivals riding
the same grind: it wants a rung (a throttle floor along the bank, and the
grind scaled by DT), not a one-line fix. Not built this session.

Ruled out by play, not filed: the census "stale callouts" (GO + the BRAKE
coach lines present in every DOM census from t=3.5 — an artifact of counting
hidden overlay rows; computed opacity is not the effective value, and the
#11652 callout queue does speak one at a time); "SHOVED — NO DAMAGE" at the
start line (normal line contact); the landscape stick test as a phone fault
(the pad swaps stick↔d-pad in landscape, so the drag measured a control that
was no longer there — the portrait stick is proven 0.2→16.9 m/s); any general
throttle fault (the no-steer straight is clean); the white speckle on the
phone play frame (the wake fan rendering behind the hull — the water ahead
reads clean, the shipped r24 state).

## Honest gaps — scout round 27, slot a (#11774, 2026-12-27)

Scouted 2026-12-27 by FORGE slot a (SCOUT TIDAL RUSH round 27, #11774).
Played as a player would: desktop 1280×720 on real keys (attract plate, the
menu walk — mode cycle, bay pick, couch 2P, rider — the false-start choke law
at the gun, and a full autoDrive race to the over card, BAY CHAMPION) and
phone 390×844 on trusted CDP touch (tap-to-start, stick throttle reads 0.998
at full up, a stick-steer leg through gates 1→2, the HOP/BRAKE/BOOST faces
all drawn on the pad). Zero pageerrors on every leg. The r26 pack fixes read
live: the A face wears HOP at rest on the touch surface.

**Found + built — the bank is a stuck ski (#11774).** Round 26 left the bank
pin open: full throttle against the shore ground the hull to walking pace.
This session confirmed it with a valid repro (round 26's first repro never
touched a bank — full-lock circles from mid-bay stay in open water; the rim
is the ellipse `(x/(RX+26))² + (z/(RZ+26))² > 1`, discovered through the
clamp), and refined its shape: not a permanent 66-second pin but repeated
stalls — with the nose canted into the bank at full gas, `into` oscillates
+1 → −1 as the skim law rolls the hull, and the speed bottoming out at
1.4–7 m/s between passes (7–8 of 30 samples under 8 m/s on desktop keys,
7/20 under 8 m/s on the phone stick, mean ~10.6 m/s where a no-steer
straight holds 17). To the player: a ski that dies against the shore and
has to be nurse-driven away. Built: two laws change in the bank block
(sim.js). `WALL_GRIND` becomes a **rate** — 6.0 per second, the identical
0.10-per-tick scrub at the 60 Hz tick, honest if DT ever moves — and
`BANK_FLOOR = 6.0 m/s`: a hull pressed into the bank with the player's
finger on gas grinds down to the floor and no lower. The floor keys the raw
`pad.throttle`, not the post-penalty-cap value, so a buoy graze (cap 0.35)
cannot switch off the one protection against the stuck ski. Coasting still
pays the whole scrub — the floor is the engine's authority, not a wall.
Rivals ride the same grind law, so the field benefits identically.

Proof: tidalcheck 747/747 with a new check F — gas held at the rim grinds to
the floor and never below it; coasting at the rim still collapses; the
`wallgrind0`/`wallrate0` mutants re-pointed and red (wallgrind0 fails 3
checks including both new ones). In-browser repro after the fix: mean 10.6 →
12.2 m/s at the rim, minimum 1.8 → 6.0 (the floor, exactly), zero
pageerrors.

Ruled out by play, not filed: a general throttle fault (the no-steer straight
is clean, 17 m/s in 6 s); the round-26 "66 s permanent pin" as literal (the
skim law does its job — the hull escapes along the shore; what remains is the
stall band, which is what got built); any phone-side fault (the stick leg,
faces and bank stall all match the desktop laws); the r26 A-face/HOP work
(shipped, reads live on the pad).

## Honest gaps — scout round 28, slot b (#11826, 2026-12-27)

Played as a player, every leg with zero pageerrors: desktop 1280x720 with real
keys (attract plate, menu walk, seat, reds, GO, gas, steer, hop, boost,
pause/resume, autoDrive to the over card) plus a mode sweep (storm race, time
trial, STUNT, BAY SERIES, couch 2P with the seam and P2 · MAKO readout) and
phone 390x844 with trusted CDP touch (tap-to-start at the root, stick
throttle/brake, landscape reseat mid-race, pad stick zones and faces,
autoDrive to the over card).

Found 0. Zero-invention: every candidate traced to sanctioned art or a prior
verdict, and recorded so round 29 does not re-hunt them:

- **The pale water pane at cruise and the dense speck field at landscape
  boost.** The sea shader's sun-glitter and sheen riding the swell faces
  tilted toward the sun — the look page's own "low sun and sun glitter",
  fading with the storm wash. The discriminator that settles it in one pass:
  two frames 400 ms apart at the same cruise. The sheet viewpoint carries the
  pane; the trough viewpoint of the same water reads clean deep blue with only
  the ribbon and hull spray. Glitter shimmers with the swell; it is not the
  spray pool. Rounds 6 and 8 already signed the speck field at race distance.
- **The spray capsule trail at 61 km/h.** Three families, all adjudicated:
  wake-arm ticks riding their arm of the V (the #11565 / round-27 law keeps
  them there on purpose), the impact dome knitted to the rammed hull (a
  collision splash belongs at the collision), and droplets that die in mid-air
  — the pool's default life law is 0.55-0.85 s (wake 0.75), so nothing parks
  on the read surface as a settled speck. The round-24 fix kept its census:
  ambient headroom and eviction counters untouched by anything seen this round.
- **The phone A-face HOP "no hop".** Probe artifact, not a game fault. With
  the pad mounted (census: a, fixedstick, b, c, typecycle) a quick tap and a
  180 ms hold on the visible A face each answer airborne plus a hop-landing
  delta of 1 at rest. The earlier negative read came from a probe that held
  ArrowUp for throttle: a trusted keydown hides the pad by the #8920 desktop
  law, so the face was unmounted by the time the touch landed. The pad-hide
  law and the PADS/typecycle chip are by design.
- **Couch 2P, the mode sweep, landscape reseat, phone over-card legibility and
  tap-to-start**: all clean; the couch seam, P2 readout chip and 2P · ON chip
  render as designed (#9279), and the over card reads at 390x844.

Nothing was built this round; the ladder moves on with the field signed.

## Honest gaps — scout round 29, slot a (#12276, 2026-12-28)

Found 1, built 1 — the first non-zero scout round since the field was signed
in round 28, and it was hiding in plain sight on the very first screen:

- **The white panels on the attract water (BUILT).** The demo bay behind the
  menu showed two to three hard-edged semi-transparent white rectangles
  sliding across the water beside Kai's hull, worst at low speed (4-6 m/s)
  where they read as glass panes, not foam. Root cause: the tail rope
  (#11917) gated its visibility on speed alone (`c.speed > 4`), while the
  hull (#4129 item 4) and the wake ribbon both carry the attract-solo gate
  (`attractSolo ? i === mySeat() : true`). In the solo demo the rival hulls
  ride the sim hidden, so their hidden hulls dragged visible foam sheets
  around the bay. The tail is water memory OF A HULL, so it now hides when
  its hull does — same gate as the wake. Proven by hide-compare: translating
  each water-surface pool off-screen one at a time made exactly one panel
  vanish per tail mesh; after the gate the worst-case frame (4.3 m/s) shows
  one hull, one wake, clean water.
- **Ruled out this round so round 30 does not re-hunt:** the phone "slow top
  speed" (~6 m/s on the scout ride) is a driver artifact, not the throttle
  curve — a straight full stick throw reads throttle 1.0 and climbs
  4.9 -> 14.1 m/s in 3 s, and the diagonal throw the scout driver sent caps
  near 15 m/s like desktop. Music exists and is speed-stepped
  (`MUSIC.tidal` via `audioController.startMusic`). Round 28's signed list
  (glitter sheet, spray trail families, pad-hide law, couch/modes/over-card)
  stands.

Nothing else was built; the panel was the whole find.

## Honest gaps — scout round 30, slot c (#12374, 2026-12-29)

Played as a player, every leg with zero pageerrors: desktop 1280x720 on real
keys (the attract menu walk ◀ ▶ ▲ ▼ through all four modes and both bays, a
full 3-lap SUNNY race ridden to the over card — BAY CHAMPION, 1:15.9, 7653 —
the pause sheet, a STORM BAY race), the `tidaldrive` sweep (DRIVE GREEN:
boot, menu verbs, TT books and DNF, the series legs), and phone 390x844
trusted touch (tap-to-start, the pad's stick + BRAKE/BOOST/HOP faces,
portrait and landscape reseats, the over card).

- **SHIPPED (#12374) — the rival hull riding the chase cam jammed the
  frame.** A hull that overtook and was passing THROUGH the camera (pack
  scrums at cruise, the settle at the line) drew as a giant unidentifiable
  mass at the frame edge — a sliced hull sphere, cone and rider block
  filling 15-20% of a 1280x720 frame while the player steered past it.
  Root cause: #6790's jam cull fades a rival only when it is BOTH near AND
  low in the frame, and "low" reads the head's projection — a hull behind
  the camera plane fails the clip-volume test (`project()`'s z leaves
  [-1,1]), so `low` answered false and the hull stayed solid with its bow
  slicing the near plane. The same mass dressed one over-card backdrop
  (rivals coasting into the eye as the field settles). Fix: the behind
  plane is a camera-space test (`_v3k` through `camera.matrixWorldInverse`,
  the cull's own one-frame lag); behind the eye reads as jammed and feeds
  the SAME 4.5-7 m damping cull, so a peel-away never pops. Side-by-side
  peers keep their camera-space z ≤ 0 and stay solid — #6790's law is
  untouched for them, and the hero's own hull never fades. Proof: the hold
  leg (a rival pinned 10 m behind a cruising hero, re-placed every frame)
  reads the rig `visible:false, opacity 0.01` with a clean frame; disabling
  the behind test by hand brings the mass back in the same leg (fail-once,
  the mass at the frame edge); `tidalcheck` and the build stay green;
  `tidaldrive`'s sweep green.
- **SHIPPED (#12432, slot e round 31) — at speed over a crest the chase cam
  framed the hero's OWN hull out of the read surface.** At cruise (52-53
  km/h) over a swell the eye rode the crest's `waveY + 2.6` while the hull
  sat in the trough below it: for a beat the hull left the read surface and
  the player steered by wake lines alone. Round 31 re-confirmed it and
  widened the regime — of four cruise frames at 55-64 km/h, ONE showed no
  hull and no spray anywhere (water wall, wake streak at the frame edge)
  and TWO framed the hull as a small speck high in the frame with the back
  of a swell eating the bottom 40-50%; at 13 km/h the same camera framed
  the hull large and readable, so the failure is the cruise-over-swell
  regime. The pixels named the occluder: not the eye's station but the
  worst water along the eye→hull span (a crest hugging the hull hides the
  hull just as dead as one at mid-span — tidalcamcheck found both). The
  law: the eye's water contribution capped relative to the hull, and the
  eye lifted over the worst water station along the span (+3.2), both
  chase eyes; attract's high-sky composition untouched. Pinned by
  `tidalcamcheck`'s sight ray (the game's own sea ray-marched from the eye
  to the hull top, clearance ≥ 0 at cruise over a seeded race, the beat
  regime asserted non-vacuous); fail-once: the original eye law by hand
  turns the leg red (worst -0.00 at t1218). Before/after: the water-wall
  beat frames the hull centre-frame with wake and spray.

Ruled out this round so round 31 does not re-hunt them:

- **The GO banner and unlit countdown dots still lit at 11 s of world
  time.** A harness artifact: the banner fades on a real-time clock and
  `autoDrive` compresses ten world-seconds into ~0.2 real-seconds, so the
  fade had not run at capture. The real-time legs hide it (the early-race
  frame at tick 204 shows no banner). Not a game fault.
- **The grey panel and black column in one over-card backdrop.** Unnamed,
  so unfilled: the jam-mass family is the suspect (rivals settling into
  the eye), but the finish dump at a second over found only hull parts
  within 18 m, and nothing was filed without a name.
- **The white wake sheet at the frame edge beside a mid-distance rival.**
  The composed chase view's own ribbon family (the same sheet reads behind
  the hull at mid-race), not a jam: it sits with its hull, at distance.
- Storm bay, STUNT, the couch/mode sweep and both phone legs: clean.

The jam mass was the whole build; the hull-out-of-frame beat is the list's
one OPEN bullet for round 31.

## Honest gaps — scout round 31, slot e (#12432, 2026-12-29)

Played as a player, every leg with zero pageerrors: desktop 1280x720 (the
attract menu complete over a live auto-driving demo; a real-keys start and
throttle leg; autoDrive cruise frames at 55-64 km/h through lap 2; the
over-card shape), phone 390x844 trusted touch (tap-to-start, the pad's
stick + BRAKE/BOOST/HOP faces, portrait and the 844x390 landscape reseat),
and a STORM BAY squall run at rain=1.

- **SHIPPED (#12432) — the chase cam lost the hull at cruise.** Round 30's
  OPEN bullet, re-confirmed and widened: one of four cruise frames showed
  no hull and no spray anywhere on the read surface, two more framed the
  hull as a speck high in the frame behind a water wall; at 13 km/h the
  same camera framed it large. The fix is the camera-framing law in the
  chase-cam block (eye water contribution capped vs the hull + the eye
  lifted over the worst water station along the eye→hull span, both chase
  eyes), pinned by `npm run tidalcamcheck`'s sight ray with a fail-once.
  The two new player-visible bullets this round ride in the FIRST Honest
  gaps section above (the picker reads that section — the round-14
  housekeeping note names the boundary), so they stay kickable:
  the wake ribbon's flat paper-sheet read up close, and the crack through
  the headland domes.

Ruled out this round so round 32 does not re-hunt them:

- The GO banner / unlit countdown dots at 11 s of world time — round 30's
  harness artifact (real-time fade vs autoDrive fast-forward), not a game
  fault.
- Storm lightning: seeded, and none inside this round's capture window —
  absence of one flash is not a gap.
- The spray droplets' white-dash read at distance: the #7470 droplet
  column law shipping as written; the dash IS the column.
- The phone pad, HUD and the landscape reseat: clean at 390x844 and
  844x390; the stick zone, faces and toasts all read.
- The attract menu and its bay/mode/rider chips: complete and live.

## Honest gaps — scout round 32, slot d (#12733, 2026-12-30)

Played as a player, every leg with zero pageerrors: desktop 1280x720 on real
keys (attract live, a clean-start 3-lap SUNNY race ridden to the over card —
BAY CHAMPION, mean 17.7 m/s at the tuned cruise law, P1 by gate 6, the pop
feed's full vocabulary RAMMED/SHOVED/CLEAN/TRICK/BARREL ROLL/MISS), the phone
legs 390x844 and 844x390 on trusted CDP touch (tap-to-start on raw touch,
fixed-stick gas + steer throws, HOP/SPIN and BOOST faces, a mid-race
landscape reseat that kept running), and a rocket-start leg on real keys at
the GO tick.

- **SHIPPED (#12733, rung 49) — the rocket start, the rewarded half of the
  lights.** The WR64 manual (Nintendo, 1996, primary source): "Press the A
  button at the timing when the start signal light turns green. If timed
  correctly, the engine's power level rises (Level Up) up to Max Power." The
  bay shipped only #6788's punishing half, so a timed press — the original's
  skill moment at the start of every race — bought nothing here. Built as a
  pure law: a raw A edge inside `ROCKET_W` 0.45 s after GO on a hull that did
  not jump levels the engine (`LAUNCH_T` 1.2 s of `LAUNCH_MUL` 1.75 thrust,
  a start-only window, never a cruise change); the press is consumed so it
  cannot also hop; an A HELD through the reds is not an edge (the raw memory
  tracks through the reds, so the hold keeps its old GO-hop law); a jumper is
  never levelled (the rocket box reads the mark BEFORE the jump pay clears
  it — the first pin run caught the pay-first order and the guard never saw
  the mark). Seat pads only, zero rng, lockstep-safe; the autopilots are
  never levelled. Shell: the 330→990 Hz square climb + "ROCKET START — MAX
  POWER" pop + the legend teach line. Proof: 12 tidalcheck pins (the clock
  bit-exact at `LAUNCH_T` minus 46 decay ticks, the consumption, the window,
  the hold, the jumper, the wire seat, the hash-identity, the voice), three
  mutants proven red by their own pins, 759/759 green; organic leg: clock
  0.617 at GO+0.5 s, 6.42 m/s vs 3.67 clean, P1 at 2 s, toast on the pop
  row. Engine note in the rung-36 section above.
- ~~**OPEN — the landscape sprint meter on the hero.** On a 390 px-tall
  viewport the stack's `padLift` lifts the bottom band into mid-frame and the
  boost bar crosses the rider's head at cruise (round-32 frame,
  `phone-landscape-play.png`): the meter a player watches to decide a sprint
  sits on the hull it describes.~~ **SHIPPED by scout round 33 (#12754, same
  session).** This bullet claimed a filing "in the first Honest gaps section
  for the picker" — it never landed there: this section's twin sits under
  `## The handflip`, invisible to `parseGaps`, so the picker re-answered the
  game with 0 open bullets. Round 33 re-filed it in the first section where
  the picker reads it, measured both short viewports (844×390: the bar on the
  rider's head; 568×320: the lifted stack on the gate/pop/count band) and
  built the class seat the same session — `bottom-28` + `w-36` on short
  viewports, padLift declines ≤500 px, tall viewports byte-for-byte untouched.

Ruled out this round so round 33 does not re-hunt them:

- **The ~6 m/s crawl of the first scout ride was the DRIVER, not the game.**
  The probe's steer was inverted against the #6168 handflip law (a positive
  sim steer swings the nose toward +X = screen-left; the driver pressed
  ArrowRight for a screen-left target), so the hull spiraled, ground the bank
  and pinned at 6 m/s in equilibrium. With the sign fixed the same driver
  reads mean 17.7 m/s, P1, a finished race. Round 30 ruled the phone crawl
  out the same way; this is the desktop twin. Not a game fault.
- **Tap-to-start on trusted touch works.** Raw CDP `touchStart`/`touchEnd` at
  frame centre seats from attract (a seat-test probe: raw CDP tap,
  `touchscreen.tap` and the `press('Space')` hook all seat). The first phone
  probe's miss was its own tap coordinates, not the game.
- **The phone cruise reads ~13.6 m/s against desktop's ~17.7** — the probe
  driver's 90 ms steer deadband and ±46 px throw clamp scrub the corners; the
  stick's throttle law is the same sim (round 30 measured a straight throw at
  1.0). Driver coarseness, not the pad.
- **The way-home markers near the SCORE chip column in one landscape
  frame** (round-32 shot): unnamed and unmeasured — #11156's guideLeg
  samples every awake frame; a single composed frame does not file. Left for
  a named repro.
- **The pop vocabulary, the over card, the attract demo, the gate-cue chip
  and the landscape reseat**: all healthy at both phone sizes and desktop
  (27 pop writes on the phone leg, 0 pageerrors everywhere).

## Honest gaps — scout round 35, slot d (#13055, 2027-01-01)

- **The bay's boost strips paid a burst no player could see** (#11452's own
  law, never drawn): the course lays one pad per gate gap — "the course lays
  boost strips on the water", WR64's fidelity law — and every race pays them
  into the sprint meter, but the water wore no mark: the burst arrived from
  nowhere a player could see, aim at or plan a line for, and the PAD_CD
  re-arm was invisible too. **BUILT same session (#13055):** each armed strip
  is now a foam band riding the swell at the pad's own arc point, square to
  the course tangent — additive foam-white, a slow shimmer while armed, a
  one-shot flash on the touch, then a fifth of its light while the pad
  re-arms; storm rain dims it with the bay. Draw-only, the #2565 flush-
  seating law: the pads, their timers and the hash never see the mesh; the
  DEV `padView` hook is the receipt a future pin measures.
- Ruled out by play, not filed: pack visibility (a 24-sample census over a
  sunny lap put a rival within 60 m in 40/48 samples — the late-lap scatter
  is the fixed-pace AI by design, #11108); the rider pick (ink-and-name by
  design, #10115/#10141); the storm leg (rain, squall toast, swell and the
  strike wash all read); the phone pad (labeled faces + the SPRINT/AIR
  legend); the desktop start ceremony (pad + legend + bar fade a few seconds
  in — the same frame main wears, measured side by side).

## Honest gaps — scout round 36, slot b (#13072, 2027-01-01)

- **No new player-visible gap filed this round.** Played all four attract
  modes to their sheets: a clean 3-lap sunny race to the BAY CHAMPION book;
  a full 4-race BAY SERIES (THE CUT at R2 — TUNDRA struck, races 3-4 run
  with the field it leaves; the GP COMPLETE champion card with its recap,
  4 wins x 7 = 28 PTS checked against the carried table); TIME TRIAL to the
  gate-splits card; STUNT to the HORN BLOWN stamp. Bay carry proven (menu
  ◀▶ STORM → the race wears storm), phone attract + start ceremony, the menu
  picker in both directions, and the start ceremony in real time. Everything
  else seen was healthy, ruled out by rounds 32/35, or a harness artifact:
- **Considered, not filed: the FIELD RESULT rows read a lower score above a
  higher one** (P2 MAKO 2700 over P3 TUNDRA 2850). The order law is
  `fieldRows` (sim.js): unfinished hulls rank by course progress and the
  card reads their lap — #7342's "the book freezes at the line". The
  inversion is the design, and the round-32 over-card ruling covers the
  surface.
- **Considered, not filed: the GO banner + three light rings at sim t=6.1 in
  a fast-forward leg.** The real-time leg clears the ceremony by ~4 s — the
  lingering frame is `autoDrive` starving a real-time-driven fade, the
  #12733 driver-artifact lineage once more.
- **Considered, not filed: attract copy that does not teach the verbs.** The
  MESSAGES cycle carries the HOP/BOOST/brake lines on the attract and the
  in-race legend teaches seconds after GO; the screenshot caught a non-verb
  line of the cycle.
- **Re-confirmed the driver ruling:** a steer-sign bake-off (RIGHT=+ vs
  LEFT=+, 14 s each with the gate judge as referee) was sloppy under BOTH
  signs — the crawl is driver latency against the #6168 handflip law, ruled
  out at #12733. The round's ship is the record itself: a docs-only PR, the
  lane's first of the current non-game-code streak (rule 4, reported not
  hidden).

## Honest gaps — scout round 37, slot e (#13230, 2027-01-01)

- **No new player-visible gap filed this round.** Played as a player on
  desktop 1280×720 and phone 390×844 / 844×390, all four modes to their
  sheets, 0 pageerrors across every leg. The attract demo runs (hash and
  clock advance while idle); RACE took real-key pins — throttle 7.7 m/s in
  1.3 s, steer Δheading −0.373 (the #6168 sign law reads), hop airborne —
  then a full autoDrive run to the over card with the FIELD RESULT book
  reading per #7342 (TUNDRA on lap 3/3 with no invented time). STUNT via
  the real-key chip walk seats solo, banks 9/20 rings for the autopilot,
  stamps POINTS BOOK, and the record survives a reload (`tidalrush.stunt.*`
  carried, the REC chip still reads). TIME TRIAL runs the fixed course
  solo, writes the gate-splits card — ten rows, a `null` hole where a gate
  was missed, by design — plus the streak and a 719-sample ghost trace; the
  ghost hull is built, added to the scene and replayed from the trace
  (TT-only, clamped, translucent), and the BEST chip is per-course (storm
  reads BEST — on a fresh book). STORM bay's one lap wore rain inside the
  band, the front mid-sweep, and a swell re-roll at the lap-2 crossing.
  Phone: a trusted tap seats from attract, the analog stick drag reads
  throttle 0.785 / steer −0.607 and returns to zero on release, the
  landscape pad band stays reserved below the HUD (the r33 law), and the A
  chip answers the context (SPIN in the air). Couch 2P: C seats P2 — the
  P2 · MAKO chip rides the attract and the race runs the field of three.
- **Considered, not filed: the `setMode` hook leg ran a RACE after a
  STUNT/TIME TRIAL ask.** The hook path is the harness's, not the player's —
  the real-key chip walk (the path #10438 shipped and tidaldrive proves)
  seats the named mode cleanly, field 1 solo. A driver flaw, not a game
  fault; recorded so a future probe rides the chips.
- **Considered, not filed: the ghost invisible in two second-run frames.**
  The ghost rides the best pace, so at t≈9 s / 21 s it is long out of the
  chase camera's frame; the replay code was verified at the source instead
  (translucent `makeSki` hull, trace index clamped, TT-only). Not a gap.
- **Re-confirmed the round-32/35/36 rulings** held under fresh play: the
  FIELD RESULT score-over-rank read (#7342), the attract verbs (MESSAGES
  cycle), the pack-visibility census (#11108's fixed-pace AI), the steer-sign
  crawl (#12733), tap-to-start, and the phone pad/start ceremony (#13055).
  Two consecutive found-0 rounds on this shelf (r36 too): the round's ship
  is the record itself — a docs-only PR after the lane's game-code ship
  (#13201, JOUST r4); rule 4's streak stands at one, reported not hidden.

## Honest gaps — scout round 38, slot b (#13372, 2027-01-01)

- **Played as a player first.** A 25-leg hunt green on desktop 1280×720 and
  phone 390×844 / 844×390 — attract aliveness, real-key seat + GO,
  throttle/steer (#6168's sign law)/hop pins, HUD ≡ state, pause
  round-trip, an autopilot race to the FIELD RESULT book, the mode-chip
  walk, the storm bay, a BAY SERIES season, couch 2P (C seats P2), TT
  persistence and the RECORD BOOK across reloads — zero pageerrors on every
  leg. The six-leg F probe that followed found the round's gap.
- **Filed and built the same session: the bay picker crashed on a solo
  field — one R press, black screen (#13372).** A TIME TRIAL or STUNT run
  strikes both rivals through THE CUT's out law, so the bay behind it
  carries ONE hull (KAI) — and the picker's seat verbs indexed the missing
  swap seat inside the hull repaint effect: `rideInk`/`rideName` read
  `crafts[r]` unguarded, the TypeError threw inside the React effect, and
  the whole app unmounted. For a real player, one R press (or one
  MAKO/TUNDRA chip tap) after a solo run was a black screen. The fix guards
  both verbs: a pick on a solo field is a no-op on the water — the line
  rebuilds the field and the seat wears there (#10141's law) — and the
  picker stays field-blind, WR64's menu seats the full roster. Render-layer
  only: the sim, the hash and the wire never read colour, so every law is
  untouched (tidalcheck 765/765 green under the fix). The regression leg
  rides the exact repro as tidalbaycheck leg 1: solo run → bay → RACE → R →
  app alive, seat moves, a race still seats.
- **The ghost trace is proven end-to-end this round.** A chunked-autoDrive TT
  banks a real 94-sample trace, and on run #2 the translucent hull rides
  visibly beside the live hull, moves with the trace, and retires when the
  trace ends. The earlier "n=1" reading was a driver artifact, not a game
  bug: `autoDrive` blocks the main thread and starves the frame loop's trace
  push, so one big chunk saves a near-empty trace — real players trace every
  tick. Recorded so a future probe rides chunks, never one block.
- **STUNT points bank across reloads**: a points run settles on the clock
  into the card and the POINTS BOOK carries it after a page reload.
- **Considered, not filed: tidalbaycheck's TT leg is flaky in this lane's
  environment** — the steering brain cannot navigate the fixed TT course
  reliably here, and it failed on clean main too. Advisory (rule 3): rerun
  once and move on; the new leg 1 is deterministic (autoDrive, no brain),
  and a rerun of the full check came back 17/17.
- **Re-confirmed the round-32/35/36/37 rulings** under fresh play: the
  FIELD RESULT read (#7342), the attract verbs, tap-to-start, the phone pad
  band (r33), couch 2P's C-seat. The r37 "ghost out of camera" ruling is
  upgraded to a positive proof above. Round 38's ship is game code — the
  found-0 streak of r36/r37 ends here, reported not hidden (rule 4).
