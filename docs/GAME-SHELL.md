# GAME-SHELL — the plumbing every game shares

Shell code only: the loop, scaling, attract, pause, the pad and the harness
hooks. Game design never lives here — each game's rules and look live in its
own `src/games/<Name>/` and are designed from the original.

## The frame

- One `useEffect` owns one `requestAnimationFrame` loop with a fixed timestep
  (`FIXED_DT = SIM_MS = 1000/60`) and a catch-up cap; the loop owns its clock
  (one driver per loop — see AGENTS.md gotchas).
- The canvas renders at the title's native resolution, CSS-scaled to fit,
  `imageSmoothingEnabled = false` for pixel titles.
- Corner clearance law (#2899): GameChrome pins ARCADE top-left and PAUSE
  top-right of the VIEWPORT; at mid-size windows the letterboxed canvas reaches
  those corners, so a title may not draw meaningful ink in its canvas's top
  corners (reserve ~x<78 on the left, x>=W−26 & rows<=13 on the right).
  `PauseOverlay` dims near-opaque (black/95) — do not rely on translucency to
  show the frozen game, drawn titles will collide with the sheet's copy.
- Attract first: any keydown or `pointerdown` starts the game. `'?'`
  (Esc / backquote too) toggles `PauseOverlay` with the registry entry from
  `GAMES.find(g => g.label === '<LABEL>')`. Mount it conditionally —
  `{paused && <PauseOverlay … />}`: the component has no `visible` prop and
  renders fullscreen whenever it mounts (RobotLab shipped the prop form and
  wore the help screen over live play, #1141).
- Tap-to-start is wired in the shared shell, not per game (`#430`): a registry
  entry may carry `tapStart: true`, and `App.jsx` then synthesizes the start
  key (Space) on any tap outside the on-screen controls (`data-vc`) and UI
  chrome — a tap behaves exactly like a keyboard keydown, so it starts the
  game and restarts it after game over. Declare it only for games that own NO
  touch/click input of their own: a title that already starts on its own
  `touchstart`/`mousedown` (IronKeep, Missile Command) or a pointer-method
  title opts out, or the shell's Space double-fires its actions.
- `<VirtualControls />` covers phones: it dispatches `Arrow{Left,Right,Up,Down}`
  + `Space` ("A"); pass `secondAction` for "B", `thirdAction={{ label, code }}`
  for a third HELD button (#2324 — its own pointer, keydown on touch, keyup on
  release/hide; never inside the A/B actzone, whose hit-test is vpadcheck-pinned),
  `visible={false}` on menus.
- Audio: everything synthesized via `audioController`; nothing plays before
  the first user gesture unlocks the AudioContext (App.jsx).
- 3D assets: before modelling a prop, check the shelf (`src/utils/modelShelf.js`)
  and the free-model library index (`src/utils/modelLibrary.js`, `docs/MODELS.md`, #1140).

## DEV test hooks

Each game exposes `window.__<game>Test` (state, hash, step, press/release,
probe, …) inside `if (import.meta.env.DEV)`. `scripts/lib/harness.mjs` waits
for the hook before driving — a production build makes the checks fail loudly.

## The game contract — `window.__game` (issue #377, DEV-only)

`src/utils/gameContract.js` gives every title ONE machine-readable driving API
so QA bots, replays and an RL wrapper drive any game the same way. It sits
BESIDE the `__<game>Test` hooks, never replaces them.

A game wires it by passing primitives to `exposeGame(spec)` (DEV only — prod
builds no-op) and calling `unexposeGame()` in the effect cleanup:

| field | contract |
|---|---|
| `spec.id` | kebab-case game id → `__game.meta.id` |
| `spec.buttons` | pad fields the game reads → `__game.meta.buttons` |
| `spec.reset(seed[, players])` | rebuild the sim from that seed ALONE; all sim randomness derives from it. `players` (#494) opens extra seats in multiplayer games; single-player titles ignore it |
| `spec.tick(pad)` | advance the sim exactly one tick with this pad held |
| `spec.state()` | plain JSON, must include `tick`, `score`, `done` |
| `spec.canvas()` | the game canvas element (for `frame()`) |
| `spec.snapshot` / `spec.restore(s)` | optional JSON deep-copy of sim state |

Resulting `window.__game` API:

- `meta` → `{ id, buttons }`
- `reset(seed[, players])` → `state()` — fresh seeded game; puts the shell in
  play. `players` (#494) fills seats 1..players where the game supports them.
  Reset closes the loop lock (same law as the first `step`): the #3586
  repaint inside reset must not catch-up-step the fresh sim over stale
  wall-clock debt — the time the machine spends between contract marks buys
  no ticks (#7780).
- `step(pad, n = 1)` → `state()` — `pad = { up, down, left, right, a, b, start,
  x, y }` (x/y analog, −1..1) held for n ticks. `pad` may also be an ARRAY —
  one pad per player (#494): `step([p1, p2])` steps ONE tick with `p1` in
  seat 1 and `p2` in seat 2; the game's `spec.tick(pad, pads)` gets seat 1's
  normalized pad plus the full per-player array. The lock `reset` closed stays
  closed: the real-time loop stops simulating (it keeps drawing) until
  `release()`. While locked the caller owns the clock — that is what makes
  scripted 600-tick runs reproducible next to a running rAF loop.
- `release()` — hands the clock back to the rAF loop.
- `state()` → JSON `{ tick, score, done, players, ... }` (`players` is the seat
  count the last `reset` opened, #495; games add their own hash and may override
  `players` with their live count).
- `frame()` → PNG data URL of the game canvas.
- `snapshot()` / `restore(s)` → optional; present when the game wires them.
  `restore` deep-copies `s` before the game sees it (#381), so a caller may
  stash one snapshot and restore it any number of times.

Determinism law: every random the SIM consumes comes from the seed (rng.js,
mulberry32). `Math.random()` may drive juice only — particles, shake, star
twinkle — nothing that reaches `state()`.

Seed pinning (#737): a game that reports its seed in production
(`exposeFeedbackState(() => ({ ..., seed }))` — every build, not DEV-only) must
also ACCEPT a seed back, or the reported seed is decorative and
`scripts/feedbackreplay.mjs` cannot re-run what the report captured. At the
human-start site use `seedFromQuery()` from gameContract:
`makeGame(seedFromQuery() ?? randomSeed(), ...)` — it returns the integer
`?seed=N` or null (null = keep your own RNG). Production-safe: seeding
procedural content from the URL is the same affordance as `?lite=1`.
`feedbackcheck` enforces the law statically (games reporting a seed must
consume seedFromQuery); `npm run feedbackreplay` gates the replay tool.

Wired games (rollout #391, `npm run contractcheck`): Lunar Lander, Tempest (pilots)
+ Arkanoid, Galaga, Dig Dug, Missile Battle, Spy Hunter, Paperboy. New games must wire
it too (AGENTS.md, "Adding a game" step 4). Galaga omits `snapshot`/`restore` — its
enemies carry functional Catmull paths that JSON can't copy.
`CONTRACT_ONLY=<id> npm run contractcheck` runs a single game.

## Recording format — `retrogames-rec/v1` (issue #495)

ONE JSON file for a recorded multiplayer run — replayable exactly, trainable on
(Plaicraft). Pure module: `src/utils/recording.js` (Node + browser).

```json
{
  "format": "retrogames-rec/v1", "build": "cccccccccccccccccccccccccccccccccccccccc",
  "game": "gauntlet", "method": "stick", "seed": 42, "players": 2,
  "ticks": 900, "hashEvery": 30,
  "slots": [
    { "source": { "kind": "human" }, "pads": [ {"right":true,"x":0.886} ], "raw": [ {"x":0.9} ] },
    { "source": { "kind": "cpu" },   "pads": [ {"up":true} ],               "raw": [ {} ] }
  ],
  "hashes": [ { "t": 30, "h": 1234567890 }, { "t": 900, "h": 987654321 } ]
}
```

- **Header** — `build` is the commit (full sha) that generated the capture: a
  main commit when the sample is regenerated from a detached main tip
  (`replaycheck` / `recmethods` with `--rebuild`), or `unknown` when the capture
  ran on a commit that will not survive its merge (feature branch / CI). The
  check scripts refuse a committed stamp that names a commit no longer fetchable
  — on a shallow checkout they fetch exactly that sha first (GitHub serves any
  ref-reachable sha and refuses pruned ones), so a dead pre-merge stamp is red
  and a stale sample must be regenerated. `game` the registry id; `method` the
  input method (#420); `seed` the one integer the sim resets from.
- **`slots[]`** — one entry per seat. `source.kind` is the #494 slot kind
  (`human`/`cpu`/`model`+`modelId`/`remote`/`off`) as it stood at capture time.
  `pads` holds THE one pad per tick (#420), compact: false/zero fields are
  omitted, decoding runs the pad through `normalizePad` — whose idempotence makes
  `decode(encode(p)) === normalizePad(p)` exact. `pads.length === ticks` always.
- **`raw[]`** — the device input BEFORE the shared dead zone / quantizer / clamp:
  pre-zone stick `x/y` and aim `ax/ay`, pre-clamp pointer `px/py` (zeros omitted).
  Written by the onePad writers into per-slot holders (`rawPad(n)`, #495). A 0.08
  thumb nudge lives here while the pad idles — the analog nothing else keeps.
  Keys/buttons are already verbatim in `pads`, so they need no raw mirror; the
  physical scancode behind a digital bit is a v2 candidate, deliberately not in
  v1 (#527 item 4).
  A seat driven through the contract has no live device: its raw mirrors the
  analog its stream asked for (pre-clamp x/y, aim, pointer); idle seats stay zeros.
- **`hashes[]`** — the game's `state.hash` every `hashEvery` ticks (default 30)
  plus the final tick. A bad file must name its divergence tick, never silently
  diverge.

Replay: `verifyRecording(rec, driver)` with a contract-shaped driver
(`reset(seed, players)`, `step(pads)` = exactly one tick with one pad per slot,
`state()` carrying `{ tick, hash }`) re-runs seed + streams and compares hashes
at every checkpoint. On `__game` (DEV): `recordStart(hashEvery)` (needs
`state().seed`; seat kinds come from the optional `spec.sources()`),
`recordStop()` → the file object (also `window.__lastRecording`), and
`replay(rec)` → `{ ok, ticks, mismatch }`.

Reference file: `public/replays/gauntlet-2p.json` — a real 900-tick GAUNTLET 2P
run (human seat 1 driven through the device writers, cpu seat 2), replayed
hash-equal through plain model seats by `npm run replaycheck` (`--mutate` drops
one live pad mid-file and must be caught). The determinism law is the same one
#494 states: seed + per-player pad streams ⇒ identical hashes, whatever
produced the pads.

## Trace format — `retrogames-trace/v1` (issue #2402)

The port-parity spec: the whole sim state at EVERY tick of a
`retrogames-rec/v1` run, quantized to integers so a Swift/diff tool can
compare field by field with zero float-repr ambiguity. Module:
`scripts/lib/trace.mjs` (pure Node). Files live in `public/traces/`, one
`<scenario>.json` (rec) + `<scenario>.trace.json` (golden) per run.

```json
{
  "format": "retrogames-trace/v1", "game": "joust", "rec": "joust-1p.json",
  "build": "sha|unknown", "seed": 1, "players": 1, "ticks": 1300, "quant": 1000,
  "excludes": ["events"],
  "consts": { "players2": 1 },
  "fields": ["deaths", "eggs.0.x", "hash", "tick", "..."],
  "rows": [ [i0, v0, i1, v1, "..."], ... ]
}
```

- **Decoding (any language).** Running state = `consts`, plus every `fields`
  path at null. For tick t, walk `rows[t-1]` two cells at a time and set
  `fields[i] = v`; a field not named in a row carries its value over. So the
  decoded state exists for EVERY field at EVERY tick, unambiguously (an
  array that shrank gets an explicit null on the freed slot).
- **Numbers** are `Math.round(v * quant)` integers. **`hash`** — the game's
  own `stateHash`/`hashState` — rides every row raw: a port compares one
  integer per tick and only field-diffs where the hash first differs.
- **Exclusions** are honest and documented per game: functions (`rng`),
  `_`-prefixed per-run scratch, and per-game cosmetic/shell-drained keys
  (Joust `events`, Emberwood `fx`).
- The trace is ALWAYS the pad-only replay (no bot runs during capture): the
  port sees exactly seed + pads, the #494 determinism law.
- Gate: `npm run goldentracecheck` re-derives every committed pair and fails
  naming the first differing tick+field; `--mutate` proves it can fail.
  Diff CLI for port authors: `node scripts/goldentrace.mjs diff golden port`.

## Episode block — optional addendum for training (`plaicraft`, issue #1141)

A recording may carry ONE extra top-level key, `episode`; the base format is
untouched, old files validate unchanged, and v1-capable replay tools ignore
it. Module: `src/utils/robot/episode.js` (`createEpisode` wraps
`createRecorder`; `validateEpisode` = base validate + episode rules).

```json
"episode": {
  "task": "put-the-crate-in-the-drawer", "success": true, "score": 350,
  "poseEvery": 6, "poseCount": 150,
  "poses": [ { "t": 6, "o": { "can": { "p": [0.1,0.94,-0.02], "q": [0,0,0,1] } } } ],
  "methodsUsed": ["stick", "pointer"]
}
```

- `task` / `success` / `score` — what the run was and how it ended.
- `poses` — every `poseEvery` ticks, a map of tracked body name → position +
  orientation, quantized to the same 3 decimals as `hashes`. Physics truth
  for training consumers; the `hashes` checkpoints remain the replay proof
  that the poses are exactly what the sim produced.
- `methodsUsed` — input kinds seen during the run (`human`/`cpu`/`model`/
  `pointer`… — games tag each tick's method).
- Storage/export (browser): `saveEpisode` (localStorage ring, 50),
  `exportEpisodes(list)` → one JSON-lines file (`plaicraft-episodes-N.jsonl`),
  `episodeDownload(rec)` → single-file payload. Every exported line must pass
  `validateEpisode` or the export throws.

