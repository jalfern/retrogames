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
  traffic, and the five per-depth `SCENES` palettes. Pure, seeded — the harness
  imports it unchanged.
- `sim.js` — the whole game as `step(state, input)`. No DOM, no `Math.random`
  (a seeded state LCG only), so a replay is exact. Gears (`LOW`/`HIGH` caps
  top speed), speed-scaled **centrifugal force**, the **checkpoint timer** (the
  only killer), traffic bogs, the **roadside flip** crash (the couple tumbles),
  the fork choice, and the win at the depth-5 gantry. `CFG` switches exist so
  the harness can prove each rule load-bearing.
- `planner.js` — the autopilot. Holds a committed lane (never drives under
  traffic), counter-steers the curves, rides LOW off the line / HIGH on the
  straights, and takes the LEFT (easier) branch at every fork. Produces the
  input script that the attract demo replays **tick-for-tick** and the harness
  grades.
- `art.js` — synthesized sprites (the convertible + couple, traffic, palms,
  cacti, pines, windmills, mesas, signs, billboards, the GOAL gantry) and the
  wide parallax `makeBackdrop(theme)` strip (sky gradient + sun + a distant
  ocean/mesa/mountain/skyline band) that scrolls sideways as you curve.
- `index.jsx` — the cabinet shell: projection renderer (grass/rumble/road/lane
  strips, painter-sorted props + cars, the fork median, crest occlusion via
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
npm run outruncheck                     # 30 checks: boot, projection+crests,
                                        #   fork lattice, the rules, a deathless
                                        #   5-stage autopilot win, the slack rule
npm run outruncheck -- --mutate         # + 4 load-bearing mutants must all die
```
The whole game is proven in Node (no browser needed). The attract demo drives
the exact script `outruncheck` grades, so what you watch winning is what is
proven winning.

## Fidelity vs the original — and honest gaps
Faithful: segment pseudo-3D (not Mode 7) with real hiding hills; checkpoint
clock that only loses; LOW/HIGH gears; centrifugal push; slower traffic; a
roadside object that flips the car; the fork at the end of every stage over a
15-stage / 5-goal merge-back lattice; per-stage scenery; a three-station radio.

Honest gaps (the QA polish pass should chase these):
- The couple is baked, not a separate animated body; no hair-flap frames.
- Traffic is a fixed pace per stage, not drafting or rubber-banding.
- No rev-limiter / engine-brake feel beyond the two gears; no tyre-squeal or
  crash SFX variety (one flip + one bog sound).
- The fork is a wide median, not the cabinet's literal signpost gantry.
- No bonus-time-per-rev; the arcade pays a bit more nuance to the score.
- The touch road ends at the RADIO screen: on a phone, tapping the title lands
  on the station pick and nothing else moves it — the pad only mounts during
  play, canvas taps are ignored there, and the title's ▶ WATCH pill (Space then
  Y) drops into the same screen and stalls. A touch player never reaches the
  driving seat.
- The run's toasts overwrite each other on one tick: checkpoint, fork call and
  stage name all fire at the checkpoint and only the stage name survives — the
  CHECKPOINT +Ns just banked and the LEFT/RIGHT route call are never seen. And
  the toast draws across the car's roof, so even the survivor is hard to read
  at 300 km/h.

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
