# TEMPEST (Atari, 1981) — engine notes

## Look page (ART.md Rule 1, written 2026-12-15, QA #7882)

- **Remember:** a receding neon tunnel — you ride the bright rim while color bands
  march down the tube toward you and burn out at the far ring.
- **Technique:** vector lines at screen resolution, glow-stroked; no pixels, no
  sprite fills — only phosphor fog washes inside the mouth.
- **Palette and light:** black void + a seeded starfield outside the mouth. The
  colorizer is the light source: one hue rotates and spreads 165° along depth, so
  rainbow bands march rim-ward; enemy hues stay fixed for readability.
- **The one thing that gets real care:** the colorizer cycle — the depth-spread hue
  march plus the rim pulse that makes the whole tube breathe.
- **Must not look like:** QBert (flat tiled plane, solid fills, no depth light) and
  Galaga (sprite invaders on flat black). Ours is a receding 3D vector tunnel whose
  light comes from the cycling colorizer, not from tile fills or sprite sheets.
- **Ours:** original glyphs (hinged flipper, diamond pulser, orbit spinner) and a
  twin-dart CLS. The named classic is the feel bar, never a model sheet.

The vector tube shooter: ride the glowing rim of a polygonal tube, fire down the
faces, and stop everything before it reaches you. Original by Dave Theurer.

## Files

- `rng.js` — one seeded generator (mulberry32); the sim path never calls `Math.random`.
- `sim.js` — the whole game as `step(state, input, dt)` (60 Hz), resolution-free.
  World model: perimeter coordinate `A ∈ [0, faces)` (absolute position walking the
  near ring in face units) × depth `t ∈ [0,1]` (0 far end, 1 the rim you stand on).
  The face is the lane: a bullet kills the first enemy riding its face. Firing while
  straddling a boundary snaps to the edge line — the **super bullet** — which pierces
  and rakes both faces flanking that edge, chain-killing. Enemies: **flippers**
  hinge across face boundaries while climbing; **pulsers** launch from the far ring
  and curve toward you (angular convergence scaled with ring size); **spinners**
  spiral the deep then lock a lane and dive at 2.4× climb. The **rim rule**: any
  arrival at t=1 kills, at ANY longitude (the cabinet rule). 4 ships, +1 every
  10,000; wave-clear bonus 1000×level; four waves cycle 16·16·32·96 faces
  (the 96 ring keeps its wave sparse — travel is the tax there). The player wraps
  at a constant angular rate (¾ rev/s), so the 96-ring whips past exactly like the
  cabinet's. The **SuperZapper** (#13386): `CFG.zapUses` charges a wave — the
  first wipe kills every enemy on the field and banks nothing, the second takes
  one seeded enemy and banks its value; the bank refills on every wave reset and
  death restart, and a zap on an empty field is a misfire. `CFG` holds every
  load-bearing constant for the harness.
- `planner.js` — the autopilot / attract pilot. Schedules by **slack** (time until
  an arrival beats time-to-kill), commits to a target until it dies, seizes the
  newest imminent arrival, leads flippers and orbiting spinners by bullet flight
  time, cross-fires anything already down the current lane, and takes edge clusters
  with the super bullet. `decide` is exported so the harness audits the pilot's
  honesty directly.
- `art.js` — vector style drawn in code: seeded starfield (outside the tube mouth
  and in the deep center), glow-stroked tube (radial edges, far ring, ridge
  chevrons on diamond levels, pulsing near rim), red hinge-flippers, purple
  pulsing diamonds, green/red spinner circles, and the classic twin-dart ship
  cycling hue every frame — exactly like the cabinet.
- `index.jsx` — cabinet shell: attract replays the autopilot's proven four-wave
  campaign tick-for-tick; SCORE/WAVE HUD + ship icons + hi-score board; particles,
  shake, flash on arrivals; `?` pauses; VirtualControls (D-pad + A fire);
  DEV hook `__tempestTest` and DebugKit (PROGNOSIS re-runs the pilot and reports
  whether the campaign is still winnable deathless).

## Controls

