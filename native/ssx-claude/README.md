# SSX — native — Claude pilot (#2402): the sim core

A Swift port of `src/games/SSX`, step one: the pure simulation and its parity
gate. No app, no rendering and no Xcode project yet. The web game is the spec.

## Parity: the golden traces

`Sources/SSXCore/Sim.swift` is a line-for-line port of `sim.js`, `Course.swift`
of `course.js` (`Spines.swift` is its authored table, generated), and
`Planner.swift` of `planner.js` (the CPU field, WATCH and the attract line).
It is right when it reproduces `public/traces/ssx-*` tick for tick: the same
seed, mode, rider and pads give the same state, every field of the whole game
object, the built course included (`retrogames-trace/v1`; only `events` is
excluded, see the SSX README's traces section). The pad lane is
`scripts/lib/ssxtrace.mjs`: steer on `x`, tuck/scrub on up/down, jump `a`,
grab `b`, `boost`, the flip stick on `ay`, invert on `ax`; the mode and the
picked rider ride the recording's `rules`.

```
./check.sh          # the whole gate (needs swift + node), ~3.5 min
```

What it runs:
- `genspines.mjs --check`: `Spines.swift` still matches `course.js`'s table.
- `ssx-trace course` against `scripts/coursedump.mjs`: all six courses'
  geometry helpers sampled down every run (`terrainY`, `featureLift`,
  `slopePos`, `chuteAt`, `openness`, `outcropAt`…), the glade and the scenery
  plan, as raw double bit patterns. The sim reads two of these; the renderer
  will read the rest.
- `ssx-trace check`: the three goldens, every field, every tick, plus the
  recorded hashes. Then `goldentrace.mjs diff` (the repo's own tool) is run on
  the Swift port's traces.
- `scripts/autopilot.mjs` against `ssx-trace autopilot`: the web sim +
  `planner.js` and the Swift sim + planner race with no recording: whole
  tournaments on both rotations (all six mountains), showoff, freeride and
  warmup, the cold and the hot line (fuel included), clean and with fuzzed
  input bursts. The hash streams must be byte-equal.
- `scripts/race.mjs` then `ssx-trace race`: the web's recording and per-tick
  trace of whole runs on the pad lane, clean and fuzzed, replayed in Swift:
  every field, every tick. The fuzz seeds were picked to reach what the
  goldens don't: a rock bounce, tree and wall crashes, rock and tree bobbles.

Porting rules that kept the traces green:
- The shared ones (V8's fdlibm `jsSin`/`jsCos`, `jsRound`, `jsToFixed`,
  `JSONDecoder`, operand order, Int vs Double, optional keys) are in
  [`../RetroKit/README.md`](../RetroKit/README.md).
- `Math.max(0, -0)` is `+0` and `Math.min(0, -0)` is `-0`; Swift's `max`/`min`
  return whichever came second. Every sim `Math.max`/`min` is `jmax`/`jmin`.
- `score` is a Double: rails trickle 1.5 or 3.0 a tick, so `${r.score}` in the
  hash and the end lines can read `4277.5` (`jsNum`).
- The LCGs are seeded from a JS number through `Math.imul`'s ToInt32
  (`seed * 2654435761 + 101` passes 2^53 for big seeds): compute the Double,
  then `toInt32`, as `lcgSeed` does.
- Keys JS adds later stay optional: `riders.N.pipeAir` (set at the first lip
  launch, and it survives `loadHeat`'s `Object.assign`), `coached.<line>`,
  `course.kickers.N.gap`. `grind` is `null` or the rail's own four fields.
- `g.events` is the shell's channel: drain it after every `step`, as
  `index.jsx` does.

## Layout

- [`../RetroKit`](../RetroKit/README.md): the V8 math, the trace codec
  (`GoldenTrace` checks a tick at a time, so a 5000-tick run with 3000 fields
  never sits in memory at once) and the recording reader.
- `Sources/SSXCore/`: `Sim`, `Course` + `Spines`, `Planner`, and `Trace`
  (`flatten`, the pad fold, `replay`, `check`). No UIKit; the app target will
  compile the same folder.
- `Sources/ssx-trace/`: the Mac CLI (`check`, `trace`, `race`, `autopilot`,
  `course`, `parts`).
- `scripts/`: `genspines.mjs`, `coursedump.mjs`, `drive.mjs` (the planner +
  fuzz driver both race scripts share), `autopilot.mjs`, `race.mjs`.

## Not ported yet

- `art.js`, `index.jsx` (three.js scene, camera, HUD, input, sound),
  `attract.js`, `net.js` (online rooms) and `progress.js` (rider unlocks in
  localStorage; the sim does not read it).
- `CFG.slack` is a `static var` here, as the harness flips it on the web;
  nothing in the gate turns it on.
