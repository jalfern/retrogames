# ARKANOID

The arcade's brick-breaker: one ball, one paddle, six hand-carved walls and a
boss with fifteen eyes. 256x224, everything drawn and synthesised at runtime.

## Look — the vault of colour (look page, ART.md rule 1)

- **Remember:** a white ball burning holes through a six-colour wall inside a
  magenta steel vault over a navy starfield — every block bursts in the colour
  it died in.
- **Technique:** 256x224 pixel canvas, `imageSmoothingEnabled = false`, every
  mark code-drawn at runtime; backdrop and vignette baked once into offscreen
  layers, glow through additive passes.
- **Palette and light:** the wall owns the saturation — red/orange/yellow/
  green/cyan/purple rows on machined plates; the vault stays toned magenta
  (`#5a1b3b`→`#1e122a`, caps `#82375b`) over a near-black navy field, so the
  eye reads information (bricks) before decoration. Light is diegetic: ball
  glow, cockpit pulse, the teal lip on the floor plank.
- **The one thing with real care:** the break — six-frame trail, an impact ring
  stamped in the dead block's own hue, and a burst of eight motes carrying the
  row's colour, three of them chip shards with lit top edges that fall under
  gravity and fade out, so the wall keeps speaking as it dies.
- **Must not look like:** CAPSULE CHAIN or ARMOR OPTIONAL, the two shelf
  titles sharing this starfield family. ARKANOID is the one of them with a
  magenta vault and a saturated wall — never an open field of loose debris.
- **Ours:** the vault, the plated paddle and the round names are our own;
  ARKANOID is the named classic, held as the feel bar only.

## Files

- `sim.js` — the whole game as pure `step(state, input)`. Zero
  `Math.random()`: capsules fall from destroyed bricks the layout named,
  enemies enter on tick timers, DOH sways on `sin(tick)`. Same seed, same
  run, hash-for-hash (`stateHash`).
- `rounds.js` — the seven rounds as ASCII data. `#` normal, `s` silver
  (3 contacts), `g` gold (never breaks, never counts), letters are capsules
  hidden in the rubble. Each of `L S D C B E +` ships **exactly once**
  across the whole game — the harness pins it.
- `planner.js` — the autopilot. It aims by inverting the sim's own paddle
  formula (solve the rebound slope that carries the ball to the target x at
  brick height), digs bottom-up through lanes it has verified clear, threads
  fortress ring-gaps, and leads DOH's eyes with a `sin(swayT + t)`
  prediction. `plan()` returns the per-tick input `script` plus a receipt —
  the attract mode replays that proven run through the real `step()`.
