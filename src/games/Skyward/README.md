# SKYWARD — flight school on Gullwing Isle (#3105, rungs 1–2)

MODERN. Pilotwings-in-spirit, own IP: three craft, four school events, free
flight over an island built from the forge's own ocean/SHORE/mountain/storm
demo tech. One Gerstner swell table drives the water shader AND the sim's wave
skim (`world.waterGLSL()` emits the same constants the CPU reads). Rung 2 made
the thunderstorm a course (THUNDERPASS) and set the thermals drifting.

## Layout
- `world.js` — pure island: seeded fbm terrain with an explicit coastal shelf
  + carved course flats + a low supply corridor (the belt's route), the shared
  Gerstner field, thermals (drifting with the sea-breeze via `thermalPos(c,t)`
  — the ONE answer for sim lift, autopilot target and painted cumulus), the
  storm cell — which LIVES (#3267): `stormPos(t)` sweeps it on a slow seeded
  ellipse (E/W ±64 m ~140 s, N/S ±34 m ~190 s) and gusts, core downdraft,
  rain, clouds and the bolt anchor all read it — and the fixed THUNDERPASS
  gate line (`passStart`, `passRings`) the weather moves over.
- `sim.js` — 60 Hz pure sim (zero DOM, zero Math.random): plane / glider /
  belt physics, RING RUN / SPOT LANDING / TARGET DROP / THUNDERPASS scoring,
  graduation. The storm fights the PLANE too (rung 2): gusts, ~2 m/s core
  downdraft, buffet. Exports `checkout`/`recycleCraft` so the harness and the
  F1 panel skip the approach flight.
- `planner.js` — the autopilot: proportional ring-seeking for the plane,
  spiral-release soaring for the glider, two-band hover + brake-drop for the
  belt, storm-aware seeking for THUNDERPASS (aims above the gate while the
  core downdraft pulls; graduates all five seeds). Attract flies it;
  `skywardcheck` graduates on it.
- `renderer.js` — three.js: gradient sky + sun glitter, Gerstner vertex-shader
  sea with fresnel/crest/shoreline foam, vertex-coloured terrain (sand→grass→
  rock→snow), billboard cumuli + a rain-shaft storm cell with lightning,
  procedural craft meshes, ring gates, cargo crates, chase-cam with FOV kick.
- `index.jsx` — the cabinet: fixed-step loop, attract, pause, DOM HUD,
  VirtualControls (stick-first, supports dpad), `?` overlay, contract hooks.

## Controls
Stick/arrows bank + pitch (up = climb) on all three craft; SPACE = context
(start event at a marker / belt thrust); B = drop crate / recycle craft at
the school apron. The violet beacon east of the bay starts THUNDERPASS in
the plane. Full rule text lives in the PauseOverlay (`?`).

## Verify
```
npm run dev -- --port <DEV_PORT> --strictPort   # then:
npm run skywardcheck         # Node: geometry, rules, graduation × seeds, determinism
npm run skywardcheck -- --mutate   # proves the harness can fail
node scripts/skywardplay.mjs       # headless Chrome: boot → play → events → zero page errors
```
## Honest gaps
- **SHIPPED (#12036) — the phone stick steers** (scout round 1, #12027): the
  fixed stick now publishes the padState seam it never wrote — `fsUpdate`
  sets `setStick(x, y, push, engaged)` and `fsEnd` rests it with
  `clearStick`, exactly like the floating stick's `sUpdate` — so this
  cabinet's `padState.x/y` read finally hears the thumb, and every
  stick-method title that reads padState inherits the seam. The old
  measurement is the bug's receipt, not the shelf's: a full left drag held
  2 s of sim ran heading delta 0.000 with the knob sliding −56 px unheard.
  Now pinned by a real CDP touch-drag leg in `skywardplay` at phone size —
  drag left, hold, the heading must bank (>0.2 rad). Landed as `6868c83`
  (PR #12036, prod-verified); the brief (#3105)'s phone leg flies.
- ~~**The sea ends at ±1100 m and the world becomes a void (scout round 1).**
  Fly past the ring course's axis — or cruise any direction ~30 s — and the
  ocean mesh runs out: no horizon, no water, a sky-coloured nothing under the
  hull (frame proof: 1280×720 at z=1276 with the event clock still running).
  The original's sea runs to the horizon; ours has an edge you can fly off.~~
  **CLOSED by #12171 gap 1** (`d8a171a`, PR #12180) — the sea never ends: the
  water plane rides the camera (1 m-quantized, so the mesh never crawls), while
  waves and shore sample at world coords via `uOrigin` plus a 512² R8 shore
  texture over [-512, 512] — the horizon is the horizon now, from any bearing.
- ~~**Miss a ring and nothing points back (scout round 1).** The course is eight
  thin hoops over open water; the next one glows yellow but the rest are faint
  pink circles with no ribbon, no off-screen cue, no bearing. Miss one (or the
  last) and the player is left in empty sky with the clock running and no way
  to re-acquire the line — the scout's straight-and-level run passed zero of
  eight and ended lost.~~ **CLOSED by #12171 gap 2** — an off-screen bearing
  cue: when the active ring leaves the viewport (or sits behind you after a
  miss — a missed ring stays active forever), a gold dart parented to the
  camera points the way back, pulsing in the ring's own paint language.
  Renderer-only; with the ring on screen its gold pulse stays the one cue and
  the sim never sees the dart.
- ~~**The sky is silent between sounds (scout round 1).** Twenty-eight titles on
  the shelf carry an original synthesized bed; this one has engine hum, wind
  rush, rain and banner chimes — and no music at all. Pilotwings-in-spirit
  with no melody reads as a missing track, not as calm.~~ **CLOSED
  by #12256** — the sky sings: `MUSIC.skyward` is an ORIGINAL F-major bed
  (I–vi–IV–V at step 0.26 s — a calm quarter-note arc over a root+fifth bass
  pedal, half the steps silent so the wind keeps the air). It belongs to the
  run like every bed here: started on play, dead under the pause, over and
  attract, and the music bus rides at 0.6 — ducked under engine/wind so it
  reads as score, not competition, with the crash and thunder-core cues
  ducking it further. Pinned in `skywardcheck` (grid, key, density,
  progression, wiring) with two mutants that die by name; the ride is proven
  live in `skywardplay`. See *Sky music* below.
- ~~**MOVED by #3332:** … What remains of the old bullet: no online~~ **CLOSED
  by #3429** — the room is live: `?net=host` / `?net=join&room=CODE`, up to
  4 pilots on one seeded sky, 180 s on the bell, score wins (tie on fewer
  crashes, then seat). See *Online (#3429)* below.

## Online (#3429)
- Shape: **every box simulates EVERY seat.** The world is seed-deterministic,
  so one seed = one island, one weather cell, one strip everywhere; each seat's
  instance consumes one pad stream — humans over the wire, open seats on
  `planner.decide` (pure, so CPU bytes never travel). `gs` is my seat's
  instance, so the whole solo HUD/audio/juice stack answers the race untouched.
- Wire (`net.js`, pure + pinned): 6 lockstep bits + analog `x,y` at 1/100
  (lockstep `normalizeWirePad` carries them — the #1705 `m`-field law extended);
  folded hash (all instance hashes + tick) every 30 ticks; podium rows host-
  broadcast (`pod`); evidence ring for desyncs (copyable block).
- Seats are ROSTER ORDER, never relay slot numbers — a slot is an address, and
  reconnects can leave gaps. Wire/mirrors/peers key by slot; instances by seat.
- Takeover, two laws: the relay's `onLeave` (ordered behind every pad the dead
  peer sent) hands the seat to the autopilot at the same stream position on
  every box; a member whose pads never arrive at all (a socket that completed
  its handshake on a dead tab) is caught by `STALL_CAP` tick-anchored silence
  and dropped the same way. Both resume without divergence because pads are
  absolute bytes and the planner is deterministic. `lockstep.dropPeer` is the
  surgical primitive (`setPeers` resets buffers and would stall survivors).
- Proof: `npm run skywardcheck` (+28 room pins incl. virtual rooms over
  in-memory pipes: 4-sky agreement, takeover, poisoned-box referee) and
  `npm run skywardroom` (two real Chromes over the deployed relay: roster,
  go, drive, fold convergence after silent-seat takeover, R-abort; plus the
  solo leg proving `?lite` alone opens no socket).
- Known gaps: ~~no spectate~~ **CLOSED by #3447 item 1** — `?net=watch&room=CODE`
  joins as a fifth member (`WATCH_CAP = SEATS + 1`): it announces itself with
  `spec`, gets no seat at kickoff (`pilotSlots`), sends no pads and referees
  nothing, and its camera rides the leader's instance — when that hull goes
  down the cam hops to whoever now tops the board (paint choice only; every
  seat steps from the same pads either way, so the watcher's sky stays
  identical to the room's). No mid-race spectate: a watcher joins in the
  waiting room and watches from the bell (mid-race entry would need Tidal's
  history-shard law — still a gap). Spectators can't pause and hold no seat
  across a takeover. No mid-race rejoin of a human seat once the
  autopilot took it (the pilot's next go is the next room). ~~no floating
  names~~ **CLOSED by #3447 item 3** — every remote hull carries a seat-named
  plate in its seat colour (scale ∝ range for one screen height, faded close
  aboard and past the haze, vanishing with its hull; paint-only, the fold
  never sees it — `__skywardTest.poseRemotes` drives it without a relay).

- **Flare quality (#3375 item 1)** — a strip touchdown is no longer judged at
  the instant the hull crosses the deck: the flare is a path law. The hull
  feeds a rolling sink history (last 50 ticks ≈ 0.83 s, reset on every flight
  start); at touchdown, planeTouch averages it and banks FLARE_CREDIT
  (+50) on top of the zone payout when the blend is well inside the catch
  band (mean ≥ −1.5 vs the −2.2 band floor). The catch band, crab law, zone
  table and rollout credit are unchanged — a straight-in plunger at the
  floor earns nothing, and omitted blend (pure instant caller) still scores
  plain. Cabinet banner gains a `· SMOOTH` nudge on a flared touchdown.
  Ground roll is no longer one of them: #3331 added the centreline rollout
  credit (see the tail).
- The cell drifts on a fixed seeded ellipse, not a steered weather sim (no
  cell-to-cell travel, no squall line); a long run learns the sweep the way
  rungs 1's lines were learned.
- Lightning is scenery — no strike hazard anywhere (by design, the school
  forgives; the downdraft is the punishment).
- Thermals are analytic columns, not sim'd convection.
- A straight-and-level keyboard line dunks at the core — that's the course,
  but a first THUNDERPASS attempt crashes more than the ring run does.

## Juice (#3138)
- **Blob shadow** — one soft ellipse pressed onto the exact surface under the
  hull (terrain or the live Gerstner swell, edge-sampled so it rides slopes),
  widening and fading with altitude. No shadow maps; renderer-only.
- **Ring near-miss** — crossing the active ring's plane 2–6 m wide of the hoop
  fires a juice-only `near` event (`_zPrev` crossing detector; never scored,
  never hashed, sequence law applies); the cabinet answers with an airy whip.
- **Thermal shimmer** — the sim exposes `g.lift` (glider only, zeroed for the
  other craft, kept out of `stateOf`); the cabinet sings a two-note shimmer
  whose tempo and pitch ride the lift, teaching the elevator audio-only.
- **Storm bed (#3272)** — the cell is no longer silent. `stormBed(s)` maps
  hull depth to a continuous filtered-noise rumble (gain and cutoff rise with
  depth — deep rain is loud AND bright); `stormCue(s, prev)` holds the edge
  laws with hysteresis: first contact warns with a distant low rumble (the
  free-flight telegraph), crossing into the core lands a deep thunder sting.
  Both laws are pure in `sim.js` so `skywardcheck` pins them; `g.stormS` now
  reports depth for ALL three craft (was plane-only). The bed rides a new
  loop-noise voice in `AudioController` (`startLoopNoise`/`setLoopNoise`/
  `stopLoopNoise`, loopVoice's sibling on the ambience bus). THUNDERPASS
  keeps its own audio script untouched.

## Engine bed (#3295)
- **Sustained motor** — the pilot has no throttle lever, so the engine reads
  what the hull is DOING: `engineBed(craft, speed, vy, thrusting, stormS)`
  maps the plane's airspeed + climb load to a continuous hum (a fast or
  climbing hull is a working engine — louder AND brighter; a deep-stall hull
  drops to a near-cutout floor and re-spools on recovery), the belt answers
  its fan directly (thrusting bites 36 Hz higher), and the glider is
  motorless — its silence is the rule the bed teaches. The law is pure in
  `sim.js` (like the storm bed) so `skywardcheck` pins it; the cabinet rides
  the existing `startLoopVoice` saw (a deterministic 13 Hz blade-pass flutter
  timed off `gs.t`) — `AudioController` grows not one line. (#3300 later
  richened this bed — see *Bed polish*.)
- **Rain owns the core** — deep storm ducks the engine ×(1−0.5·depth) instead
  of duelling thunder; `raw` (pre-duck gain) rides the cue law so flying
  through the cell can never fake an engine death. `engineCue(raw, prevRaw)`
  holds the #3272 hysteresis idiom: one spool when boarding (armed below
  0.006, fires ≥0.012), one cut only into true zero (glider on); belt fan
  toggles sit above the arming lines and stay chirp-free.
- **Presentation-only** — the laws read state and never write it: hash,
  `stateOf`, scoring are byte-identical with the bed on (pinned), so replays
  and the QA robot's views are untouched.

## Bed polish (#3300)
- **Rich motor** — the loop voice was ONE raw saw; the cabinet now drives a
  `startLoopEngine` sibling in `AudioController`: two saws detuned ±9 cents
  through a lowpass, so the beating between them thickens the cruise, and the
  filter OPENES with load (`engineBed` gained a pure `cut` field — plane
  600→2200 Hz with load, belt fan 780/1400, glider 0). The 13 Hz blade-pass
  flutter now bends PITCH too (±30 cents on the same deterministic sim clock,
  both saws shifting together) as well as gain. Nothing else's graph changed.
- **Load tell** — twin exhaust streaks off the plane's cowl (renderer-only,
  never hashed): additive flame-cones that stretch, brighten and heat-whiten
  with `fx.raw` (the pre-duck load — driving through rain still shows the
  engine WORKING while the bed ducks); flicker rides the sim clock, not a RNG.
- **Glider wind-rush** — pure law `windBed(craft, speed, stormS)` in
  `sim.js`: glider-only filtered-noise rising with airspeed (hushed below
  9 m/s, full rush at the 19 m/s top), storm-ducked ×(1−0.5·depth), capped
  at 0.03 gain — a whisper, never a fake motor. Rides a sibling `loopWind`
  voice so the wind and the rain bed can sound together. The glider's
  checkout banners it: NO ENGINE — WIND IS YOUR THROTTLE.
- **Crash sequencing** — the crash rumble no longer stacks on the motor
  dying: on a crash the cabinet cuts the engine bed on the tick (its sweep
  leads), delays the rumble 0.18 s, and zeroes the arming line so the
  respawn spools fresh. `__skywardTest.bedLive()` proves the cut live.
- **Phone widths** — two fixes from a 390×844 audit: the stage's inline
  `position:relative` overrode its `absolute inset-0` class and collapsed
  the canvas to its intrinsic ratio (prod looked right only because the
  first `setSize` baked a matching aspect); and every HUD readout moved
  into a `<style>` block — a media query can never beat inline styles — so
  below 480px speed/alt/score/chips live in the top corners and the hint
  floats mid-screen, clear of the pad band. `skywardplay` now audits the
  overlap matrix at 390px (pinned).

## Sky music (#12256)
- **The bed belongs to the run** — `MUSIC.skyward` in `AudioController` is an
  ORIGINAL composed bed (the header law: original work, never a transcription):
  F major, I–vi–IV–V (F–Dm–B♭–C), step 0.26 s — a slow eighth grid ≈ 115 BPM
  quarter — with a quarter-note lead that soars (bar one climbs A4–C5–F5) then
  settles phrase by phrase, and a root+fifth bass pedal a bar at a time. No
  perc: this is score under a flight, not a race. The loop's last note (D5)
  falls a fourth to the first (A4), so the repeat reads as a new phrase.
- **The wiring law** — the cabinet's music block sits ABOVE the frame loop's
  pause early-return: play-only, and the score dies with the pause instead of
  droning under the overlay (the loop beds below re-assert themselves the
  frame play resumes; `stopMusic` also halts the engine/wind loops, which the
  per-tick beds rebuild — the #3300 liveness law). `setMusicLevel(0.6)` keeps
  the bus under the motor per the README's fix direction, and the two moments
  a player should hear alone — the crash and the thunder core — `duckMusic`
  the bed so the rumble peaks over it. `playFanfare`'s law is untouched (it
  already stops the bed); unmount takes the song with it.
- **Proof** — `skywardcheck` pins the table in plain Node (grid length, F-major
  key, half-air density, the bar-one rise, the I–vi–IV–V pedal, no perc) and
  source-inspects the wiring (start/stop law, level, both duck cues, the
  above-the-early-return ordering, unmount cleanup); two mutants die by name
  (the off-key lead, the always-on bed). `skywardplay` proves the ride live
  (`bedLive().music` on the cruise); the pause-silence law is pinned by the
  source inspection + mutant, not by a driver key press — a pause-key press
  followed by an evaluate destroyed the page context twice in the harness
  environment (the suite's own early `?` pause survives the same run).

## Second strip (#3302)
- **Runway landings, zone-scored** — Pilotwings' landing test in our keys: the
  painted strip on the south beach (west→east, threshold at x −30, deck 2.6,
  full-weight corridor + k² shoulders → exact and dry on every seed). A soft,
  aligned touchdown INSIDE the strip scores by how far down it carries: SHORT
  150 / MIDDLE 300 / LONG 450 / FULL STRIP 700. Past ~17° of crab (0.30 rad)
  it's a scuff (+60); hard arrivals tumble as before; anything off the strip
  keeps the mat law untouched. The bullseye (1000) stays the precision prize —
  no pad-band point lies on the strip (pinned), and the autopilot still aims
  at the mat (honesty pin: 5 seeds, strip lands = 0).
- Pure laws `stripZone(w,x,z)` / `stripScore(w,x,z,heading,vy,speed)` live in
  `sim.js` beside the glider; `skywardcheck` pins literals (7 seeds deck+storm,
  4 zones, alignment boundary, tumble/pool/beside precedence) and runs 4 new
  mutants. `stateOf` gained `strip` (where the glider is on it) and `stripD`;
  hash inputs are unchanged — the strip never rewrites the replay spine.
- Cabinet: threshold piano keys, edge lines, centreline dashes, zone ticks,
  windsock + RUNWAY board (renderer); the spot-phase HUD names the range and
  then the law ("TOUCH DEEP, KEEP IT STRAIGHT"); a deep landing gets a gold
  dust + rising flourish and the banner calls the zone.
- Live drive (`skywardplay`): a wind-crabbed short-final — heading
  `acos(−wind.z/speed)` holds a straight ground track against the seed wind —
  banks FULL STRIP +700 with zero console errors. Lesson kept: ±2.2 m/s of
  seed wind drifts a hull off a 14 m strip over a long final; drive legs short.

## Wheels down (#3319)
- **The plane answers the runway** — Pilotwings' landing test in the plane's
  own keys. In FREE flight (mid-event the course owns the hull), a plane
  crossing the strip deck inside the crash window with `vy > −2.2`, `vy < 0.5`
  and `speed < 34.5` touches down instead of crashing: wheels-down, zone score
  by the same #3302 table (SHORT 150 → FULL STRIP 700), the same crab law
  scuffs it to 60. The speed ceiling sits deliberately below the pump's cruise
  equilibrium (38): a hull that hasn't scrubbed with the stick is too hot, so
  slow is something the pilot makes. Hot, steep, crabbed-too-hard or off-strip
  arrivals keep today's crash law byte-identical. *(#3331 later rewrote one
  corner of this: hot AND shallow AND straight is now a go-around bounce — see
  the tail below; steep, crabbed and off-strip arrivals are unchanged.)*
- **Rollout** — on the deck the hull rides it (deck+0.5), friction
  (`×0.99/tick`) owns the decel, heading is locked to the axis; storm buffet
  doesn't reach a wheeled hull (the bed still hears the rain). Stick back at
  ≥16 m/s is a **wheels-abort** — a touch-and-go, banked and all — with a
  1.5 s departure grace (climbing out low is not a crash; a cruise line can't
  thread it). Coast under 12 m/s and the ground crew collects her: forgiving
  respawn to the start, no crash counted, the banked score kept.
- **Badge, not licence** — the best plane touchdown banks to `g.land` and the
  ✈ WHEELS chip / over-card line. Licence math stays core-three (the STORM
  WINGS precedent): landings never touch `score`, `grad` or `done`; hash
  inputs unchanged. Autopilot honesty: the planner graduates all seeds without
  ever landing the plane on the strip (5-seed pin).
- Pure laws `planeTouch(w,x,z,heading,vy,speed)` live in `sim.js` beside the
  glider's; `skywardcheck` pins the zones, bands, scuff, precedence, rollout,
  crew, abort, honesty and replay determinism (+14 pins, 6 new mutants — 36/36).
  Cabinet: RUNWAY zone banner on touchdown, WHEELS UP / GROUND CREW banners,
  a rising flourish and deck dust on landing, ✈ chip, WHEELS badge on the
  completion card, and free-flight cockpit hints that teach slow-over-hot.

## Strip tail (#3310)
- **The airfield reads itself** — the zone prices 150/300/450/700 are painted
  flat on the north lane at each band centre (glyph tops down-strip, like real
  runway distance paint), and the first SPOT LANDING of a run banners the whole
  ladder once (`SHORT 150 · MIDDLE 300 · LONG 450 · FULL 700`). A first-timer
  learns what the strip pays before the banner ever has to.
- **Dusk-proof paint** — asphalt and markings carry emissive floors
  (`0x10151c` / `0x7b8187`), so edge lines, piano keys, ticks and numbers keep
  their contrast when the storm cell dims the sand.
- **A pad that tells the truth** — the B chip is a live verb: `DROP` on the
  drop course, `RECYCLE` inside the apron circle (the same 74 m the sim uses),
  and a bare `B` when the button is inert — the glider's final no longer
  promises a verb it won't answer.
- **Every craft gets named** — `gliderRunwayHint` joins the plane's (#3319) and
  the belt's (#3332) free-flight lessons: over the strip a recycled glider reads
  `READ THE NUMBERS, RELEASE EARLY · far end pays 700`; the generic CRUISE line
  is only away from the airfield.
- **The windsock flies** — pure law `sockPose(wind, gust, t)` in `sim.js`: the
  cone streams downwind, droops at slack wind (flat by 2.2 m/s) and flutters on
  the sim clock (no RNG — replays see the same snap); the passing cell's gusts
  reach it. `skywardcheck` pins direction, droop monotonicity, the flip-under-
  gust, flutter bounds, decal-centre/zone agreement, the painted literals vs
  the scoring table, and the dusk emissives (+11 pins, 3 new mutants — 51/51).
- **Attract honesty kept** — the taste call #3310 item 7 asked the builder to
  record: NO scripted strip landing in attract. The autopilot still aims the
  mat (a robot that lands where it says it lands); the strip teaches itself now
  with the painted ladder, the first-run banner, the named hints and the flying
  sock instead.
- All of it presentation-only: hash, `stateOf` and scoring byte-identical.

## Quiet landing (#3332)
- **The belt parks on the runway** — Pilotwings' landing test in the belt's
  own keys. The belt already forgave the ground (soft, slow contact settles
  anywhere, silently); now the strip PAYs it. In FREE flight (mid-event the
  drop course owns the hull), a belt crossing the strip deck inside the crash
  window with a sink under 2 m/s (`BELT_SINK`), across under 4 m/s
  (`BELT_SPEED`) and not climbing away (`BELT_RISE`) parks with the zone
  score — the #3302 table (SHORT 150 → FULL STRIP 700), the same crab law
  scuffs it to 60. The bands are the belt's own: unlike the plane it cruises
  slow, so the skill is the HOLD — pulse the throttle and put it in the
  deepest zone you can carry straight in.
- **Parked means parked** — on the deck the hull rides the swell, locked:
  wind and gusts don't drag it (the crew chocks it), the bed still hears the
  rain, and only the throttle lets her go (`liftoff`). The banked best
  answers the plane's ✈ WHEELS with ✺ HOVER (chips line, completion card);
  licence math stays core-three (the STORM WINGS/#3319 precedent): landings
  never touch `score`, `grad` or `done`; hash inputs unchanged.
- **Today's edges untouched** — `vy < −5.2` or crossing > 10 m/s still crashes
  byte-identically; a sink a shade too firm, and off-strip or mid-event
  arrivals, keep the silent settle. The catch fires ONCE per deck crossing
  (`_air`): a settled hull can't sneak a park a tick later, and leaving the
  deck (airborne, or climbing under throttle) re-arms it — touch-and-park is
  a rhythm, and a second arrival pays again (best kept). Autopilot honesty:
  the planner graduates all seeds without ever parking the belt on the strip
  (5-seed pin).
- Pure law `beltTouch(w,x,z,heading,vy,speed)` lives in `sim.js` beside the
  plane's; `skywardcheck` pins zones, bands, scuff, the once-per-crossing
  arming, park lock, liftoff-and-re-land, crash/settle precedence, honesty,
  determinism and the stateOf add (+16 pins, 7 new mutants — 43/43).
  `skywardplay` drives it live: a wind-true approach banners
  `RUNWAY LONG +450 — PARKED`, the throttle answers `OFF THE PAD — AIRBORNE`.
  Cabinet: hints teach quiet-over-firm, the ✺ chip appears only once earned
  (phone width), deck dust on parks (shared strip flourish), and a `padfinal`
  F1 cheat.

## Wheels-down tail (#3331)
- **Hot and shallow bounces — the go-around** — Pilotwings' strip says "go
  around" with a bounce, and now ours does too. Crossing the strip deck in
  free flight, straight (inside the crab law) and shallow (inside the plane's
  sink band) but at PLANE_SPEED or above, the hull is kicked back up
  (`vy ≥ 1.6`, nose lifts, the departure grace re-arms): banner
  `TOO HOT — GO AROUND`, no crash, nothing banked. The first mistake teaches
  the speed law instead of splatting. The window is narrow by design: below
  the ceiling the catch owns it (no overlap — `planeTouch < 34.5`,
  `planeGoAround ≥ 34.5` tile the axis), above `PLANE_HOT_MAX` (45 m/s) it
  isn't an approach and crashes, and steep/crabbed/off-strip arrivals keep
  #3319's crash untouched. Pure law `planeGoAround(w,x,z,heading,vy,speed)`.
- **The rollout can EARN — CLEAN ROLL** — the hull now watches its own
  rollout: metres rolled on the deck plus the widest offset from the axis.
  ≥ 12 m inside 2 m of the centreline dash pays `+100` onto the ✈ badge best
  (`land`), banner `CLEAN ROLL — CENTRELINE +100`, emitted after wheels/crew
  so the cabinet's last word is the reward. A crabbed touchdown can't fake
  it — the locked heading slides the hull off the dash mid-roll. Still
  badge-only: never `score`/`grad`/`done`, hash inputs unchanged.
- **The scuff tell** — short final warns before the deck decides. Pure law
  `scuffTell(w,x,z,heading,y)`: inside 18 m of the strip axis, from 25 m
  short of the threshold to the far end, below deck+14, tell = crab 0→1
  across the alignment band (dir signs the nose). Cabinet: a rising
  `⚠ SCUFF…` gauge under the banner, the approach hint swaps to
  `CRAB RISING — STRAIGHTEN`, and the ground RUNWAY board glows hot.
  `stateOf` gained `scuff` (approach) and `roll` (live rollout meter).
- **Grounded look (renderer-only)** — a rolling hull sits low on its gear
  with a nose-up trim, its blob shadow presses tight and dark, and dust
  streaks spit off the mains along the asphalt — chase-cam ground contact
  where it used to read as a hover.
- **Harness** — superseded the #3319 hot-crash pin (the law it pinned is
  gone; steep/crabbed/missile controls stay). +13 pins (bounce bands and
  tiling, tell corridor/window/sign, rollout credit clean vs drift vs abort,
  stateOf addenda) — 158/158; 4 new mutants — 52/52 die, and the grace
  mutant caught an inverted assertion in the first draft pin (a bounce that
  crashes *after* the go-around must still fail — the pin now demands
  `ci === -1`). `skywardplay` drives bounce, gauge, and ✈800 clean-roll live
  at 1280 and audits the new strings at 390×844.
- **Not done here (item 6)** — repeat FULL STRIP farming: the badge banks
  best-only, so laps can't inflate it beyond 800; the issue called
  do-nothing valid, and that's what this stage did.

## Flare quality (#3375)
- **The flare earns (item 1)** — Pilotwings judges the arrival on the path,
  not the instant. The hull feeds a rolling sink history (last 50 ticks,
  reset on every flight start: `placePlaneAtStart`, `placePassStart`,
  `placeRingStart` and the DEV teleport hook); at touchdown the call site
  averages it and passes the blend as `soft` to `planeTouch`, which banks
  `FLARE_CREDIT` (+50) on top of the zone payout when the blend clears
  `FLARE_BAND_MIN` (−1.5 vs the −2.2 catch floor). Omission (pure instant
  caller) scores plain; a straight-in plunger at the floor earns nothing;
  crabbed-in scuffs still pay the flat 60 and never the credit; the wheels
  badge can now carry the credit (e.g. FULL STRIP lands at 750, clean roll
  850). Badge-only: no licence spine change, hash inputs unchanged, replay
  byte-identical. Cabinet banner gains `· SMOOTH` on a flared touchdown.
- **Harness** — +4 pure pins (blend credit / straight-in-plunger-no-credit /
  omitted-soft-plain / crabbed-no-credit) and deliberate re-anchors:
  whole-hull `land` 700→750, clean-roll `land` 800→850, stateOf 700→750.
  `skywardplay` expects ✈350 (plane catch), ✈850 (clean roll), banner
  `RUNWAY MIDDLE +350`. Items 3 (gear anim), 4 (bounce escalation) and 5
  (phone eyeball) remain open on #3375 — this PR only closes item 1.

## Strip polish (#3370)
QA follow-up on the strip tail — all seven items closed, presentation-only
throughout (hash, `stateOf` and scoring byte-identical, autopilot honesty
pins untouched).
- **The sock has fabric (item 1)** — one rigid cone read as a swinging arrow.
  Pure law `sockChain(wind, t, gust)` hangs the tail in three hinged joints:
  droop accumulates toward the tip (0.45/0.675/0.9 at calm — the tip droops
  exactly where #3310's law put the whole sock), and each joint flutters on
  the SAME sim clock lagged `SOCK_DELAY` 0.09 s, so a gust snap travels DOWN
  the fabric instead of snapping the cone at once. The renderer nests three
  tapered sleeves on those joints (orange/white/orange — the white band keeps
  its own dusk emissive `0x595d61`). `sockPose` itself is untouched.
- **Both directions read their own numbers (item 2 — builder call: MIRROR)** —
  real strips paint each direction its own set, so the south lane now carries
  a FAINT (opacity 0.6) mirrored echo of the 150/300/450/700 ladder: tops
  toward −x, the same price standing at the same place (zones pay by
  position, not heading). A wheels-abort rolling east→west reads upright;
  the primary north-lane ladder keeps the loud 0.94.
- **Dusk, pixel-measured at last (item 3)** — the QA leg samples the canvas
  in two moods. Calm final: deck ≈ 53, sand ≈ 160, markings ≈ 225 (mark
  +172 / sand +107 over the asphalt). Deepest reachable dim — the hull
  parked under the cell (s≈0.3–0.4; the cell's closest approach to the strip
  itself is ~465 m, so the strip never sits IN the rain, only in its
  bearing): deck holds its emissive floor ~52 while the sand dims ~30 lum,
  markings still +150 over the deck. The #3310 floors are verified, not
  assumed.
- **The ladder banner marks the live zone (item 4)** — while the once-per-run
  ladder shows, pure law `ladderBanner`/`ladderMark` prefixes the zone the
  hull is crossing with a ▸ (off-strip or zone 0 → the untouched #3310 line).
  Painted decal, marker and scoring all read the same `stripZone`.
- **The attract vista sells the strip once per cycle (item 5)** — the orbit
  always passed the strip small and low; at the south apex the look now
  glides onto the airfield (look-target shift eased `cos³`), piano keys,
  RUNWAY board, flying sock and painted numbers fill the idle screen for a
  few seconds each loop. Camera path only — the attract autopilot still flies
  its mat-bound line (#3310 item 7 honesty).
- **Plumes are earned (item 6)** — pure law `dustFlow(speed)`: touchdown puffs
  scale with the arrival speed the land event now carries (`speed`, captured
  BEFORE the belt park zeroes the hull), and the renderer's rollout streaks
  only run above walking speed — a parked belt sits in clean air.
- **Landscape phones fit (item 7)** — a 844×390 audit found the hint under
  the pad (the #3300 width query never fires on a short screen). New
  `max-height: 480px` HUD rule: readouts to the top-left column, hint
  floating at y 154 — clear of the pad band (starts ~y 202), the banner and
  the chips.
- **Harness** — +19 pins (fabric joints/droop ladder/calm literals/ripple-by-
  clock/amplitude, ladder ▸ literals + decal agreement, dust bands + the
  park's speed-on-event, renderer source pins for joints/mirror/vista-glide),
  +9 mutants — skywardcheck 194/194, 60/60 die. skywardplay gained the dusk
  pixel legs, the landscape audit and the abort-direction shot.

## Sky polish (#13215)

Rung-7 art pass, presentation-only — sim, hash, `stateOf` and scoring untouched
(skywardcheck green, same pins as before):

- **Cumuli read as cumuli** — the old single radial-gradient `softSprite()`
  puff read as lens smudges in every sky frame: one soft blob, no structure.
  `cumulusSprite(variant)` now builds four deterministic canvases — a lumpy
  silhouette from overlapping lobes with solid cores, the flat-base cut, and
  source-atop shading inside the shape (white crown, blue-grey underside).
  `addCloud` picks a variant by position hash so neighbours never repeat.
  Sprite API, scale and tint unchanged; the sim never sees a sprite.
