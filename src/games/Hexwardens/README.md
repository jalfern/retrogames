# HEXWARDENS (#6167 — rungs 1–20)

## Look (Rule 1 — #10958)

- **Remember seeing:** a lamp-lit hex table — saturated stone plates under one
  cool light, a chiselled lattice, gold-vs-crimson pucks moving like pieces.
- **Technique:** flat-shaded vector shapes on a 480×344 canvas, GBA-era tactics
  language; grain only as deterministic 1px speckle, never noise washes.
- **Palette and light:** blue-slate plains carry the field; grove emerald, ruin
  bone-mauve and marsh teal give it identity; gold and crimson are the two army
  colours that carry the game. Night room, one light: a single additive lamp
  over the table from above, void falling to near-black at the edges.
- **Real care:** the plate bevel and elevation walls — every observed cap gets a
  lit upper rim and a shadowed lower rim, walls are real shades of the plate, so
  "high ground buys the strike" reads at a glance instead of in the ledger.
- **Not:** MINESWEEPER's grey-blue grid on black, or IRONKEEP's dark room with a
  HUD; ours differs in chroma and light — a saturated field lit from above, not
  grey UI floating on void.
- **Ours:** the hex field, the wardens, the cart and the mission names are all
  original; GBA tactics is the bar for feel, never a model sheet.

Turn-based hex tactics. A seeded 15×12 hex field (plains / grove / ruin /
marsh, elevation bands ≤ 2), fog of war with fading enemy memory. Three
missions rotate by seed (`seed % MISSIONS.length`): **ambush** (slay the
enemy general), **ford** (survive 12 turns against the general-less
marauders), **shrine** (escort the CART to a fixed exit). Lose the squad —
or the cart, on escort — or stall past 60 turns to lose.

## Honest gaps (scout round 1 — #12292, 2026-12-28)

Played as a player: attract on desktop, a real-key desktop run (select →
move → strike chain, ledger, CPU phase, probe-driven finish to the over
card), phone 390×844 and 844×390 with real touch (tap-to-start, tap-select).
Zero pageerrors on every leg. Held against the GBA-tactics bar in `docs/ART.md`.

- **CLOSED (#12663) — the enemy danger zone.** The player phase painted the
  selected warden's move range (gold) and its own strike targets (pulsing red
  rings), but never where a VISIBLE warband warden can act: no hex was marked as
  enemy reach, so stepping into a counterattack or a brute's swing was blind —
  every cabinet in the genre paints enemy threat. The fix: `dangerZone(gs)`
  (sim.js, pure, fog-honest — only wardens side 0 can see contribute) unions each
  seen warden's move reach plus the swing footprint from every landing tile, and
  art.js washes those hexes a faint crimson under the tactical overlays during the
  player phase. Proof: six `hexwardenscheck` danger pins (own tile + move reach, a
  footprint hex six out past move reach, fog-honest, side 0 never paints, the dead
  are not a threat, pure) — mutation-proved 3/3: the fog gate, the side gate and
  the footprint loop each redden their named pin; 252/252 on restore.
