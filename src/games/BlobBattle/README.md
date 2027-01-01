# BLOB BATTLE (#840)

An original head-to-head chain battler in the spirit of Puyo Puyo (Sega arcade,
1991) — its own name, art, tuning and netcode. Two glossy 6x12 wells; falling
pairs of enamel orbs in four colors; 4+ connected same-color pops, the stack
collapses and re-pops (a CHAIN); chains rain grey rows on the rival; a
cascade's attack OFFSETS the queued rows one-for-one — the surplus rains, the
remainder lands (#11553). First to 2 rounds wins.

## Look & bar

**RETRO** — ART.md "Two bars": a game is RETRO unless its issue says MODERN,
and none of BLOB BATTLE's issues did. The cabinet's identity, generated at
runtime in `art.js`: banded enamel orbs on a 1991-cabinet shade ladder (hard
bands, Bayer-dithered edges, chunky specular — no airbrush), a midnight-indigo
stage with a dithered glow, riveted chrome well walls and centre spine (#9223),
a chunky 3x5 house pixel font, and — since #11154 — lit enamel ownership
plates seated under each well rail, carrying the seat label in its orb hue
(gold seat 0, green seat 1 — the chain's own language) and the score in ink.
Nothing is borrowed from another title's art.

## Layout

- `sim.js` — pure rules. Zero Math.random, zero DOM: `(state, [pad1, pad2])`.
   Gravity table per round index (`GRAVITY`, 48f/row round 1 down to 6f),
   DAS 8/4 (delay 8f ~133 ms, repeat 4f — #863 tuned the 12f keyboard-tight
   delay down for thumb repeat-on-hold; global so both online boxes apply the
   same DAS to the same held pad stream), soft drop every 2f, hard drop slams +
   locks (this battler has it; the 1991 original did not — the issue asked for a
   Tetris-battle hybrid too).
   Rotation runs BOTH ways (#13098 scout r2): `tryRotateCCW` is rot − 1 about
   the same pivot, blocked by the same `fits()` wall; the pad's `ccw` edge fires
   once per press (the rot law) and both edges on one frame run CW-then-CCW in a
   fixed order; the wire's reserved `u` bit carries it and a legacy six-bit pad
   decodes to no turn, so old wires keep stepping.
  Attack rows = `chain - 1 + Σ(floor(size/4) - 1)` per cascade, delivered at
  cascade end; holes are rolled from the shared seeded RNG at delivery time so
  both online boxes generate identical garbage. Offset (#11553): garbage
  offsets garbage — the cascade's attack cancels queued incoming rows
  one-for-one (earliest-sent rows survive, newest cancelled), the surplus
  still rains, and the queue remainder lands after its warning beat; a
  chain-1 single (attack 0) cancels nothing, so rows land when you cannot
  chain. The landing walk is top-down (`new[r] = old[r+shift]` read before
  overwrite — the old bottom-up walk smeared the bottom row over the whole
  well). Chip
  (#11522 scout round 1): grey garbage orthogonally adjacent to a popping group
  comes off with it — the 1991 cabinet's ojama rule; a landed row is diggable,
  not a tombstone. Chips ride the same pop beat, score nothing and send nothing.
  A blocked spawn, or a garbage shove the live pair cannot escape, tops the well out.
  Next-pair preview (#863): each well draws its pair from a `next` pair drawn
  one pair ahead — `spawnPair` consumes `next` and re-draws it, so the preview
  on screen IS what spawns; `next` rides in `stateHash` (a divergent preview is
  a desync). Collapse/garbage lifts record `w.slide` `{r,c,dy}` entries (the
  orb at (r,c) came from row r+dy) for the renderer's fall animation; slide is
  derived state and deliberately NOT hashed.
- `planner.js` — the CPU, on a three-rung arcade ladder (#863 `TIERS`). Each
  rung plans at a different chain depth (`easy` 2, `normal` 4, `hard` 8), rolls
  a seeded "miss" (the beginner lets a chain walk away and drops a flat safe
  placement instead) and drops at its own jitter pace — all from the match
  seed, so a given tier is reproducible on every box and recordable/replayable
  like a human's. `normal` is the pre-#863 CPU. In a solo match the player picks
  the opponent's rung from the title — desktop keys `1` easy / `3` hard, and
  since #4971 an on-screen chip (tap) or `←`/`→` cycle all three rungs, with
  `normal` the default.
- `net.js` — online semantics on the shared lobby (`src/utils/lobby.js`, #1039)
  and its room layer (`src/utils/room.js`, #845) + lockstep
  (`src/utils/lockstep.js`, #531). Well index == seat index
  canonically; pads ride `{t:'pad',s,k,p}` (a=rotate, s=hard drop);
  `assemblePads` builds `[well0, well1]` in seat order — pass the maps in SEAT
  order, mixing that up swaps the streams (a real desync this harness caught).
  Codes use the relay alphabet (no I/O/0/1 — the SSX lesson). Re-join (#863):
  on an online desync the host re-rolls the seed and re-kicks `go`; both boxes
  ride the SAME start path — fresh `newGame`, reset lockstep, emptied pad
  mirrors — so a frozen match resyncs instead of "refresh to replay". The
  sampling law keeps the restart clean: `go` precedes the fresh pads on the
  wire, so the guest clears its mirrors before the host's new pads land.
- `art.js` — glossy radial-gradient orbs with specular dots, riveted garbage
  slabs, dithered midnight stage, a 3x5 house font. Nothing borrowed.
- `index.jsx` — shell: attract (live CPU-vs-CPU demo), 1P vs CPU (default,
  phone-playable), local 2P (`2` on the title), online via `?net=host` /
  `?net=join&room=CODE` (`?relay=wss://...` to point elsewhere), pause `?`,
  VirtualControls (A=rotate, B=DROP), chain/garbage HUD, shake + flashes.
  Chain theater (#863): pop cells emit expanding white sparks and the chain
  digit scales down 5→4 as it lands; the collapse beat draws each moved orb in
  its NEW cell while a fading ghost slides off the old one — never offset the
  orb itself (blobdrill samples cell centers; an offset sprite reads as a
  dark cell and fails pixels==board). Incoming garbage hovers as ghost slabs
   (holes punched, bobbing, flickering) above the lip and slams home as the
   warning beat ends. Chain pops walk a major arpeggio up per step
   (`CHAIN_SCALE`); round win is a two-note call, match win a four-note fanfare;
   a dry crunch rides under the pop when grey chips off (#11522).
   Online UX (#863): every online start — first drop, rematch, desync re-join —
   rides `startPlay('online')`, which arms a 3 s `GO_FRAMES` countdown the fixed
   step decrements before the first `step()`; both boxes count 3-2-1 (drawn in
   the VS column) so neither drops into a live board. A rival gone mid-match
   (`onLeave` roster delta, the relay's `gone`, or — for the guest whose HOST
   left, the only signal — the transport close) freezes the board (`pausedRef`)
   under a RIVAL LEFT screen that offers Return: the host re-opens the room
   (`waiting`, a new challenger can pair and start again) and the guest drops
   the dead net back to the CPU cabinet. `startPlay` clears the pause refs on
   every fresh start — the re-join wedge: a desync leaves `pausedRef` set, and
   without the clear the restarted match never stepped on either box.

## Controls

P1/arrows: ← → slide · ↓ soft drop · ↑/X/SPACE/A rotate clockwise · **Z rotate
anticlockwise** · B/C hard drop.
P2 (local 2P): A/D slide · S soft · W rotate clockwise · **Q rotate
anticlockwise** · F hard drop.
Phone: the pad carries the turn both ways — A ROTATE (clockwise), the CCW chip
beside it (anticlockwise, #13098 scout r2), B DROP; the full pad's △ face rides
CCW.
CPU tier (solo, from the title): on the attract screen `←` / `→` cycle the
rung (EASY → NORMAL → HARD, wrapping) and tapping the on-screen CPU chip
cycles it too — thumb-reachable (#4971). Any other key or tap starts at the
picked rung; `1` easy / `3` hard quick-pick-and-start, `2` local 2P. The pick
rides into the match and survives rematches — a phone player finally chooses
their opponent (default `normal`, the pre-#4971 behaviour).

### WATCH seat (#1637)

`Y` seats the proven CPU planner on seat 1 (never online — the wire owns those
pads); any seat-1 key takes it back. The seat never lingers at a terminal
state (#1656 law, #2036): `__blobbattleTest.watching()` reports false once the
match is over — a finished match has nothing to drive — while the raw flag
still clears at `startPlay`. watchcheck's resume gate accordingly accepts a
match the prover COMPLETED under watch (only seat 1's own drown invalidates the
route; `scripts/lib/watchbudget.mjs`, pinned by `npm run watchbudgetcheck`).

## Verify

```
npm run blobcheck    # Node gate (static tier): 130 assertions — boot, group/chain
                      # rules, counters, garbage landing, rounds, determinism
                      # (seed+pads replay hash-equal), the #863 theater block
                      # (next-pair preview legality, draw-at-lock swap, per-seed
                      # determinism of the preview stream, collapse slide math),
                      # the #863 DAS block (a tap is one cell, the first auto-repeat
                      # lands on frame 9 — the tuned 8-frame thumb delay — then it
                      # repeats every 4 frames across the well),
                      # a full ONLINE pair over an
                      # in-memory pipe (pad delay, hash checkpoints, zero desyncs),
                      # the #863 RE-JOIN block (a diverged box is caught at the
                      # hash checkpoint, then a fresh-seed restart with a reset
                      # lockstep + emptied pad mirrors resyncs the pair and holds),
                      # CPU competence, and the #863 CPU tiers block (per-tier
                      # determinism, ladder rungs differ, expert out-chains
                      # beginner, expert drops faster), and the #4971 picker
                      # block (TIER_ORDER == TIERS, wrap both ways, unknown rung
                      # -> normal, every landable rung drives a real CPU, and
                      # source gates pinning the arrow routing, the chip's
                      # stopPropagation, and start-at-the-picked-rung), and the
                      # #11522 chip block (adjacent garbage chips off and only
                      # that, the chip beat's count on the digging seat, chips
                      # score and send nothing, a chain running through the dig,
                      # the well cleared of grey after). Can fail: mutant
                      # pop-threshold 4->5 reddens it (verified by hand); mutant
                      # reverting DAS_DELAY 8->12 reddens the frame-9 auto-repeat
                      # gate (verified); mutant dropping the re-join lockstep reset
                      # stalls the pair at the first checkpoint (verified); mutant
                      # collapsing all three tiers to `normal` (depth 4 / no miss /
                      # raw jitter) reddens the rungs-differ and drops-faster
                      # assertions (verified); mutant stepping `dir < 0` by a full
                      # lap in cycleTier reddens the ←-wrap gate (verified);
                      # mutant skipping the chip scan reddens five chip
                      # assertions (verified by hand); mutant making
                      # `tryRotateCCW` a copy of CW reddens five of the
                      # both-ways-round assertions (verified by hand, #13098).
npm run blobdrill    # advisory Chrome drill: real keys/taps, attract, rotate,
                      # Z anticlockwise turn, slide, hard drop, drawn-pixels==
                      # board, defeat, rematch, pause, phone tap, zero page errors.
npm run blobnet      # advisory two-Chrome online drill over the local relay
                      # twin (netdrill pattern): the 3-2-1 countdown runs on
                      # BOTH boxes before the board moves (and again after a
                      # desync re-join, whose restart must actually advance),
                      # a rival who leaves mid-match freezes the board with a
                      # RIVAL LEFT screen offering Return, the host re-opens the
                      # room for a new challenger, and the guest whose host left
                      # (socket close is the only signal) escapes to the CPU
                      # cabinet. Needs `npm run dev`.
```

## Honest gaps

Scout notes (SCOUT BLOB BATTLE rotation #1, #11522, slot d, 2026-12-26): played
as a player on two live legs and held the frame against the 1991 cabinet it is
modelled on (Puyo Puyo, Sega arcade — this README's named model; its rule book
read the day: Puyo Nexus "Puyo Puyo (rule)" and the series' garbage-puyo law,
"translucent pieces that disappear when adjacent Puyo are popped"). Desktop
(1280x720, real keys): a 20 s attract dwell over the living CPU-vs-CPU demo
(tick 0->1209, incoming queues sampled six times), then two full matches on
real keys with a low flat stacker — slide to the lowest column, hard drop:
rounds ran to tick 171/369/603, one round won (400-290), one real chain queued
an attack against the CPU, zero pageerrors. Phone (390x844, trusted CDP touch):
tap-to-start, then the pad held like thumbs — B hold took locks 0->8, A hold
rotated, d-pad hold slid 2->0 — zero pageerrors; the pass-1 scare ("B taps do
nothing") was ruled out by re-drive: a 0 ms tap misses the per-tick pad
sampling (the IceClimber tap-vs-hold law), a held thumb lands.
The audit's find: the garbage economy never closed in play — across both legs
not ONE queued row landed: every send was either countered (any clear while
rows are queued nullifies the whole queue) or never sent at all (a chain-1 pop
sends zero rows), so the headline "chains rain grey rows" read as rare theater;
and the one time a row does land it is a tombstone — the sim kept all 11 grey
cells standing under a five-orb pop (chip-probe), while the 1991 cabinet's
garbage puyos come off with the adjacent pop.
**Built this round:** the chip rule — grey garbage orthogonally adjacent to a
popping group comes off with it (`popStage` folds the chips into the same pop
beat, so the renderer's pulse/fade covers them and a dry crunch rides under the
pop's rise). The rest of the row stands; chips score nothing and send nothing
(a size-10 miscount would have sent a row); and a chain runs THROUGH the dig
when the freed slot drops the stack into a new group. Seven new laws read the
chip count, the beat, the score, the attack, the chain-through and the cleared
well; proven load-bearing by hand — skipping the chip scan turned five of them
red, restoring turned them green. Found: 3. Measured: 105/105.

- **CLOSED by #11553** — the garbage economy's theater was thin in play
  (chain-1 pops sent zero rows and any clear nullified the WHOLE queue, so
  not one grey row ever landed across two full matches). Shipped: the offset
  law — a cascade's attack cancels queued rows one-for-one, the surplus
  rains, the remainder lands; plus the landing smear fix (the bottom-up copy
  walk had been corrupting the well on every landing). blobcheck 120/120.
- **CLOSED by #11560** — portrait phones letterboxed the wide two-well stage
  into a ~250 px band (orbs read ~28 px at 390x844), the board a postage stamp
  under black bands. Shipped: the portrait reflow (PR #11594, 13465da) — on a
  portrait phone the cabinet stands the board up at 240x528 with the two wells
  stacked on one column and the title/NEXT/VS/score bands up top, clear of the
  page chrome; the landscape 368x240 posture is byte-identical. QA verified
  390x844 touch and the landscape regression; production confirmed.

Scout round 2 (SCOUT BLOB BATTLE round 2, #13098, slot e, 2027-01-01): played
as a player on two live legs again and held the frame against the 1991
cabinet's rule book — Puyo Nexus "Basic rules" and "Puyo Puyo (rule)" (read
this session) plus MobyGames' arcade entry ("rotated in either direction").
Desktop (1280x720, real keys): 16 s attract dwell over the living demo (tick
span 840, hash moved at every sample), then a full match driven by the DEV
planner — 43 planned pairs, one real 2 CHAIN landed on camera, garbage rows
seen landing and standing diggable under the chip rule (#11522), zero
pageerrors. Phone (390x844, trusted CDP touch): tap-to-start, d-pad holds and
A/B taps, 44 planned pairs, fifteen garbage frames seen, zero pageerrors. What
a player feels this round:

- **BUILT (#13098) — the cabinet turns BOTH ways.** The rule book is explicit: "You can
  also rotate the group clockwise OR anticlockwise by pressing an action
  button"; the arcade's own description says "rotated in either direction".
  The sim had only CW (`tryRotate`), so every anticlockwise turn cost three
  taps — a Puyo-literate player feels it in the first five seconds. Shipped:
  `tryRotateCCW` (rot − 1 about the same pivot, blocked by the same `fits()`
  wall, so the original's wedge rule falls out), the pad's `ccw` edge (one
  turn per press — the rot law; both edges on one frame run CW-then-CCW in a
  fixed order, net zero when both fit), Z (P1) / Q (P2 local) / the phone CCW
  chip beside the actzone / the full pad's △ face, the wire's reserved `u` bit
  (a legacy six-bit pad decodes to no turn — old wires keep stepping), and a
  `rotccw` note a step lower than CW's. Ten new blobcheck pins in a
  "both ways round" block, 130/0; a CW-copy mutant reddens five, restoring
  greens them; blobdrill grew a real-key Z leg (passes in Chrome: rot 0 -> 3).
- **CLOSED by #13108** — the pair spawned lying down. Shipped: the 1991
  VERTICAL spawn — the pair stands in the third column with the pivot orb
  below ("starts vertically rotate around the lower one"; the sim rotates
  about its FIRST orb, so the first orb is the lower one and the child spawns
  above it), the death square is literally the first row, third column, and
  the death zone is one column wide instead of the old horizontal two. The
  blocked-spawn top-out law, the CW/CCW rotation law and the online wire are
  untouched (the wire carries pads only — spawn is sim-side, both boxes run
  the same sim). Re-baselined: the blobcheck spawn pin plus a new "spawn
  posture round" block (posture, pivot-below, both turns from spawn keep the
  pivot fixed, the death square tops out, a col-3 stack no longer does);
  blobdrill's rotate leg settles relative to the captured rot and the Z leg's
  stale ceiling comment is corrected (Z works AT the spawn now). The recorded
  pad streams are recorded in-test and replayed against the same code — they
  re-baseline themselves. The NEXT preview keeps its horizontal plate (#9223
  geometry) — a fidelity follow-up for the polish pass, not this ship.

Ruled out by code inspection, not filed: the phone over screen's "missing"
bright TAP / ANY KEY rematch hint was the 420 ms blink caught mid-off-phase
(tap-rematch works), and the dim ROUNDS / ENTER lines are the intended
hierarchy — bright headline, bright blinking action, dim secondary.

## Known gaps (filed for QA polish)

- The relay worker's 4-seat roster is not required here (cap=2), but real
  internet play still depends on the worker redeploy noted in #825/STATE.
- `snapshot`/`restore` intentionally omitted from the game contract: the sim's
  wells hold a live RNG closure that JSON cannot copy (#391 precedent).
