# SSX — native — Claude pilot (#2402)

A Swift port of `src/games/SSX` for Mac, iPhone, iPad, Apple TV and Vision Pro
(a flat window there for now). The web game is the spec: the sim is checked
tick for tick against its golden traces, the picture frame for frame against
the web page's own canvas.

```
./check.sh          # sim parity + render parity (needs swift, node, Metal), ~4 min
./check.sh --app    # the same, then the Xcode project builds for all four platforms
scripts/parity.sh --web   # recapture the web frames (after an art.js / index.jsx change)
```

Open `SSX.xcodeproj` to run the app. Launch arguments: `-selfcheck YES`
(replay the bundled goldens on the device), `-perf YES` (a line every 2 s),
`-start race|showoff|freeride|warmup [-rider N] [-heat N] [-seed N] [-watch YES]`
(skip the menus), `-shot <png> [-shotat N]` (write the window's picture after
N frames: the 3D frame with the HUD over it).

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

## Render parity

`Sources/SSXRender` ports `art.js` and the non-React half of `index.jsx` onto
[`MiniThree`](../RetroKit/README.md). `parity/scenes.json` lists scripted
moments: N frames, a key press, or a set of held keys. Both sides play them
with one sim tick a frame and `Math.random` pinned to 0.5:

- `scripts/webframes.mjs` serves the repo with Vite, opens the real `/ssx` page
  in headless Chrome and owns its clock (`requestAnimationFrame`,
  `performance.now`), holding it while the GLBs load. It saves the game's own
  canvas to `parity/web/`.
- `ssx-render frames` plays the same script through `SSXStage` and draws the
  last frame offscreen; `ssx-render compare` scores each pair and writes
  side-by-sides to `parity/diff/`.

Both print the tick and state hash, which agree for all twelve moments (three
themes, both mountain sides, crouch / tuck / air / grab / tumble). Thresholds:
mean channel error 6, 5% of pixels off by more than 48, blurred error 4. The
committed frames score mean 0.30-0.53, bad pixels 0.00-0.03%. Examples are in
`parity/shots/`, with app screenshots from macOS and the visionOS and tvOS simulators.

What differs from the web on purpose:
- The GLBs load synchronously, so the hero bodies and shelf props are in from
  the first frame (the web shows primitives until its fetches land).
- MiniThree has no frustum culling; prop chunks behind the pack and past the
  far plane are hidden each frame instead.

## The app

- `App/GameModel.swift`: the frame: poll controls, `stage.frame(dt)` (the sim
  steps at a fixed 60 Hz inside), draw, publish the HUD.
- `App/HudView.swift`: the HUD, title card, character select, heat-end and
  result cards after the web's JSX, plus a pause card and touch buttons.
- `App/PadInput.swift`: keyboard as the web's; gamepad, Siri Remote and touch
  mapped onto the same sim input (the table is at the top of the file).
- `App/Synth.swift`: the web's sound calls on RetroKit's `SynthEngine`, with
  the three music beds and the wind and carve noise beds.
- `SSXStage.drawEye(_:)` draws the scene from a camera the host supplies; a
  spatial Vision Pro view would use it. Nothing calls it yet.

## Layout

- [`../RetroKit`](../RetroKit/README.md): the V8 math, the trace codec
  (`GoldenTrace` checks a tick at a time, so a 5000-tick run with 3000 fields
  never sits in memory at once) and the recording reader.
- `Sources/SSXCore/`: `Sim`, `Course` + `Spines`, `Planner`, and `Trace`
  (`flatten`, the pad fold, `replay`, `check`). No UIKit; the app target will
  compile the same folder.
- `Sources/SSXRender/`: `Surface` (terrain, themes), `Props` (rails, scenery,
  sky, clouds, shelf models), `Riders` + `Hero` (boards, the skinned bodies and
  their poses), `Stage` (scene, camera, events to sound and spray, flow, HUD
  state). No UIKit or SwiftUI.
- `Sources/ssx-trace/`, `Sources/ssx-render/`: the Mac CLIs.
- `App/`, `SSX.xcodeproj`, `Info.plist`: the app. The project compiles
  `Sources/SSXCore` and `Sources/SSXRender` into the app module, so those
  folders import each other only under `#if canImport(SSXCore)`.
- `scripts/`: `genspines.mjs`, `coursedump.mjs`, `drive.mjs` (the planner +
  fuzz driver both race scripts share), `autopilot.mjs`, `race.mjs`,
  `webframes.mjs`, `parity.sh`.

## Not ported, approximate or untested

- `net.js` (online rooms, lobby, friends' standings) is not ported.
- Phone tilt steering and the web's compact / portrait HUD layouts are not
  ported; the HUD is the desktop layout scaled by window height.
- The WATCH button exists on touch only; with a gamepad it is L3, on Apple TV
  with a Siri Remote there is none.
- App icons: none yet (the asset catalog is empty).
- Sound is by ear only: the calls match `index.jsx`, but the synth's filters
  are one-pole (the web's are biquads) and nothing measures the output.
- Run on macOS and in the visionOS and tvOS simulators, on the WATCH line and
  the title only. The iOS build compiles but was not launched; no real device,
  gamepad, Siri Remote, keyboard play or touch input has been tried.
- `retunePose` (the web's dev pose tuner) and CUBICSPLINE glTF samplers are
  not ported (the shipped models use neither).
- `CFG.slack` is a `static var` here, as the harness flips it on the web;
  nothing in the gate turns it on.