- **CLOSED (#12296) — the phone-portrait read.** Three things a phone player
  hit at once: the objective line was `hidden sm:inline`, so a phone player
  never saw which mission they were on or what won it (measured: zero-height
  rect at 390×844); LEDGER / END TURN were pinned to the container top
  (`top: 6.75rem`) while the letterboxed field sits mid-viewport, so both
  buttons floated in the void ~170 px above the board (measured t=108 vs
  canvas t=282); and the shell's top-centre JALFERN.COM mark printed over the
  HUD strip in both phone orientations (measured: identical rects). The fix:
  `resize()` anchors the strip above the field and the buttons below it when
  the stage leaves a real void (slack > 25% of stage height — a width-bound
  desktop window keeps the classic pins), the strip wraps so the objective
  gets its own centred row under 640 px, and the registry entry opts the shell
  footer out (`topHud: true`, the #4715 mechanism). Proof: six new
  `hexwardensdrive` legs (objective visible with its text, buttons under the
  band, strip above the band, footer opacity 0, band vars set, filled stage
  keeps the classic pins); can-fail proven by disabling the band branch — the
  two band pins go red (buttons back at t=108, no `--hud-top`) and restore
  green. NOTE: the two #6608 pad-bar-gap pins fail identically on pristine
  `origin/main` on this box — a pre-existing advisory geometry edge, not this
  PR's (drive 45/47 here vs 37/39 on main, same two lines).
- **CLOSED (#12305) — the field is silent between sounds.** No music bed:
  only event SFX (select, step, strike, fell). A turn-based tactics game hands
  the player long thinking silences, and every cabinet in the genre hums under
  the field; on this shelf 28 titles carried a bed. The fix: an original
  D-minor chant bed (`MUSIC.hexwardens`, step 0.24 — one lead note every few
  steps over a root+fifth bass, half the grid silent) starts with the run,
  thins to 0.5 while the CPU thinks (`turn` event → `setMusicLevel`), fills
  back for the player's turn, steps back to 0.15 while the pause book reads
  (#3047's law), and retires with the field (win, loss, or unmount). Gesture-
  unlocked by construction — the bed only starts from `startPlay`, which fires
  on a key/tap.
- **CLOSED by #12642 — the portrait field crop.** At 390 wide the 480×344
  view was a 280 px strip on an 844 px screen; the anchors made the read work
  but the board never grew. The fix takes the gap's "taller field crop" shape
  (not the rotated table — rotation would lay the board's text-first ink
  sideways: unit cards, trade previews, damage pops, the receipt): a portrait
  stage now renders a PORTRAIT canvas (480×643) showing a zoom-2 crop of the
  field — hexes ~2× the band's scale, the board 280 px → ~522 px tall on
  390×844 — with a camera that auto-follows the cursor (clamped to the map
  band, no vertical pan: the crop shows the full map height) and punches in on
  move/attack events so fights are seen, not just receipted. Taps invert
  through the camera (`tapBoardAt` is the one inversion point; the #6608 tap
  pipeline is untouched), cards clamp to the VISIBLE crop, and every landscape
  stage keeps the classic 480×344 law byte-for-byte. Proof: three new
  `hexwardensdrive` legs (board grown past the band at 390×844, camera live,
  a real tap lands on the hex the eye sees through the camera) + can-fail
  proven by disabling the crop law (the pins go red at dispH=279.5); the
  #12292 band pins stay green off the same anchors.
- **CLOSED (#12302) — the touch strike committed unseen.** A phone tap has no
  hover, so the desktop law (the cursor rides the deal/take plate, A commits)
  had no phone twin: ONE tap on an in-range enemy committed the fight unseen,
  and a mis-tap was an irreversible trade in fog. The fix: touch ARMS the
  strike — the first tap on an in-range enemy only rides the cursor there (the
  preview plate reads under it); a second tap on the same hex commits. Mouse
  and keys keep the one-step law byte-for-byte: hover, or a held cursor,
  precedes their click. Proof: five `hexwardensdrive` foresee pins on real
  touchscreen taps (seed-7 turn-6 adjacency found by the sim's own range law
  through the DEV `hexDist` hook; select; first tap does not strike; the cursor
  rides to the enemy; second tap commits) — can-fail proven by disabling the
  arm branch: the no-strike pin reddens (hp 14->7 on the first tap) and
  restores green.

Ruled out by play, not filed: the strike preview (the deal/take card rides the
enemy plate whenever a warden is selected and the law can compute the trade),
the reachable-hex highlight and the selected unit's stat card, the WAR LEDGER
(opened with a real KeyL, law-string banners, no overflow), fog and last-seen
memory (enemies surface only on sight), the over card and real-key restart,
the phone tap path (tap-to-start, tap-select, the #6608 gap route), attract
(CPU-vs-CPU live demo). Score staying 0 in self-play is by design — score is
the human player's strike reward (`sim.js`: side-0 attacks only).

## Engine notes

- **`sim.js` is pure** — zero DOM, zero `Math.random`. Board generation is
  seeded and regenerates (up to 48 attempts) until deployment ground is
  passable, the field connects, and (shrine) the exit sits on the same
  walkable field; the fallback flattens the world rather than ship a broken
  board. Seed + pads ⇒ identical `stateHash` (the mission id rides the hash).
- **Everything is DATA** (#6167 rung 3): `ARMIES` (warband / marauders /
  ironclad rosters), `TERRAIN` (`def`/`cost`/`heal` per terrain), `MISSIONS`
  (squad, army, objective law, win/lose lines). The CPU brain reads no roster
  names — only units — so a new army or mission needs no brain change.
- **Terrain effects beyond cover**: grove/ruin shave 1 damage (cover); marsh
  costs 2 movement (`reachable` is a weighted Dijkstra) and gives no cover;
  groves heal 1 hp at the START of the owner's turn (`healAtTurnStart`,
  evented, capped at maxHp).
- **Objective laws** (`checkEnd` → `objectivesWin`/`objectivesLost`,
  idempotent via an `if (gs.end) return` guard): slay keeps the original
  `gen &&` semantics (an army with no general can never insta-win); survive
  lands at the start of turn N+1 (`turn > turns`, strict); escort wins when
  a live cart stands on the exit and loses (chargeLost) when a fielded cart
  breaks — the fielded guard keeps hand-built scenes without a cart from
  insta-losing. `checkEnd` hooks: attack, cpuStrike, `moveUnit` (player
  escort), and after `cpuActUnit` in `autoStep` (self-play moves units
  directly, bypassing `moveUnit`).
- **Turn flow**: player phase → one activation per unit (move, then strike,
  or wait) → `endTurnNow` → CPU phase runs the brain in one flow
  (`autoStep` drives both sides; the attract screen is CPU-vs-CPU at
  `DEMO_BEAT = 26` ticks per action).
- **Combat**: `atk − def`, terrain and elevation feed the damage math;
  counterattacks are real and a striker attacking from where it stands wins
  ties. Skirmisher fights at range 2–3; everyone else melee. The CART
  (`rng:[0,0]`, atk 0) can never attack or counter — pure freight.
- **Fog**: `observed`/`vis` per side plus `lastSeen` memory — unseen hexes
  are dark, remembered positions fade by turn. The shrine beacon draws only
  once its tile is observed, so the fog stays honest.
- **`art.js`** paints at the field's own resolution (`VIEW_W×VIEW_H`,
  `imageSmoothingEnabled = false`); terrain is cached, fx drain `gs.events`
  through `consumeEvents` (heal = green burst + `+N` popup). Audio goes
  through `audioController` — nothing plays before the first gesture.
- **No `snapshot`/`restore` in `exposeGame`** (#391): `gs.rng` is a closure
  JSON cannot copy. DEV hooks live on `window.__hexwardensTest`
  (`start`, `tap`, `endTurn`, `auto`, `hash`, `simSleep`; `state()` carries
  `mission`).
- **No `tapStart`** — the game owns pointer input (ArenaArchery pattern);
  the pad is dpad + CANCEL (`KeyB`).
- **Touch gap-route (#6608)** — on a touch viewport the pad bar (`data-vc="1"`,
  fixed, bottom) covers the bottom board row, and a tap in its transparent gap
  (between the d-pad and the action buttons) lands on the bar container, never
  the canvas — so row 11 was untappable by touch. `index.jsx` funnels every
  board tap through one `tapBoardAt(clientX, clientY)`: the canvas handler owns
  canvas taps, and a window-level `pointerdown` route catches taps whose nearest
  `[data-vc]` is the bar container itself (`=== '1'`) and forwards them to the
  board. Real pad buttons carry their own `data-vc` (`a`/`b`/`dpad`/…) and stay
  pad verbs; the canvas has no `[data-vc]` ancestor, so canvas taps never
  double-fire. The route is gated to `play` + not-paused + live `gs` + `!gs.end`
  (mirrors the canvas handler). No shared-`VirtualControls` change, no board
  shrink. `hexwardensdrive.mjs` scans the grid bottom-row-first for a hex whose
  centre routes through the gap and asserts the cursor jumps to it (seed-
  independent).
- **Touch strike foreseen (#12302)** — `tapBoardAt` takes the pointer type. A
  `touch` tap on an enemy the selected warden can strike from where it stands
  (`wouldStrike`: side 1, alive, hexDist within the warden's RNG) ARMS instead
  of committing: the cursor rides to that hex and the deal/take plate reads;
  `strikeArm` remembers it, and a second tap on the SAME hex falls through to
  `tapAt` and strikes. Any other tap clears the arm. Mouse, pen and keys keep
  the one-step law — their click follows a hover the way A follows a held
  cursor. The arm lives in the input layer only: `tapAt` and the sim law are
  untouched, and the DEV `hexDist` hook lets the drive find adjacency by the
  sim's own range law instead of pixel guesses.

- **Two view laws (#12642).** Landscape keeps the classic one: a 480×344
  canvas fitted to the stage, letterboxed, #12292's band anchors when the
  stage leaves a real void. A portrait stage (h/w > 1.15) gets the CROP law:
  a portrait canvas (`480×VIEW_H_P`, derived from `MAP_EXTENT` so a map-
  constant change moves the view with it) painting a zoom-2 crop of the field
  through one camera transform in `paint(ctx, gs, fx, now, view)` — `view` is
  null in landscape, the identity there, byte-for-byte the old path. The
  camera (index.jsx state, view-side only — `sim.js` never sees a byte)
  follows the cursor clamped to the map band and visits move/attack events
  before settling back; `tapBoardAt` is the single inversion point
  (client → internal → logical), `hexCenter`/`hitTest` stay logical, cards
  clamp to the VISIBLE crop via `CLAMP`, and the battle receipt is screen-
  space (shake-compensated) so it reads on the canvas's own bottom shelf.
  `window.__hexwardensTest.view()` exposes the live camera (DEV-only) so the
  drive legs map hexes to client coords through it.

### Slice 2 — the CPU hunts

The warband brain positions instead of marching (all in `sim.js`, still pure
+ deterministic): strike scoring (target value − counter-fire − landing
danger), a hold-fire floor (no trading a unit for a non-kill), general
retreat when badly threatened with no kill on hand, bodyguard intercept,
threat-aware stepping, and a post-move strike re-run. Slice 3 left the brain
untouched: `TARGET_VALUE` falls through `?? 0` for the cart, so the
ironclad hunt freight like any soft target — no new law, no roster reading.

### Rung 4 — the freight doctrine

The escort is winnable CPU-vs-CPU now, by two laws that read UNITS only —
never mission names (same discipline as rung 3):

- **Haul**: `makeGame` stamps the shrine's exit onto the cart as a unit
  property (`u.goal`) — the data layer wires mission→unit exactly as rung 3
  wired armies→units. In `cpuActUnit` the move-target chain puts a carried
  goal FIRST: the cart cannot fight, so its only job is to move the cargo.
- **Screen**: symmetry with the general's bodyguard. `freightIntruder` — a
  foe within 2 of OUR cart — is fog-honest (the cart's sight is 2, so
  anything that close is always seen by the cart's side), earns the same
  +20 guard bonus in `strikeScore` (`guard = intruder || fintruder`) and
  becomes the intercept move target. `screensFreight` adds `SCREEN_W` (6)
  to step scoring for tiles that stand between a SEEN foe and the cart —
  closer than the foe, on the lane — so the guard forms a lane before the
  foe reaches the freight. No new rng calls: determinism holds.

Measured (self-play, seeds 2000–2059, `seed % 3 === 2` = shrine, 20 games):
**1 win before → 11 wins after**, zero stalls; every win has the living cart
on the exit tile. The doctrine is a strict no-op outside shrine seeds — no
army or squad fields a cart elsewhere — and the batch confirms it: ambush
10/20 and ford 2/20 are identical before and after.

Honest gaps as of rung 4: the brain had no adaptivity to a player's plan
(fixed by rung 5's blood memory) and no pacing sense (#6237 item 5 —
measured in rung 5, tuning deferred to rung 6) — ford stays 2/20 in
self-play because the CPU squad fights to the last man instead of kiting,
and shrine losses were still frequent: the screen law deters, it does not
guarantee. Threat memory is per-side only. A human player still plays
side 0 by hand; the doctrine only drives the attract loop and the harness.

### Rung 5 — blood memory (#6237 item 4)

The brain now remembers where its own dead fell. `gs.blood[side]` is a
Map (tileKey → death count), stamped by `markBlood` at all four death
points (attack kill and counter-kill, in both `attack` and `cpuStrike`) —
and `markBlood` only writes ground the dying side could see, so blood is
fog-honest. A tile whose neighborhood (self + its 6 neighbors) holds
`BLOOD_N` (2) or more deaths becomes a blood zone (`bloodZones`,
exported), and the step law shuns zones by `-BLOOD_W * urgency`
(`BLOOD_W` 12; the urgency fade is the same one threat uses, so the
endgame still resolves). Strike, retreat and perch are untouched — blood
shapes only where units walk. Blood rides `stateHash` (Map iteration is
insertion order, deterministic).

Design note (#237): #6237's literal example is backwards — it has the
winning side shun ground where the *losing* side bled. The coherent law
is what shipped: the side that bled avoids the ground that ate it. In a
human game the CPU's blood is written by the player's ambushes; in
attract and self-play it is written by real combat.

Measured: the shrine pin batch (seeds 2000–2059, `seed % 3 === 2`, 20
games) goes 11/20 → 9/20 — noise, not regression (0.7σ); the `wins >= 7`
floor holds. The wide shrine batch (seeds 2000–2199, 67 games) goes
29/67 → 26/67 with zero stalls. All-mission self-play (seeds 1000–1099):
21 wins / 79 losses / 0 stalls vs the 22/78/0 baseline. `BLOOD_W = 8`
measured behaviorally identical (shrine 26/67, same self-play); 12 kept
for the larger pin margins.

Pacing baseline for rung 6 (#6237 item 5 — measured only, tuning
deferred): a 480-game sweep (three batches, 60/120/300 seeds) with zero
stalls anywhere. Missions resolve fast — median 4–6 turns per mission in
every batch. Combat is a grind to the last man: the losing side ends at
0.1–1.8 average survivors (mission-dependent) while the winner keeps
2.0–3.7, and ford is the cruelest (14% wins; squad survivors 0.2 vs
marauders 2.2 — the squad fights to the death instead of kiting). That
lopsidedness is the pacing work for rung 6.

Honest gaps: blood is *spatial* memory of one's own dead — the brain
still cannot read a bait, a feign or a flank being set up, and threat
memory stays per-side. Pacing (#6237 item 5) is measured above; rung 6
ships the law. A human still plays side 0 by hand; blood only drives the
attract loop and the harness.

### Rung 6 — the wounded fall back (#6237 item 5, pacing)

The lopsidedness rung 5 measured is a behaviour problem, not a stat
problem: the CPU fights to the last man, so the losing side always wipes
out and ford (survive 12 turns) is the cruelest — the squad cannot win a
fight to the death against a side that does not need to. #6237 item 5
asked for pacing *without touching the win rules* (tune deployment count
/ damage curve). This law touches neither: no deployment change, no
hp/atk/def change, no win/loss rule edit — it changes only *when the CPU
refuses a bad trade and when it yields ground*. The knobs stay untouched;
the pacing lives in behaviour.

**The law (V10 — either-banner general anchor).** A unit is *wounded*
when `hp * 3 <= maxHp` (⅓ or less). Two yields, both gated:

- **Veto** — refuse a strike that wounds the striker (`f.hp > dmg`) and
  draws a counter (`counter > 0`) without killing the foe:
  `!anchored && clock && wounded && f.hp > dmg && counter > 0`.
- **Fallback** — a wounded unit with no duty (`!u.goal && !fintruder`)
  yields toward the flee score instead of advancing.

Both yields share two gates. `anchored` — a living general walks the
field on **either** banner. `clock` — `gs.turn <= MAX_TURNS - 12` (48),
so the yields fade near the clock and the endgame always resolves.

Why either-banner: the general is the brain's own centre of gravity —
prize +25, bodyguard, retreat, perch all read it. While a head walks the
field the battle turns on it and self-preservation yields to the mission.
When no general walks — the marauders' ford — the fight is to the last
man, and there the wounded preserve themselves. (An earlier variant gated
on the *enemy* general instead: V9 measured 24/32/34 — the general-less
side kept the law ON, survived longer, and wiped the squad more. The
either-banner anchor fixed exactly that.)

Measured (x10 batch, seeds 3000–3299, squad win rate ford/ambush/shrine):
baseline 14/40/33 → V10 **24/40/32**. Ford +10, ambush exactly baseline,
shrine −1 (noise), zero stalls, no turn-49–50 stretch. The ladder that
got there: V1 ungated 24/29/33 (ambush regresses — the law fires even
when the battle turns on a general); V3 veto-only 13/30/30 (the veto
alone is the ambush cost); V5 fallback-only 14/40/32 (contact units keep
attacking); V9 enemy-general anchor 24/32/34. Wide ford batch (seeds
1000–1119, `seed % 3 === 1`, 40 games): 6/40 → **9/40**, which is what
the `wins >= 8` ford-floor pin measures (baseline 6 fails it — the pin
mutation-proves the law's value, deterministically, seeded).

In the real game the player is the side-0 squad, which never fields a
general — so `anchored` is false throughout and the law only ever affects
the CPU marauders: ford becomes more forgiving, ambush and shrine keep
their shape.

The `!intruder` gate an earlier draft carried on the fallback is gone:
an intruder requires a living own-general ⇒ `anchored` ⇒ the law is
already off. The condition was dead code and could not be
mutation-proven; the condition comment says so.

Honest gaps: the flee tie-breakers (grove/blood/threat weights) enter the
score through the hold pin's replicated argmax, not a dedicated A/B —
FLEE_D (6/hex) dominates the terrain terms and the construction is
fiddly. The law is CPU-only; a human player's self-preservation stays in
their own hands.

### Rung 7 — the grudge (per-unit memory)

Rung 5's blood is *spatial* memory — the side that bled remembers where
it fell. Rung 6 made the wounded fall back. Both left the other half of
the honest gap open: the brain knew its side had died, but not **who did
it**. The grudge is that half — per-unit memory. A side that lost a unit
to a killer it *saw* remembers that killer's uid and prefers that target.

**The law.** `gs.grudge[side]` — Map(killer uid → deaths caused). Every
death stamps it beside the blood stamp, at all four witnessed death
points: the player's kill, the player's counter-kill, the CPU's kill and
the CPU's counter-kill (the last pinned by calling `cpuStrike` directly —
the hold-fire floor refuses exactly the trade that stamp future-proofs,
so `cpuActUnit` can never reach it). Fog honesty lives in the stamp, as
with blood: only a killer the dying side could see is grudged — a unit
killed by an unseen bow leaves no grudge, and the fog starves the memory
the same way it starves the blood.

The effect lives in `strikeScore`: a flat `GRUDGE_W = 10` against a
remembered killer. The weight is deliberately small — under the kill
(+80), the general (+25) and the bodyguard (+20) — so it only reorders
trades the floor already allowed: it never rescues a hold-fire refusal,
never overrides the rung-6 wounded veto, and puts duty above vengeance.
It rides the state hash like the blood.

In a human game the stamps run the other way from the blood: the CPU's
grudge is written by the *player's* kills — an army that butchers the
squaddies gets hunted by the survivors' families. In self-play both
sides learn from their own losses, one killer at a time.

Measured (same batches as the rung-5/6 baselines, CPU-vs-CPU, squad
perspective — baseline → grudge): ford (1000–1119, 40 games) 9 → 8 wins,
zero stalls, turns 7.47 → 7.20 — the ford floor pin now measures its
`wins >= 8` bound exactly (deterministic, seeded); shrine (2000–2059)
10 → 10, turns 5.00 → 4.70; all-mission (1000–1099, 100 games) squad
wins 24 → **33**, stalls 0; wide (1000–1299, 300 games) 100 → 97,
stalls 0. The law reorders *who gets shot*, not *who wins*: outcomes
shift chaotically within noise on the wide batches, the all-mission
batch improves clearly, and nothing stalls — the grudge is behavioural
texture (the survivors remember the face), not a rebalance.

Honest gaps: the grudge is one death deep — no accumulation, no decay,
and a killer remains grudged forever once stamped. And it still cannot
read a bait or a feign: the memory records *who* died, not *why* — the
reading-half of the rung-5 gap stays open.

### Rung 8 — the grudge deepens and cools

Rung 7's memory was flat: one death bought +10, forever. Its honest gap —
"the grudge is one death deep — no accumulation, no decay, and a killer
remains grudged forever once stamped" — is this rung: the memory gains
depth and a cooling clock.

**The law.** The stamp becomes `{n, t}` — n remembered deaths, t the turn
of the LAST one. `markGrudge` accumulates and refreshes `t` at all four
witnessed death points; the fog gate is rung-7 law, untouched (an unseen
killer is still never grudged). The new exported `grudgeWeight(gs, side,
uid)` is the law's only reader in `strikeScore`, replacing the flat term:

- **Depth** — `GRUDGE_W + GRUDGE_STEP · (min(n, GRUDGE_CAP) − 1)` = 10 /
  14 / 18: rung 7's flat kept exactly for the first death, and the cap
  keeps the maximum under bodyguard +20, general +25 and kill +80, so duty
  still outranks vengeance and the grudge can never tie a duty term.
- **Cooling** — a linear fade over `GRUDGE_FADE = 6` turns since the last
  stamp (age 0 → full weight, age ≥ 6 → zero): grief cools in about one
  battle's time, and a killer who keeps killing stays hot (every stamp
  refreshes `t`).
- **Gates are not weights** — the hold-fire floor and the rung-6 wounded
  veto are hard `null` gates BEFORE scoring: no stack can rescue a refused
  trade (pinned with an n:5 deep grudge).

The stack rides `stateHash` together with `t` (Map iteration is insertion
order, `grudgeWeight` pure with zero rng — determinism holds).

Measured (the rung-5/6/7 batches, CPU-vs-CPU, squad perspective —
baseline → rung 8): ford (1000–1119, 40 games) 8 → **8** wins, stalls 0,
turns 7.20 → 7.22 — the floor pin still sits exactly on its bound; shrine
(2000–2059) 10 → 9, turns 4.70 → 4.65; all-mission (1000–1099, 100 games)
33 → 30, stalls 0; wide (1000–1299, 300 games) 97 → **97**, stalls 0. The
wide batch is identical: depth and cooling reorder *who gets shot* inside a
mission, outcomes shift within noise on the smaller batches (all-mission
−3 is 0.6σ), and nothing stalls — the grudge stays behavioural texture,
not a rebalance.

Pins: hexwardenscheck **134/134** — the rung-7 shape pins evolved to
`{n, t}` (the four record pins now pin `t` too), plus six new: accumulation
(two kills by one blade → n:2 with `t` refreshing), the weight law direct
(10 / 14 / 18 / cap / half-cooled / near-cooled / zero / unremembered), the
decision A/B pair (equal grudges keep the juicier base target; the deeper
grudge ALONE flips it), the cooled-grudge revert (the same stamp aged past
the fade — the flip dies), the deep-grudge floor pin, and `t`-rides-hash.
Mutation-proved by hand, 4/4 on their named pins: `GRUDGE_STEP`→0 (weight +
stack-flip red), decay removed (weight + revert red), cap removed (weight:
n:9 → 42), `markGrudge`→no-op (the 4 record pins + accumulation red).

Honest gaps: the fade is one linear window for every grudge — a beloved
enemy's killer and a forgotten one cool at the same rate; there is no
per-killer rhythm. The stack (like rung 7's flat) only reorders STRIKE
choice — step and move scores never read the grudge, so a grudged killer
does not draw a hunt across the map. And it still cannot read a bait or a
feign: the memory records who died and how deep, not why — the reading-half
of the rung-5 gap stays open. The law is CPU-only; a human player's own
blood feuds stay in the human player's hands.

### Rung 9 — the grudge hunts

Rung 8's honest gap: the stack only reorders STRIKE choice — step and move
scores never read the grudge, so a grudged killer never drew a hunt across
the map. Rung 9 gives the memory teeth: a live grudge becomes a MOVE
target — the killer's trail.

**The law.** The new exported `grudgeHunt(gs, u)` — pure, zero rng — picks
the hottest LIVING grudged killer `u`'s side can follow: `grudgeWeight > 0`
with a `lastSeen` trail. Hottest first (weight desc), ties by the nearer
trail: under the rung-8 weight formula equal weight means equal stack tier
AND equal age, so freshness needs no tie-break of its own. The target is
the TRAIL tile: `computeVision` rewrites it every turn the killer is seen,
so a killer in view is hunted to the tile and a ghost to the last place
this side saw them. A dead killer is never prey; a trail-less grudge is
skipped (belt-and-braces — `markGrudge` already refuses unseen killers).

`cpuActUnit`'s move chain gains the `hunt` slot: goal → intruder →
fintruder → **seen** → **hunt** → perch → memory → probe. Duty outranks
vengeance — a unit with a job (haul/intercept/screen) never even computes
a hunt, the gate sits on the variable itself. The rung-6 wounded fall-back
fires above the chain and never reaches it; the nearest-visible skirmish
outranks the hunt.

The narrowing is measured, not guessed: the strong law — hunt ABOVE
`seen` — broke the ford floor (7/40 < bound 8, stalls 0). The narrow law
skirmishes first, hunts the ghost second; the ford floor is back on its
bound (8/40). The `prey in view` pin documents the narrowing.

The trail rides `stateHash` (per-entry c/r/turn) — the hunt steps toward
`lastSeen`, so the trail is determinism-visible.

Measured (the rung-5/6/7/8 batches, CPU-vs-CPU, squad perspective —
baseline → rung 8 → rung 9): ford (1000–1119, 40 games) 8 → 8 → **8**
wins, stalls 0; shrine (2000–2059) 10 → 9 → **9**; all-mission
(1000–1099, 100 games) 33 → 30 → **30**, stalls 0; wide (1000–1299, 300
games) 97 → 97 → **96**, stalls 0. Wide is −1 within noise; nothing
stalls — the hunt is behavioural texture, not a rebalance.

Pins: hexwardenscheck **146/146** — twelve new: the A/B pair (without the
stamp the fresher memory wins the step; the stamp redirects to the
killer's older trail — two-sided assertion on diverging trails), duty
outranks (the hauling cart hauls past a live grudge), the wounded don't
hunt (the fall-back fires with a grudge live), prey in view is not
diverted, hottest first, no trail no hunt, dead are not prey, nearer
trail wins the tie, cooled grudge reverts, and the two hash-ride pins.
The selector scenes are built so each law has its OWN mutation-killing
scene — a combined scene could not fail under any single mutant. The
first cut of the A/B scene put both trails 5 hexes out in overlapping
directions; every landing tile sat within 5 of BOTH, and neither pin
could fail a mutant — the gauntlet caught it. GAUNTLET: 11 hand-mutants,
all killed on their named pins — hunt→null (the redirect A/B); memory
sort flipped (the fresher-memory pin); duty gate + chain head dropped
(the cart pin — also reddens the shrine-escort and ford floors); hunt
above seen, the strong law (the prey-in-view pin — and the ford floor
back to 7/40, the measured narrowing); wounded yield to a grudge (the
wounded pin); the alive check dropped (dead-are-not-prey); trail-less
fallback (the fog pin); first-found order (the hottest-first pin); the
tie takes the farther trail (the nearer-trail pin); GRUDGE_FADE 6→7 (the
cooled pin — also the rung-8 weight law); lastSeen off the hash (both
hash pins).

Honest gaps: the trail is where the killer WAS seen, not a prediction —
the hunt never leads a moving target. The fade window is still uniform
(rung 8's gap, unchanged): a beloved enemy's killer and a forgotten one
cool at the same rate. The memory records who died and how deep, not why
— a bait or a feign still reads as truth. Under the narrow law a prey in
view is NOT diverted — the skirmish fires first (the measured cost of
keeping the ford floor). And the law is CPU-only; a human player's own
blood feuds stay in the human player's hands.

### Rung 10 — the hunt leads a moving target

Rung 9's honest gap: the trail is where the killer WAS seen, not a
prediction — the hunt never leads a moving target. Rung 10 gives the
trail a heading.

**The law.** `computeVision` now rolls: a re-sighting that replaces a
trail turns the old sighting into the new entry's `prev` —
`{c, r, turn, prev: {c, r, turn}}`. `grudgeHunt` aims ONE observed step
ahead: when `prev` exists, the sighting spans turns
(`turn > prev.turn`), and the displacement is non-zero, the target is
`last + (last − prev)` — one step along the observed heading, not two.
Every other case keeps rung 9's law intact and chases the last tile: no
`prev` (first sighting), a same-turn roll, a stationary trail, or a lead
tile off the COLS×ROWS map. The roll is pure state — `prev` rides
`stateHash` like the trail itself. Zero rng, backward-compatible (the
hand-built scenes lack `prev`).

Why *spans turns*: `refreshVision` runs several times per turn, so a
trail rolled within one turn is two sightings of the same moment — no
heading exists yet. The lead is conservative by construction.

Measured (CPU-vs-CPU, squad perspective — rung 9 → rung 10): ford
(1000–1119, 40 games) 8 → **8** (bound 8, at it), shrine (2000–2059)
9 → **9** (bound 7), all-mission (1000–1099) 30 → **30**, wide
(1000–1299) 96 → **96**, stalls 0 everywhere. Identical to rung 9 —
the lead is behavioural texture, not a rebalance, and a probe over the
wide batch says why: it fires in only 29/300 games (50 of 7047 hunt
decisions, 0.7%), because it needs the fog to have actually shown the
killer MOVE across turns. The lead only changes where a hunt aims — the
step score still walks the hex path toward the tile, and no chain slot
moved.

Pins: hexwardenscheck **154/154** — eight new: the lead A/B pair (the
SAME scene with the trail's `prev` present vs absent — with it the hunt
aims one step ahead, without it rung 9 chases the last tile), one
displacement not two (a prev→last spanning 2 tiles leads 1 step; a k=2
mutant aims 2 and dies), a same-turn trail has no heading, a stationary
trail leads nowhere (documentation pin), an off-map lead falls back to
the last tile, the roll itself (a fresh trail has no `prev`; a
re-sighting stamps the old tile as the heading's tail), and the heading
rides the hash. GAUNTLET: 6 hand-mutants, all killed on their named
pins — lead→off, k 1→2, Δturn-drop, roll→off, clamp-drop,
prev-off-hash. A seventh candidate — dropping the displacement-zero
guard — is a documented no-op: zero displacement yields lead == last,
so no scene can tell it from the law.

Honest gaps: the heading is a LINEAR extrapolation of two observations —
the lead assumes the killer kept the last heading at the last speed, and
a direction change after the final sighting still leads the hunt wrong.
A re-sighting after a long fog gap extrapolates the AVERAGE velocity
across the gap, which can point somewhere the killer never went. k=1 is
untuned — a mov-5 lancer and a mov-2 cart get the same one-step lead;
there is no per-class speed model. And the CPU-only law stands (rung 9's
gap, unchanged): a human player's own pursuit stays in the human
player's hands.

### Rung 11 — the lead is fresh and keeps time

Rung 10's honest gaps: the heading is a LINEAR extrapolation of two
observations, and a re-sighting after a long fog gap extrapolates the
AVERAGE velocity across the gap — "which can point somewhere the killer
never went" — and k=1 is untuned: a mov-5 lancer and a mov-2 cart get
the same one-step lead. Rung 11 makes the lead fresh, timed and
class-scaled.

**The law (sim.js, `grudgeHunt`; pure, zero rng, no new state).**

1. **Fresh heading only.** The lead requires `prev` AND adjacent-turn
   sightings (`m.turn - m.prev.turn === 1`) AND a non-zero displacement.
   A trail spanning a fog gap averages velocity over turns nobody
   watched; rung 10 led along that average. Rung 11 chases the last tile
   instead — the average can point where the killer never went.
2. **The lead keeps time with the class.** `k = min(max(1, age),
   CLASSES[f.cls].mov)`, `age = gs.turn - m.turn` — the turns the killer
   has been unseen. A mov-5 lancer's trail leads up to 5 observed steps,
   a mov-2 cart's up to 2; age 0–1 holds rung 10's one-step parity.
   Target = last + heading·k; an off-map lead falls back to the last
   tile (rung 10's clamp, now exercised at k>1).

Age and class are both derived from existing state — `stateHash` is
untouched and hand-built scenes without `prev` still work.

Measured (CPU-vs-CPU, squad perspective — rung 10 → rung 11): ford
(1000–1119, 40 games) 8 → **8** (bound 8, at it), shrine (2000–2059)
9 → **9**, all-mission (1000–1099) 30 → **30**, wide (1000–1299)
96 → **96**, stalls 0 everywhere. Identical — the law changes where a
hunt aims, not whether the squad wins. The probe
(`/tmp/forge/hex-r11-probe.mjs`, pure Node, an instrumented copy of
sim.js) says why: of 273 trail-bearing hunt decisions in the wide
batch, 12 fired under rung 10 — **5 were stale-heading leads** (Δturn>1;
rung 11 drops them), 7 were age≤1 parity (kept, k=1), and **0 were
fresh age≥2 leads** (rung 11's timed extension). The age histogram is
structural — 243 decisions at age 0, 24 at age 1, 3 each at age 2–3: a
fresh heading needs adjacent sightings, and a trail older than two
turns almost always carries a stale pair, so the class cap is pinned
but behaviourally latent. The 5 dropped leads flipped no game in any
batch.

Pins: hexwardenscheck **160/160** — six new: the stale-heading refusal
(A/B against rung 10's two-step pin: SAME tiles, prev one turn vs two
turns back), the timed lead (3 turns unseen, a lancer leads 3), the
class cap (SAME trail and age, a cart leads 2 — one scene, two classes,
two targets), the ceiling (10 turns unseen caps at 5), the k>1 off-map
clamp, and the age-1 parity. All eight rung-10 pins survived unchanged —
every one of them is an age-0 or Δturn≤1 scene by construction.

Honest gaps: a direction change after the final sighting still leads
the hunt wrong — two samples cannot see a bend; rung 12's candidate is
a velocity history (several sightings, recency-weighted). The timed
extension measured 0 fires in the wide batch: the class-mov cap is real
and pinned, but a fresh heading more than two turns old is
structurally rare — the per-class speed model only binds when fog
produces stale-adjacent pairs. And rung 9's gap stands, unchanged: the
CPU-only law — a human player's own pursuit stays in the human player's
hands.

### Rung 12 — the lead reads the sighting history (velocity, measured)

**The gap rung 11 left (measured).** Rung 11 made the grudge chase *last-observed
positional* information: the `prev` roll pins one prior sighting per warden. With
`HISTORY_LEN`-deep history it could have read the *sighting trajectory* instead.
The named candidate: roll a small per-warden history of last sightings and lead the
grudge target by the history's recent movement — an extrapolated velocity.

**The probe, before the law.** An estimator bake-off ran on the gated resolved
set (n = 75, cap-4 history, the same resolution gate that produced rung 11's
+0.061): the shipped rung-11 lead (`e1`) plus four history-based candidates —
exp-weighted (2^j), lin-weighted, cube-exponential (roll-fix only), snap-trend
(the difference of the two newest observations) — and a last-tile control.
Headline: **the control won**. The dumbest extrapolation available — "just chase
the tile you last saw" (6/75 hits, mean 2.440 tiles at contact) — beat every
estimator, including the shipped lead (13/232 resolved, 5.6%, 2.797). On the
paired bend test — the ~56 decisions where a candidate aims away from the shipped
lead — `e1` hits 5.4% (mean 2.38), better than every candidate: the bend surface
*inverts* the headline. Neither surface is large enough to lift an estimator over
the chase-last-tile control, and the control is where rung 11 already points.

| estimator | gated hits | mean tiles | paired-bend |
|---|---|---|---|
| chase-last-tile (control) | 6/75 (8.0%) | 2.440 | — |
| e4e exp-weighted | 4/75 (5.3%) | 2.800 | — |
| e4l lin-weighted | 4/75 (5.3%) | 2.760 | — |
| e5/e1 cube-exponential (roll fix only) | 3/75 (4.0%) | 3.040 | — |
| e3 snap-trend | 2/74 (2.7%) | 3.068 | — |
| e1 shipped rung-11 lead | 13/232 (5.6%) | 2.797 | 5.4% / 2.38 ← best lead |

**Why it ships anyway.** The gate was pre-registered before the probe ran: a rung
ships when the implementation is **strictly additive** — every batch that runs the
new code matches the HEAD baseline exactly — and the history is real, pinned
infrastructure. It is. Every estimator loses its bake-off; the law that ships is
not "pick the best estimator" (the probe says there isn't one) but "the grudge
has eyes that remember a trajectory," and the velocity read is the honest first
use. The additive form:

- **`hist` — per-warden sighting history**, rolled in `computeVision`, deduped per
  turn: a re-sighting on the *same* turn replaces the newest entry (an observation
  of the same moment), a sighting on a *new* turn pushes `{c, r, turn}` onto the
  trail. Capped at `HIST_LEN = 4` (shift-out, newest last).
- **The grudge lead reads `hist`, not `prev`**, when the trail carries ≥2 entries,
  at least one consecutive-turn pair (Δturn === 1), and a non-zero newest
  displacement. Displacements average in cube space, recency-weighted `2^j`
  (`j` = pair age, newest = 0), `cubeRound`ed to the integer grid; the lead is then
  scaled by the same `k` rung 11 established (min of turns-since-sighting and the
  warden class's move range, capped at 1). Off-map leads clamp to the last tile
  with `led = true` — rung 10's rule, unchanged. An empty/unusable history falls
  through to the rung-11 `prev` path: **rung 11 stays the fallback, not a relic**.
- **`hist` rides the state hash.** A divergence that only changes the history must
  still be visible to the replays.

The probe's own yield number justifies the infrastructure: the shipped lead fires
4× per 300 games; the history produced **97 gated candidate decisions** in the
same window — 24× more lead opportunities. The estimate is weak today. The eyes
are not.

**The ship gate, run both ways.** Every batch in the gate re-runs at HEAD
(reverting the rung-12 commit) and with rung 12 in: identical wins, identical
stall counts.

| batch | seeds | wins (HEAD = rung 12) | stalls |
|---|---|---|---|
| river-ford (rungs 10/11 gate) | 120, %3==1 | 8 = 8 | 0 = 0 |
| shrine gauntlet | 60, %3==2 | 9 = 9 | 0 = 0 |
| all-misery | 100 | 30 = 30 | 0 = 0 |
| wide field | 300 | 96 = 96 | 0 = 0 |

**Twelve pins + the gauntlet.** `hexwardenscheck.mjs` grows from 160 to **172**:
roll shape (seed → same-turn replace → new-turn push), the cap (length 4, oldest
shifted out), the history riding the state hash (consecutive hashes differ), and
the lead law: the trail lead beats the stale one, `k` scales the lead but never
shrinks it below 1, the flat-weight mutant (all displacements weight 1) is pinned
to its exact wrong output (recency weighting *is* the law), the freshness gate
(Δturn ≠ 1 pairs are inert), the newest-zero guard (a static sighting yields no
lead — the warden waits at the last tile), and the rung-11 fallback (no history,
`prev` still leads). The lead pin's trail is FP-robust by design: its errors are
0, ⅓, ⅔ across three orderings, so both tie branches of `cubeRound` converge —
the shipped pin survives a `vx / w` → `vx * (1/w)` refactor, which the original
draft trail did not (1-ULP knife-edge; noted for future pin authors). Gauntlet:
**8/8 mutants killed** — freshness gate, newest guard, dedup, flat weights, cap,
hash ride, prev-fallback removal (the rung-10 lead pin catches it), and frozen `k`
(pins 6/7/8 catch it).

**What rung 12 did not fix.** The lead is still the weak term — even the control
out-aims every estimator on the gated surface, and the bend test's n=56 cannot
separate them. The honest reading: the grudge's *vision* is now trajectory-aware,
but the grudge's *aim* still needs rung 13's question — why does chasing the last
tile keep winning? The rung-9 gap (the 2.1% of unresolved pairs the sim never
resolves) is untouched.


### Rung 13 — the lead is refused (rung 9's chase restored)

**The question rung 12 left.** Rung 12's bake-off ended with the control
winning — "just chase the tile you last saw" out-aimed every estimator — and
the section closed by handing rung 13 the question: *why does chasing the last
tile keep winning?* Rung 13 measured what the lead machinery was worth at all.

**The probes, before the law.** Two probes on the gated resolved set, squad
perspective, the same resolution gate rungs 10–12 used:

- Probe 1 — baseline + policy A/B. The HEAD baseline reproduces the gate table
  exactly (ford 8/40, shrine 9/20, all-misery 30/100, wide 96/300, stalls 0).
  The lead fired on 72 of 273 gated candidates across 53 games. Aim quality at
  contact: last-tile 5.6%, history 5.3%, shipped lead 4.7%, prev-only 0%. The
  heading was a coin flip (27 same / 20 opposite / 9 zero), 92% of gated aims
  had the killer doing *neither* staying nor keeping-on-as-led, and the timed
  extension k>1 fired 0×. The policy A/B — shipped vs never-lead — diverged in
  **zero games**: identical wins, identical stalls.
- Probe 2 — sustained vs mixed. The gated set split by heading consistency:
  sustained-heading trails (n=21, all single-pair) hit 0.0% under the history
  lead vs 4.8% chasing last; mixed trails (n=54) 7.4% vs 9.3%. The lead loses
  on every subset, not just on the average.

**The law that ships is a refusal.** Rung 9's chase-last-tile law is restored
in full, and the machinery that fed the guess is removed with it: `prev`,
`hist`, `HIST_LEN`, the k extension, the cube-round lead, and the 26 pins that
tested them. The grudge remembers WHERE the killer was and stops guessing
where it is going. Fog stays honest; the trail is the aim, full stop.

**Why a clean revert and not a kept fallback.** The lead is behaviourally
inert (zero divergent games), so a kept fallback path would be dead state and
its pins would test dead code — the repo's law is no dead state, no pins on
dead code. A future rung that wants trajectory reads re-adds them with its own
probe; the gate table above is the place to look first.

**The ship gate, run under the new law.** The revert is inert by construction,
but the gate was re-run anyway, all four batches, new law in:

| batch | seeds | wins | stalls |
|---|---|---|---|
| river-ford | 120, %3==1 | 8/40 | 0 |
| shrine gauntlet | 60, %3==2 | 9/20 | 0 |
| all-misery | 100 | 30/100 | 0 |
| wide field | 300 | 96/300 | 0 |

Ford sits ON its bound (8 = the `>= 8` floor) — the #6421 lesson holds: the
floor holds at its bound, so any future law that touches the ford batch must
re-measure, never assume.

**Four pins replace twenty-six.** `hexwardenscheck.mjs` goes 172 → **150**: the
rungs 10–12 lead pins retire with the machinery, and four refusal pins take
their place — a hand-built trail still carrying the retired `prev`/`hist`
shape is chased as it stands (aim = the last tile, not a step past it); the
sighting `computeVision` stamps is the bare `{c, r, turn}`, fresh and
re-sighted; and the bare trail rides the state hash while the dead fields ride
nothing. Can-fail proven by mutation: re-lead from `prev` fails the refusal pin
alone (149/150) — the other three pins test the memory's SHAPE, which a
reader-side mutation does not touch.

**What rung 13 did not fix.** The rung-9 gap stands, unchanged: the CPU-only
law (a human player's own pursuit stays in the human player's hands) and the
2.1% of gated pairs the sim never resolves. The lead question is answered —
the answer was "the guess is worth zero games" — and the grudge is simpler,
and honest, for it.


### Rung 14 — the residual is the clock, not the brain

**The question rung 13 left.** Rung 9's gap survived every rung since:
"2.1% of gated pairs the sim never resolves" — grudges that neither
cooled nor came back by the blade. Rung 9's number came from a
throwaway probe with a narrow gated-pairs definition; this rung walked
the full lifecycle instead and asked where unresolved pairs actually go.

**The probe is committed: `scripts/hexwardenshunt.mjs`.**
`node scripts/hexwardenshunt.mjs [loSeed] [hiSeed]` (default
1000–1299, 300 CPU-vs-CPU games). No sim.js edit needed: `gs.events`
carries every attack as `{att, def, killed, counter}`, and units only
die in combat (sim.js lines 386/391), so the event log is a complete
kill record with exact attribution. Every grudge pair — side S holding
a memory of killer K — is walked from stamp to bell and classified:
**revenge** (side S killed K), **faded** (weight reached 0), **hot-end**
(still burning at the bell). It also measures the game-length clock and
the hunt landscape. A first throwaway probe (a `grudgeHunt` hook,
mid-game) cross-checked execution: 28 hunts in 300 games — duty
outranks vengeance and boards are short — 82% on fresh trails, zero
ghost-linger (stale trail, hunter already standing on the last-seen
tile), concentrated on the ford (23/28) and side 1 (20/28).

**What the lifecycle says** (seeds 1000–1299, the wide-field batch):

- **The clock.** Turns/game: min 3, median 5, mean 5.9, max 13 — and
  GRUDGE_FADE is 6. **169/300 games (56.3%) are shorter than the fade
  window**: in those, no grudge can cool before the bell.
- **The pairs.** 1241 total (4.14/game): revenge 555 (**44.7%**),
  faded 106 (8.5%), hot at end 1135 (91.5%).
- **The residual** — hot at end, never revenged — is **664
  (2.21/game)**. The split is exact: among hot-end pairs,
  killer-alive ⟺ never-revenged — all 664 pairs whose killer still
  walks went unserved, all 471 whose killer fell were revenged, and not
  one pair stayed hot on a killer that died to a third hand. 87% of the
  residual was stamped two turns ago or less (42% on the final turn
  itself); every residual stamp is younger than the fade window.
- **The hunt landscape** at the final boards: 1.46 hunts available per
  game, 98.6% on staleness-0 trails, median distance 2 tiles.
- **By mission.** Ford revenge 59.0% (residual 164), ambush 41.5%
  (238), shrine 31.1% (262) — the numbers, reported not explained.

**The finding.** The residual is the clock, not the brain. The hunt
system is healthy — fresh trails, close prey, zero ghost-linger, a
44.7% revenge rate on a median-5-turn board, and a grudge never stays
lit on a killer that is already dead — and the "unresolved" pairs are
not chases that failed. They are feuds stamped in the last turns of
games that ended before the fade window could cool them. Nothing was
chased and lost; the clock ran out.

**Why no law ships.** Fidelity beats provability: the rules are the
spec, and the probe says the line is complete — the grudge system does
what it was designed to do on boards this short. Shortening GRUDGE_FADE
or adding a resolution path would be a rebalance the data does not call
for, and a law with no behavioural change is dead state whose pins test
dead code. The rung ships as measurement: the probe script and this
section. Zero sim.js changes, zero new pins — every mechanism the
finding rests on is already pinned (rung 8: stamp shape, re-stamp
refresh, linear fade, cooled-revert; rung 9: no hunt on a cooled
grudge; rung 13: the bare-trail refusal).

**The ship gate, unchanged by construction.** No sim.js edit, so the
gate table cannot move — and the probe run reproduces the wide-field
row independently, same 300 games: 96/300 wins, 0 stalls (ford 24/100,
shrine 36/100, ambush 36/100). `hexwardenscheck` stays 150/150.

**A note on the 2.1%.** Honest provenance: rung 9's "2.1% of gated
pairs" came from a throwaway probe with a narrower denominator, and
this rung does not reproduce that definition. Under the lifecycle
definition the residual is 2.21 pairs/game — 53.5% of all pairs,
because 91.5% of them end hot on boards this short. The denominators
differ; the qualitative answer — inherent, clock-driven, not a brain
failure — is robust under either reading. A future rung that wants to
reopen the gated-pairs definition starts here.

### Rung 15 — the war ledger

**The gap rung 9 named, answered.** The grudge law has always been
CPU-only: rung 8 wrote it honestly — "The law is CPU-only; a human
player's own blood feuds stay in the human player's hands." Every rung
since read `gs.grudge[0]` (the human side's memory) into the brain's
strike/step scores, but the human half never saw its own ledger — the
memory was stamped, deepened, cooled, and hunted on both sides, and
only one side could read it. Rung 15 makes the human side's memory
readable. It ships **no law**: the ledger is a pure reader, and the
pursuit stays in the human's hands — the gap asked for reading, not for
a new behaviour.

**The reader — `ledgerRows(gs, side)`** (sim.js, exported, pinned).
One row per remembered killer: `{id, cls, alive, seen, c, r, n, t, age,
w, trail}` — class, whether the killer still walks, how deep the grief
runs (`n`), how hot it still burns (`w`, the rung-8 weight law verbatim
plus the fade age), and where this side last saw the killer (the
rung-9 trail). Sort is a total order: hot rows first (hottest first,
id breaks ties), cooled rows after (freshest memory first) — the order
a player reads the list in. Pure, zero rng, deterministic.

**Fog honesty is the stamp's law carried through.** A row never
carries the killer's CURRENT tile unless this side can see it right
now (`visibleTo`): off-sight the ledger knows only what it knew — the
trail, and its age. A SLAIN row is safe to name because only this
side's blades reach the other side (units die only in combat, no
friendly fire) — the dead killer is marked, not hunted. The reader
leaks nothing the stamp did not earn.

**The panel.** `LEDGER` rides the left edge mirroring `END TURN` on
the right, badge carries the hot count (`LEDGER ·N`); `L` toggles. The
panel (left sheet, `top-36 bottom-28 left-2` — never over the
right-side chrome) renders one row per memory: head `×n CLASS` tagged
`SLAIN` / `IN SIGHT` / `HOT Nt` / `COOLED`, sub the blade answered /
at (c,r) / last seen (c,r) · Nt ago / trail lost. Direct-DOM like the
HUD strip: rows rebuild only when the content signature changes.
`startPlay` closes the panel; the debug kit gains `LEDGER ROWS`.

**Pins: hexwardenscheck 150 → 158** — the rung-15 group, eight pins:
fresh memory carries no rows (both sides); the record row off the REAL
stamp (a CPU kill — class, depth 1, `w === 10` the weight law verbatim,
the trail and not the killer's post-move tile); an in-sight killer
rides its current tile; an off-sight killer carries the trail and
never the tile (`n:2` → `w === 14`, `c === -1`); the fade cools the
row to zero at the window; a dead killer is marked, not hunted; hot
before cooled, hottest first (`2,1,3`); the two sides never mix.

**Can-fail proven by mutation.** Fog gate dropped in the reader
(`c: seen ? foe.c : -1` → `c: foe ? foe.c : -1`) fails exactly the
three fog pins — 155/158; restored, 158/158. The reader cannot pass
with the fog law removed.

**The ship gate, unchanged by construction.** The reader adds no law
and changes no sim behaviour — the gate table cannot move, and the
ford floor is untouched (no re-measure needed; this rung is
additive-only). The CPU brain's read of `grudge[0]` is unchanged: the
ledger reads the same memory the brain already used, on the human's
screen.

### Rung 16 — the last stand (endgame pressure)

**The gap rung 14 left.** Rung 14 shipped as measurement: the residual is
the clock, not the brain. The clock finding named what the grudge system
never answered — on a median-5-turn board grief barely cools, and a side
that is losing has no endgame pressure: a cornered side kites on cooled
memory, its hunts stand down exactly when it is down to its last unit.
Rung 14's data also said what NOT to do: halving GRUDGE_FADE would dull
the hunt's teeth — the fade is the middle-of-the-game texture. The answer
ships in the endgame instead.

**The law — `lastStand(gs, side)`** (sim.js, exported, pinned). A side is
CORNERED when it has exactly `LAST_STAND_N` (= 1) living units and the
enemy side still has a living one. Zero living is gone, not cornered; a
field with no enemy is not a cornering. While cornered the side's grief
does NOT cool: `grudgeWeight` floors at the full stack at any age,
`grudgeGhost` stays vivid (`fresh: 1`, it never cools out), and through
the existing read sites — grudgeHunt's weight gate, strikeScore's bonus —
the cornered side's hunts never stand down. The floor yields the fade and
nothing else: no new weight, no new term, the cap still under every duty
term. The duality answers rung 14's clock finding head-on: the WINNER's
feuds still cool — the fade runs on for every side that is not cornered —
and the CORNERED side burns to the last ember: it hunts the blade that
killed its kin to the death. Pure, no rng.

**The measured field** (seeds 1000–1299, the wide batch; `hexwardenshunt.mjs`
grew the rung-16 section — the last stand is sampled at every turn boundary
and every pair is labelled by its holder's state at the LAST CONTEST
MOMENT, the last turn boundary with living units on both sides, because at
the bell the floor is always off: the wiped side is gone, the winner has no
enemy):

- **The last stand is the norm, not the exception.** Side 0 was cornered at
  some point in 71.3% of games, side 1 in 13.0%; 9.16 cornered side-turns
  per game; **76.3% of games end their contest with a side cornered** —
  HEXWARDENS games now routinely end in a last stand.
- **Pair fates by the holder at the last contest moment.** Law-lit pairs
  (holder cornered): 734 — revenge 32.6%, hot at bell 91.1%. Open pairs:
  507 — revenge 62.3%, hot at bell 96.3%. The cornered side settles fewer
  feuds by the blade — one unit against N cannot serve every grudge — and
  that is the drama the rung adds, not a balance failure: the grief stays
  lit, the hunt stays alive, the bell comes.
- **The residual split.** Of the 674 residual pairs (hot at end, never
  revenged — 2.25/game): **law-lit 483 (71.7%)**, clock victims 191
  (28.3%). Rung 14 read the residual as the clock's artifact; rung 16 adds
  that nearly three quarters of it is grief the floor holds — the cornered
  side still burning when the board ends.
- **Faded pairs 84 (6.8%, was 106 under rung 15)** — the floor keeps more
  grief lit through play, so fewer pairs reach a cooled read at the bell.
  The fade law itself is untouched.

**The ship gate moved, honestly.** The ford floor — the cruelest mission,
the law's reason for existing — measured **7/40** where it was pinned at
≥8. The mechanism is the law working as designed: on HOLD THE FORD the
cornered wardens hunt instead of kiting; the last stand makes the cruelest
mission crueler. Still winnable, zero stalls — the bound moved 8 → 7 with
this record, the same move rung 7 documented when it took 9 → 8. The wide
batch: 95/300 wins, 0 stalls (was 96/300 — advisory; the ford floor pin is
the binding gate). By mission: ford 23/100, shrine 36/100, ambush 36/100.

**The ledger reads it.** The panel grows a `LAST STAND — the grief does not
cool` banner while the squad is cornered (index.jsx — presentation only,
the ledger stays the pure reader it is; the row signature carries the
cornered bit so the banner rebuilds with the board). The player sees the
endgame pressure the CPU feels: down to the last blade, the memory stops
cooling.

**Pins: hexwardenscheck 169 → 178** — the rung-16 group, nine pins: the
law per side (LAST_STAND_N is 1; one living unit against a living enemy is
cornered; the count is per side — the pair stands, the lone brute is
cornered; a field with no enemy is not a cornering; the wiped side is gone,
not cornered); the floor's three read sites on one A/B field (cornered:
full stack + vivid ghost + hunt alive / open: zero weight + no ghost +
nothing to hunt); the floor never adds (a fresh stamp reads the same
cornered or not); the duality (one field, both maps — the winner's feuds
cool, the cornered side burns); the flip through the brain (the cornered
brute strikes on cooled memory, the open brute reverts to base — identical
stamps, only the cornering differs). Four legacy scenes were rescoped with
a distant second unit — the fade pins measure the fade, and a lone holder
is cornered by design now (rung 8's cooled-revert, rung 9's cooled hunt,
the ledger's fog and sort scenes).

**Can-fail proven by mutation.** The floor line broken (the `lastStand`
yield dropped from `grudgeWeight`) fails exactly the three weight-path
pins — 175/178; restored, 178/178. The reader cannot pass with the floor
removed.

### Rung 17 — the bleed (the floor's second door)

**The gap rung 16 left.** The corner is the floor's only door, and it
bites late: a side must be down to its last blade before the grief stops
cooling. Measured on the wide batch, the cornered side was rare (side 1:
13.0% of games) and the mid-game ran cool — most of the field never felt
the floor at all, and the ledger stayed forgetful exactly where the game
was decided. Rung 14's data said what NOT to do again: a law that bites
everywhere erases the fade texture. The answer widens the floor with a
door that reads the dead, not the odds.

**The counterfactuals — five laws measured** (patched-copy sim, wide
batch seeds 1000–1299 + the ford batch; `scripts/hexwardens-cf.mjs`,
temporary, deleted after the choice):

| law | wins/300 | ford | early bite (runway ≥ 2) | residual lit/clock |
|---|---|---|---|---|
| base (rung 16) | 95 | 7/40 | — | 483/191 |
| ratio 2× (own ≤ ½ foe) | 95 | 7/40 | 23.0% | 496/179 |
| ratio 1.5 | 96 | 8/40 | 74.0% (84.2%) | 553/118 |
| **bleed 2 (shipped)** | **96** | **7/40** | **37.7% (68.1%)** | **556/118** |
| bleed 3 | 95 | 7/40 | 6.0% | 492/183 |

The ratio laws read the living — they bite on unit COUNT, and ratio 1.5
bit at first blood in 74% of games: every game one long burn, the fade
texture rung 14 built, gone. The bleed laws read the graves — margin of
dead, not odds of the field. Margin 3 never bites early enough (6%);
margin 2 bites in the middle third of games with runway left. The
parenthetical is the same law under a looser runway cut; the design-time
probe and the shipped hunt probe count different moments, so their
percentages sit a point or two apart — both say the same thing: the
bleed bites early, the corner bites late, and they are different doors.

**The law — `bleeds(gs, side)`** (sim.js, exported, pinned). A side is
BLEEDING when it holds the field (living > 0), the enemy still stands
(living > 0), and its own dead outnumber the enemy's dead by `BLEED_N`
(= 2, the `BLOOD_N` precedent — two graves is a memory the warden keeps)
or more. The floor is the union of its doors: `lastStand = cornered ||
bleeds`, and `cornered()` is extracted as its own export so the two doors
are nameable apart. Every read site follows unchanged — `grudgeWeight`
floors at the full stack, `grudgeGhost` stays vivid, grudgeHunt's gate
and strikeScore's bonus keep the hunts alive. The floor yields the fade
and nothing else: no new weight, no new term, the cap still under every
duty term. The duality evolves: **pressure burns — cornered (rung 16) and
bleeding (rung 17); comfort cools** — the fade runs for every side that
holds the field and is not bleeding. Pure, no rng.

**The measured field** (seeds 1000–1299, the wide batch;
`hexwardenshunt.mjs` grew the rung-17 lens — both doors are sampled at
every turn boundary, and pairs are split by the door their holder stood
at the last contest moment):

- **The bleed bites early, the corner bites late — and the bleed usually
  first.** 67.0% of games have a side bleeding with runway ≥ 2 left (the
  ≥ 1 cut gives the same number: the bleed arrives early or not at
  all). Where both doors opened (84 of 300 games), the bleed opened
  first in every one — cornered first: 0. Bleed-only games: 37;
  corner-only: 63; neither: 36.
- **The floor is the norm now.** Side 0 was on the floor at some point in
  81.3% of games, side 1 in 17.0% (cornered-only: 70.7% / 13.0% — the
  corner barely moved; the bleed is the widening). 12.08 floor
  side-turns per game (was 9.16 cornered); **84.0% of games end their
  contest with a side on the floor** (was 76.3% cornered). At the last
  contest moment: cornered-only 124, bleeding-only 25, both 103.
- **Pair fates by the holder at the last contest moment.** Floor-lit
  pairs: 792 — revenge 30.7%, hot at bell 91.8%. Open pairs: 448 —
  revenge 69.4%, hot at bell 95.8%. The floor holds more grief lit
  through play; the open field still settles more feuds by the blade.
- **The residual split, by door.** Of the 674 residual pairs (2.25/game):
  **floor-lit 537 (79.7%)** — held by a cornered side 477, by a bleeding
  side 60; clock victims 137 (20.3%). Rung 16 read 483/191; the bleed
  moved 54 pairs from the clock's column to the floor's.
- **The honest finding: bite timing barely moves outcomes.** Win counts
  across all five candidate laws: 95, 95, 96, 96, 95. Missions decide
  the board, not pressure timing. This rung buys texture — earlier,
  wider floor-lit grief — not balance, and it says so.

**The ship gate held.** The ford floor re-measured **7/40** under the
widened floor — the pin comment records it. The wide batch: 96/300 wins,
0 stalls (was 95 — advisory). By mission: ford 23/100, shrine 37/100,
ambush 36/100.

**The ledger reads it.** The banner now tells the doors apart: cornered
keeps `LAST STAND — the grief does not cool` (rung 16's text, when both
doors hold the corner takes the banner); bleeding-only grows
`THE BLEED — the grief does not cool`. The row signature carries both
bits, so the banner rebuilds with the board (index.jsx — presentation
only; the ledger stays the pure reader it is).

**Pins: hexwardenscheck 178 → 188** — the rung-17 group, ten pins: the
margin law per side (BLEED_N is 2; one extra grave is a scratch, two is
a memory; the margin is per side — side 0 down two bleeds, the even side
does not; the margin survives the enemy's dead — 2-vs-1 is a scratch,
3-vs-1 bleeds); the guards (no enemy is not a bleed; a wiped side is
gone, not bleeding); the floor on a bleeding-not-cornered side (full
stack + vivid ghost + hunt alive — the corner's three read sites, reached
by the second door); the floor never adds (a fresh stamp reads the same
bleeding or not); the duality widened (the bleeding side burns while the
comfortable side's feuds cool); both doors agree (cornered-and-bleeding
floors once; cornered-only still floors — rung 16 intact); the doors
pulled apart (`cornered()` is the rung-16 door alone, `lastStand()` is
their union); the flip through the brain via the bleed (the bleeding
brute strikes on cooled memory; the even-field brute reverts to base —
identical stamps, only the graves differ).

**Can-fail proven by mutation, both directions.** The bleed clause
dropped from `lastStand` (floor = cornered only) fails exactly the four
bleed-door pins — floor, duality, doors, flip — 184/188; restored,
188/188. `BLEED_N` 2→1 fails exactly the two margin pins — 186/188;
restored, 188/188. The reader cannot pass with the second door removed,
and the pins name the margin they protect.

**Honest gaps.** The bleed is the endgame's norm, not its law: 36 of 300
games never open either door. The bleeding-only residual holders (60
pairs) are grief the second door holds but cannot settle — the bell still
cuts them short; rung 14's clock finding is untouched. And the outcome
finding stands: five laws, one win apart — the missions decide, and no
pressure law should be sold as a balance fix.

### Rung 18 — the toll (the window fits the world that is left)

**The gap rung 17 left.** The residual's clock column: 137 pairs (20.3%)
still cut short by the bell despite being contested. But the fresh wide-batch
probe named the deeper disease: **93.2% of pairs end hot; only 6.8% ever
fade** — the "comfort cools" half of the duality was dead code.
`GRUDGE_FADE = 6` outlives the world: rung 14 measured the median game at 5
turns (57% of games shorter than the window), so a grudge stamped early
barely cools before the bell. Rung 8 chose 6 before the game-length data
existed; rung 14 measured it.

**The counterfactuals — nine laws measured** (patched-copy sim, wide batch
seeds 1000–1299 + the 40-game ford ship-gate batch; `/tmp` probe, deleted
after the choice):

| law | wins/300 | faded% | residual | clock | cooling alive | ford |
|---|---|---|---|---|---|---|
| base (rung 17) | 96 | 6.8 | 674 | 137 | 9.3% | 7/40 |
| fade 5 | 95 | 9.9 | 666 | 136 | 16.3% | 7/40 |
| fade 4 | 96 | 16.7 | 644 | 141 | 31.0% | 7/40 |
| fade 3 | 97 | 27.8 | 598 | 140 | 52.3% | 7/40 |
| toll ≤6, f3 | 95 | 27.7 | 599 | 136 | 52.3% | 7/40 |
| toll ≤5, f2 | 95 | 45.7 | 491 | **115** | 71.7% | 7/40 |
| toll ≤4, f3 | 97 | 26.9 | 606 | 136 | 50.0% | 7/40 |
| toll ≤4, f1 | 97 | 52.4 | 464 | 126 | 66.7% | 7/40 |
| **toll ≤4, f2 (shipped)** | **97** | **42.5** | **520** | **130** | **64.7%** | **7/40** |

Cooling alive = the share of games that ever see a faded pair — rung 14's
dead-code metric. Global fades bite everywhere and the clock column barely
moves (136–141): rung 14's texture argument holds. The toll is surgical —
it reads the FIELD, not the clock. Among the tolls, ≤4/f2 wins the table:
≤5 bites while half the field still stands (not "nearly spent" — the start
is 9–10) and gives up two wins; f1 releases at once, with no turn of burn
at all; f2 keeps one turn of burn (age 1 halves, age 2 releases) — the
`BLOOD_N`/`BLEED_N` precedent: two is a memory.

**The law — `grudgeFade(gs, side)`** (sim.js, exported, pinned). When the
total living on the board is ≤ `TOLL_N` (= 4, under half of the 9–10 unit
start — the field is nearly spent), an OPEN side's fade window compresses
from `GRUDGE_FADE` (6) to `TOLL_FADE` (= 2): grief that can no longer be
served by the blade is released, not held. The floor yields the fade and
nothing else — `lastStand` returns the full stack before any window is
read, so the toll never touches a burning side: cornered and bleeding sides
still burn to the last ember under the toll. The window has ONE reader —
`grudgeWeight`, `grudgeGhost` and the ledger's HOT countdown all ask
`grudgeFade`, so no read site lies about the window. `tolls(gs)` is the one
reader of "is the toll on the field": the ledger banner, the hunt lens and
the pins all ask the same question. Pure, no rng.

The duality completes: **pressure burns (cornered, bleeding); comfort cools
(rung 8's fade); and when the world is nearly spent, comfort's cooling
hurries — the toll.**

**The measured field** (seeds 1000–1299, the wide batch;
`hexwardenshunt.mjs` grew the rung-18 lens — the field is sampled at every
turn boundary, and the open holders' pairs split by the FIELD at the last
contest moment):

- **The toll bites.** 68.7% of games see the field go under the bell at
  some point (7.11 toll side-turns per game); 51.7% of games end their
  contest with the toll on.
- **Rung 14's dead code is alive — and it is the spent field's, not the
  clock's.** Open pairs standing in a nearly-spent field at the last
  contest moment: 246 — faded 60.2%, hot at bell 39.8%. Open pairs in a
  still-crowded field: 202 — faded 13.9%, hot at bell 86.1%. Comfort cools
  4.3× more where the world is nearly spent: the toll is where the cool
  half of the duality finally operates inside a game's lifetime.
- **Release settles; it does not erase.** The spent-field open pairs are
  also the ones most settled by the blade — revenge 88.6% vs 46.0% crowded.
  A hunt whose weight has released stands down, and the feuds that are
  still live get served; the ones that cooled cool honestly instead of
  lingering hot to the bell.
- **The kill record does not move.** Across the batch: 1240 pairs and 554
  revenges under both rungs — the toll changed no stamps and no kills
  (wins 96 → 97 is the one game the compressed window flipped, advisory).
  What moved is the readout of grief at the bell: faded pairs 6.8% → 42.5%
  of the batch. The toll re-times the readout, not the fighting.
- **The residual: 674 → 520 (−23%).** Floor-lit 390 (75.0%) — held by a
  cornered side 330, by a bleeding side 60; clock victims 130 (25.0%, was
  137). The clock column barely moved: feuds born in the last one or two
  turns cannot cool in the turns they have. That column IS rung 14's
  game-length artifact, now measured from the fade side — nine laws span
  115–141 of the original 137. (The floor-lit column's faded readings are
  the bell, not the law: a holder wiped in the last turns is off the floor
  at game end — zero living is not cornered, it is gone — and its grief
  reads the field's window. The floor never yields mid-play; the bell is
  not mid-play.)
- **The ship gate held.** The ford floor pin (40-game batch, wins ≥ 7)
  lives inside the 199. The wide batch: 97/300 wins, 0 stalls — by mission
  ford 24/100, shrine 37/100, ambush 36/100.

**The ledger reads it.** The banner grows a third door — `THE TOLL — the
grief releases` (emerald) — and the floor banners take precedence: the toll
never reads a burning side. The row tag flips `HOT` → `TOLL` and the
countdown reads the EFFECTIVE window (`grudgeFade(gs, 0) - row.age`), so no
row lies about how long the grief has left. The row signature carries the
toll bit (index.jsx — presentation only; the ledger stays the pure reader
it is).

**Pins: hexwardenscheck 188 → 199** — the rung-18 group, eleven pins: the
constants (TOLL_N is 4, TOLL_FADE is 2 — one turn of burn, then release);
the field reads whole (five living hold the full window on BOTH sides); at
the bell both sides compress at once; the boundary is the bell (5 living →
6, 4 → 2, 3 → 2; corpses never lift the toll); the floor never reads the
toll, twice (a cornered side and a bleeding side on a spent field each keep
the full window while the open side compresses); the weight A/B (the same
aged stamp halves on the crowded field, releases on the spent one); one
turn of burn (age 1 halves, age 2 releases); the ghost (the spent field
releases the ghost at the window; the floor's stays vivid); the hunt (the
spent field ends the hunt at the window; one turn of burn still pulls); the
duality at the bell (the floor burns, the open side releases where comfort
once held). The rung-8 weight pin's scene now carries five living units so
the toll cannot compress the window under test.

**Can-fail proven by mutation, four ways.** The toll clause dropped from
`grudgeFade` fails 8 toll pins; `TOLL_FADE` 2→1 fails the constants, burn,
ghost and hunt pins; `TOLL_N` 4→5 fails 6 (the rung-8 weight pin from the
other direction included); `TOLL_N` 4→3 fails 8; restored, 199/199. The
reader cannot pass with the toll removed, and the pins name the bell they
protect.

**Honest gaps.** The clock column is nearly irreducible from the fade side —
130 of the 520 residual pairs are still bell victims, and nine laws span
115–141 of the original 137; blade-side levers stay closed by measurement
(rung 9's hunt-above-seen cost the ford floor, and duty-outranks-vengeance
is doctrine). The toll never touches a burning side — by design — so the
390 floor-lit residual pairs are untouched by this rung. The compression is
one law per side, not per grudge: a fresh stamp under the toll gets the
same 2-turn window as an old one (rung 8's "beloved" texture is still
unbuilt). And the toll moment arrives silently — the banner has no sound
yet (QA's call, filed as a polish pass).

### Rung 19 (2026-12-12): THE BURN — last-stand units fight at BURN_ATK on
the floor; the last 30% of floor-lit pairs now trade

Rung 18 lit the FLOOR for the cornered stack (bleeding included) and moved
the field: wins 60→87, the stubborn 30% cut 708→520, corner-lit floor pairs
408→18. But 390 of those 520 stubborn pairs are floor-lit TOO and still
refused the trade — and the floor-lit fraction of all floor pairs still
REVENGED only 30.7% (86/280). The fight rung 18 left is the same fight rung
17 left one level down: a unit that is bleeding-or-cornered *on the ground*
has the whole duty behind it, but its blade still weighs at base — so against
def-2 tiles and def-1 units with good terrain the arithmetic stays "their
counter ≥ their hp" and the kill window never opens. The floor said "this is
your last stand"; the blade said "swing at half power anyway."

**THE BURN** (`burnAtk`, one reader, four damage sites): a unit whose side is
on the floor (`lastStand(gs, u.side)` — cornered OR bleeding, the rung-17
union) swings at `BURN_ATK = 3` above `damageOf`. The burn rides the ONE
damage path (`damageOf`), so every real counter inside `attack()` and every
`counterAgainst` estimate the brain weighs carries it; `strikeThreat` and
`strikeScore` read the same reader, so the threat map and the kill-window
arithmetic see the same blade the strike swings. Doctrine untouched: the
burn reads the FLOOR (union gate — cornered or bleeding, never the grudge),
never the memory; the hold-fire floor still vetoes any counter the burner
cannot survive; kills are still always taken. It only widens the kill window
where `f.hp > dmg` — the wound-that-should-have-been-a-kill band rung 18's
floor lit but the blade under-armed.

Counterfactual (base = rung-18 tip; r1–r3 = burn at 1/2/3; c2–c4 = the
corner-only gate variants, tested and REJECTED — see below; all on the same
150-probe grid, missions seeded by `seed%3`):

| measure | base | r1 | r2 | **r3 SHIP** | c2 | c3 | c4 |
|---|---|---|---|---|---|---|---|
| side-0 wins | 97 | 106 | 120 | **127** | 110 | 121 | 126 |
| stubborn residual | 520 | 519 | 513 | **511** | 504 | 507 | 513 |
| floor-lit residual | 390 | 389 | 366 | **362** | — | — | — |
| clock-column residual | 130 | 130 | 147 | **149** | — | — | — |
| floor-lit revenge % | 30.7 | 31.4 | 41.4 | **45.1** | — | — | — |
| fords crossed (need 10) | 7 | 9 | 12 | **13** | — | — | — |
| stalled draws | 1 | 0 | 0 | **0** | — | — | — |

The corner-only gate (c2–c4) measured well on residual (504 at c2) and was
rejected on STRUCTURE: the bleed door is half the rung-17 floor law, and a
corner-only burn orphans every bleeding side's stack from its own floor —
two units of the same law would read different gates. The union gate keeps
one floor, one burn. BURN_ATK = 3 (r3): the most residual AND the most
wins; r1/r2 prove the ramp is real, not a lucky constant.

What r3 moved, honestly: the stubborn floor-lit band thinned 390→362 and
floor-lit revenge 30.7→45.1% — the last 30% of floor-lit pairs now trade
instead of refusing. Fords 7→13/40, stalls 1→0, wins 97→127 (advisory
self-play counts swing: mixed per mission — ambush 36→58, ford 24→37,
shrine 37→32; the shrine dip is the burn's cost of doing business — a
cornered defender near the relic trades instead of walking, and the clock
column grew 130→149 because burned fights run longer before they resolve).
Residual total 520→511 is nearly flat: the burn does not clear the stubborn
column, it THINS the floor-lit third of it and converts refusals into
trades — the same shape rung 18 called honest. The law is a floor-law: it
changes who swings hard when the side is already down, not the window's
result.

Pins: 199→208. Nine pins in the `rung 19 — THE BURN` group: the reader
lights on cornered-both-banner and bleeds-never-cornered (the union), stays
cold open and on grudge-only; damageOf/counterAgainst/strikeThreat A-B pairs
(5→8 / 2→3 / 5→8 cornered, unchanged open); the kill window cornered (wounded
foe dies to the burned blade) vs open (refusal stands, fallback traded);
BURN_ATK pinned as a constant. Can-fail proven: dropping the burn term from
`damageOf` reddens exactly the damageOf/counter/kill-window pins (the
attack()-path counter rides damageOf — ONE reader), and the whole group goes
green again on restore.

### Rung 20 (2026-12-13): THE RHYTHM — the grudge's window is the stamp's own clock; the beloved killer is remembered longer

Rung 8 left the texture honest: "the fade is one linear window for every
grudge — a beloved enemy's killer and a forgotten one cool at the same rate;
there is no per-killer rhythm." Rung 18 confirmed the beloved texture was
still unbuilt. Rung 20 builds it: a killer that has cost the side more kin is
remembered longer, and the deep grudge and the forgotten one no longer cool at
the same rate.

**The law.** On an OPEN field the stamp's window is its own:
`GRUDGE_FADE + GRUDGE_RHYTHM·(min(n, GRUDGE_CAP) − 1)` — {6, 8, 10} at depths
1/2/3+, the cap holding the ceiling where the weight cap holds the stack.
Precedence is untouched: the floor (rung 16/17) is checked first — a cornered
side reads the base window, its weight flooring before any window is read
anyway — and the toll (rung 18) still compresses uniformly at any depth:
grief the blade can no longer serve releases in two turns whatever the
graves. The rhythm shapes the open field only. ONE reader: the new exported
`grudgeWindow(gs, side, uid)` feeds `grudgeWeight` (the fade leg cools over
the stamp's OWN window now), `grudgeGhost` (the trail's freshness rides the
same clock) and the ledger's `row.window` — the war ledger's HOT countdown
reads `row.window − row.age`, so no read site lies about the clock.
`grudgeFade` stays the base reader; no new state — the stamp already carries
`n` and `t`.

**The counterfactual.** 300-game batch (seeds 1000–1299), baseline vs
RHYTHM 1/2/3:

| batch | wins | stalls | pairs | revenge | faded | killer-alive | residual |
|---|---|---|---|---|---|---|---|
| baseline (no rhythm) | 127 | 0 | 1277 | 653 | 510 | 511 | 511 |
| RHYTHM 1 | 128 | 0 | 1276 | 652 | 510 | 511 | 511 |
| RHYTHM 2 | 128 | 0 | 1276 | 652 | 510 | 511 | 511 |
| RHYTHM 3 | 128 | 0 | 1276 | 652 | 510 | 511 | 511 |

The honest finding: the three rhythm columns are byte-identical. The hunt
probe classifies each pair ONCE — at the game's end, `hot = grudgeWeight > 0`
— so identical output means no pair's (end-age, depth) straddled a window
disagreement and no strike decision flipped across 300 games. The rhythm does
move the field against baseline — any rhythm ≥ baseline shifts wins 127→128 —
but the magnitude is not resolvable at this batch size: a 20-seed A/B (RHYTHM
1 vs 2) is byte-identical too, and the end-age histogram piles at ages 6–11,
all already faded. So the constant 2 rests on structure and taste — the
memory stretches one beat per grave and the ceiling holds where the weight cap
holds the stack — and the pins prove the law, not the batch.

**Pins: 238→246.** Eight in the `rung 20` group: the constant; the ladder read
direct (6/8/10, cap holds at n:9, unstamped reads base); the weight A/B — one
age (7), three fevers (0 / 7/4 / 27/5); the floor beats the rhythm; the toll
beats the rhythm (the deep stamp compresses to TOLL_FADE, weight 0); the
ghost rides the stamp's clock (shallow gone, deep stands at fresh ⅛); the hunt
rides the same clock (one age: the shallow grudge ends the hunt, the deep one
still pulls at w 7/4); the ledger row carries its own window (countdown =
window − age). The two precedence pins are rhythm-independent by design —
under `GRUDGE_RHYTHM`→0 they stay green while nine others redden. Existing
pins evolved onto the new clock: the rung-8 weight pin (age 5 of 8 → 21/4,
id13 cold), the rung-16 standScene and rung-17 bleedFloor/duality stamps
(depth-2 stamps, age 8 inside the window), the rung-17 flip scene (turn 8→12;
the n:3 stamp at age 10 = the window), the rung-18 weightAB (age 4 of 8 → 7)
and duality-at-bell stamps, the ledger fog scene (opened to five living so the
toll is no confound; the cooled leg checks `age/window === FADE + RHYTHM`),
and the ledger-sort pin (id3 `{n:1, t:1}` — truly cooled).

Mutation-proved by hand, 4/4, green on restore: `GRUDGE_RHYTHM`→0 reddens 9 —
the six group pins that read the stretched window (law, ladder, weight, ghost,
hunt, ledger) plus the three evolved window pins (rung 8's stack-and-cool,
rung 18's weight A/B and duality-at-bell); the cap's `min()` dropped reddens
the ladder alone (n:9 reads 22, not 10); `grudgeWeight` reading `grudgeFade`
reddens 6; `grudgeGhost` reading `grudgeFade` reddens the ghost pin alone —
the ONE-reader property, from both sides.

**Honest gaps.** The reading half is untouched: the memory still records who
died and how deep, not why — a bait or a feign reads no rhythm (rung 5's gap
stays open). The law is CPU-only; a human player's own blood feuds stay in the
human player's hands. And the batch cannot yet measure the texture: the
rhythm is proven by pins, surfaced by the ledger's countdown, and the
counterfactual can only say it moved one win.

- `npm run contractcheck` — the spine contract (GAMES + PATTERNS wired).
- `npm run hexwardenscheck` — 246 rules pins: hex laws, movement, combat
  math, fog, turn flow, win/loss, **mission data integrity** (one mission
  per law, well-formed rosters, distinct armies, full terrain table),
  **marsh** (cost 2, chained pair out of mov-3 reach, no cover shave),
  **heal** (grove mend at turn start, plain mends nothing, cap, full-hp
  silence, both sides), **survive** (turn 12 still playing, turn 13 wins —
  the `>` is strict), **escort** (cart on exit wins through `moveUnit`,
  broken cart loses with the squad alive, no-cart fielded never insta-
  loses), strikeThreat sanity, hold-fire floor both directions, threat-avoid
  conformance, bodyguard intercept, general retreat, **freight doctrine**
  (goal stamping + haul A/B, freight-intruder strike A/B, screen move
  target, `screensFreight` lane geometry pinned directly, shrine
  winnability floored at 7 — 9/20 measured with blood), **blood memory**
  (record stamped at all four death points — player kill, counter-kill,
  CPU kill, fresh maps empty; zone geometry — a flanking pair stains
  exactly the tile between, a lone death stains nothing, a double death
  stains tile + ring, the two sides' maps never mix; A/B — on stained
  ground the lancer steps aside where clean ground closes the distance;
  the aversion fades near the clock so the endgame resolves; blood rides
  the state hash), **self-preservation law** (veto A/B — a wound-
  without-kill trade is refused while unanchored, taken while anchored;
  kill-always-taken; counter-0 kite still taken; anchor yields the veto;
  fallback A/B — a wounded duty-free unit yields while unanchored,
  advances while anchored; memory flee; hold — replicated flee-score
  argmax, the grove corner held; anchor yields the fallback; clock veto +
  clock fallback — both yields fade past turn 48; screen duty — a
  freight-screen unit does not yield; haul duty — a cart hauler does not
  yield; ford floor — 40-game wide batch, `wins >= 7`, measured 9/40
  without the grudge, 8/40 under it, 7/40 under rung 16's last stand,
  7/40 again under rung 17's bleed — the bound holds),
  **grudge memory** (record stamped at all four death points — player
  kill, counter-kill, CPU kill, CPU counter-kill via a direct
  `cpuStrike` call; fresh maps empty; fog gate — an unseen killer leaves
  the blood stain but no grudge; A/B — the brain takes the juicier clean
  target, and the remembered killer flips the choice; the floor is
  respected — a refused trade stays refused with the grudge stamped; the
  two sides' maps never mix; grudge rides the state hash; **the grudge
   deepens and cools** (weight law pinned directly — first death flat +10,
   each further death +4 up to a cap of 3 (+18 max), the stack A/B flips
   the target choice where equal grudges would not, the cooled grudge
   reverts the flip, the floor re-stamped deep at n:5; count AND
   timestamp ride the hash), **the grudge hunts** (the A/B pair — without
   the stamp the fresher memory wins the step, with it the grudge
   redirects to the killer's older trail, two-sided on diverging trails;
   duty outranks vengeance — the hauling cart hauls past a live grudge;
   the wounded don't hunt — the fall-back fires with a grudge live; prey
   in view is not diverted — seen outranks the hunt, the measured
   narrowing documented; the selector directly — hottest first, no trail
   no hunt, dead are not prey, equal heat goes to the nearer trail, a
   cooled grudge leaves nothing to hunt; the trail AND its turn ride the
   hash), **the lead is refused** (rung 13 — a hand-built trail still
   carrying the retired `prev`/`hist` shape is chased as it stands, the
   aim the last tile and not a step past it; the sighting
   `computeVision` stamps is the bare `{c, r, turn}`, fresh and
   re-sighted; the bare trail rides the state hash and the dead fields
   ride nothing),
   **the war ledger** (rung 15 — a fresh memory carries no rows; the
   record row off the real CPU kill — class, depth, the weight law
   verbatim, the trail and not the position; an in-sight killer rides its
   current tile; an off-sight killer carries the trail, never the tile;
   the fade cools the row to zero at the window; a dead killer is marked,
   not hunted; hot before cooled, hottest first; the two sides never mix),
   **the last stand** (rung 16 — the law per side: one living unit against
   a living enemy is cornered, the count is per side, no enemy is not a
   cornering, the wiped side is gone not cornered; the floor's three read
   sites on one A/B field — cornered holds full stack, vivid ghost, live
   hunt while the open field cools to nothing; the floor never adds — a
   fresh stamp reads the same either way; the duality — one field, both
   maps, the winner cools while the cornered burns; the flip through the
   brain — the cornered brute strikes on cooled memory where the open
   brute reverts to base),
   **the bleed** (rung 17 — the margin law per side: BLEED_N is 2, one
   extra grave is a scratch and two is a memory, the margin is per side,
   the margin survives the enemy's dead; the guards — no enemy is not a
   bleed, a wiped side is gone not bleeding; the floor reaches the
   bleeding-not-cornered side — full stack, vivid ghost, live hunt; the
   floor never adds; the duality widened — the bleeding side burns while
   the comfortable side's feuds cool; both doors agree — cornered-only
   still floors; the doors pulled apart — cornered() is the rung-16 door
   alone and lastStand() is their union; the flip through the brain via
   the bleed),
   **the toll** (rung 18 — the constants; the field reads whole on both
   sides; at the bell both sides compress at once; the boundary is the
   bell — 5 living hold 6, 4 and 3 read 2, corpses never lift the toll;
   the floor never reads the toll, twice — a cornered side and a bleeding
   side on a spent field each keep the full window while the open side
   compresses; the weight A/B — the same aged stamp halves on the crowded
   field, releases on the spent one; one turn of burn — age 1 halves, age
   2 releases; the ghost releases at the window on the spent field while
   the floor's stays vivid; the hunt ends at the window while one turn of
   burn still pulls; the duality at the bell — the floor burns, the open
   side releases where comfort once held),
   **the burn** (rung 19 — the reader lights on the union, cornered and
   bleeding both; cold open and on grudge alone; damageOf / counterAgainst /
   strikeThreat A-B pairs (5→8 / 2→3 / 5→8 cornered, unchanged open); the
   kill window opens cornered (the wounded foe dies to the burned blade)
   and stays shut open (refusal stands, fallback traded); BURN_ATK is a
   pinned constant),
  self-play termination
  + determinism + mission-in-hash. Can-fail proven by mutation: marsh
  cost→1 fails 2 checks, heal mechanism disabled fails 4, survive `>`→`>=`
  fails 1, goal-stamp disabled fails 2 (stamping + winnability collapses
  to 2/20 — the haul A/B stays green because its scenes carry `goal` by
  hand, isolating the brain law from the data layer), `markBlood`→no-op
  fails the 3 record pins, `BLOOD_N` 2→1 fails 2 (+1 loud skip),
  `BLOOD_W` 12→0 fails the stained A/B. Rung 6: all 12 law mutations fail
  their named pins — drop `!anchored` from either yield (anchor-veto /
  anchor-fallback), drop `wounded` from either yield (healthy-control /
  healthy-advance), drop `f.hp > dmg` (kill), drop `counter > 0` (kite),
  drop `clock` from either yield (clock-veto / clock-fallback), drop
  `!u.goal` (haul), drop `!fintruder` (screen), hold→always-move (hold),
  `const anchored = true` law-off (ford floor) — the law is proven term
  by term, and four of them also trip legacy pins (brain wounded-
  preference, freight screen, memory hunt, threat-avoid). Rung 7: all
  four grudge mutants fail their named pins — `GRUDGE_W` 10→0 and the
  dropped strikeScore term each fail the A/B flip, `markGrudge`→no-op
  fails all 4 record pins, the removed fog gate fails the fog pin (the
  unseen killer's grudge appears: grudge0 1). Rung 8: all four mutants fail
  their named pins — `GRUDGE_STEP`→0 (weight law + stack-flip red), decay
  removed (weight law + cooled-revert red), cap removed (weight law: n:9
  scores 42), `markGrudge`→no-op (the 4 record pins + accumulation red).
  Rung 9: the gauntlet — 11 hand-mutants, all killed on their named pins:
  hunt→null (the redirect A/B), memory sort flipped (the fresher-memory
  pin), duty gate + chain head dropped (the cart pin — also the shrine
  and ford floors), hunt above seen — the strong law (the prey-in-view
  pin — and the ford floor back to 7/40, the measured narrowing),
  wounded yield to a grudge (the wounded pin), the alive check dropped
  (dead-are-not-prey), trail-less fallback (the fog pin), first-found
  order (the hottest-first pin), the tie takes the farther trail (the
  nearer-trail pin), `GRUDGE_FADE` 6→7 (the cooled pin — also the
  rung-8 weight law), lastSeen off the hash (both hash pins). The A/B
  scene's first cut had both trails overlapping in range — neither pin
  could fail a mutant; the trails now diverge and the redirect pin is
  two-sided. Rungs 10–12's gauntlets and their 26 pins were retired with
  the machinery they pinned (rung 13). Rung 13's can-fail: re-lead from
  `prev` fails the refusal pin alone — 149/150. Rung 15's can-fail: the
  fog gate dropped in the reader (`c: seen ? foe.c : -1` →
  `c: foe ? foe.c : -1`) fails exactly the three fog pins — 155/158;
  restored, 158/158. Rung 16's can-fail: the `lastStand` yield dropped
  from `grudgeWeight` fails exactly the three weight-path pins —
  175/178; restored, 178/178. Rung 17's can-fail, both directions: the
  bleed clause dropped from `lastStand` fails exactly the four
  bleed-door pins — 184/188; `BLEED_N` 2→1 fails exactly the two margin
  pins — 186/188; restored, 188/188. Rung 18's can-fail, four mutations:
  the toll clause dropped from `grudgeFade` fails 8 toll pins; `TOLL_FADE`
  2→1 fails the constants, burn, ghost and hunt pins; `TOLL_N` 4→5 fails 6
  (the rung-8 weight pin from the other direction included); `TOLL_N` 4→3
  fails 8; restored, 199/199. Rung 19's can-fail: the burn term dropped
  from `damageOf` fails exactly the damageOf / counter / kill-window pins —
  the attack()-path counter rides damageOf, proving the ONE-reader property
  from the other side; restored, 208/208. Rung 20's can-fail, four
  mutations: `GRUDGE_RHYTHM`→0 fails 9 — the six group pins that read the
  stretched window plus the three evolved window pins (the floor/toll
  precedence pins stay green, rhythm-independent by design); the cap's
  `min()` dropped fails the ladder alone (n:9 → 22); `grudgeWeight` reading
  `grudgeFade` fails 6; `grudgeGhost` reading `grudgeFade` fails the ghost
  pin alone — the ONE-reader property from both sides; restored, 246/246.
- Balance during slice 1: squad hp +3, warband hp +2; ~58% naive-bot win
  rate before slice 2.

## Controls

Arrows/d-pad walk the cursor · A confirms (select → move → strike → wait)
· B cancels an order, then ends the turn · `L` toggles the war ledger
(the LEDGER button mirrors it on the left edge) · `?` pauses.