◀ ▶ (or A/D, or the D-pad) slide the rim — it wraps all the way around.
SPACE / Z / A fires down the face you stand on; stand on an edge line for the
super bullet. X / the ZAP face fires the SuperZapper — two charges a wave:
the first wipes the field for no points, the second takes one enemy.
`?` pauses. Tap the screen starts and restarts.

## Verify

```bash
npm run lint:tempest               # eslint gate for this game + shared code
npm run tempestcheck             # 55 Node checks: determinism, ring geometry
                                 # (continuity, wrap, 16·16·32·96 table), the rim
                                 # rule at both longitudes, lane kills, super-bullet
                                 # rake + chain, flipper hinge, pulser homing,
                                 # spinner dive, spawn budget, wave advance + bonus,
                                 # bonus life, death reset, terminal over/win,
                                 # 4-seed deathless wins + slack rule, 10 ART
                                 # gates (#298: depth variants per type, hinge on
                                 # the edge line, trail length/width, center glow,
                                 # hue override, zap decay) via a stub ctx, and 7
                                 # entrance-is-heard pins (#7003: one spawn
                                 # announcement per enemy + the renderer source
                                 # arm that answers it)
npm run tempestcheck -- --mutate  # + 4 mutants (rim kill off, lane kill off,
                                 # super pierce off, scoring off) — all must die
npm run tempestplay            # advisory browser drive (needs npm run dev):
                               # start/fire/slide both ways, idle arrivals kill,
                               # restart, HUD mirrors sim, zero page errors
```

Slack rule: a uniform handicap of **2 units** (fire cooldown +0.40, bullet speed
−0.44, spawn gap −0.18, climb +0.030) still wins the whole campaign **deathless
on four seeds**; at **3 units it loses** — the gun/tube economy is load-bearing.
Single knobs (cooldown alone, player speed alone) do NOT bite: the pilot wins by
throughput scheduling, so the harness handicaps the whole economy at once.

## Fidelity notes and honest gaps

- The original's exact enemy score table is my best recall (flipper 200, pulser
  50+50 per pulse stage, spinner 150); flagged as approximate.
- Saucers, the timed fuse bomb, and Tempest Plus' claws/tanks are out of scope;
  the warp-select between waves is simplified to auto-advance with a bonus.
- The level table (16 open, 16 diamond, 32, 96) follows the early original
  cycle; enemy mixes and wave sizes are tuned for the proof, with the 96-ring
  restricted to pulsers because spinner dives across a 96-face ring are physically
  uninteceptable at any sane ship speed (the cabinet's 96-face level leaned on
  converging pulsers for the same reason).
- Pulser "straight-line" flight is modeled as angular convergence toward you —
  a chord across the tube mouth reads as a diagonal on the flat screen.
- Rotation/zoom scope of the arcade monitor is not emulated; the camera locks the
  ship at screen-bottom and the tube counter-rotates, which is the original's
  actual trick.
- The proof campaign ends at four waves (one full geometry cycle) for a terminal,
  harness-provable state; the sim is endless-shaped — raise `TARGET_WAVES` and it
  loops the level table with growing speed.
- Multiplayer: none — two-player mode existed on the cabinet as alternating
  turns; single craft keeps the phone build honest.
- The rim law is ours, not the cabinet's (#13386 scout round 2): this sim kills
  on ANY arrival at t=1 at ANY longitude (the pinned "cabinet rule"), but the
  1981 cabinet's rim enemies HUNT — the flipper flips onto the blaster, the
  pulsar electrifies the rails you share, the tanker shoots you — and a rim
  enemy is a dodgeable, killable threat, not an automatic death from across
  the ring (TM-190 manual enemy table; arcade-history). Rebuilding the hunt is
  a rim-chase state machine + rim art + new pins: multi-session, left open.
- The roster is three of the cabinet's seven species (#13386 scout round 2):
  no Tanker (rides up carrying flippers/fuseballs/pulsars and spills them when
  shot or at the rim), no Spiker/Spike (builds the lane blockers that also
  block the warp), no Fuseball (hops rails seeking you); and no enemy fires
  back — the cabinet's Tanker/Pulsar shots kill you. Pulsars also never
  electrify their rails here (they only home). Roster rebuild is multi-session.

