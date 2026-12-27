# GRAVEL YARD — engine notes (#1253)

## Look page (ART.md Rule 1, #8266)

- **Remember:** a low western sun rakes a worked gravel yard — warm light on
  the pile face, long shadows thrown east off the plant and every machine,
  cool shade gathering toward the dock.
- **Technique:** pixel sprites at 32 px tiles on a 512x344 canvas, smoothing
  off; the ground's material structure (pads, ruts, drifts, light pools) is
  baked once into a world-space overlay and blitted per open cell.
- **Palette and light:** tan gravel (`#b08e60`–`#ecd198`) carries the yard,
  earth browns for ruts and packed pads; the green screen plant and the red
  customer trailer are the two machine accents. Golden hour: sun low in the
  west, a warm-to-cool wash across the ground plane, dithered sun pools where
  light hits open gravel.
- **The one thing that gets real care:** the haul lane — sunken rut grooves,
  sunlit shoulders, stones thrown from the edges, raked brighter by every haul.
- **Must not look like:** MINESWEEPER's flat bordered grid or IRON KEEP's
  masonry — no tile borders, no stone walls; every surface is loose clast or
  packed dirt lit from one side.
- **Ours:** the yard, plant, machines and orders are invented for this game;
  the golden-hour bar is feel, not a model sheet from any classic.

Original co-op heavy-metal sandbox: a golden-hour gravel yard where the
information is cut three ways. The DIGGER sees the pile and its wet seams, the
SCREEN plant wears the grade chart but knows no orders, the TRUCK owns the order
board at the gate. The chain is the game: cut gravel, dump it into the shaker's
hopper, batch it through the gate into the two graded bays, load, tip at the
customer trailer before the order lapses. Pure sim:
`src/games/GravelYard/engine.js` (Node-importable, zero DOM).

## The yard (16x9 grid, 32 px tiles)

```
rows 1-3   GRAVEL PILE cols 2-4 (six cells, 4 units each; wet seams seeded)
rows 1-2   SCREEN PLANT cols 7-9; south face: hopper feed (8,3), console (9,3)
           stand cells (8,4)/(9,4) directly south — face north to work
col 11     bays: COARSE (11,1), FINES (11,2) — load from the col-12 lane
col 14     ORDER BOARD (14,4), customer trailer DOCK (14,7); tip spots (13,7),(14,6)
row 0/8 +  fences; a dug-out pile cell becomes driveable flat ground
cols 0/15
```

## Core rules (all tick-deterministic; all randomness from `mulberry32(seed)`)

- **One law for all seats**: arrows drive where you face; A works the cell you
  face (dig at the pile, load at a bay, cycle the gate at the console stand);
  B releases (bucket into the hopper, bed at the dock, and it JOGS a jammed
  screen). The operator seat (seat 3) also uses LEFT/RIGHT to cycle the gate.
