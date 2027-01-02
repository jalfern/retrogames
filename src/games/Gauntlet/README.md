# GAUNTLET (Atari, 1985) — overhead

## Look page — the bar for every art slice (#7548 rule 1)

- **Remember seeing:** a torch-lit brick maze from directly overhead — a small
  bright hero pushing a pool of light through halls that stay dark until the
  minimap or a torch answers them.
- **Technique:** pixel sprites at the era's resolution, nearest-neighbour
  upscale; flat masonry blocks under a radial torch composite. No 3D, no
  gradients on sprites.
- **Palette and light:** nine masonry palettes, one per hall world
  (`walls.js`); the light source is the hero's torch plus per-sprite glints.
  The dark is functional, not mood: unlit halls are the fog the maze is made
  of, and the lattice keeps a light cap past torch reach so walls still read
  (#9273).
- **The one thing that gets real care:** the masonry lattice and its bevel
  shelf — brick faces, mortar and light cap stay legible screen-wide.
- **Must not look like:** FOUR HALLS (first-person corridors on the same
  engine — ours is overhead) and IRONKEEP (a lit 3D keep — ours is a dark
  2D maze). Neither shares our torch pool or HUD column.
- **Ours:** Thor the warrior and the hall cast are our own naming and pixels;
  the 1985 cabinet is the bar for feel, never a model sheet.

The real cabinet view: a scrolling top-down camera above ten hall mazes.
8-way stick, swarms from generators, slam/locked doors, food economy,
potions, keys, stairs, and Death when the timer dies. The deeper halls add
arcade hazard furniture — warp arches, breakable blocks, vanishing floors,
teleport swirls, stun sparks and hidden passages. Route `/gauntlet`.
The first-person sibling lives at `/four-halls` (FOUR HALLS) on the SAME
engine, pinned to the original four mazes (`levelCount: 4`).

## What is where

- `levels.js` / `sim.js` / `planner.js` / `art.js` / `sound.js` — the shared,
  camera-agnostic engine (FOUR HALLS imports these from here). `step()` takes
  a mode from `opts.topDown`:
  - **first-person (default)** — left/right turn, fwd/back along the facing.
  - **overhead (`topDown: true`)** — each arrow sets facing AND moves (8-way);
    a blocked diagonal slides along the free axis; doors, slam, keys, arrow
    and Death rules are the same code paths. `inp.aim` is the pilot lane: the
    autopilot points absolutely (a player does this with the stick), then
    travels down the barrel it is looking through.
- `index.jsx` — the overhead renderer: camera follows the hero (clamped to the
  level), raised two-tone brick courses lit by the hero's torch + drop shadow,
  two-tone floor grain,
  slam/locked/broken door faces, glowing stairs, sprites punched at runtime,
  facing-dagger + sword-arc sweep, vignette and scanlines, side panel (mini
   map, portrait, health, keys/gold), narrator strip, hero select, CPU partner
   toggle (`C`), attract the TRAINED NET plays (#1641 — see Attract below;
   the planner replay `plan(2, {topDown:true})` remains its fallback).
- `select.js` — the hero-select cards (issue #403): one card-geometry
  definition feeds both the painter and the touch test (`heroAt`), so a tap
  lands where the pixels are — tap a card to pick it, tap it again to start.
  gauntletcheck proves the hit test in plain Node.
- `minimap.js` — the pure half of the map panel (issue #275 item 8): the
  shared camera (`viewRect`, used by the view AND the map so "seen" can't
  drift from the screen), the beasts the view shows (`mapMonsters`), and the
   stairs' key-pulse (`stairsPulse`). drawPanel renders exactly its decisions;
   gauntletcheck proves them in plain Node.
- `juice.js` — the view's reactive overlays (issue #275 item 4): the screen-edge
    throb under 30% health (`lowHpPulse`), the sword's light-arc trail on the
    blade's own arc (`swordTrail`), and the green flush while Death drains you
    (`isDraining` + `deathTint`). drawView renders exactly its decisions;
    gauntletcheck proves them in plain Node.
- `walls.js` — the corridor look (issue #275 item 2): the hero's torch
    (`torch`, `litColor`) lights the stone bright around him and dark at its
    reach, and each wall course is two-toned per material (`mortarTones` — a
    dark recess + a light bevel). drawView renders exactly its decisions;
    gauntletcheck proves them in plain Node.
- `model.js` / `policy.js` — PLAICRAFT (#1625): `model.js` is the one
    definition of the seat's 31 senses (`featurize`) + the tiny MLP forward
    pass + `createModelPolicy()` — export, trainer and the live seat all use
    it, so a model can never train on one world and play on another.
    v2 (#2299): `monReach` (32nd sense) dropped — it was bit-identical to the
    swing-intent label (#2277 audit); Jon chose drop-and-retrain (#2285). The
    intent head now infers distance from monDx/monDy: agreement 0.987 learned,
    not 1.000 copied; `plaicraftcheck` gates that no column equals the label.
    `policy.js` is GENERATED weights (1493 numbers, quantized to 4 decimals) —
    never hand-edit; training lives in retrogames-rl since stage 2 (#2394)
    (`train.mjs` on the 3090; the export that feeds it is `npm run
    plaicraft:export`). M on the hero
    select seats the brain in slot 2 (`plaicraftcheck` gates the pipeline:
    recordings replay exact, seat predicts the expert ≥90% moves, dead-weight
    mutant collapses). Dataset format: `data/plaicraft/README.md`; write-up:
    route `/research`.

## Fidelity notes

- The issue body asked for top-down — and the 1985 cabinet IS top-down; the
  previous first-person build keeps every rule it had and now ships under
  FOUR HALLS with the issue's HUD fixes (see `../FourHalls/README.md`).
- Kept from the original: overhead scroll that follows the hero, 8-way
  movement where facing follows the stick, arrows fire down the facing, the
  four heroes (stats differ), constant health drain + food + the narrator's
  "NEEDS FOOD, BADLY!", slam doors sealing behind you (sword-batter opens
   them), locked doors eating keys that carry between mazes, generators that
   wind up with a visible pulse + flash (issue #275 item 3) before belching the
   level roster, until smashed, potion clearing every roamer but not
  Death, Death walking in on the treasure timer and draining point by point,
  stairs up ending each world and the tenth ending the quest.
- Hazard furniture (#950, mazes 5-10; the autopilot treats it all as provable):
  green warp arches skip the quest two floors ahead (never offered on the last
  mazes, never to an earlier one), crack-etched 'B' blocks crumble after two
  sword blows, glowing 'T' trap floors cycle solid/open on a fixed period and
  bruise + shove anyone caught inside when they close, 'P'/'p' swirl pads
  teleport, 'S' sparks stun the legs (movement at `stunFactor` speed), and 'h'
  false walls look solid until revealed. `visualChar`/`logicChar` split look
  from walkability; the planner blocks 'B'/'T' so no route ever *needs* a
  hammer swing or trap timing.
- Simplifications (honest gaps): no shop, no Valkyrie resurrection, one potion
   effect (screen clear), no fire/water/bomb item variants, CPU partner follows
   and stabs but has no door/key logic of its own, two-player is desktop-only,
   monster swarm caps follow the level roster rather than the cabinet's screen
   limits, and the walls are one shared brick layout themed per-world by
   palette alone (no distinct per-world wall art). Filed as a QA polish pass.

## Honest gaps

- ~~The hero card sells three bars — HP, SPEED, RANGE — and hides the fourth
  stat the fight actually runs on: POWER (sword damage power+1, generator
  smash power+2; warrior 4, valkyrie 3, elf 3, wizard 2). A player who picked
  the wizard for HIGH MAGIC learned in maze one that he swings like a noodle
  and cannot crack a generator, with nothing on screen to say why.~~ #13235:
  scout round 2 found it and built it the same session — the card and its
  legend now carry the power bar (orange, fourth row; `CARD_LAYOUT.barYs[3]`),
  gauntletcheck pins the row and the legend.

## Controls

P1: Arrows / the stick: move 8-way (facing follows) · Space / A: sword at what
you face · X / F / B: arrow down the facing. P2 (desktop, issue #275 item 7):
WASD: move 8-way · F: sword. Hero screen: arrows or TAP a card to pick P1,
Space or TAP the card again to start (issue #403); C: CPU partner, P:
two-player (P2 on WASD+F, A/D picks P2's hero, shown as a second portrait) ·
V: voice co-op — speak to the CPU seat; on phones tap the `MIC · TAP` pill
instead (no V key needed, see Spoken co-op below) ·
?: pause.

## Pause dialect — scout round 1 (#11657)

Round 1 played the cabinet as a player: desktop real keys (two piloted
240 s legs through mazes 1-4, deaths and restart live) and phone 390x844
CDP touch (tap-to-start, float-stick drag, A-button sword, PAUSE/RESUME
by touch). One player-visible gap fell out: the chrome PAUSE button
dispatches the catalog's synthetic '?' (`utils/pauseEvent.js`) and
Gauntlet answered only Escape/Backquote — the button did nothing, and on
a phone, where it is the only pause surface, the run could not be paused.
Fixed here: `?` (and shift+Slash) now pause exactly where Escape does, so
the Controls line above tells the truth; `gauntletplay` gained two
player-surface checks (PAUSE opens the overlay, RESUME GAME closes it).
Observed, not filed: the float-stick zone paints nothing at rest (#11144's
well is a per-game opt-in) — the select-screen hint line is the phone's
discoverability anchor.

## Scout round 2 (#13235) — the card that hid a stat

Round 2 played the cabinet as a player on both surfaces. Desktop 1280x720,
real keys, piloted by the shipped planner: eight mazes cleared on the warrior
(keys banked and spent, gold and score up, a potion flared, a stun spark taken,
DEATH walked on maze 7 and was survived on food, one death to a ghost and a
clean respawn), then the lives ran out, "THE MAZE CLAIMS YOU" rose, and any
key took the run back to hero select — the blinking PRESS ANY KEY the frame
caught missing was only ever caught mid-blink. All ten mazes were then sampled
through `setLevel` for the art pass. Phone 390x844 with trusted CDP touch:
tap-to-start off the attract, a card tap into play, the float stick walked the
hero in every direction the walls allowed, the two face buttons swung the
sword and loosed the arrow, and PAUSE/RESUME answered by touch.

One player-visible gap fell out and was built the same session: the select
card hid POWER, the stat the fight runs on (see `## Honest gaps` above).
Observed, not filed: the phone pad's sword face button wears the word FIRE —
`faceLayout`'s default `aLabel` for games that declare no pad verb, which is
wording, not a mechanic — and the game-over screen's continue prompt blinks,
so a single screenshot can catch it dark. Driver lessons for round 3: the
select card row sits at CSS y 395-492 on a 390-wide phone (a tap below it
lands in the dead band), the float stick anchors anywhere in the left band
(full height), and the face buttons are not `<button>` elements — tap their
measured centres, never a selector.

## Verify

```bash
npm run lint:gauntlet               # eslint gate for both games + harness
npm run gauntletcheck             # 133 checks: geometry, art, sound, minimap,
                                      # select (the hero-card touch test),
                                      # juice (the view's reactive overlays),
                                      # walls (the torch + two-tone courses),
                                      # generators (the wind-up), 2p (the human
                                      # partner), rules, overhead mode, ledger,
                                      # pilot, slack, determinism
npm run gauntletcheck -- --mutate # 16 mutants, all must die
npm run voicecmdcheck           # #1249 spoken co-op: grammar, obey/refuse,
                                #      pad-law, determinism, voiceCmd format,
                                #      quest won with 20 calls shouted (mutant
                                #      red: --mutate makes the seat deaf)
npm run voicecoopdrive          # advisory headless drive: consent → V → heard
                                #      banner → seat walks the order → recorded
                                #      file with voiceCmd replays hash-exact
npm run slotcheck -- --mutate     # #494 seat determinism: cpu pads recorded,
                                      # replayed through model seats, hash-equal
npm run gauntletplay              # advisory browser drive (needs npm run dev)
npm run netdemocheck            # #1641 net-driven attract: seeds mirror the
                                #      held-out board, all 8 win through the
                                #      shipped driver, dead weights diverge,
                                #      determinism, throw-policy fallback, and
                                #      the shell's honesty glue
```

## Attract — the net plays (#1641)

The attract demo is LIVE play, not a script replay (`netdemo.js`):
plaicraft-bc/v2 holds seat 2 and makes every movement and swing itself, while
the reactive expert pilot (`decide`) walks seat 1 — the exact seat config that
scored 8/8 held-out wins (`data/plaicraft/results.json`). The demo cycles the
held-out board itself (seeds 100..107) and ends each run with
`NET CLEARS THE QUEST!` held ~4 s on the frozen victory board. Honesty glue:

- the ticker only shows `BC NET PLAYS SEAT 2 / HELD-OUT 8/8 WINS` while the
  net really drives; the BC-1 veil (from #1636) marks the seat. #2299: the
  win count is read from the shipped weights' `meta.heldout` (written by the
  train run after its once-scored rollouts), so a retrain can never strand a
  stale claim;
- if the policy ever throws, `advance()` fails once and permanently (sticky —
  no flapping): the shell rebuilds the attract onto the OLD route — the
  `plan(2, {topDown:true})` proven-run script — and the caption stops
  claiming the brain. Only then does the page pay for plan()'s precompute;
- a demo win is never a player ending: `finish()` ignores attract/select
  `gs.end`, so a long stare at the demo banks no hi-score (the old script
  replay could), and leaving attract resets the seat — the demo's BRAIN never
  becomes the player's choice (they still opt in with M / the BRAIN chip);
- netdemo.js is pure decisions (never `step()`), so netdemocheck drives the
  very driver the browser ticks. DEV: `__gauntletTest.netDemoProbe()` (incl.
  `.focus` — the live camera pull), `demoSeed(n)`, `demoTick()`.

### Sell polish (#1655)

- The camera looks at the NET: `minimap.netPull(tick, dx, dy)` slides the
  attract focus up to half-way from the pair midpoint toward seat 2 on a
  600-tick sin cycle. `viewRect` grew an optional `pull`; every gameplay and
  `viewBounds` call passes none, so the #524 screen-edge rule is untouched —
  the camera pans, the world does not. Wide pairs get pull 0 (a pan could
  push a hero off-frame); play, online, and the planner fallback never pull.
- The win banner carries `SEED n · t TICKS · plaicraft-bc/v2` under NET
  CLEARS THE QUEST!, the cycling ticker pauses while the banner is up
  (#365), and the demo win plays `DEMO_STING` (sound.js) — brighter and
  faster than the stairs fanfare, so demo ≠ game by ear.
- Hero select says out loud what it does honestly: `DEMO BRAIN UNSEATS AT
  HERO SELECT · PRESS M TO SEAT IT` — the demo's seat never becomes the
  player's choice (#1641), and the drop is no longer silent.

## Two players (#492 pilot)

Player 2 has three ways in: the keyboard (WASD + F), and a second physical
gamepad via the shared slot layer — pad 2 drives slot 2
(`src/utils/onePad.js` `slotPad(2)`), mapped by `p2input.js`
`p2From(kb, pad, prev)`, which folds both sources into the sim's
partner input (sword is edge-triggered; `prev` carries the pad levels).
Plugging a second pad in flips the partner to HUMAN at attract/select; pad 2
d-pad/stick picks P2's hero, A claims the slot, A swings. Pad 1 keeps the
keyboard-event path (VirtualControls-compatible); pad 2 never dispatches keys,
so the two players cannot collide. `__game.meta.players` is 2. The `step`
threading that makes any of this move (`step(gs, inp, pInp)`) is the #491
root cause — driven for real by two fake pads in headless Chrome, and pinned
in `vpadcheck` (slot isolation, the slot map, the merge, the wiring).
gauntletplay adds the behavioral half of that guard (#491): the `frame()` DEV
hook steps the real `doFrameSim` with P2 holding W and P1 idle, so P2 must walk
up on its own input and leave the stationary hero behind — a pure/`p2From` or
source-string test alone would miss a frame-path regression.

Honest gap: a closed door still blocks P2 (door-opening for the partner is a
separate filed item, see sim.js `updatePartner`).

## Player slots (#494)

Seat 2 is a `src/utils/slotSources.js` slot with kinds `off / human / cpu /
model` (+ reserved `remote`): Off by default at hero select (per #275),
C opens the CPU seat, P the human seat, a second pad auto-opens human, and
`__game.step([p1, p2])` drives the model path one pad per player. The CPU
partner now PLAYS BY HUMAN RULES: `planner.js partnerPad(gs, prevA)` trails
nothing but a pad — it walks toward the hero's back side and pulses `a` when
a beast comes into reach; the sim folds it through the same pad path a human
pad gets (`updatePartner` follows ANY `partnerInp`, no 1.15 speed bonus, no
door favors). A partner with no pad at all (FOUR HALLS, whose seat is not
wired yet) keeps the old first-person trail as fallback. Determinism law
proved by `npm run slotcheck` (seed + recorded pad streams ⇒ identical
state hash, tick by tick, for both this game's seat kinds and Bubble Bobble;
`--mutate` drops one live pad and goes red). `gauntletplay` drives the seat
for real: C at select, Digit1, the partner travels under its own pads.

## Spoken co-op (#1249) — the model in a seat takes orders from your mouth

A human plays; the partner seat listens. `V` toggles voice co-op at hero
select or mid-run (mic consent is the #1247 ask, never auto-asked; declined
= a polite toast, game plays on). The path: mic → `src/utils/speechListen.js`
(Web Speech wrapper: continuous, auto-restarts after Chrome's silence-stop,
disarms on hard failure) → `voicecalls.js parseCall` (transcript → intent,
null when unsure) → `planner.js applyCall` (freezes the goal cell at call
time) → `partnerPad(gs, prevA, cmd)` steers it — **the seat still only emits
pads**, so the sim never learns a voice exists, and Frank's trained model can
drop into the same `intent → pad stream` seat later.

Calls: **"take the upper right"** (goto the far side of that quadrant),
**"grab the key"**, **"attack that guy"** (#1287: nearest beast in sight —
chase and cut until it dies, then the partner rejoins you), **"follow me"**,
**"hold here"** (+ synonyms; see
voicecalls.js for the exact grammar; compass words split the maze at W/2,
H/2). Rules the seat keeps while obeying: the survival food-break still
outranks an order (a dead partner guards nothing), the cut pulse keeps
firing (hold = stand your ground and swing), a locked door means WAIT at the
threshold, and a refused call (no key on the level, no lane into a walled
corner, nothing in sight to attack, no partner) is answered honestly — the
banner says NO KEY / NO WAY / NO TARGET. Orders also release themselves
(#1287): a GOTO returns to follow once the corner is taken AND the hero
enters that quadrant (or closes to ~8 cells), and an explicit HOLD drops when
the hero leaves the post and comes back to your shoulder — a hold shouted
point-blank sticks until you move.

The player always knows what was heard: the words + the intent flash bottom-of
view (green obeyed / red refused, with the why), a blinking VOICE dot marks
listening — it swells while words are in flight (interim recognition, and the
#1257 `__voiceVu` meter, #1287), a `MIC ON · <order>` pill sits bottom-right,
and obey/refuse blips are synthesized. On phones (no V key, and Jon's rule says
no second stick) THE PILL IS THE TOGGLE: a dimmed `MIC · TAP` pill waits on
touch devices, tap it to open the mic, tap again to dismiss (#1287). The first
time the mic is YES'd, a one-time card shows the five calls in the exact words
(`retrogames:gauntlet-voice-hints` marks it seen), so a player who never reads
this README still knows what to shout. Every call banks into the recording as the additive
`voiceCmd: [{t, said, intent, ok, dir?, why?}]` channel (#1247's file, like
ping: replay ignores it; what the seat DID is `slots[1].pads` on the same
tick clock, raw audio aligns via the voice clock).

Honest gaps: en-US only (Web Speech API); recognition is the browser's — a
misfire is a null intent, not a misobeyed order; the speech mic uses the
system default device (Web Speech takes no deviceId — the #1247 recorder
still honors the picker); voice co-op is local solo play only (online seats
get their pads from the friend); the seat takes no loot — "grab the key" walks
it to the key and holds the spot for the hero (existing no-hands gap, see
Honest gaps above); headless browsers have no speech engine, so CI drives the
same path through `__gauntletTest.voiceCall()` and `setVoiceMode()`; link-pad
phone voice → the seat over the relay's `k:'v'` channel (#1287 item 6) is still
open.

## Online 2P (#531) — the pilot

`?net=host` opens a room and shows its 4-letter code; a friend opens
`?net=join&room=CODE` and the game starts when the host picks a hero.
Since #1039 the join flow, the waiting room (`<Lobby>`) and the #546 reconnect
ladder are the shared ones (`src/utils/lobby.js`) — identical to SSX and Blob
Battle; Gauntlet keeps its own lockstep lock and hero payload on top.
Transport is the Cloudflare relay (`relay/`, see its README); both browsers
run the same deterministic sim from the host's seed and exchange pads +
hashes through the reserved `remote` seat path — `src/utils/lockstep.js`
holds the rules: every pad is FINAL (sampled once, D=4 ticks ahead — input
delay; never resample-and-resend, that desyncs), a tick runs only when both
pads for it are in, and `stateHash` is compared every 30 ticks. A mismatch
freezes both screens with NET DESYNC. Canonical seats: hero = host's entity
on BOTH boxes (hashes line up); the guest's camera, torch, minimap marker and
panel follow `gs.partner` so each player watches their own hero. `?relay=…`
points at the Node twin (`node relay/server.mjs 8787`) for local testing.
Honest gaps v1 (filed to QA): no reconnect/rejoin-after-desync mid-game, no
ping display, restart after game over needs a reload, one game (this pilot),
no rollback for jitter beyond the 4-tick buffer.

#546 partial: while WAITING, a dropped socket auto-reconnects with
exponential backoff (`retryDelay` in lockstep.js: 400ms doubling, 8s cap,
6 tries) and the relay's rejoin re-pairs the friend; during PLAY the HUD
shows one-way pad AGE (ms since the freshest remote pad) plus a blinking
STALL n while the delay buffer drains, so lag reads on screen instead of
looking like a freeze; pair and leave get synth blips (peer/gone). Still
open: reconnect mid-play, net-aware restart, tappable join keypad, per-IP
relay auth.

Verify: `npm run netcheck` (relay core + protocol + lockstep determinism +
corrupted-sim IS caught + #546 backoff/age/stall pins) and `npm run netdrill`
(two headless Chromes over real keys: pair, seed, play, desync, friend-left,
dropped-socket auto-rejoin — needs `npm run dev`).

## Link pads (#893) — iPhone as controller

`?pads=1` on this game's URL opens a link-pad room (the PADS pill shows the
4-letter code); phones join at `/retrogames/pad` (enter the code). Each phone
takes the next generic pad slot (#494 rules, see `src/utils/padlink.js`):

- Seat 1 (first phone) is the console-pad route: keyboard events (Arrows +
  Space + B via this game's declared `pad.secondAction`) + analog stick —
  exactly like gamepad #1, so P1 plays on the phone while the iPad is the
  screen.
- Seat 2 lands in onePad slot 2 — `pollP2Select` claims it at hero select
  (press A on the phone), which is the "Gauntlet with two phones" pilot:
  two humans, phones in hand, iPad shows FOUR HALLS.
- Pad state streams ~120/s over a direct WebRTC data channel (unordered, no
  retransmits) signaled through the relay room; if ICE can't pair the stream
  falls back to the relay at ~50/s. The phone pad shows which path plus a
  live ping. A silent phone releases its keys after 1s.

Local test: `node relay/server.mjs 8787`, then `?pads=1&relay=ws://localhost:
8787` on the game and `?relay=ws://localhost:8787` on the pad pages. Rules
gate: `npm run padlinkcheck` (13 gates; mutates to red when the seat→slot
routing breaks).

Honest gaps: no QR code (code shown as text); seat 1's
keyboard route shares slot 1 with the screen's own touch (last writer wins,
same as gamepad + keyboard); `jalfern.com/pad` site-root alias lives in the
jalfern repo, here the pad is `/retrogames/pad`. Ping IS written into the
`retrogames-rec/v1` file (#919): remote seats carry an additive sparse
`ping: [{t, ms}]` trace of the measured link RTT (replay ignores it, files
without it stay valid) — plus the pad page shows a rotate-to-landscape hint
and buzzes on button presses where `navigator.vibrate` exists.

## Voice in recordings (#1247) — the online pilot

Online races record **raw voice per player** into `retrogames-rec/v2` (v1 files
stay valid; replay ignores voice). Each player-device answers one consent
prompt before its mic ever opens ("headsets recommended — tracks don't bleed";
the answer is saved on the track; declining = no audio, the race plays on).
Local captures ride the `__game` contract (DebugKit REC — a scripted
`recordStart()` never prompts: `navigator.userActivation` keeps harness files
clean v1). The **guest's mic streams live to the host** — raw opus chunks plus
its tick clock ride the relay's already-forwarded `pad` type as a `k:'v'`
subkind (sig-style framing, ~6 msg/s vs the 240/s window, **zero relay
changes**), the host assembles them with `makeVoiceInbox()` and the contract
merges everything into its file via `spec.voiceExtra`. Alignment: every track
carries `clock: [{t, ms}]` sampled ~1/s inside the sim — `tickToMs(clock, t)`
puts any pad tick into the audio, `voiceDrift()` reports worst lag from
realtime (proven over a synthetic 30-min throttled session). Guest mic is
released on race end, peer-gone **and unmount**. Re-export is a verbatim
base64 decode (`voiceReexport`) — nothing to transcode for PLAICraft.

Live capture finally wired too: Gauntlet's own loop now banks every sim tick
via `recordLiveTick` at the `doSim` funnel (loop-lock-guarded so a contract
`step()` never double-banks) — a hand-REC during real play is a replayable
file, which it wasn't before (#527 item 1, retro-joined).

Verify: `npm run voicecheck` (40 gates: format, alignment math incl. the
30-min drift profile, wire budget/rate, consent gating; `--mutate` goes red
when the clock stops riding the wire) and advisory
`DEV_PORT=… npm run voicedrive` (headless Chrome: overlay → consent → real
opus bytes → validating v2 file. On macOS it stands in a WebAudio oscillator
stream because TCC kills headless hardware capture; `VOICEDRIVE_HW=1` forces
the fake-device path for Linux boxes).

Honest gaps: guest tracks align to the guest's own tick clock, which matches
the host's file only when recording spans the whole race (start REC at race
start); link-pad phone mics are separate devices and are NOT captured (the
host mic covers seat 0 only in net play); production has no recorder yet —
the transport runs in prod builds today but only DEV/harness sessions save
audio until the Plaicraft sink (#1141) lands.

## Voice feedback layer (#1257)

- **Mic badge** (`src/utils/voiceCapture.js`): `[data-voice-mic]` dot, top-left
  — green `REC` while ANY voice session on the page holds the mic open, grey
  `MIC OFF` while one exists but is declined/denied, removed when the last
  take finalizes. Refcounted, because a page can bank two sessions (recorder +
  online guest stream).
- **VU bar** (`#vc-vu`): ~1.2 s of level meter right after YES — proves the
  chosen input actually hears sound before a 30-min session dies quietly.
  Peak level lands on `window.__voiceVu` (voicedrive pins > 0).
- **Device pick**: the consent overlay carries a `#vc-device` select
  (filled async from `enumerateDevices`; hidden when the list is empty);
  the choice persists in `localStorage['retrogames:voice-device']` and every
  later `getUserMedia` asks `deviceId.exact`, falling back to the default when
  the saved device is gone (headset unplugged must not kill the take).
- **Host consent pill** (Gauntlet): `voice: P2 ✓/✗` bottom-left during an
  online race once the guest's intro/declined message lands — driven by
  `netVoiceIn.voiceState(seat)` (voice.js). Exposed as
  `__gauntletTest.voiceGuest()`.

Gates: voicecheck +4 (voiceState truth table), voicedrive +7 (badge rec/off,
no-badge-pending-consent, badge gone after take, VU bar + signal, picker
present, deviceId reaches gUM). Deferred here, still open on #1257: the
two-page `voicedrive --online` wire proof and the link-pad phone voice stream.

## Auto-capture (#1711 S2)

Offline human quests auto-record: the #1711 consent gate (ConsentGate.jsx,
motion + voice separate, stored 90 days) goes up BEFORE the quest is created,
so the recorder opens at seed-birth and the stored `retrogames-rec` file
replay-verifies from tick 1. The take uploads through sessionStore when the
store capability is live (`GET /status -> sessions:true`; see #1730) and is
stripped to its consented half at upload time. Honest gaps: online lockstep
quests are NOT auto-recorded (the wire owns the seats); a mid-run WATCH seats
the brain but seat 1 stays labelled `human` for the ticks before the takeover.
Same wiring in ShortOrderShout (offline kitchens), TalkMeDown and
RallyCoDriver (offline stages). Proof: `npm run recordcheck` — consent,
identity, store contract, auto-capture, voice clock, and the clap-sync verdict
with its pinned mutants.

## Per-player identity (#1711 audit 1)

Consent, takes and uploads key to a NAME, not the device. The gate asks WHO
(`#consent-name`): saving anything requires a valid name; an unnamed NO
THANKS records a decline under `anon` (decline-only — nothing may upload for
an id nobody owns). `player.js` normalizes ids (" Jon " → `jon`) and keeps
the last-used name at `retrogames-player-v1` as a PREFILL only. Legacy
device-wide grants under `'player'` are no longer consulted, so an old
unnamed YES re-asks (consent is not transferable to a named player). The
take carries the id in the additive rec `player` stamp, `uploadSession`
refuses without a valid name (no-fallback, the #2142 ruling; the store
stays lenient so cached old bundles keep working), and outbox drains consult
consent PER NAME — two humans consenting on one phone reach the store as two
labels; revoking one purges only that pile. Honest gap: a pass-and-play take
carries the label of the human who started the run (seat-level identity is
S2 dataset work).

## Store evidence (#1711 S3 prep)

`npm run plaicraft:evidence` is the acceptance-close command for #1711 once
the R2 bucket binds (#1730): it lists every stored session, downloads it, and
replay-verifies each against its game's REAL sim (Node drivers for gauntlet,
talk-me-down, short-order-shout, rally-co-driver — hash match at every
checkpoint or it names the divergence tick), sanity-checks v2 voice clocks
(monotonic, reaching the run end — the clock the ±50 ms clap proof rides on),
and prints the player/game/length/audio/human-seat table. Exit 2 while the
store is unprovisioned. `--self-test` runs the whole pipeline offline against
a stub store with synthesized sessions for all four titles plus pad-flip
mutants (all must be CAUGHT) — 18/18 today. Rally weather rides new files in
the optional rec/v1 `rules` stamp; legacy files replay under inferred weather
(rain is physics-visible via grip; mist is fog-only and replays bit-exact as
clear — `stateHash` excludes `vis`).

## Clap sync (#1711 S3)

`npm run plaicraft:clap` proves the acceptance line "audio lines up with the
frames to within ±50 ms (prove it with a clap test)" WITHOUT the R2 bucket: a
stub store (relay/core rules) stands in for it via `?store=`, the consent gate
answers YES+YES, and the synth mic (voicedrive's trick, only the sound source
synthetic) fires full-scale claps at known wall-times while the harness
presses ArrowRight at the same instant — the physical clap-and-tap, automated.
The take uploads, downloads back, decodes via WebAudio, and `clapSync.js`
(pure, pinned by recordcheck) pairs every onset with its banked press tick
through the track's own clock. Measured today: worst +21 ms over three claps
(the constant few ms is recorder priming — included, not assumed away).
`--mutate` plants presses 500 ms from their claps and the verdict must go RED
(it does: −481 ms, named pair by pair). Two headless-shell traps solved on
the way, keep them in mind for any future browser audio work: clicks must be
baked into ONE looping AudioBuffer started at t=0 (future-scheduled
BufferSources and ScriptProcessor state both silently vanish in shell+sp), and
the click content must be LOW-frequency noise + sines — the nyquist-crackle of
`sin(k*91)` is what opus loves to eat.

PHONE GRADING (#2056): analyze mode (`--key=`/`--file=`) grades REAL phone
takes differently from the synth run: a phone session is one mixed input stream
where steering, drift and attack-button taps all live, so `matchClapEdges`
(flattens per seat: direction/a/b/start/aim rising edges + |analog| threshold
crossings from pads and raw) pairs each heard onset with the nearest edge in a
±250 ms search window and runs the SAME ±50 ms line over those pairs; presses
with no nearby onset are ignored (normal play in the same take is fine) and
fewer than 3 matched pairs (override `--min=`) is RED, never vacuous green.
The window is deliberately wider than the budget so a phone whose mic trails
the frame clock comes back honestly RED (measured offsets) instead of
ungradeable. `--mutate`'s 500 ms take stays RED through analyze too: the taps
pair with nothing and the report asks "was each clap paired with a tap?".
Pure gates live in recordcheck (phone take green, 500 ms red, 120 ms drift red
pair-by-pair, <3 pairs red, empty red).

## Hero stamp + replay hole (#1711 S6)

Human runs now stamp `rules: { hero, partnerKey }` into every recording
(the seed does NOT fix who you picked — same rule-knob class as Rally's
weather, #1711 S3). `plaicraft:export` / `plaicraft:evidence` /
`plaicraft:outbox` replay builders consume the stamp; legacy files keep
the historical warrior/elf defaults.

Known hole (#1793): occasionally a consent-gate run replay-diverges at a
seed-INVARIANT tick (~570), intermittently, while other takes in the same
session verify clean. Suspect a wall-time float inside hashed state.
Repro: `npm run plaicraft:outbox` (the killed-take scenario dumps any
divergent file to /tmp/forge/outbox-divergent-take.json).

## Golden traces (#2402 — the Apple TV port spec)

`public/traces/gauntlet-{1p,2p,death}.{json,trace.json}` are the committed
golden runs: a `retrogames-rec/v1` pad recording plus the full sim state at
EVERY tick (`retrogames-trace/v1`, `scripts/lib/trace.mjs`). A native port
replays seed + pads and diffs field by field
(`node scripts/goldentrace.mjs diff <golden> <port>`).

- `gauntlet-1p` — seed 1, 1400 ticks: the planner on seat 1 (its absolute aim
  rides the pad's `ax/ay` lane) clears hall 1 at ~t1134 — the level change.
- `gauntlet-2p` — seed 1, 1400 ticks: planner + the CPU partner seat
  (`partnerPad`) on pad 2, hall 1 cleared together — the two-seat contract.
- `gauntlet-death` — seed 2, 1000 ticks: an idle hero worn down by the swarm
  (death t794, respawn t894).

The pad lane is THE one Gauntlet recordings already use
(`scripts/plaicraft-export.mjs` `makeReplayDriver`: `newGame`, `heroFromPad`,
`p2FromPad`), so recordings, PLAICRAFT and the ports share one fold.
Regenerate: `npm run goldentrace record gauntlet`; gate: `npm run goldentracecheck`.

`excludes: ["events", "levelData"]` — `events` is the shell-drained journal
(sounds, toasts); `levelData` is the static `LEVELS[level]` object, fully named
by `level`. Sets and Maps (`smashed`, `revealed`, `tele`) and `_`-keys flatten
to nothing; `stateHash` covers smashed/revealed/explored and the trap state.