## #298 polish pass (QA, 2026-10-20)

- Depth-progressive enemy art: each type swaps 3 line variants by depth band
  (near/mid/deep) — flipper hinge→fold→midrib, pulser diamond→+inner ring→+spokes,
  spinner dot→circle+core→+orbit-dot ring. The cabinet kept deep shapes legible
  this way. `art.js` bands on `posAt().s`.
- Flipper hinge axis runs along the shared radial edge line; the flap folds
  across it face-to-face (apex position = `1 - cos(frac·π)` along the face).
- Super bullet flashes the full edge polyline for ~12 ticks on launch (`super`
  event → `drawZaps`, decaying alpha + width), plus a double-wide trail head.
- Bullet trails now span 0.1 depth (super 0.18) with a fading 3-point tail.
- Arrival alarm: while any enemy has `t > 0.8` a rising tone loops (pitch with
  t, every 5 ticks) and the rim segment under the imminent arrival glows hot red.
- Wave clear cross-fades the tube palette over 1s (`drawTube` hue/alpha opts).
- Colorizer cycle (#6256): the tube hue rotates 0.6°/tick and spreads 165°
  along depth — rainbow bands march toward the rim like the 1981 colorizer.
  The hex-override path (cross-fade, `tempestcheck`'s contract) stays static;
  enemy/bullet hues are untouched for readability.
- Far-ring center breathes: radial gradient pulsing with the rim phase.
- Ship hue rate is tied to wave/score (12°/frame at wave 1, −1 per wave and per
  8k score, floor 4) instead of a flat 6.

## #7003 — the entrance is heard (forge, 2026-12-13)

The sim has always announced every materialization (`spawn` event, `sim.js`),
but `handleEvents()` had no consumer — enemies popped into the tube in silence
while fire/kill/death/wave-clear all sounded. Now every entrance gets a faint
descending **triangle** blip: pulse 1320→880 Hz, flip 990→660, spin 760→480
(spin rings 0.08 s — the heaviest telegraph on the biggest threat), vol 0.035
(quieter than fire's 0.045: a warning, not feedback), **panned to the entrance
longitude** via `posAt(gs, e.A, 0.12).x`, so you hear where the tube is about
to give something up. Render-only — no sim change, seeded replays bit-exact.
No waveClear suppression is needed: the sim's law makes the two mutually
exclusive (a spawn needs `spawned < waveSize`; a clear needs `spawned >=
waveSize` AND zero enemies alive). The dead `passed` emit stays: it is dead
only while `rimKill: true`, and deleting it would change the `rimKill: false`
semantics the mutant suite exercises. `tempestcheck` pins both sides of the
contract (2 behavioral + 5 source), red-proven pre-fix and by in-place break.

## #9987 — art & fidelity pass (QA, 2026-12-22)

Rung 7 critique found one gap worth a PR: the enemy glyphs drew at 6–14 px
while a near-rim face is ~146 px wide, so the tube read nearly empty at a
glance against the look page's "glyphs burn as bright as the lines they
ride". Fixed in `drawEnemies` only: glyph sizes ride the segment (pulsar
diamond 9+4.5·stage, spinner orbit 14 px, flipper hinge window ±0.065 and
0.62-face apex), rim-weight strokes 3 px with a 16 px glow and a 1.4 px
white-hot core. Hues, glyph shapes and the colorizer are untouched, and
hits still live in (A, t) units — the sim is unchanged. Sameness test
(`contactsheet tempest,qbert,galaga`) passes: ours is the only receding
vector tunnel of the three. Next gaps, untouched: dim spoke/depth rings and
near-invisible bullets.

## #9987 round 2 — the web lights up (QA, 2026-12-22)

Fresh rung-7 pass (play / fire / diamond-wave screenshots + a five-game
sameness sheet): sameness still passes, and the bullets gap re-ranks down —
the centre-lane tracer reads white-hot with glow nodes at the hoop crossings.
Gap #1 stood: at full res the mid spoke band and the t=0.34 hoop sat a stop
under the rim, so the tube read as bright rings floating in a dark mouth
instead of one lit receding tunnel. Art-only fix in `drawTube`: mid/near
spoke alphas 0.68/0.88 → 0.82/1 with 1.6/2.2 px strokes and 5.5/9 px glow,
hoop alphas 0.5/0.68 → 0.66/0.84 with 1.3/1.45 px strokes and 7 px glow.
The far stop stays 0.18 (≤0.2, the tempestcheck #3617 gate — 63/63 green) so
the depth fade still carries the perspective. Sim untouched; hits still live
in (A, t) units.

## #9987 round 3 — the ridge lights up (QA, 2026-12-22)

Fresh rung-7 pass (play / fire / diamond-wave screenshots + sameness sheet vs
qbert & galaga): sameness still passes, and the diamond wave showed the last
unlit stroke in the tube — the ridge chevrons drew as a 1 px flat 65% line
next to the now-glowing spokes and hoops, reading as a scratch on glass while
the ridge is the diamond cabinet's signature geometry. Art-only fix in
`drawTube`: the chevron pass now speaks the hoops' stroke language — a 4.5 px
halo at 0.2 alpha under a 1.6 px 0.85-alpha core, 7 px glow, sampled at 7
points so the bulge curves instead of kinking. Hue rides the colorizer
(`col(0.5)`) as before, geometry and the bulge amplitude are untouched, and
the #3617 gates only exercise `ridge: 0` tubes (63/63 green). Sim untouched;
hits still live in (A, t) units.

## #9987 round 4 — the ship lights up (QA, 2026-12-22)

Fresh rung-7 pass (attract / play / fire / diamond / 96-ring screenshots +
sameness sheet vs qbert & galaga): sameness still passes, the starfield and
the 96-ring read cabinet-faith, and the colorizer march the look page calls
"the one thing that gets real care" reads in every shot. The last unlit
stroke was the player's own craft: the twin-dart CLS drew as a 2 px line at
blur 8 with no halo — fainter than the rim it rides and thinner than every
enemy, spoke, hoop and chevron, each of which got a halo pass + rim glow +
white-hot core in rounds 1–3, while the cabinet's colorizer made the ship the
brightest thing on the rim. Art-only fix in `drawPlayer`: the hull now speaks
the same stroke language — a 5 px 0.35-alpha halo at 14 px glow under a 2.4 px
core, a 1 px white-hot re-stroke, and a white-hot center in the cockpit dot.
Hull geometry, the hue cycle and the twin engine glows are untouched, and the
ship carries no sim state — hits still live in (A, t) units. Gates: tempestcheck
63/63, three scoped lints, build.

## #11494 — round 5 — the mouth floods (QA, 2026-12-26)

Fresh rung-7 pass (attract / play screenshots + `contactsheet tempest,qbert,
galaga`): sameness passes, but the mouth still read as bright rings floating in
a black void at play exposure — the #7882 complaint one stop under. The fog
wash was a single hue `col(0.5)` ramping to 16%, so the colorizer lit only the
line strokes, not the volume between them, while the look page's colorizer is
"the one thing that gets real care". Art-only fix in `drawTube`: the wash is
now a radial gradient from RF to RN whose stops sample the marching hue per
depth band (`colA(t, …)` at t = 0/0.3/0.55/0.8/1) and ramp 0→21% rim-ward, so
the mouth carries the colorizer's bands as lit volume — violet at the rim,
teal mid-tube — while staying in phosphor-wash territory (volume, never fill).
The hex-override path keeps its static hue; strokes, glyphs, ship and sim are
untouched; hits still live in (A, t) units. Next gaps, untouched: the far-ring
burn-out core, deep-band flipper legibility, faint bullet tracers.

## #11512 — scout round 1 (forge, 2026-12-26)

Rung-6 rotation scout (warden's picker, slot a): played as a player — attract
over the live demo, a manual desktop run on real keys (wave 1 cleared by
flailing; the opening wave is gentle, as on the cabinet), a full WATCH campaign
to ALL WAVES CLEARED (14550, 5 ships, 10 super kills), an honest death (ships
sat and let the tube come: SHIPS 4→3, wave restarted), the pause freeze, and
phone 390×844 touch-only (tap-to-start; FIRE + PAD·STICK chip; the stick is
ghosted until first touch, and #290's keyboard-hide explains the pad-less
keyboard run). Zero pageerrors in every run.

Found 4 player-visible; three BUILT this session:

- **The result screen could sit with no visible way back.** "PRESS ANY KEY"
  blinked on `gs.tick`, and the sim stops ticking the run ends — a run frozen on
  the off phase showed a dead screen (the scout's own win shot had no prompt;
  the first read was "the game hung"). The blink now rides the wall clock, so
  the invitation is on screen half the time forever, on every display.
- **The attract title ghosted the demo run into the DOM HUD strip.** SCORE /
  WAVE / SHIPS ticked behind the copy before anything was pressed — #4767 had
  silenced the canvas HUD over the demo but the strip kept leaking. The strip
  now belongs to a live run only.
- **On phone the canvas-drawn readouts were ~4–5 px.** A 1024-wide canvas shown
  at 390 px shrinks an 11–12 px face to noise, so WAVE/FACES, the toasts and the
  result card carried nothing. `uiScale` draws canvas text ~1.9× below 700 px of
  canvas width; a desktop stage (≈900 px) is untouched. Render-only: no sim
  state, hits still live in (A, t) units.

Logged, not built: on portrait phone the 4:3 stage is a ~295 px band with the
pad in the lower dead zone — the repo-wide landscape-aspect pattern (same call
as ArenaArchery #10928); the band is shell-level, not this game's.

Ruled out by play, not filed: death flow and wave restart, pause freeze, lives
pips vs DOM SHIPS (they agree), WATCH takeover, the campaign's terminal state,
pad-on-touch, and the colorizer march / far-ring core at every depth band.

## #13386 — scout round 2 (forge, 2027-01-02)

Rung-6 rotation scout (warden's picker, slot e): played as a player — desktop
1280x720 cold attract (demo alive, no HUD-strip ghosting), an organic real-keys
run that cleared wave 1 by flailing and reached wave 3 mid-sweep, a rim-rule
death observed at the OPPOSITE longitude (the pinned law, re-confirmed),
state-nudged shots of the 32- and 96-face waves (the 96-ring whips at 72
faces/s), the pause card, an honest game over, and phone 390x844 + 844x390 on
trusted CDP touch (tap-to-start on the canvas band, stick both ways, FIRE tap,
a real death, landscape stick). Zero pageerrors on every leg.

Found 3 player-visible; one BUILT this session:

- **The SuperZapper was missing** — the cabinet's panic weapon: two charges a
  level, the first wiping every enemy on the field for no points, the second
  taking one; recharged per level. Our build had no panic button at all: a
  full tube was a death sentence with no out. BUILT: the `CFG.zapUses` bank in
  the sim (edge-triggered so a held button cannot drain it, seeded single
  pick, misfire on an empty field, recharge on wave reset and death restart),
  KeyX on the keyboard and the ZAP face on the phone pad, HUD bank pips under
  FACES, flash + shake + rising saw + toast on the fire. Proof: tempestcheck
  78/78 (+15 pins, fail-proven by letting the wipe bank points), contractcheck
  1193/1193, browser-proven on both legs (desktop wipe + single kill +
  misfire; phone ZAP-face wipe).
- **The rim law kills at any longitude** — logged open in the honest-gaps list
  above (multi-session rebuild, sources named there).
- **The roster is three of seven species, nothing fires back** — logged open in
  the honest-gaps list above (multi-session rebuild, sources named there).

Ruled out by play, not filed: tap-to-start and the stick/FIRE pad on phone
(both land at the live rects), pause (the card pages and resumes), the
game-over card and its wall-clock blink, the attract HUD strip (round 1's fix
holds), the 96-ring traverse speed (the cabinet's constant wrap rate), and the
colorizer march at every depth band.
