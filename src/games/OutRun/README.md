# OUT RUN — engine notes

The 1986 Sega highway, rebuilt from the original's spec (issue #241): a red
convertible with its wind-in-the-hair couple, seen from behind, tearing a
**segment-projected pseudo-3D road** against the checkpoint clock. No assets —
every sprite, backdrop and tune is synthesized at runtime.

## Files
- `road.js` — the route + the projector. A flat strip of segments at increasing
  depth `z`, projected by `scale = CAM_DEPTH / z` (curves slide the road
  sideways, hills are a real per-segment world height so a crest hides the road
  beyond it). Also builds the **merge-back fork lattice** (depths 0–4, columns
  0..depth → ids 1–15, five depth-5 goals), the seeded roadside props, the
  traffic — each stage's opening pace drawn from `trafficBand(diff)`, the
  #13283 ramp — and the five per-depth `SCENES` palettes. Pure, seeded — the
  harness imports it unchanged.
- `sim.js` — the whole game as `step(state, input)`. No DOM, no `Math.random`
  (a seeded state LCG only), so a replay is exact. Gears (`LOW`/`HIGH` caps
  top speed), speed-scaled **centrifugal force**, the **checkpoint timer** (the
  only killer), traffic bogs (recycled cars keep their stage's pace band,
  #13283), the **roadside flip** crash (the couple tumbles), the fork choice,
  and the win at the depth-5 gantry. `CFG` switches exist so the harness can
  prove each rule load-bearing.
- `planner.js` — the autopilot. Holds a committed lane (never drives under
  traffic), counter-steers the curves, rides LOW off the line / HIGH on the
  straights, and takes the LEFT (easier) branch at every fork. Produces the
  input script that the attract demo replays **tick-for-tick** and the harness
  grades.
- `art.js` — synthesized sprites (the convertible + couple, traffic, palms,
  cacti, pines, windmills, mesas, signs, billboards, the GOAL gantry, the fork
  signpost gantry #13289) and the wide parallax `makeBackdrop(theme)` strip (sky gradient + sun + a distant
  ocean/mesa/mountain/skyline band) that scrolls sideways as you curve.
- `index.jsx` — the cabinet shell: projection renderer (grass/rumble/road/lane
  strips, painter-sorted props + cars, the fork median + signpost gantry, crest occlusion via
  `p2.y >= p1.y`), attract demo, radio pick, HUD, crash animation, `VirtualControls`,
  `?` pause, DebugKit.
- Radio tunes live in `src/utils/AudioController.js`: `cruise`, `sunset`,
  `breeze` — three ORIGINAL compositions in the arcade's sunlit beach-cruiser
  idiom. They are our own melodies, deliberately **not** the cabinet's tracks.

## Input
- ◀ ▶ / D-pad: steer (hold the line — the curves throw you outward)
- ▲ / Space / A: gas · ▼: brake
- B / Shift / G (the on-screen GEAR button): toggle LOW ⇄ HIGH
- `?` (or Esc / `): pause

## Verify
```bash
npm run lint:outrun                       # scoped ESLint gate
npm run outruncheck                     # 67 checks: boot, projection+crests,
                                        #   fork lattice, the rules, the #13283
                                        #   traffic ramp, a deathless 5-stage
                                        #   autopilot win, the slack rule
npm run outruncheck -- --mutate         # + 8 load-bearing mutants must all die
```
The whole game is proven in Node (no browser needed). The attract demo drives
the exact script `outruncheck` grades, so what you watch winning is what is
proven winning.

## Fidelity vs the original

Faithful: segment pseudo-3D (not Mode 7) with real hiding hills; checkpoint
clock that only loses; LOW/HIGH gears; centrifugal push; slower traffic whose
pace RAMPS with the route's difficulty (#13283); a roadside object that flips
the car; the fork at the end of every stage over a 15-stage / 5-goal
merge-back lattice; per-stage scenery; a three-station radio; the
white/green/red rev counter and the manual's dead-stop rev-launch
(#13350).

## Honest gaps (scout round 2 — #13222, 2027-01-01)

- **CLOSED (#13222, this branch): the engine voice.** The 1986 cabinet's
  signature — a sustained revving howl that climbs with speed and drops on the
  overrun — now rides AudioController's rich loop engine (#3300: two detuned
  saws behind a load-opened lowpass, the bed Skyward and EraHop use). The law
  is pure in `engineVoice.js` (one band per gear: LOW a tight high-revving
  howl, HIGH a deep long-legged pull; the in-gear speed ratio is the one axis;
  coast ≈ 0.62 / brake ≈ 0.42 drop the note; offroad bogs it; a combustion
  churn wobble keeps it off a pure tone) so `outruncheck` pins the whole
  contract in Node — no browser, and no non-finite value can reach an
  AudioParam. The voice is play-only and dies on pause, on the over, and on
  unmount.
- ~~Traffic is a fixed pace per stage, not drafting or rubber-banding.~~
  **CLOSED (#13283): the pace now RAMPS with the route.** The cabinet never
  rubber-banded and has no drafting — fidelity beats provability — but the
  arcade's difficulty ladder does run faster traffic the deeper and further
  right you go, and this build ramped everything by `diff` EXCEPT traffic
  pace (one global 0.30–0.56 band, and the recycle re-roll flattened even a
  stage's own character mid-run). `road.js` now exports the law —
  `TRAFFIC` + `trafficBand(diff)`: lo climbs 0.30 → 0.46 with `diff`, so the
  opening seaside fields lazy 92–171 km/h traffic and the capital coast
  fields 141–220 km/h the player must gear and lane-manage (LOW's 132 km/h
  ceiling no longer passes anything on the deep routes — the gear decision
  bites). `sim.js` re-rolls recycled cars inside the STAGE's band, so a
  stage's traffic survives the whole stage. `outruncheck` pins it: the band
  law, all 15 stages' opening cars inside their bands, the deep-vs-shallow
  km/h gap, and a dozen forced recycles that go red on a flattened ramp
  (manual break: `[0.317-0.545]` draws in `[0.462-0.722]` → FAIL); the
  deathless win and the slack rules still hold under the new traffic.
- **CLOSED (#13222, #13289, #13319): engine-brake feel, crash-voice
  variety and the tyre-squeal.** Engine-brake / overrun feel exists (the
  note drops on lift-off and on the brake), and past the two gears a rev
  limiter stutters the howl against the ceiling (#13289,
  `ENGINE_RULES.limiter*`). Crash voices have variety — what-you-hit
  colours them (wood knocks / stone thuds / metal clangs) and the crash
  counter picks the variant, so no crash repeats (#13289, `crashSfx.js`,
  pinned by outruncheck). The last open clause of this bullet — the
  tyre-squeal — closed in #13319, the next bullet.
- **CLOSED (#13319): the tyres now squeal under hard cornering.** The
  cabinet screeched its rubber at the edge of grip, and the corner was
  silent. `squealVoice.js` is a pure law — load × grip: nothing at rest or
  under the load speed, nothing straight, nothing off the tarmac (grass
  bogs, it does not screech — the offroad voice is the engine's job),
  nothing mid-spin (the crash voice owns that moment); past the load speed
  it rises with |steer| × road speed and a stick-slip wobble keeps it off a
  pure tone. It rides its own bandpass noise bed in AudioController
  (`startLoopSqueal` / `setLoopSqueal` / `stopLoopSqueal`, the loop-noise
  #3272 / wind #3300 siblings on their own slot), so the screech never
  yields the engine's voice. Play-only wiring that dies on pause, over and
  unmount; outruncheck pins the law and both mutants go red.
- **CLOSED (#13289): the fork now carries the cabinet's literal signpost
  gantry.** A render-only `seg.gantry` flag stands on the fork nose (the first
  segment of the fork zone, where the median's zero-width point opens and the
  road is still one) on every depth<4 stage; the renderer draws the LEFT/RIGHT
  arrow panels over the split from mid-distance through pass-under. The sim
  never reads the flag — the fork law, the planner's LEFT-take and the
  determinism hash are untouched, and outruncheck proves all of it (including
  a mutant that strips the flag). Depth-4 stages keep the goal gantry.
- **CLOSED (#13341): the score pays like the cabinet — traffic is income,
  and the shortcut costs points.** The manual's score table pays a fixed
  20,000 per car overtaken (any vehicle type) and nothing at all while a
  wheel is off the tarmac; this build paid neither. `sim.js` now exports
  the law — `OVERTAKE_BONUS = 200`: the arcade's 20,000 rescaled to this
  build's face (20,000 / the 28,800-per-second top-speed tick ≈ 0.7 s of
  wide-open driving ≈ 200 at this build's ~300/s tick). A car cleanly
  passed — you cross it from ahead, it is not the one you hit — pays once
  (the -60 margin keeps the nose window out); the sim's own recycle resets
  the payable flag, so a respawned car pays again on its next approach.
  Off the tarmac the per-tick score adds 0 — the grass drag and the prop
  flips are untouched; the boundary is the tarmac's edge (|x| > 1, "either
  wheel"). The checkpoint extend — this game's only bonus time — was
  already route-shaped (`timeBonus` tightens with `diff = col + depth ×
  0.35`) and toasted; the nuance this bullet owed was the score's legs.
  `outruncheck` pins all of it: the exact-amount pass tick (income
  recomputed from the post-tick state), the scale pin (a silent rescale
  goes red), hit-pays-nothing, recycle-re-pays, off-road zero + edge
  boundary — fail-proven by hand (zero stripped → red; pay line cut →
  red). The rev-launch boost the research turned up shipped the next round
  (#13350, next bullet).
- **CLOSED (#13350): the cabinet's tachometer and its dead-stop rev-launch.**
  The manual's HUD is "a set of blocks which will rise and fall according to
  your speed generated engine pressure" in white, green and red — the green
  band is the ~160 km/h shift cue ("three green bars") — and its start-line
  law pays a launch boost to the run that keeps the revs near green until the
  car moves. `sim.js` now exports `TACH` and carries `rpm` / `revHold` /
  `launch`: from rest the pedal winds the ENGINE (the clutch holds the car)
  until the revs pass the band top (`breakaway` 0.67); green time banked at
  rest (≥ 0.25 s inside [0.45, 0.65] — which brackets 119–186 km/h on the
  HIGH face, straddling the cabinet's ~160 cue) pays a 0.75 s ×1.5 launch
  window, while a flat-floor launch —
  which sweeps the band in ~0.13 s — pays nothing. Rolling, the tach is
  absolute (`0.1 + 0.9 · speed/HIGH_TOP`), so the km/h cue holds and the
  blocks ride to redline at the face plate's top. The renderer draws the
  blocks under SCORE on the left (the right corner is the WATCH pill's
  perch), green pulsing while the charge is live at rest, and the launch
  toasts REV LAUNCH! with a sweep. `outruncheck` pins the whole law —
  clutch-at-rest, no-boost-flat-floor, boost-when-hovered, the hovered car
  outrunning the floored one off the line, the cue bracket, redline, and
  `CFG.revLaunch` as the kill-switch — plus a mutant that mutes the rule.
- **CLOSED (#5968): "no hair-flap frames" was stale.** art.js ships the
  suspension/hair-flap cycle — the body rides a pixel of bounce against the
  planted wheels and the passenger's hair streams harder per frame. The couple
  stays one sprite body, as in the cabinet.
- **CLOSED (#11610): the touch road ends at the RADIO screen.** Built in
  round 1 (#11605): the pad mounts on the RADIO and count screens too, the A
  chip drives, and the watch key is honoured on both boot screens. Re-verified
  on-device this round: tap attract -> RADIO, tap the A chip -> count -> play.
- **CLOSED (#13222): the run's toasts overwrite each other on one tick.**
  Built: say() now queues (2 s each, cap 3, consecutive duplicates dropped)
  and the checkpoint tick's stage name, CHECKPOINT +Ns and LEFT/RIGHT route
  call drain in order instead of collapsing into the stage name alone; the
  head draws in the empty sky band below the SCORE row, not across the car's
  roof (the bullet's second half); goPlay clears the queue so a stale
  WRECKED! cannot bleed into the next run.
- **CLOSED (#13222): in landscape the board ignores the shell's height.**
  Width-driven, the stage drew 844x475 inside a 390px landscape shell — 55 px
  clipped off the top, so the TIME row (the only killer in this game) sat
  wholly off-screen, and 30 px under the pad at the bottom. Built: the house
  --shell-h cap (TidyBot / GravelYard #12007 family); measured after: 636x358
  at y=4, no clip, portrait and desktop unchanged.
- **CLOSED (#13222): the phone A-chip read FIRE with a flame glyph.** The chip
  dispatches Space — the throttle — but fire lives nowhere in this game
  (faceLayout defaults the A label to FIRE; the #11970/#11974 aLabel family).
  Built: the registry pad declares `aLabel: 'GAS'`.

Scout notes (SCOUT OUT RUN round 1, #11605, slot b, 2026-12-26): played as a
player on two live legs. Desktop (1280x720, real keys): attract dwell over the
living demo, the radio pick, 3-2-1-GO, then a ~100 s manual run at the wheel
with a naive line-holder — checkpoints banked at depths 1-3, forks taken both
ways, seven traffic crashes, TIME UP end card at stage 4/5 with 7 crashes and
5.0 km carried away. Phone (390x844, trusted CDP touch): tap attract -> RADIO,
then five taps across the screen (canvas centre, road, both bottom corners,
pad row) and the station pick never moved; the on-screen hint offers only
keys ("◀ ▶ CHOOSE · SPACE / ⏎ TO DRIVE"); zero pageerrors on every leg.
The audit's find is the two bullets above — the touch path ends at the RADIO
screen, and the checkpoint/fork/stage toasts overwrite each other on the tick
they fire (only the stage name is ever legible, and it lands on the car).
**Built this round:** the touch path — the pad now mounts on the RADIO and
count screens too (d-pad/stick picks the station, the A chip drives), and the
watch key is honoured on both boot screens: Y on the title starts a watched
run outright, Y on the radio starts one watched, and the title's ▶ WATCH pill
(Space -> radio, Y -> drive) finally seats the watcher instead of stalling.
Found: 2.
