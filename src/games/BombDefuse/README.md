# BOMB DEFUSE — engine notes (#1800, PLAICRAFT S1 fifth title, Part of #1711)

## Look (Rule 1, #11376)

- **Remember:** one bolted steel defusal plate, two seats sharing a single face —
  every fixture recessed into the plate, nothing pasted on top of it.
- **Technique:** vector shapes at screen resolution on canvas 2D — brushed-steel
  plate grain, olive PCB insets, socketed dome LEDs, seven-segment LCD; the pixel
  face is the "Press Start 2P" stencil, never the geometry.
- **Palette and light:** gunmetal plate over olive board, hazard amber and LCD
  green carrying the state; no ambient light anywhere — every glow is a fixture's
  own (LCD bloom, the charge ladder's comet, the amber pre-flash rims).
- **The one thing that gets real care:** the recessed well — seated contact
  shadow, recess walls, corner rivets — so the charge core, keybus and window bar
  read as hardware machined into the plate; the LED charge ladder sweeps one comet
  per step so the core has a heartbeat even before anyone presses.
- **Must not look like:** TALK ME DOWN (same Cold-War co-op lineage, but that game
  is a split-information conversation across a desk; ours is one shared machine
  face both seats reach across) and FIRE CREW (rig hardware too, but per-player
  vehicle cockpits; ours is a single plate with two seat chips and no vehicle).
- **Ours:** the case, dials, keybus and charge core are original hardware designed
  for this game; the Cold-War two-key switch is the feel bar, never a model sheet.

Original co-op simultaneous two-hand defusal pair. **Nothing one hand does
counts**: every step of every bomb carries ONE sync window and demands BOTH
seats inside it. Lineage (design comment on #1711): the Cold-War two-key
switch (Wargames 1983) as a whole game — deliberately NOT the KTNE split-info
line that TALK ME DOWN owns.

## Mechanics (pure engine: `engine.js`, Node + browser)

- **SYNC** — both seats turn their key (A); a lone key holds the window only
  until it expires → strike `SLOW KEY`, keys reset, retry.
- **CUT** — a target color lights; each seat cycles its cutter arm (up/down,
  4 colors) and snips (A). Both blades armed inside the window → wire out.
  Wrong color = **nick** (−2 s, the wire survives); one blade stale past the
  window → strike `WINDOW CLOSED`.
- **VENT** — the seeded holder pins the stabilizer bar (B) while the worker
  seats the swinging gauge needle (A) inside the green zone. Seating while
  unvented = **surge** (−6 s); an unvented step burns the fuse double while
  it waits; a whiffed seat is a **dud** (the sweeping gauge is the penalty).
- **Fuse ledger**: mistakes eat TIME (nick −2 s / strike −4 s / surge −6 s);
  zero fuse = boom. Bombs: 60/50/40 s, windows 75/60/48 f, steps 3/4/5,
  green zone half 190/140/100 (needle units ±1000), needle 2/3/4 °/tick.
- Step 0 of the run is always SYNC (teaches the mechanic); kinds never repeat
  in a row.

## Determinism law

Seed → layout via mulberry32 (`seed ^ 0xB0BB1E5`); every rng draw happens at
**step load** — tick-time logic (partner, window counters) is rng-free, so
recorded pad streams replay identically. Hashed state is **integer-only**: the
needle rides a module-load 360-entry integer sine table, never `Math.sin` at
hash time (the #1793 wall-time-float divergence lesson, applied preemptively;
pinned by a defusecheck source-pin gate).

## Seats

players=1 → the seat-2 **partner pads are emitted inside `step()`** from
fixed cadences (leads stalled SYNC steps, walks its arm to the target and
waits for your blade, holds/seats the vent per step role). An EMPTY seat-2 pad
means nobody home → partner covers; any true field hands the seat to the
human. `solvePads()` drives BOTH seats cleanly (attract autopilot, harness
win gates, evidence synthesis) with load-step jitter — zero strikes by
construction.

## Capture spine (#1711)

Consent (autoRecord) before seed-birth; `armLiveCapture` every build; live
loop feeds `recordLiveTick(pads)` and closes the take with `endRun()` AFTER
banking the final tick. No attract picks → **no `rules` stamp needed**.
`exposeFeedbackState` reports the seed; `seedFromQuery()` accepts it back.
`V` opens the mic — words coach (`voice.js` grammar), pulse the control,
never act (#1247), and every phrase banks a `voiceCmd`. The grammar reads
priority: WARN (wait/no/stop → red frame + blip) > wire-pair colour ("cut the
blue wire") > action verbs (sync/hold/seat — an action beats a colour, and
bare GREEN means *needle to green*) > bare colours > one-to-two-edit mis-hear
tolerance (read→red, blew→blue; 3-letter colours keep a leash of 1 so "said"
stays silent). Urgency words (faster/quick) ride the SYNC pulse. Since #2363
the verb tiers carry the same leash (bent→vent, hole→hold, herri→hurry,
kwick→quick; 3-4 letters 1 edit, 5+ two — "pear" stays silent) and the wire
pair hears its own slips (wier), so "cut the green wier" coaches the wire,
not the needle; defusecheck's voice-grammar + accent-tolerance battery pin
every rung (#1812 item 9, #2363), including the documented HEAT→seat cost.
Live-path proof (#1711): `npm run cooptakes -- --game=bd` drives this spine
phone-shaped — gate up at start, recorder at seed-birth, the fuse ledger ending
the run naturally, the take landing in relaysim and replay-verifying through
`plaicraft:evidence` (seat 0 honest: the #2058 human stamp).

## Dataset model (#1712 S2 — `model.js`)

`model.js` is THE seat-senses definition: 35 features per tick per seat
(`FEAT_NAMES`), the same doctrine as Gauntlet/FloorBoss — what a player at this
seat can NOTICE. Bomb Defuse splits EFFORT, not information, so both seats read
the shared panel (fuse ledger, step kind, window bar, target one-hot + the
shortest cutter walk, needle/zone/in-zone, both seats' latches) plus their own
role facts (`holderIsMe`, `myAsk`/`partnerAsk` from engine.seatAsk) and the
autoregressive prev-pad. The S2 dataset featurizes through it
(`ADAPTERS['bomb-defuse']` in `scripts/plaicraft-dataset.mjs`): takes
replay-verify against their checkpoints with THE engine, then carry THESE
features — a trained seat can never eat one world and play another. The gate
proves in `plaicraft:datasetcheck` (fixture carol verifies with 35 feats; the
adapter-bypass and leak-reopen mutants go RED).

## Model seat (#13145 — `policy.js` + `bombdefuse-train.mjs`)

The WATCH seat's second brain: `?brain=model` seats the trained BC policy
instead of `solvePads`. The seat laws are untouched — take-back, the #1656
online no-op and the run-end release are the shared upstream WATCH gates; the
brain only swaps which pads are chosen while the seat is seated. The sim never
learns a model exists: THE one pad out, like every other seat source.

- **Trainer** — `npm run bombdefusetrain` (`scripts/bombdefuse-train.mjs`,
  learnedwalk precedent #1205; retrogames-rl #2394 stays the canonical
  cross-machine path). Deterministic mulberry32 takes, replay-verified against
  THE engine's checkpoint hashes, pre-step `featurize` rows (the deployment
  conditioning — ONE definition), Adam BCE, weights quantized to 4 decimals
  BEFORE grading, held-out seeds 100..107 scored once. The label source is the
  **sharp-hands crew**: engine-true two-hand play whose decision rules are
  functions of the BINARY features (immediate SYNC press, toggle-cadence CUT
  cycle on the autoregressive lane, full-zone VENT seat). The solver's
  staggered rhythm labels rules a 16-unit net cannot represent — it clones into
  smeared sub-threshold marginals that never fire (traced deadlocks); binary
  rules carve sharply. Guard: held-out wins ≥ 75% or no file is written.
- **Seat** — `createModelPolicy()` in `model.js` (Gauntlet #1625 forward
  shape: tanh hidden, sigmoid outputs, 0.5 threshold), banks its emitted pad
  into `mem.pa` (the intent lane the rows were trained with), `reset()` on
  re-seat.
- **Witness** — `npm run bombdefuseseatcheck`: the shipped file is exactly the
  file that was scored (quantization + meta), the deployed seat reproduces the
  held-out grade deterministically, `decide()` is hash-pure (the brain holds no
  game state — nothing to steal a hand with), pads are always the dpad-six, and
  the zero-weight mutant injection point answers all-false.

## Online room (#1819 — `net.js` + shared Lobby)

Two boxes, one bomb: `?net=host` opens a DEFUSE CREW room, a friend opens the
join URL (QR/entry card) and the host kicks with SPACE. The wire is
lockstep-by-sampling-law (#531), same shape as the other four co-op titles:

- `go {seed}` — one seed, both boxes run the same deterministic sim (the
  seed-pure integer engine made this free).
- `pad {k, mm}` — each box samples its own seat every tick, `PAD_DELAY = 8`
  ticks ahead of the sim, batched `SAMPLE_EVERY = 2`; tick k does not run on a
  box until the peer's mask for k is in.
- `hs {k, h}` — whole-sim hash every `HASH_EVERY = 60`; mismatch freezes the
  guest, `res {e:'req'}` → host snapshot `res {e:'snp', i/z/p}` chunked under
  the 512 B relay budget; the guest restores at the SAME tick with pad streams
  PRESERVED (samples already sent are final — the sampling law). The snapshot
  carries the rng counter (`rng.x()`), the one thing the seed can't rebuild
  mid-run.
- A walkaway is not a crash: `DROP_GRACE = 30` stalled ticks demotes the dead
  seat and the engine's partner emitter takes it **on both boxes** (`players`
  flips to 1) — the run burns on with a CPU partner. If the guest survives the
  host, its own pads drive seat 0.
- **An in-flight reseat (#1838):** a partner that reopens the join URL mid-run
  rides a hand-back instead of waiting for the next `go`. The returner asks
  `res {e:'rejoin'}`; the host answers `res {e:'back', k:backTick}` + the
  usual snapshot chunks + a `pad` **backfill** of the masks it sampled while
  the socket was gone (late delivery is legal under the sampling law; absent
  pads are fatal — the returner could not tick without them). The guest
  rebuilds at the host's tick (`reseatBase` re-bases its own buffers; REMOTE
  preserved) and both boxes flip `players 1→2` on the SAME sim tick (`backTick
  = stamp + RESEAT_LEAD`) — flip tied to tick, never wall clock, so hash
  equality survives it. Until the flip `assemble()` keeps seat 1 for the
  partner, and the solo survivor KEEPS PUMPING its pads (a returner can only
  climb back onto a live stream). Hand-back patience is `RESEAT_WINDOW = 180`
  **stall ticks** — the sim tick freezes while the host waits, so a tick-based
  window could never expire (the frozen-clock trap, pinned by gate 7c). A
  returner that never pumps demotes again through the normal stall law.
- Pure core: `net.js` imports no DOM/WebSocket — `scripts/defuselinkcheck.mjs`
  proves codec, lockstep, jitter, walkaway, resync and rejoin in plain Node
  over `relay/core.js` rules; `scripts/defuselinkdrive.mjs` rides a real
  relay (`relay/server.mjs`) with two headless browsers, real keys and a real
  tab-close walkaway. On #1622 `--single-process` boxes the drive falls back to
  one persistent context with two tabs (a second isolated context aborts sp
  browsers) — still two JS runtimes, two relay sockets.

## Verify

```bash
npm run defusecheck                      # 345 gates: rules, ledger, replay, slack, source pins, key-turn feel, gauge redline, first-VENT coaching, the first-vent teach panel, powered-device bed, window pre-flash, active-seat chips, the boom FX, the win tally, the attract marquee camera, the accent-tolerance battery, the haptics, material families + rack clank
npm run defuselinkcheck                # 75 gates: online protocol incl. in-flight reseat (7b/7c/7d)
CONTRACT_ONLY=bomb-defuse npm run contractcheck
DEV_PORT=5178 npm run plaicraft:evidence -- --self-test   # fifth-title synths + mutants
npm run defusedrive                      # real-key drive: start→play→bed/pause→boom→restart (+coach, press-tick, pre-flash, win-salad, teach-panel, attract marquee cuts)
DEV_PORT=5173 npm run watchcheck -- --only bomb-defuse   # WATCH pilot: seat/advance/takeover/re-seat/resume/release + 5 source pins
npm run bombdefuseseatcheck            # model-seat witness (#13145): shipped-file identity, deterministic held-out grade, hash-pure decide, dpad-six pads
npm run bombdefusetrain                # regenerate policy.js (deterministic; guard: held-out ≥75% or no write)
npm run defuselinkdrive                # two browsers over a live relay: join→lockstep→hash→walkaway→in-flight reseat
```

Mutants (harness can fail): disable the SYNC-clear condition in `engine.js`
(`gs.keys[0] && gs.keys[1]` → add `&& false`) → defusecheck drops to 38/53,
red on the gates that name it. Restore → 53/53.
Key-turn feel mutants (#1812 item 2, the `TURN` block in `engine.js`):
`STAGGER: 0` (no seat lag) → the stagger gates go red; `K: 1, D: 1` (no
spring — teleport returns) → lag/overshoot/settle/click gates red; `RATCHET: 1.2`
(detent unreachable) → the click gates red. All three kill named gates; restore
→ 72/72. `defusedrive` re-proves the law in a real browser tick-exact: seat-1
truth ON while the pose is still 0 (STAGGER hold), a mid-swing frame, then
home (|pose−1|≤0.06) under the held truth.
Gauge redline mutants (#1812 item 5, `pegNeedle` in `engine.js`): passthrough
clamp (`drawn = raw`) → sweep + full-scale + hash-adjacent gates 3 red; always-
hot (`hot: true`) → the two cold-ride gates red. Both die on restore → 83/83.
View: `index.jsx` VENT gauge rides `peg.drawn`, and only while hot the bezel
shakes (±1.6 px per frame) and the red arc at d≥60 glints through the glass.
`npm run defuselinkcheck -- --mutate` kills the walkaway demote → its 4 gates
report the freeze instead and the run dies with a dead seat (the law has teeth).
`npm run defuselinkcheck -- --mutate-reseat` kills the shared players flip →
the seat never comes back, the partner carries the whole rest of the run and
the fuse dies — 7b's flip/players/finish gates go red (the hand-back has teeth).
Coaching mutants (#1932): `pulseBar: named && isHolder && !gs.held` →
`pulseBar: false` reddens the ring gate; `if (!gs || gs.done || taught)` →
`gs.done && taught` reddens the two silence gates (a coach that never stops
teaching is not a lesson). Restore → 105/105.
First-VENT coaching (#1932): `hud.ventTaught` latches on `sealed`; until then
`E.ventCoach` (pure, hash-clean) grows a teach card under the READ-STEP plate
naming YOUR seat's job and pulses the control that must move (amber bar ring
until pinned, green gauge ring + `TAP!` when the needle crosses the zone).
`__bdTest.coach/ventTaught/probeStep` expose it for `defusedrive` (5 gates:
role naming, ring pixels before/after the pin, latch + quiet-after).
First-vent TEACH PANEL (#1812 item 1): the plate names YOUR job, but a phone
newcomer still has to map seats onto the physical bomb. `E.ventPanel(gs, taught)`
(pure, hash-clean) is the full-panel law: at the run's FIRST untaught vent it
titles both roles with seat, side (LEFT/RIGHT = seats 1/2 as drawn) and the REAL
keys (seat 1: B / HOLD PAD + SPACE; seat 2: G + F). `index.jsx` paints it over
the board from the verdict only, and any input lands-while-due dismisses it for
the run — `dismissPanel` consults `panelUp` (the LIVE law: play + vent due +
seal latch), not last frame's paint, so a press landing the tick the vent loads
dismisses before the first paint, while keys turned BEFORE the first vent never
preempt the lesson (a pad tap reaches this law as its synthetic keydown);
`newHud` re-arms per run, the seal
(`ventTaught`) silences it too. The press still lands on its control: the panel
is a caption over the live board, not a modal that eats the input. Mutants:
always-null reddens the 23 teach gates; dropping `|| taught` reddens the
taught-crew silence gate; unwiring the keydown dismiss reddens the pin.
`__bdTest.panel/panelGone` + `defusedrive` prove it live: the panel rises at
seed 7's first vent naming the sim's holder, one genuine (unmapped) KeyJ
dismisses it without acting, a later vent in the same run stays quiet, and a
new run re-arms the lesson.
Powered-device bed (#1812 item 10): `sfx.bed` hums a sub-bass triangle every
`BED.EVERY` (30) shell ticks while the play screen is armed; `bedHz(secs)` (pure,
in `audio.js`) sits at BASE 55 Hz until 15 s, +3 Hz per second gone, capped TOP
98 Hz; `pumpBed` (index.jsx, both tick paths) ducks while `hud.boomT > 0` and
never runs outside play/pause-live. `__bdTest.bedPings` proves it live. Mutants:
flat `bedHz` (always BASE) reddens the climb + cap gates; dropping the boomT
condition or a tick-path call reddens the pins. Restore → 119/119; drive 22/22.
**Paused-crash fix found on the way (was red AT MAIN):** the overlay was passed
`gameEntry=` while `PauseOverlay` takes `game=` — any Escape during play crashed
the whole app (`{game.label}` on undefined, pageerror + React tree gone). Fixed
to `game={entry}`; defusecheck pins the prop, the drive rides pause/resume live
(tree alive after Escape, bed frozen while paused, awake after resume).
Drive notes (#1932 session): two #1812 gates went red on this box AT MAIN
(`defusedrive` 2026-11-10) and were re-anchored — the press-tick reads now
park at a clean baseline and capture the whole spring INSIDE one sync
evaluate (the old shape measured puppeteer round-trip; an instant-consent
restart lets the partner lead before the probe), and the coach join taps only
after the partner's key is visibly turned (blind Space spam was a self-strike
farm). The same run also fixed a latent crash: the guest reseat hud literal
dropped `turn`, so `drawScene` read `undefined` on the next frame — main's
linkdrive errors there (pageerror ×3), this branch is clean.

Window pre-flash (#1812 item 4): the SYNC WINDOW bar only appears after a
seat acts (`drawWindowBar`'s `hold > 0`), so before the first press the window
was invisible. `E.preFlash(gs)` (pure, hash-clean) names what an UNTOUCHED
step asks — SYNC barrels, CUT arms, VENT holder bar — and `index.jsx` rings
those controls with a pulsing amber rim until any seat touches the step
(key / blade-cycle / bar-pin = touched; that tick the window bar takes the
shift). Per-window law: every step of a clean run flashes at its load. VENT's
rim shares the coach ring geometry and yields to it while the first-vent
lesson is still untaught. Mutants: always-null reddens the five load-flash
gates; never-null reddens the three retire gates; ignoring `gs.held` reddens
the VENT pin gate; ignoring `gs.sel` reddens the cycle-counts-touched gate.
All four die by name; restore → 136/136. `defusedrive` live-gates it after a
fresh `start` (rim law answers at load, retires on the partner's first lead).

Active-seat chips (#1812 item 7): the strip said WHO sits (P2 CO-OP/CPU), never
WHO IS ASKED. `E.seatAsk(gs)` (pure, hash-clean) names each seat's outstanding
debt for the live step: SYNC/CUT ask BOTH and a seat leaves the list the moment
it answers (key turned / blade armed — latches never re-light); VENT splits the
roles — the holder owes until `gs.held` reads true (level law: release re-lights),
the worker owes until the seal. `index.jsx chipInk` paints it: the P-chip under
each seat's control carries its debt's color steady while that seat owes — SYNC
amber, CUT green (both in phase), VENT holder amber / worker green; the HUD
strip's P2 chip turns steady too, so a CPU partner's debt is visible. Paused
mutes the chip. (#5465: the ink used to blink to a dim twin that measured
~1.1:1 on the steel — invisible for half of every blink. Printed text stays
steady and legible; the LAMPS — fuse plate, strike bank, pre-flash rims — keep
the blink.)
Mutants: holder debt ignoring `gs.held` → the pin + won-run gates go red;
both-true-always reddens the answered gates. Restore → 154/154. `__bdTest.seatAsk`
exposes the live law for the drive harness.

The boom (#1812 item 3): the trope films it — on the boom event the case LID
blows off (tumble + gravity + fade, paint-frame physics), nine brass SHRAPNEL
fragments arc out on long parabolas (heavier than the tap-sparks), and the
chassis takes five soot DECALS that ride into the next run: `scorchDecals` is
module-level on purpose — a restart does not wash the bomb clean, only unmount
does. All of it is view: `spawnBoom` reads only `Math.random` (the ART.md 5
allowance for juice) and never `gs`; the engine is untouched, the hash law
stands. `__bdTest.boomFx/boomNow` expose it; defusecheck pins spawn-wiring,
gs-free spawn, module-level decals, gravity, and hash-invariance (mutant:
unwire `spawnBoom(hud)` → the spawn gate reddens, 163/164). `defusedrive`
rides it live: lid+shrapnel in flight 150 ms after the kill, FX riding across
the screen change, next run opening scorched but lid-free — 26/26, zero page
errors.

Win tally (#1812 item 6): the WON screen no longer dumps the raw score — it
RECAPS like the arcade does. `gs.bombs[i].earned` accumulates wherever points
are paid (`advance()`: +50 per step, +500 + fuse-bonus per bomb), so the ledger
is honest by construction: the lines sum EXACTLY to `gs.score`. `earned` rides
no hash input and never enters `simState` — replay hashes are byte-identical
(pinned). `E.winTally(gs)` (pure) hands the view its three lines;
`E.tallyFrame(values, ms)` is the playback law — line i rolls 0→value over
`TALLY.ROLL` starting at i×`TALLY.LINE`, the TOTAL rolls last over
`TALLY.TOTAL`; every roll is monotonic, capped, and lands EXACTLY (`landed`
counts home-lines, +1 for the total). `drawOver` paints from the frame only and
dings via `sfx.tally(i)` (rising, one per landing); entering over re-arms the
ding counter. `net.js` carries `ez` in the resync snapshot so a guest's recap
tells the host's story (missing `ez` = old host = zeros, honest by omission).
Any key still retries after the 700 ms lockout — impatient crews skip the
salad. Mutants: dropping an `earned +=` reddens the score-delta + sums gates;
always-live `winTally` reddens the empty-ledger gate; dropping the roll's f-clamp
reddens the never-rewind gate; all die by name. Restore → 185/185;
`defusedrive` proves it live: lines sum to the score, salad still rolling when
the screen lands, TOTAL on the score within its window — 29/29.

Attract marquee camera (#1812 item 8): the demo self-played the solver, but the
whole case at 1x under the title band made the two-key turns — the small parts
that ARE the game — read tiny. `E.attractCam(gs)` (pure, hash-clean) is the
cut law: INTRO holds the wide establishing shot; then the camera films what the
live step is asking — SYNC the key pair, then the barrel of the seat that still
owes its turn (`late-key`), back to the pair when both are in; CUT the arms,
then the armed arm, then the snip ON the target cable (x tracks the colour);
VENT the holder's bar until it pins, then the gauge for the seat. Because the
solver works every kind, the shot cycles per step — every beat of the demo gets
its hero frame. `index.jsx` eases `camRef` toward the verdict at 0.07/frame
(paint physics) and draws the case through `center→scale(z)→focus`; the dim
lifts 0.66→0.42 while zoomed so the hero reads; a new attract loop opens wide.
One message at a time still holds. Mutants: gutting `attractCam` to always-wide
reddens 16 gates by name; replacing the ease with a snap reddens the ease gate.
Restore → 290/290. `__bdTest.marquee` exposes shot + eased cam; `defusedrive`
watches a 9 s demo loop live: named cuts only, z reaches 1.44, the loop cycles
through wide/keys/late-key/gauge — 39/39.

## Online fold-in (#1812 items 1, 2, 4): the LINK PILL
Mid-run online play flew blind: room code + peer state lived only in the
Lobby/attract, the kick and the mid-run re-seat landed silent, and after a
walkaway demote the survivor lost its YOU tag. Now `E.netPill(info)` (pure,
engine.js — shell facts only, never `gs`) is the law: no code → no pill;
a returning seat reads **LINK RETURNING** (amber) before anything; a demoted
crew reads **CPU PARTNER** (red) before jitter; ≥ `LINK.SHAKY` (8) stalled
ticks reads **LINK SHAKY** (amber); whole wire reads **NET ·CODE· LIVE**
(green, code clamped to 4 chars). `drawHudFrame` paints only the verdict,
centered in the bottom strip; `__bdTest.netPill()` exposes it for drives.
`sfx.crew()` (rising C-E-C) sounds on the kick (CREW LINKED) and the #1838
flip (PARTNER RE-SEATED) — the shared Lobby chime only covers the attract
overlay, so these two moments were the silent ones. Solo survivors re-tag:
`youSeat = solo ? 0 : ...` — the survivor's keys drive seat 0 (loop law),
so the YOU tag stays honest. defusecheck 185→201 (law + precedence + code
clamp + shaky threshold exact + hash-lacing invariance + view/chime pins).
Mutants: drop the solo branch → the demote + tone gates die by name;
restore → 201/201.

## Honest gaps (filed to QA as the polish pass)

- **CLOSED by #1838**: online mid-run rejoin landed at the next `go`, not
  in-flight — the hand-back (`rejoin`/`back`/backfill + shared flip) seats the
  returner mid-run; linkcheck 7b/7c/7d + defuselinkdrive prove it.
- **CLOSED by #1637 batch 12**: the WATCH seat shipped — Y seats `solvePads`
  (the same two-hand crew defusecheck wins 40/40 seeds with) driving both
  seats; any input takes back your hand, online play no-ops the seat.
  watchcheck pilot + 5 source pins prove it. **CLOSED by #13145**: the model
  seat — `?brain=model` seats the trained BC policy (`policy.js`, 8/8 held-out
  wins, zero strikes); the seat laws are the shared upstream gates, and
  `bombdefuseseatcheck` proves the brain half.
- **CLOSED by #1932**: VENT role coaching — the first vent of a run now teaches
  YOUR seat by name (`YOU HOLD THE BAR` / `YOU SEAT THE NEEDLE`, keys included),
  the bar that must be pinned pulses until it IS pinned and the gauge pulses
  `TAP!` exactly on the sim's zone; the lesson latches on the first seal
  (defusecheck +22 gates incl. hash-purity, defusedrive 5 live gates with ring
  pixels). On phones the HOLD pad finally arrives with a lesson that says what
  it is for. **CLOSED by #12080**: the pad label itself — the B face now wears
  the situation's verb through the #8296 pad-verb store (`PIN` at the holder's
  vent moment, the registry `HOLD` everywhere else), and the holder is THIS
  browser's seat (seat 0 solo/local, `mySeat` online — a guest's pad says PIN
  at a seat-1 vent too). Faces fall back to the registry on unmount.
- **CLOSED by #2357**: the boom now breaks the BODY — chunk-of-bomb shrapnel
  physics. 4 steel-plate chunks (plate colour + highlight lip + the chassis
  rivet motif, 16-38 px — clearly heavier than the 2-5 px spark dots) spawn
  from the real chassis rect (`BOMB_BODY`, single-sourced and reused by
  `drawBombView`'s plate fill), get kicked radially OUTWARD from the blast
  centre with an upbias, fall under gravity 0.32/frame (between the spark
  dots' 0.3 and the lid's 0.35: this is heavier metal), and hit the deck at
  y=322 with a damped bounce — 0.45 restitution, friction skid, two bounces
  — then settle and fade where they land. Lid and spark-shrapnel now anchor to
  the same geometry, so the whole burst emanates from the object. All
  paint-frame physics, Math.random-only — `spawnBoom` still names no sim state
  and the hash is untouched (the clean-run replay pin holds). Proof:
  defusecheck +10 source pins (spawn-from-rect, radial kick, size floor,
  gravity, bounce law, settle law, hud/probe wiring); defusedrive gates the
  live 4-chunk launch, a real ground bounce mid-flight, and expiry across the
  restart.

- **CLOSED by #2363**: per-material fragments — each chunk rolls a family
  (steel chassis, bakelite arm panel, brass step-dot fittings, fuse glass) and
  tears from that family's source rect, so a shard reads as the part it came
  off: steel keeps the rivet motif, bakelite is matte brown with a panel seam,
  brass is gold with a hard specular line, glass is a pale translucent wedge
  with a screen-space sparkle tail (the only family that glints). Rack clank —
  chunks that fall onto the lamp bank / step-dot bank / cutter-column
  silhouettes CLANK off the top edge (damped 0.34 deflect + 3 spark dots)
  instead of ghosting through; `hud.banked` counts it (`boomFx.banked`), and
  `__bdTest.clankProbe` proves the law deterministically. Chunk-count variety:
  BOMB 1 spits 3 chunks, growing `Math.min(6, 3 + bomb)` — later bombs feel
  bigger. All view-only (Math.random, no sim state; the hash pins stay green).
- **CLOSED by #2363**: voice grammar accent tolerance — the verb tiers (and
  the warn + wire tiers) now ride the dmax leash the colour rescues already
  used: 3-4-letter words 1 edit (bent→vent, hole→hold, bear→bar, waite→wait,
  wier→wire), 5+ two (herri→hurry, kwick→quick, neddle→needle, stabilise).
  Measured, not guessed: the mishearing battery in defusecheck pins 40+
  rungs including the misses that stay OUTSIDE (stahp, seated, pear, tear —
  widening the 4-letter leash to 2 would let "heat", "waist" and "farts"
  coach) and the one documented cost (heat→seat, 1 edit from SEAT — the same
  leash that saves hole→hold; a coaching pulse, never an action, #1247).
- **CLOSED by #2363**: haptics — strike/surge/boom/defused buzz through
  `navigator.vibrate` (permission-free on Android, absent on iOS Safari, so
  `buzz()` probes touch + API and never blocks): strike [40,60,40] double
  thump, surge [100] one heavy thud, boom [120,60,200] the big decaying one,
  defused [30,40,30] the clean tick-out. The sound still tells the whole
  story; the buzz is the weight. Pinned by defusecheck source gates.
- **CLOSED by #12080 (gap-0 slices 1-3) — round 1 scout (#12033, slot c): the
  phone-portrait plate was a 223 px band and its words were 3-4 px.** At
  390x844 the 640x360 face
  letterboxes to a ~223 px strip with ~300 px of dead black above and below
  it, so everything the plate paints at 7-8 px lands at 3-4 screen px: the
  step name, the TARGET colour word, the coach lines, the seat chips and the
  SYNC WINDOW label are unreadable; only the fuse LCD and the strike banner
  carry a phone player's eye. A player on a phone is playing by squinting at
  the clock. **Stage, not a one-liner** — but the first slice landed
  (#12080): THE RELAY BAND. The dead space under the letterboxed face now
  carries a portrait-only cabinet-hardware strip (RelayStrip — brushed grain,
  corner rivets, the case's own palette) that relays the five unreadable facts
  at phone sizes: step name + verb, the TARGET colour word with its wire-tint
  chip, the SYNC WINDOW label + value, the seat chips with chipInk's debt ink,
  and the first-vent coach card. Pointer-transparent (#1673 law), play screen
  only, and the face stays 640x360 byte-for-byte — the one-shared-machine-face
  look page holds. The second slice (#12080 gap-0) relayed the **first-vent
  teach panel** itself: while the panel is up the strip carries
  `E.ventPanel`'s own rows — bar + needle in the VENT chip inks (holder amber,
  worker green), both subs at 8 px, the dismissal line — REPLACING the coach
  card (the panel is the superset lesson, #1812 item 1), with the face's own
  `· YOU` tag law (loop-stashed `hud.youSeat`, never a second seat law). The
  face is untouched; the phone leg of defusedrive (390x844 touch context)
  walks the solver to the first vent and reads the rows out of the DOM. The
  third slice relayed the **result card**: the strip mounts on the over
  screen too and answers `gs.done` — KABOOM / ALL BOMBS DEFUSED in the
  card's inks, the reason line (`THE CLOCK WON ON BOMB n` / `CLEAN RUN · NO
  STRIKES` / `RUN CLEARED · STRIKES n`), the win tally rolling on the face's
  own clock (`E.tallyFrame` over `overAtRef`, landed rows in the face's
  green), TOTAL, the record line (`TOP` / `NEW CABINET RECORD` from
  `topRef`/`newRecRef` — never a second law) and the retry line steady (the
  blink is the face's attention device, readability the relay's job). The
  face is untouched in all three slices; defusedrive's phone legs walk a
  forced boom to the KABOOM card and a solver win to the salad's landing and
  read the rows out of the DOM. The entry screens' 7-8 px marquee and
  crew-size rows stay as they are: the RotateHint card and the tap-to-start
  law carry a phone player through them, and no play fact lives there.
- **SHIPPED (#12033): the phone crew screen was dishonest for
  touch.** The CO-OP tile was not a touch target — tapping it (or anywhere on
  the select screen) silently launched SOLO with `players: 1` and no
  feedback — and the instruction rows taught `ARROWS PICK — SPACE STARTS`
  plus `P1 ARROWS+SPACE+B · P2 WASD+F+G` on a device with no keys at all.
  Now a coarse-pointer device reads `TAP SOLO TO START · +CPU PARTNER` and
  `CO-OP NEEDS TWO KEYBOARDS — DESKTOP ONLY`, the CO-OP tile sub-line says
  `DESKTOP KEYBOARDS`, and a tap on the CO-OP tile refuses honestly (a
  `CO-OP IS A DESKTOP CREW — THIS RUNS SOLO +CPU` note + the dud) instead of
  launching the other crew. Desktop is untouched. Proof: defusecheck source
  pins + a phone leg (CO-OP tap stays on select, SOLO tap starts the run).
- **SHIPPED (#12033): the solo first-vent panel taught keys for a
  crew that is not on the table.** `ventPanel` printed `P2 PINS THE BAR —
  RIGHT SIDE — G KEY · KEEP IT DOWN` in SOLO, where seat 2 is the CPU partner
  — a lesson in pressing a key nobody has. Solo rows now name the seats as
  they are: the human's row keeps the human's keys (`YOU PIN THE BAR — B KEY
  / HOLD PAD` / `YOU SEAT THE NEEDLE — SPACE WHEN NEEDLE CROSSES GREEN`), the
  partner's row reads `CPU PARTNER PINS THE BAR — IT HOLDS THE BAR FOR YOU ·
  NOTHING TO PRESS` (mirrored when the CPU seats), and the view's `· YOU`
  tag rides seat-name rows only. CO-OP keeps the seat+key law untouched.
  Proof: defusecheck solo-law gates (both holder sides, both seeds) + the
  parked-vent screenshot.
- **SHIPPED (#12033): the win card praised a strike-eaten run as
  CLEAN.** The sub-line was unconditionally `CLEAN RUN · STRIKES n` — a
  scouted run that ended `CLEAN RUN · STRIKES 12` with eight lit strike
  lamps contradicting it on the same frame. Now: zero strikes earns
  `CLEAN RUN · NO STRIKES`; any strikes get the ledger, `RUN CLEARED ·
  STRIKES n`. Proof: defusecheck source pin + a strike-run win card.
- **CLOSED (#12138): the cabinet has memory.** `arcade.bombdefuse.top` lives
  behind try/catch (the Joust law — private mode forgets, never throws),
  loaded at mount and live-updated the moment a run's score passes it (a tab
  closed mid-run still keeps the best), re-armed per run so the over-card can
  wear NEW RECORD, with the TOP line on the over-card and the title band once
  a record exists.