- `index.jsx` — the shell: fixed timestep with a 250 ms catch-up cap (the
  heist law), attract/play/pause/over, VirtualControls, DEV hook
  `window.__arkTest`. Bricks draw as molded tiles, not flat fills: a cached
  `shade(hex, f)` per palette row, a bevel (lit top/left, shadowed
  bottom/right), the hp-tier scratches on silver, the gloss streak + rivets
  on gold (#5248).

## Rules that are load-bearing

- **The paddle is positional, not velocity**: exit angle comes from where the
  ball lands on the face (`rel = (ball - centre) / halfW`, clamped), so an
  edge hit throws ~38° and dead-centre goes up. Straight-up bounces get an
  anti-vertical floor, and a real stall (`dry >= 60` bounces without a
  break) gets a deterministic nudge — but only when the pilot wasn't aiming
  (|vx| < 0.2·sp), because an early version nudged over every careful shot
  and stalled forever.
- **Ball loss is explicit**: a ball below the floor is filtered out of
  `gs.balls` after the movement loop; forgetting that (as v1 did) left a
  dead ball falling forever and the round never ended.
- **The Break door is an opening, not a leak (#12317)**: the B capsule cuts
  a `doorH`-tall exit in the right wall at the round's own height
  (`72 + (round * 41) % 88` — pure arithmetic, zero random, and the band
  lives inside [72, 183]: clear of the ceiling, the floor lip and the
  Vaus). A ball arriving at the wall INSIDE the band commits (`thruDoor`)
  and flies through the channel — nothing else touches it mid-flight — and
  once fully past the edge the round ends: `doorExit`, the 10,000
  `doorBonus`, then the salvage every early end pays (#12086's law). The
  channel is the law (#13001): the committed ball is never answered by a
  wall again, and it rides the door's jambs — `y` clamped to the band —
  until `vx` carries it past the edge, so a climb can neither flip it back
  into the field nor carry it off-world past the ceiling it was committed
  to skip. Any
  ball does it; multiball included — the exit ends the STAGE. The door
  survives a death inside the round (the stage stays as the player left
  it, like the carved wall) and `buildRound` seals it behind every new
  wall. A second B while the door is up pays its 1,000 and leaves the door
  where it is. The band rides `stateHash` — a replay that does not hash
  the exit can diverge (#12161's law).
- **DOH's eyes live on the underside of the head**: a circle-vs-circle test
  against eyes inset in the hit-rect can never fire (the body bounce is always
  first) — an eye pops when the ball's contact x on the face lands within
  eye radius. 3 eyes → 5 → 7, then win.
- **Rounds must drain**: `arkanoidcheck` flood-fills every layout from the
  floor; an unreachable destroyable (or a gold roof the ball can park above)
  is a FAIL, not a difficulty. The fortress went through three shapes for
  exactly this reason — the shipped one has a gold frame and a destructible
  roof.
- **The bed belongs to the run (#7892)**: `startMusic('arkanoid')` fires when a
  run starts and on every launch — the seam the death sting and fanfare stop it
  at — and the tempo IS the round story: `setMusicStep(bedStepForRound(r))` runs
  3% faster per round, top on DOH, derived from the MUSIC book (no mirror
  constant). Pause DUCKS it (a `[paused]` effect drops the level to 0.15 and
  back), never stops it; Escape toggles pause ungated, so `startPlay` resets
  `paused` too. `finish` and the effect cleanup stop the bed — the run owns it,
  not the screen it ends on. Every bed call is gated on
  `screenRef.current === 'play'`: `handleEvents` has no screen gate and the
  attract demo runs the same sim, so ungated the bed would start — or stage a
  `pendingStep` that leaks into the next track — during attract (#3018).
- **Two pilots, one Vaus (#7877)**: mode 2 seats the cabinet's alternation —
  `gs.lives` / `gs.score` / `gs.oneUpAt` are always the SEATED pilot's ledger,
  so every scoring rule stays seat-blind; `gs.bench` banks the first pilot's
  final ledger at the handoff. The handoff is `killBall`'s last-life branch:
  the seat passes, the board survives as carved (same round, the wall stays
  as P1 left it), fresh lives, a fresh 1UP ledger, score from zero; the second
  pilot's last life IS game over, and a win ends the game for both seats.
  Mode 1 never reads the new fields and its `stateHash` is byte-for-byte the
  pre-#7877 one — the 2P parts ride the hash only in mode 2. Fidelity
  interpretation (#237, recorded on #7877): the cabinet's exact handoff
  record was unreachable from this repo — board-as-left is the shipped,
  pinned reading.

## Verifying

```bash
npm run arkcheck              # Node: geometry, rules, ledger, pilot, mutants
npm run arkcheck -- --mutate  # the fixed bugs replanted — each must be caught
npm run arkplay               # Chrome, real keys only (needs `npm run dev`)
```

`arkcheck` (in the CI `static` gate) asserts: rows 15 wide × 7 rounds, no
sealed pockets, capsule uniqueness, centre/edge paddle angles, silver = 3
contacts, gold immortal, the pilot WINS on 8/8 seeds with **zero deaths** and
exactly 15 eyes across 3 phases, one forced death still ends in a win,
same-seed determinism by state hash, and the two-player laws (#7877): the
handoff fires on the first pilot's last life and only there, the ledgers
never mix, the board survives the handoff, the second pilot's last life ends
the game, and the mode-1 hash ignores the seat fields entirely.

## Known gaps / next ideas

- Extra-ball (`C`) and multiball already exist in the sim; `E` expand is
  timed at 600 ticks — the original was ~10 s, which 600 ticks at 60 fps is
  exactly (the old 900-tick note was stale prose; the CFG never moved).
- The pilot's shaft-mode (gap piercing) is the fragile part of the fortress
  clear; a forward-simulated aim verifier would make it provably robust.

## Honest gaps (S6+)

The routable list — the `Honest gaps` header `parseGaps` (idle-kick /
never-dry picker) reads. Prose history stays above under "Known gaps /
next ideas".

- **SHIPPED (#12047) — the laser never touched the wall** (scout round 2's
  top gap, built same session on `forge/d-ark-scout2`): the L capsule arms
  twin lasers that destroy every brick but gold, chip silver on the ball's
  own hp ledger and die on gold — the fortresses stay fortresses, and the
  capsule finally has a reason to exist.
- **SHIPPED (#12086) — the score economy was a fiftieth of the cabinet's**
  (scout, slot d round 2): bricks now pay the cabinet's colour ladder — red
  100, orange 60, yellow 50, green 90, cyan 70, violet 120 — silver kills pay
  50 × the stage and only the kill (the clanks stay silent), caught capsules
  pay 1,000, and a hit on DOH's hull pays 1,000 (eyes 100, phase 500, win
  2,000 unchanged). Salvage sums each remaining brick's own colour value
  instead of a flat round rate. Measured: the perfect zero-death pilot clear
  ends at **75,000** (was 21,794) and mints **7** lives along the way, so the
  "1UP every 10,000" promise pays repeatedly inside a real run, not only on a
  flawless finish. The colour, silver and capsule laws are pinned by
  `arkanoidcheck` assertions.
- **SHIPPED (#12161) — the ball never sped up inside a round**: the grip now
  tightens like the cabinet's — every 4 bricks chewed (+0.055) and every
  back-wall kiss (+0.05, six max) steps the ball up, both capped (maxRamp
  0.62, maxSpeed 3.6); each stage launches at its authored `speedBias` tempo
  (R1 the baseline … DOH +0.26), and the velocity lock makes |v| answer
  speedOf() every tick so the ramp is real mid-flight. A 'ramp' event (rising
  sweep + a ring on the ball) fires only when a step truly tightened the
  speed — a capped step is silent.
- **SHIPPED (#13001) — a committed ball could climb off-world** (QA-filed,
  slot b; built on `forge/arkanoid-door-13001`): the wall's else branch
  answered a committed ball once its climb left the band — the bounce
  flipped `vx` negative and the ball, skipping the ceiling forever under
  `thruDoor`, climbed off-world past an exit it could never reach again:
  the round soft-locked (measured `y = -4851` and climbing). The channel
  is now the law — a committed ball is never answered by a wall again and
  it rides the door's jambs (`y` clamped to the band) until `vx` carries
  it past the edge; the commit stays committed in both vertical directions.
  Pinned by `arkanoidcheck`: the crawl climb and dive, the fast climb, and
  a `--mutate` entry that must die.
- **SHIPPED (#12317) — B ended the round instead of opening a door**
  (scout, slot d round 2; never-dry rung, built on `forge/arkanoid-breakdoor`):
  the cabinet's Break law is back — catching B cuts a break-out exit in the
  right wall (a 24 px opening at the round's own height) and steering the
  ball through it ends the stage with the 10,000 bonus on top of the
  salvage every early end pays. The wall is still the wall everywhere else;
  the door holds until a ball leaves through it or the round ends (a death
  inside the round keeps it — the stage stays as the player left it), and a
  second B pays its 1,000 and leaves the door where it is. The band, the
  pass-through, the bonus, the seal and the hash presence are pinned by
  `arkanoidcheck`.
- **SHIPPED (#12175) — the capsule supply ran dry by round 3** (scout, slot d
  round 2; never-dry rung, built on `forge/d-ark-12175`): the cabinet's rain
  is back — every `capsEvery` sim ticks (4 s) a capsule drops with the lane
  clear, cycling the whole table (LSDCB+E), so the powers return stage after
  stage; one capsule in flight at a time, suppressed while multiball is up
  (the original's D law), and silent during DOH — the boss stage carries no
  capsules, as in the cabinet. The schedule is a pure function of the sim
  clock — zero new state, the replay hash byte-for-byte what it was (#7877) —
  and the carved carriers keep their authored drops; the 1,000-point
  revaluation stays #12086's.
- **SHIPPED (#12190) — a diving enemy costs a life** (scout, slot d round 2;
  never-dry rung, built on `forge/d-ark-12190`): the interference is harmless
  now — the Vaus crashes through: a diver no longer vanishes on contact, it
  keeps diving, exits the floor and re-enters from its gate, and the contact
  is a one-shot clip tell per dive (the existing noise, edge-triggered and
  re-armed on the exit). Honest mechanism note: the old "death" never fired —
  `killBall` is a no-op while a ball is in play, so the contact cost the
  enemy, not the ball; the crash-through is the fix. The DOH spit arm is
  untouched (it is inert under the same `killBall` semantics — a separate
  matter this gap does not claim). `arkcheck` pins the law: touch ends
  nothing, the enemy persists, one tell per dive.
- **SHIPPED (#12231) — three small capsule rules were missing** (scout, slot d
  round 2; never-dry rung, built on `forge/ark-capsules`): the cabinet's
  capsule manners are back — a caught ball lets go after the cabinet's moment
  (`catchHold` 120 ticks: the ball leaves upward through the launch mechanism
  with its own `catchRelease` tell; a round-start stick still waits for the
  player, and fire still launches early), S accumulates (a re-catch extends
  the window from its end — the old reset gave back only the window minus
  what was left — capped at 2× the window so slow never becomes permanent,
  and fresh after expiry), and L cancels the other powers it displaces (catch,
  expand and slow go out, the paddle shrinks with the cancel, and the per-tick
  velocity lock snaps the ball to full speed mid-flight — the cancel is real,
  not at the next bounce). Multiball's extra balls persist: balls are board
  state, not a toggled power (D's own suppression law counts them). `arkcheck`
  pins the three laws — each proven to fail once by hand — and carries a
  mutant apiece.
- **CLOSED by #7892** — the HUD power tags now read live state (QA polish):
  the CATCH tag tested `gs.power.sticky` and the ball tag `gs.power.multi` —
  fields the sim never sets (the real catch power is `power.catch`; multiball
  is simply `gs.balls.length`), so neither tag could ever light. Re-pointed
  rather than deleted (the issue allowed "remove or stub-own"): CATCH lights
  on the C capsule's hold, and the ball tag counts actual balls as `Nx BALL`.
- **CLOSED by #7877** — two-player alternating mode (scout, slot d
  2026-12-15, #7294 rotation): the classic cabinet was two-player and lives
  and score were per-player — the rebuild was solo-only. Now `1`/`2` at
  attract (or the mode pills beside the WATCH button) seats one pilot or the
  alternation: per-player lives and score in the sim, the seat handoff on the
  first pilot's last life (P2 inherits the board as P1 left it — same round,
  fresh lives, score from zero; the fidelity interpretation is recorded on
  the issue per #237), the seat tag and both ledgers on the HUD, and the
  over-screen reckoning — the higher ledger wins, ties read DEAD HEAT. One
  control set, no second touchpad (AGENTS.md): alternating seats never play
  simultaneously, so the one pad and the phone both seat either pilot.
  `arkcheck` pins the laws and a mutant that kills the handoff branch must
  die; `arkplay` drives the seat change with real keys.
- **CLOSED by #7741** — the 1UP promise pays now (scout, slot d 2026-12-15):
  the controls list promised "1UP every 10,000" and `addScore` never paid
  it — a player who climbed to 10,000 was told a life was coming and none
  came. Every 10,000 crossed now pays one extra life, capped at `maxLives`
  like the `+` capsule; the ledger advances past the cap (a capped crossing
  is spent, never refunded when a death later drops lives), and a death
  strips powers, never the ledger. Zero rng (pure score arithmetic); an
  `oneUp` event carries the voice and the toast. Fidelity interpretation
  (#237, recorded): the cabinet's own 1UP record is not in this repo's
  notes; the rebuild's shipped controls promise the threshold and the
  engine now keeps it.
- **CLOSED by #7741** — the controls list tells the truth about the
  capsules (scout, slot d 2026-12-15): it read "L sticky · D direction · C
  extra ball · B laser" while the sim ships L = laser, D = multiball,
  C = catch, B = break. The help surface (PauseOverlay + arcade page) now
  names the verbs the engine pays, and the laser line names L, not B.