- **Steer during cooldown** (#1306): a direction held while the machine's step
  is still running turns the FACE but not the treads — the move lands when the
  cooldown ends. Swallowing the input entirely made bump-then-act sequences
  (dump at the hopper) die on the face guard; gravelplay's dump step ran red
  on it at main until this rule shipped.
- **Grades**: gate WIDE separates ~75% coarse, MEDIUM ~50%, NARROW ~20%.
  A batch needs hopper ≥ 2 and takes 120+15·units ticks. Rates: coarse 30C/u,
  fines 22C/u, plus a punctuality bonus (≤40C) per filled order.
- **Wet seams**: digging a wet cell puts wet units in the hopper; a wet batch
  rolls a jam (25% per wet unit, cap 90%) ~1s in. A jam FREEZES the batch —
  jog it (B) `1 + wet` times. 60 ticks after the shift starts, a spare load
  tips onto the pile every 15 s — never onto a parked machine, and never onto
  a cell that would wall one in (#1306: seed-5 entombment froze the CPU digger).
- **Refusals**: tipping a grade no open order wants is REFUSED — a strike, and
  three strikes ruin the shift. The load stays in the bed. Mixed loads are
  refused at the bay instead (no mixing). Bay overflow charges the spilled
  units at grade rates — coarse 30C/u, fines 22C/u, floored at 0 like lapse
  (#6349: the rule below was law before it was code) — and lapsed orders cost
  20C. Credit only, never strikes.
- **The waste ledger (#6358)**: the #6349 charge is no longer silent. The HUD
  carries `WASTE n / PAID nC` in the pocket right of the logo (clear of the
  #1637 WATCH pill, which owns the bar's right edge — a canvas-side readout
  under it would be unreadable), and the shift-over receipt names what the yard
  dumped and what it cost beside the foreman line. Waste remains bookkeeping —
  never a strike, never an economy term of its own; the charge is the economy.
- **The yard speaks (#6323)**: every silent deny in the work chain now radios
  its blocker in the yard's own words — the same vocabulary `submitVoice`
  already refuses a shouted command with. The plant seat says JAM FIRST — JOG
  IT / PLANT RUNS ALREADY / HOPPER TOO LOW / NO JAM; the board says NO OPEN
  ORDERS; the digger says BUCKET FULL — DUMP AT THE HOPPER / CELL SPENT — DIG
  ELSEWHERE / EMPTY BUCKET — DIG FIRST; the truck says BED FULL — TIP AT THE
  DOCK / COARSE|FINES BAY EMPTY — RUN A BATCH / EMPTY BED — LOAD AT A BAY.
  Bed-full is checked before bay-empty: at a full bed the dock is the blocker,
  not the bay. fx-only sugar — `fx` never joins `hashState`, the CPU never
  presses a denied button (full-CPU runs emit zero deny fx), and taps on empty
  ground stay silent: there is no lesson there. Extends #1769's ownership
  lesson to the whole chain.
- **Shift**: 10 800 ticks (180 s). Orders print from t=120 every ~20-30 s,
  2 open max, 3-7 units each. Quota 600C = CLEAN SHIFT.
- **Delivery PIN (#1759)**: the truck owns the ORDER BOARD — parked at (13,4)
  facing right, an A tap cycles the pin through the open orders (none -> first
  -> next -> none; `cyclePin`). `tip()` serves the PINNED order when its grade
  matches the load, otherwise the oldest matching order — the pre-pin rule
  verbatim. The pin is a priority, never an override: a wrong-grade tip is
  still refused+struck even when pinned, a pin on the other grade falls back
  to the oldest match. It retires the moment its order fills or lapses. The
  pin rides the plain A pad edge (remote truck seats carry it unchanged), joins
  `hashState`, and the CPU crew RESPECTS it — an empty-bed CPU truck loads the
  pinned order's grade when that bay has stock. Full-CPU reference runs are
  bit-identical (no emitter ever faces the board with A): 8/8 seeds quota.
- `state.hash` = FNV-1a over the serialized sim (never over `fx`, which is
  render/audio sugar; `Math.random()` only drives dust puffs and audio jitter).

## Seats (#494)

Seat 1 = DIGGER (you), seat 2 = TRUCK, seat 3 = SCREEN OPERATOR. Select 1-3
hands at the select screen; unfilled seats run CPU crew members that emit ONLY
pads — the same keys a human emits. P makes the truck seat human (WASD + F/G).
Radio callouts are the info channel: `TRUCK` shouts orders (what its board
sees), `SCREEN` shouts jams/spill/batch results, `DIGGER` shouts wet seams.
Solo you play by ear — that is the design rule of #1253.

**Online (#1672, all three seats by #1705)**: `?net=host` rolls a room code;
joiners seat by join order — first joiner drives the TRUCK, second joiner works
the SCREEN CONSOLE (each remote browser brings its own pad, so the crowds-the-
pad objection to a third LOCAL keyboard does not apply). The host starts once
two or more seats are live; join order fixes the machine (`seatOf(role, slot)`
— seat IS slot). Lockstep law: sample once, D ticks ahead, never resample; a
tick runs only when every peer's pad for k is in; `hashState` at the boundary
is the referee on every box. A two-browser crew leaves the operator CPU,
bit-identical to #1672. `sources()` reports the roster: live seats
`human`/`remote`, empty seats `cpu`.
**The two #1672 freezes this fixed** (#1705): the shipped pad handler never fed
`ls.gotPad`, so `ready(k)` never opened — and `normalizeWirePad` erased the
yard's `{m}` mask field, so every pad reaching the mirrors read as empty.
Online play could not move. Both repaired; gravelcheck now pins real movement
over a local relay (`relay/server.mjs`) with THREE headless pages, and the twin
gates that carried the vacuous green were retrofitted with a digger-movement
assertion.

A third LOCAL seat is refused by law: a third keyboard would crowd the pad
(no-second-touchpad), and VirtualControls is d-pad-only movement arcade-wide —
the third seat goes human over the room wire instead (#1705).

Known CPU reference results (engine seeds): the full CPU crew makes quota on
Known CPU reference results (engine seeds): the full CPU crew makes quota on
**7/8 seeds** (764-1018C vs 600) — seed 4 spills 3 units and the #6349 charge
takes it below quota (588C): the yard charges for waste and the CPU is not
exempt. With one unit less on EVERY pile cell (slack rule) it still wins
**8/8**; a two-handed crew (digger by pad, rest CPU) wins 7/8. The #6346
bay-aware chart (gate on per-grade deficit — open orders minus bay stock — not
raw orders) sweeps **29/30** full-CPU seeds with **13** units spilled across
all of them; the orders-only chart it replaced spilled 57 and lost seeds 11+22.
A hold-instead-of-run variant of the chart was measured and rejected (#6349):
a loaded truck waiting at the dock on a missing order freezes the bay drain,
the held plant starves the yard, and seed 10 collapses to 248C. `simulate(seed,
players)` in the engine is the reference driver.

## Harness

- `npm run gravelcheck` — 167 engine assertions (layout, determinism, dig/dump/
  batch/gate/jam/load/tip/refuse/strike/orders/overflow, the #1759 pin law:
  board cycle none->o1->o2->none, face-and-position guards, pinned-first tip
  with the older order kept open, oldest-verbatim with no pin, grade-law
  invariance, pin retirement on fill AND lapse, hash inclusion + divergence,
  full-CPU never pins, CPU load prefers the pinned grade, and src pins on the
  deciding lines per #1744), the #6323 deny-callout law (every work-chain
  refusal names its blocker, misfires leave the sim untouched, full-CPU stays
  silent), the #6349 charge-for-waste law (a spill costs exact grade-rate
  credit, floors at 0, the radio names the charge, a fitting batch costs
  nothing, a seed the crew wastes on pays below quota), the #6346 bay-aware
  30-seed sweep (wins >=29/30, spilled <=20), plus win + slack and the #1306
  juice contract: drone
  cadence, radio voice IDs, orderDone cents) plus
  the #1672 twin-box and #1705 three-box lockstep proofs (seat law, roster
  rows, pad loss, per-peer hash referee, replay determinism, source pins) and
  browser boot, contract determinism, the in-browser CPU-brain proof, render
  frames, and a THREE-headless-page relay netplay test over `relay/server.mjs`
  (real keys on three browsers move one sim to identical hashes). Needs
  `npm run dev` (DEV_PORT, default 5173).
  `GY_SKIP_BROWSER=1 npm run gravelcheck` skips the browser half.
- `npm run gravelplay` — real-key drive: attract→select→play, walk/dig/dump the
  first link of the chain with real keystrokes, drawn pixels must agree with the
  sim position, pause/resume, shift-end over screen, SPACE restart, tap-to-start,
  and the #1759 pin run: two hands with a human truck (P), WASD to the board
  stand, real F pins the freshly printed order.
  Screenshots land in /tmp/forge-gy-*.png.
- Mutant proof: delete `gs.strikes++` in `tip()` and gravelcheck goes red on
  "wrong grade at gate refused + strike" and "three refusals ruin the shift";
  restore = green. #1759 mutant (2026-11-07): make `tip()` ignore the pin
  (`const match = open[0]`) — exactly three go red: "tip fills the PINNED
  younger order", "pin retires with its filled order", and the tip src pin;
  restore = green 96/96 (Node half). #6323 mutant (2026-12-11): delete the
  NO JAM radio line in `jog()` and "jog with no jam: denied and taught" goes
  red; restore = green 159/159 (Node half). #6349 mutant (2026-12-11): delete
  the deduction line in `stepPlant` and exactly three go red — "overflow charges
  grade-rate credit", "the charge floors at 0" and "a seed the crew wastes on is
  charged below quota"; restore = green 167/167 (Node half).
- `npm run contractcheck` includes `gravel-yard` (`scripts/lib/contractGames.mjs`).
- DEV hooks: `window.__gyTest` ({state, screen, start, press, release, hash}).
  `window.__game` per the standard contract; `sources()` reports live seat kinds
  (`remote` for a lobby peer seat, #1672).

## Honest gaps

- **CLOSED by #1705**: online seats — the THIRD seat went human. A second
  joiner now works the SCREEN OPERATOR over the same lockstep pads (join order
  seats digger/truck/console; `sources()` reports `remote` for both peers).
  Also fixed en route: #1672's online mode was doubly frozen (wire pads never
  fed `ls.gotPad`; `normalizeWirePad` erased the `{m}` mask) — see Seats.
- **CLOSED by #1771**: Voice (#1247) — shouted orders shipped. `V` (or the MIC
  pill on phones) opens a consent-gated mic; `voiceorders.js` parses the yard's
  own radio vocabulary into orders (GATE WIDE/MEDIUM/NARROW, RUN IT, JOG IT,
  PIN COARSE/FINES, PIN CLEAR) and the CPU crew obeys **with pads** (#494):
  the operator cycles the gate / starts the batch against the demand chart,
  the truck walks to the board stand and cycles the pin (#1759 law verbatim).
  Solo-local like Gauntlet's _vCmd: net play refuses ("ORDERS WAIT FOR SOLO
  SHIFTS"), the `vord` queue is never hashed, and the recorded pad streams
  replay-verify unchanged. Honest refusals (NO JAM / HOPPER TOO LOW /
  NO COARSE ORDER / THE TRUCK IS YOURS / SOLO SHIFTS ONLY), heard-banner +
  COPY radio receipts, stale shouts expire (FORGET IT). `__gyTest.voice(text)`
  drives it headless. Mutant proof: stub the pin-retire branch
  (`c.kind === 'pin' && gs.pin === c.orderId` -> `false`) and exactly the
  retire gate goes red; restore = green.
- **CLOSED by #1759:** the tip no longer decides by age — the truck can PIN an
  open order at the board; delivery serves the pinned matching order first and
  falls back to the oldest match (the pre-pin rule) when nothing pinned fits the
  load. See the PIN law below.
- **CLOSED by #1253:** movement is d-pad-only — the arcade-wide
  VirtualControls standard; CPU crews never reverse (all forward routing), so
  tight squeezes are handled by replanning, not backing up. Analog/reverse is
  parked for its own design + migration stage: it would change pad semantics
  and hashed positions on a heavily replay-gated game (banked recordings,
  watchcheck, quota pins) — not a stage-1 pick (#2355).
- **CLOSED by #1306:** polish shipped the mid-game feel pass (amber cones +
  cast shadow, wet-cell 2-frame shimmer, diesel idle drone at a 48-tick
  cadence, per-seat radio voice formants, cents ticker + CLEAN SHIFT stamp).
- **FIXED on this branch (#12007, PR #12011 — lands when the freeze
  clears): phone landscape (844×390) cropped the whole info layer
  off-screen.** The stage canvas scaled to width with no `--shell-h` cap
  (567 px tall inside a 390 px shell, centered at y≈-89), so the HUD bar,
  the radio banner — solo's info channel — and the bottom strip all sat
  outside the viewport while the yard played. The canvas width now carries
  TidyBot's cap at this game's ratio: `min(100%, 960px,
  calc((var(--shell-h) - 80px) * 512 / 344))`. Measured: landscape
  461×310 at y=40 — HUD, banner and strip on screen, the pad framing the
  stage on the black margins; portrait unchanged; desktop −0.7 %. Proof:
  gravelcheck's two #12007 fit pins, the landscape pin mutant-proven (the
  cap reverted → red at the cropped geometry).
- **FIXED same session (#12007 resume): the phone pad's A face read FIRE
  where the verb is DIG.** The registry pad declares
  `buttons: [{ label: 'DIG', code: 'Space' }]`, the in-play legend says
  SPACE WORK and the marquee says DIG — but `faceLayout` defaults the A
  label to FIRE when `aLabel` is unset (#906 lineage #10371/#11418/#11738;
  twins #11970 PICK RUSH / #11974 TIDY BOT). The pad now pins
  `aLabel: 'DIG'` and the vpadcheck #906 verb table pins the face
  (`/gravel-yard` entry: registry aLabel + faceLayout showA/aLabel). The B
  face is untouched — DUMP (JOG on seat 2) rides the game's `secondAction`.
- #1390 polish shipped the machines' life: the digger boom swings through 4
  bite frames (S.diggerDig, indexed by `digSwingFrame(job.t)`), dust bursts
  over the pile cell on a dig bite; the dump truck bed raises through a 3-frame
  rear-pivot tip cycle with a sliding load (`tipSeqFrame`, TIP_TICKS=24);
  the shaker wears bouncing deck stones while a batch runs, grey stack smoke
  while jammed, and a discharge plume sized to the batch (~500ms of fx after
  batchEnd — visual-only, `hashState` unchanged); the attract sim is seeded
  past the first dump/tip/batch-end so the marquee opens mid-chain; a gate
  aperture icon sits in the top HUD bar. Render state is probeable via
  `__gyTest.anim()` + deterministic staging via `__gyTest.prime('dig'|'tip'|
  'batch'|'jam')`; gravelcheck proves the swing/tip/stones/plume/smoke plus
  the pure frame mappers. Remaining from #1390: in-game push-to-talk voice
  orders for the truck seat (#1247/#1249 pattern) — CLOSED by #1771.

## WATCH (#1637 batch 22) — Y seats the proven crew
`Y` hands the whole yard to `makeCpuEmitter(0..2)` — the same digger/truck/
operator brains `gravelcheck` proves on 30/30 seeds (`simulate(s,3)`).
These are literally the attract demo's brains: unfilled seats already run
them; WATCH seats the human's digger too, and after a takeover the crew keeps
working the seats nobody steers. Re-planned from live state every tick, so a
mid-run re-seat is honest (no bench script). Online the wire is the guide —
Y no-ops and the pill hides in a room (#1656 law). The watch releases with
the shift (`done`). Verify: `npm run watchcheck -- --only gravel-yard`
(seat/blip/advance/takeover/re-seat/resume/release + source pins). Known
house gap (shared with the other play-screen pills, e.g. bomb-defuse): the
`watchcheck --phone` section waits for the pill on the title screen, which
this multi-screen boot only shows during play.
