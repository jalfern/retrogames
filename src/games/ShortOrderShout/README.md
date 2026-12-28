# SHORT ORDER SHOUT — engine notes (#1248)

## Look — SHORT ORDER SHOUT

Remember seeing: an all-night diner from above — cream-and-brick vinyl checker
floor, one steel line of stations along the top wall, a long wood pass counter
splitting the kitchen, four little cooks in coloured aprons bobbing over the
checks while dot-matrix tickets hang on the rail.

Technique: code-drawn sprite sheets only (`art.js`), 24 px tiles over a 12 px
checker with top-left bevel and family-tinted flecks; 16x22 cooks, four walk
frames, ink-outlined with a shadow that stays on the floor under the step.

Palette/light: muted brick `#a04636` / dusty cream `#d8cba6` floor under flat
tungsten (#9917 gap #4: the loud `#bf4130`/`#ecdcae` pair swallowed the actors;
same families at quieter values, family-tinted flecks kept under 0.20 alpha);
lightened steel blue-grey equipment row with a 1 px ink separating edge where
the maroon band ends on the cabinets, steel-rimmed cooktops; the pass counter
carries plate stacks and clipped slips at fixed columns; accents only in fire
yellow, water blue and ticket paper. One bevel direction everywhere: lit top-left.

Real care: the cooks — silhouette, apron seat colour, walk bob, grounded shadow.

Must not look like: IRONKEEP (no stone-and-hero fantasy palette) or SUPER MARIO
BROS (no sky-and-hill cartoon). No gradients, no anti-aliased curves — every
pixel on the 24 px grid.

Original co-op cook-up: an all-night diner cut in two by a pass counter.
1–4 seats via the player-slot rules (#494): seat 1 is you, seat 2 can share
the keyboard (WASD + F/G), CPU cooks play by the same pads a human emits,
and any seat can be a model through the contract. Pure sim:
`src/games/ShortOrderShout/engine.js` (Node-importable, zero DOM).

## Kitchen map (13x7 grid, 24 px tiles)

```
row 0   COOLER(0-1)  BOARD(4)  BURNER(6,7)  POT(9)  TAP(11)   <- wall row
row 1-2 the LINE walkway (station fronts are row 1)
row 3   PASS COUNTER cols 0..10 solid; the gap is cols 11-12
row 4-6 the PASS side; service WINDOW at (0,5)
```

Cooks never cross the counter except through the gap. Tossed items fly OVER
it (only walls stop them) — the runner at post (6,4) catches line throws.

## Core rules (all tick-deterministic; all randomness from `mulberry32(seed)`)

- **One item per cook.** A = contextual use of the cell you face; B = toss.
- **MELT**: bun on board → tomato sliced on it → seared patty → carry/slide
  to the window. Tomato garnish pays +25.
- **SOUP**: potato into the pot, tomato → rolling boil needs TWO stirs spaced
  < 80 f; miss a stir window and it boils over (ruined pot: rinse, refill).
- **Burners**: sear 210 f → ready window 180 f → burnt → FIRE; fire spreads
  to the sibling burner after 360 f. Cup of water from the tap douses it.
- **Dirt**: anything landing on the floor goes dirty; stations refuse dirty
  ingredients until rinsed at the tap.
- **Tickets**: first at 2 f, then every ~10–16 s (faster late); 3 open max;
  serve = base (100/120) + tip (0–100, remaining fraction). 3 expired =
  fired. Shift = 9000 ticks (150 s), quota 900 = CLEAN SHIFT.
- `state.hash` = FNV-1a over the serialized sim (never over `fx`, which is
  render/audio sugar).

## CPU cooks (the attract demo, the partner, the RL sparring seat)

`cpuPlan(gs, seat)` ranks jobs (serve > fire > pot > grab seared > board
carry > sear > actionable-restock) and emits ONLY pads; `makeCpuEmitter`
walks a BFS path (seat-parity order to dodge mutual deadlock), holds each
direction press until the move actually lands, bumps to face the station,
then taps its action. With a partner, seat 0 plays LINE and throws finished
dishes south over the counter to the seat-1 RUNNER waiting at (6,4) — the
same hand-off humans are designed to do. `needs()` + `actionable()` gate
restocking so cooks never stockpile what no station can accept.

Known CPU reference results (engine seeds): 2P CPU pair reaches quota on
8/8 checked seeds; solo on >=6/8 (the solo tax is the counter circuit).

## Harness

- `npm run soscheck` — 30 engine assertions (layout, determinism, the whole
  soup/burner/dirt/serve rulebook, win, solo slack) + browser boot, contract
  determinism and frame checks. Needs `npm run dev` (DEV_PORT, default 5173).
  `SOS_SKIP_BROWSER=1 npm run soscheck` skips the browser half.
- `npm run sosplay` — real-key drive: attract→select→play, walk + grab with
  real keystrokes, drawn pixels must agree with the sim position, firing,
  restart, pause; zero page errors. Screenshots land in /tmp/forge.
- Mutant proof: neuter `p.stir < p.need && p.since >= STIR_GAP` (boil-over)
  and soscheck goes red on "unattended boil => ruined"; restore = green.
- `npm run contractcheck` includes `short-order-shout`
  (`scripts/lib/contractGames.mjs`).
- DEV hooks: `window.__sosTest` ({state, screen, start, press, release}).
  `window.__game` per the standard contract; `sources()` reports the live
  seat kinds so captures record `retrogames-rec` headers correctly, and the
  contract's #1247 voice path banks raw per-seat mic audio (consent prompt
  on real activation) into v2 files.
- #1711 live take proof: `npm run cooptakes -- --game=sos` drives the whole
  spine phone-shaped — consent gate at start (switches off, name required),
  recorder open at seed-birth, real keystrokes banked, the shift ending by its
  own whistle, the take landing in relaysim and replay-verifying through
  `plaicraft:evidence`.

## Polish pass #1292 (QA studio, 2026-10-31)

All renderer/audio, engine untouched (tick hashes unchanged): 2-frame paddle-walk
with smooth glide + turn squash; tossed items spin, catches flash a ring + pop;
serve plates flash + window bump + `+pts` float; quota completion slams a big
stamp. Fire drifts smoke + embers (distinct fast-blink `!` border), ruined pot
smoulders with a slow-blink bubble squiggle — alarm patterns differ by rate AND
shape for color-blind players. New tickets slide in with a bell ding; ketchup
bottle tip-meter tracks the 5-serve streak; attract teases `"CALL OUT ORDERS"`
(voice stage); the seat-select screen states out loud that touch drives seat 1
only (seat 2 wants a keyboard). A 4-bar synthesized diner loop (`dinerBar`,
audio.js) plays under gameplay, ducked ~3 dB while any alarm is active.

## Online lobby (#1291, stage 2)

`?net=host` opens a room (the shared Lobby #1039), friends join with
`?net=join&room=CODE` (QR on the waiting room). The protocol is
`src/games/ShortOrderShout/net.js` (pure, Node-testable):

- Seats: a browser drives the seat its relay slot owns; the host may keep one
  extra keyboard partner seat (P, while the room has space); open seats are CPU.
  Mobile players each own their own seat — VirtualControls feeds the device's
  seat, not always seat 1 (`ownSeat` in index.jsx). Seats 3–4 are CPU-only
  locally: a third local scheme would need a second pad, which the
  no-second-touchpad law refuses, and VirtualControls is d-pad-only movement
  arcade-wide (no analog) — a friend over the room wire is what unlocks them
  (law note, not a gap — #2354).
- Lockstep: pads sampled ONCE, `PAD_DELAY`=10 ticks ahead (sampling law #531),
  batched every 2nd tick as byte masks (`{t:'pad',s,k,mm:{seat:[m,m]}}`,
  ~30 Hz/member); the whole-sim hash rides every 60 ticks and must agree with
  EVERY peer (`createSosSync.check`). CPU seats are deterministic — they need no
  wire, only seed + identical state (which lockstep guarantees).
- Desync: mismatch => guests send `{t:'res',e:'req'}`, the host snapshots
  (`snapshotGame`, rng closure peek — additive, hashes unchanged) chunked
  <=380B over `res`; guests restore + rebuild CPU plans and play continues,
  no reload. A dead friend (3 s stall) makes the host re-kick on a fresh seed.
- Walkaway takeover (#1416 gap 2): a seat whose pads stall > `DROP_GRACE` (0.5 s)
  AND whose player left the roster is demoted to CPU at the stalled tick — the
  NET tag flips to a blinking `CPU!`, a hand-off blip sounds (`seatDropFx`),
  and the shift cooks on instead of re-kicking. Every box stalls at the SAME
  tick (relay FIFO delivers the departed's last pad batch before the roster
  change), so the takeover is deterministic; `net.demote` also kills the seat's
  remote pad buffer (gotPad + assemble ignore it) — a straggler pad would
  otherwise outrank the CPU mask and poison the boundary hash. A merely lagging
  seat (still in the roster) stays notice-then-re-kick territory.
- Wire discipline: only FORWARD_TYPES, <=512B, ~93 msg/s worst case (4 members)
  against the relay's 240/s window — proven by `npm run soslinkcheck` (62
  assertions incl. full-shift score equality with the local reference run and
  the walkaway takeover; mutant: neuter `check()` or `demote()` => red).
- Latency ping (#1416 gap 3): pad/hs payloads carry `c` (the sender's own
  clock) and `a` (recent peer clocks echoed back, <=3 pairs) — when your own
  `c` returns, `now()-c` is a true round trip; cross-box clock skew can never
  enter because only your OWN clock is ever echoed. `createRttTracker` (net.js)
  smooths it (EMA 0.7/0.3), expires seats after `RTT_STALE_MS` silence and
  colors pips at `RTT_GOOD_MS`. HUD-only: one order-light per remote human in
  the bottom strip (`Pn ▪`), the sim never reads it — proven in §7: honest ms
  through simulated 45ms legs, 899 s skew, silence decay, and a full laggy
  shift whose score+hash still equal the local reference (mutant: never attach
  `a` => the 4 pip assertions red).

- Desync notice (#1416 gap 5): the plain "DESYNC — RESYNCING" toast is gone.
   A hash mismatch prints a receipt off the ticket rail — thermal paper with
   scan texture, torn bottom edge, red `DESYNC` ink and a blinking `RESYNC..`
   line — while the kitchen gets a ~0.25 s rewind flicker (deterministic
   screen-space slice tears + a travelling scanline off the frame counter).
   When the host snapshot lands it prints `RE-SYNCED / BACK ON` in green and
   the slip tears off; if no heal arrives within 3 s (dead link) it still
   clears. HUD-only, drawn in the canvas pass; proven by 5 soscheck browser
   assertions through the `__sosTest` drill seam (mutant: resync lands as
   `hold` => the green + tear-off assertions red).

- Lobby theming (#1416 gap 4): the online lobby wears the cabinet, not the
   generic cyan/pink placeholder — paper-cream text (#f0ead8), paperLo labels,
   apron-red live borders, a sign-tube room code (red + mustard split shadow),
   mustard warn / fire-red bad, and the QR in PAL.ink modules inside a PAL.chrome
   frame. All hex literals (Tailwind must scan them); Lobby stays cyan for every
   other game. Found while theming: `qrcode.js` capped at v4-L (78B), so ANY
   relay-shared join href (~95–106B) silently lost its QR — the encoder now
   covers v5/v6 (106B/134B, still single RS block; padlinkcheck round-trips
   the exact relay href through jsQR).

- Space starts the shift (#1416 gap 7 find): the lobby promised "SPACE STARTS
   THE SHIFT" but the net key branch only handled the over-screen re-kick —
   a desktop host pressing Space got silence. Space/Enter as host now kicks
   (never mid-play). Unmount also `lobby.close()`s: the dev StrictMode remount
   used to leave a ghost socket parked on a relay slot (first friend joined in
   seat 3 behind their own ghost; prod leaked a zombie member when leaving the
   page).

- Two-browser CI tier (#1416 gap 7): `npm run soslinkdrive` proves what Node
   cannot see — two headless pages (desktop host + phone guest) ride the real
   relay beside the dev server: real lobby DOM (chips, QR, diner palette),
   real keystroke start, lockstep past tick 120 with hash guards live, RTT
   pips populated, drop-without-stop. Relay on `DRIVE_RELAY_PORT` (8791) so
   padlinkdrive's 8789 never collides. (Mutant: accent back to pink-50 =>
   the paper/pink assertions red.)

## Seat control + voice production (#1416 final stage, 2026-11-02)

Assembly note: the engine half was drafted by slot b's session, which died
mid-edit without pushing (design comment on #1416 at 18:41Z is its blueprint);
slot a salvaged the worktree, re-derived the proof tier, and found+fixed the
off-by-one below. All of it re-verified from scratch; b credited in the PR.

- **Host DEMOTE/PROMOTE mid-shift (gap-2 remainder).** For the host, the
   seat tags in the bottom strip are chips: a remote `Pn NET` tag carries a
   mustard dotted underline (tap = hand that seat to the CPU), a demoted tag
   whose player is still in the roster gets a green one (tap = promote back).
   The flip changes which masks feed the deterministic engine, so it is
   tick-anchored, never arrival-anchored: the command rides the pad wire as
   `{t:'pad',k:'d',seat,mode,at}` with `at = nextSample + CMD_LEAD` (30 ticks
   ≈0.5 s) and EVERY box applies at `k >= at` (`createSeatCtl`, net.js).
   Demote reuses `sync.demote`; promote re-arms the seat and an accept-floor
   admits only pads stamped `>= at` — those provably trail the command through
   the FIFO relay, so all buffers fill identically. A departed socket is NOT
   promotable (roster guard). Fixed during harness bring-up: `resume()` at
   `at - PAD_DELAY` was ONE tick too late — pumpTo advances the sample pointer
   every tick even while the seat is absent, so tick `at` was already behind
   it and the owner's first resumed batch missed the anchor (deadlock at the
   flip). The boundary is `at - PAD_DELAY - 1`; the harness pins both
   (floor admits at `at`, owner's pad for `at` reaches peers before `at` runs).
- **Voice production stage.** `M` arms/disarms the mic, persisted
   (`localStorage sos-mic-off`) — while disarmed, presses answer `MIC OFF —
   PRESS M` / `TAP THE MIC CHIP`. Phones finally get the walkie-talkie the
   strip promised: a hold-to-talk MIC button (+ a VOX chip toggling the same
   arm) in the bottom-right of the canvas. Echo etiquette: while a friend's
   take is PLAYING on your box, your press is refused (`Pn TALKING — WAIT`) —
   one voice on the kitchen speakers at a time, and the speaker-to-mic echo
   loop is closed by construction (`createPttInbox.speaking()`, tail
   `ECHO_TAIL_MS`; `createPttSender` gains the `canPress` production gate).
- **Keys unblocked (a real bug the salvage found):** the net branch of
   `onKeyDown` ended in an unconditional `return`, so EVERY play key —
   arrows, Space, the partner keys and the V line that required `net.active`
   below that return — was unreachable while online. VirtualControls'
   dispatched events died the same death on phones. Only lobby/attract/over
   keys are net-screen keys now; play falls through.
- Harness: `soslinkcheck` grew §9 seat control + §10 voice production to 133
   assertions (was 86): anchored flip at the SAME tick on both boxes through
   45 ms legs, straggler pads dead across the demote, promote round trip with
   the resumed pads landing before the anchor, forgery (`s=1`) refused,
   departed-seat promote refused, arm state + echo window on the wire, and the
   shift still ending hash-identical to the local reference. Mutant:
   `SOS_MUTANT=arrival` flips on message arrival instead of the anchored tick
   => flip mismatch (215 vs 219) + red boundary assertions.

## Strip ergonomics + juice (#1468 QA, 2026-11-02)

All renderer/audio/harness; engine + wire untouched (shift hashes unchanged).
Host seat chips answer a tap with a mustard shrink-countdown until the anchored
tick (`cmd.stats().pending` — no more silence during the ~0.5 s CMD_LEAD) and
refusals say why (`NO CPU FOR YOU`, `Pn GONE — GONE`). Promote got its own
ascending apron-bell (`seatBackFx`). Hit boxes are thumb standard: chips 20 px
tall inside `CHIP_ZONE`, MIC 18x20, VOX 22x20, RTT pips in `PIP_ZONE` — the
four zones are disjoint constants in art.js, asserted by 6 soscheck checks.
The tag of a seat that is AUDIBLE blinks cyan: your own live mic (self-mirror
of `Pn SPOKE`) and a friend's take while it plays (so echo refusals name a
face). soslinkcheck pins the countdown contract (+4 => 137).

## Juice: the kitchen answers every press (#3143, QA studio, 2026-11-24)

The refreshed juice audit scored SOS 0%: at spawn the cook faces an empty walkway
and `actA` had no verb there — the probed action produced no sound, no fx, no pop.
`stepCook` now pushes fx `nada` (at the faced cell, with facing + held-hand flags)
on any edge-triggered A/B press the action functions answered with nothing. Audio
knocks a soft muffled triangle (deader than `deny`: the walkway sighs, the station
refuses); the draw pops a short grey shrink-ring over a cream dot — the frame's
fastest pop, an answer not an event. Pure fx tier: `hashState` never reads `fx`,
two identical shifts hash identically with or without idle presses (soscheck pins
it, plus the edge latch and the faced-cell coordinates; Node 5 + live 1 gates).
Mutant: neuter the fallback push => exactly those gates red.

## Honest gaps

- **CLOSED by #2084 (2026-11-12):** the radio got its BODY. The talker visibly
  holds a 2-frame mic at the mouth while on air (key light blinks; rides the
  facing transform, also marks the seat whose take is playing). The line no
  longer stamps one word: COPY / YES CHEF / Mm-hm round-robin per take (one
  cook never repeats back-to-back), the chip jitters like a squelch breaking,
  and a cook far from the talker (grid distance >= 8) answers on fainter paper
  — position reads on the air. Refusals taper: past `SOFT_AT = 3` pokes in one
  streak the buzz drops to one dull tick (`radioDenySoft`) and the chip ring
  dims; the streak wipes when the hands return. A coarse 4-bar live input
  meter (`micBars` over an AnalyserNode RMS off the ALREADY-open mic stream,
  world-clock decay; DEV seam `micLevel`) sits in the strip dead-air so silence
  and a rant finally look different — draws only, never a hit box (zones
  unchanged). All fx tier: engine, wire and hashes untouched. Proof: soscheck
  §1d + 7 browser gates (pose, meter full/paint/decay, streak+soft, 3-seat
  word variety with far mark, shift-wipe); mutant `ackLine => COPY` kills
  exactly the back-to-back gate; the #2079 red-ring gate now accepts both ring
  shades (the dim ring IS the taper).
- **CLOSED by #2079 (the radio is a mechanic):** half-duplex hold-V PTT over
  the pad wire shipped (#1416 gap 1, #1432), and the radio became a mechanic:
  keying ties the talker's hands — A/B refused while your take is held or
  draining, solo included — and every landed take gets a COPY from the CPU
  line. Still open: full-duplex/WebRTC audio (two live mic streams + AEC +
  signaling) is multi-session infra, not one stage — deferred; a stage that
  opens it quotes this line (#2354 parked it there). The #1247 recorder path
  keeps banking per-seat mic audio alongside it.
- **CLOSED by #1468 (thumb tuning):** the production toggle (M arm, VOX, echo
  gate) is proven at the machine/wire tier, and the thumb tuning shipped:
  MIC/VOX/seat-chip hit boxes are >=20 canvas px in disjoint zones (`art.js`
  + soscheck asserts). Still open: the soslinkdrive browser tier for these
  surfaces awaits a Chrome box — check-only verification, not a gameplay
  stage (#2354 parked it there).
- **CLOSED by #2113 (2026-11-12):** the patty-burn chain had no cool-the-pan
  counterplay beyond dousing. A cup of water poured on a HOT-BUT-NOT-BURNT
  burner (`cooking`/`ready`) now spends the cup and knocks `COOL_SIP = 60`
  ticks off the sear clock — the pan keeps the patty, the fill walks back to
  the tap, and burnt stays too late (water beads off ruin; only dousing
  remains down that path). Phone play rides the existing pad A (empty hand at
  a hot pan is the verb). `soscheck` 4b pins state gates, cup economy, the
  `cool` fx, a counterfactual burn, the zero clamp and determinism — 7 gates,
  red under a `COOL_SIP = 0` mutant.
- **CLOSED by #2119 (2026-11-12):** cool-the-pan round two. The pan now tells:
  crossing into the ready window's last minute (`SEAR_TELL = 60`) pushes fx
  `scorch` (per episode — a sipped pan that re-crosses tells again) and the
  shift's first crossing pushes fx `teach`, printed as the toast `HOT PAN! CUP
  + A COOLS THE PAN` (the affordance stops being luck; attract also says it).
  The tell looks like travelling dashes — distinct shape AND rate from fire's
  fast `!` blink and the ruined pot's slow squiggle. The tap is a shared choke
  point: one cup per `TAP_REFILL = 45`-tick beat, refusals name themselves
  (`TAP REFILLS — HOLD ON`); `tapCd` rides `hashState` + snapshots. CPU cooks
  sip (linePlan 2b): fires absent, water in hand, a pan inside `SIP_NOW = 30`
  ticks of burning => walk and pour; fires outrank sips, cooks holding other
  work keep theirs. `actionable()` gained `water` (someone wants a cup AND the
  tap is ready) so the advisory list tells the truth. Proof: soscheck §4c
  (19 gates incl. per-episode tells, once-per-shift teach, choke timing, the
  water-job truth table, sip plan shape + priorities, determinism); the 8/8
  pair-win pins are unchanged by the sip. *Still open:* stage-2 spice (extra
  dishes, day/night rush) stays on QA's polish backlog.
- **CLOSED by #12003 (2026-12-27, scout) — select screen has no tap-to-start:** a touch
  player taps attract → select and is stuck: `onPointerDown` only handled
  `attract` and `over`, never `select`, and the VirtualControls pad only mounts
  during play. The select screen even drew 'ON TOUCH: PAD DRIVES SEAT 1',
  implying touch could interact, but there was no way to start. Built in
  #12003: seat chips are tappable (tap to pick the cook count), any other tap
  on select starts the shift (the Space/Enter equivalent), and the select hint
  is touch-aware ('TAP COOK TO PICK   TAP TO START').
- **CLOSED by #12252 (2026-12-28) — keyboard-only hint wording on touch:** the
  over screen said 'SPACE FOR THE NEXT SHIFT', the select screen said 'ARROWS
  PICK   SPACE START', and the bottom bar said 'ARROWS MOVE SPACE TAKE B TOSS
  V RADIO' — all keyboard-only on a touch device. #12003's session made each
  hint branch on `IS_TOUCH` to name the pad / tap equivalents; the last
  remainder — seat 2's partner toggle (P on keyboard) — got its touch face in
  #12252: on touch the SEAT 2 tag draws framed with 'TAP TO SWITCH' wording,
  and tapping (or clicking) it toggles the partner exactly like the P key,
  host `pushNetUi` included. `__sosTest.partner()` proves the toggle.
- **CLOSED by #12003 (2026-12-27, scout round-1 resume, slot e) — the pad A
  face said FIRE while the game's A verb is TAKE:** the registry pad declared
  the A verb in the B slot (`buttons[0] = TAKE/Space`) and no `aLabel`, and
  `faceLayout` reads `aLabel` with a FIRE default — so the phone pad painted
  FIRE over the TAKE verb while the in-canvas bottom bar (same PR) named TAKE.
  The same misdeclaration wired the physical gamepad's B to Space (`App.jsx`
  reads `padButton(pad).code`). Built in #12003: `aLabel: 'TAKE'`, `buttons`
  reduced to the B button, and `vpadcheck`'s #906 verbs table pins
  TAKE/TOSS. Class scan: 11 titles share the shape (sweep #4323, closed).

## WATCH (#1637 batch 22) — Y seats the proven pair
`Y` seats `makeCpuEmitter` on every seat — the line-cook + runner pair
`soscheck` wins 8/8 known-good seeds with (`runEm(s,2)`); with 3–4 cooks the
extra seats get the same runner plan. Both plans re-plan from live state every
tick (bfs + stuck-replan), so mid-run re-seat is honest. Online the wire is
the guide — Y no-ops there (#1656 law). The watch releases with the shift
(`done`). Verify: `npm run watchcheck -- --only short-order-shout`
(seat/blip/advance/takeover/re-seat/resume/release + source pins). Known
house gap (shared with bomb-defuse's play-screen pill): the `watchcheck
--phone` section waits for the pill on the title screen; this boot is
multi-screen, so the pill rides the play screen only.

## Dataset model (#1712 S2 — `model.js`)

`model.js` is THE seat-senses definition: 55 features per tick per cook
(`FEAT_NAMES`), the same doctrine as Gauntlet/FloorBoss/BombDefuse — what a
line cook at THIS seat can NOTICE. SOS splits effort, not information: every
cook sees every ticket, burner, the pot and the floor, so the vector rides the
shared board (shift clock, score/quota, strikes, ticket rail, the engine's own
`needs`/`actionable` advisory lists — cpuPlan's senses, `SOUP_TICKS`/`STIR_GAP`/
`SEAR_TICKS` exported for the heat reads) plus this cook's body (position,
face, held-item ledger, move cooldown, the walk distance to every station), the
crew (nearest other living cook: relative pose + hands), and the autoregressive
prev-pad. A seat out of range reads honest zeros — never a phantom cook. The S2
dataset featurizes through it (`ADAPTERS['short-order-shout']` in
`scripts/plaicraft-dataset.mjs`): takes replay-verify against their checkpoints
with THE engine — the shell banks the MERGED pad stream (`liveTick` records
what `stepGame` consumed, CPU-cook emits included), so replay needs no emitter
re-run — then carry THESE features. Proven in `plaicraft:datasetcheck`
(carla's kitchen verifies with 55 feats; the SOS adapter-bypass mutant goes RED).
