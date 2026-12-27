# FLOOR BOSS — robot warehouse management sim (issue #1144)

An original management sim on the Plaicraft robot sim kit: you run a 150-second
night shift on a fulfillment floor. Intake conveyor → stow arm → pallet racks →
hauler robots → shipping dock. Orders pour in with deadlines; throughput is the
score; three expired orders and you're fired. Quota: 1000.

## Look (ART.md Rule 1, #8043)

- **Remember seeing:** a fulfillment floor *under work lights* — painted concrete
  with hazard-yellow zones, and machines that never stop moving.
- **Technique:** flat vector shapes at screen resolution on canvas; the floor is
  baked once into an offscreen texture (per-plate jitter, grain, stains, paint).
  All bakes (floor, racks, gantry head) are device-resolution — 2× the game-unit
  grid the 2× backing store draws into (#10725), so the tuned wear never
  bilinear-blurs at play scale.
- **Palette and light:** night shift. Ground is cool slate (luma ~38–47, blue-
  shifted), lit by one cool overhead pool at the floor's centre falling to an edge
  vignette. Carriers: hazard amber `#c9971f` (walkway, dock hatch, perimeter) and
  cargo orange/red (bots, orders). The pool is the room's light source, not decor.
- **The one thing that gets real care:** the floor itself — the same baked wear
  pattern every player sees (constant seed): plate shading, scuffs, oil stains,
  the painted walkway and dock hatch. Material over outline.
- **Must not look like:** IRONKEEP's dark corridor and PICK RUSH's neon strips —
  the nearest dark shelves. Unlike both, the floor has material and painted zone
  structure under a working light; it is a lit room seen from above, never a void
  with neon outlines (#8043 fixed exactly that).
- **Ours:** the robots, warehouse and shift ladder are our own design; no borrowed
  characters or worlds.

## Files
- `sim.js` — pure, seeded, deterministic engine (no DOM, no React, no three).
  `makeGame(seed)`, `step(gs, pads)`, `state/hash`, `clickCell/setTool/
  cycleTool/toggleAuto/clickOrder/hireRobot`, `createAutopilot()`.
- `taps.js` — #1712 S2: the ONE definition of what a canvas tap means
  (geometry + verbs), shared by the shell and the dataset replay (Node).
- `index.jsx` — canvas painter + shell (attract/play/over, HUD, orders panel,
  audio, pad, contract, DebugKit, Plaicraft episode recording, S2 consent gate
  + auto-capture).

## Engine notes
- **Kinematic grid, not cannon.** Top-down dispatch doesn't need the kit's
  rigid-body world (that's bench manipulation, #1141 stage 1). What the kit
  does provide: `mulberry32` + `hashString` (determinism), the episode
  recorder (`utils/robot/episode.js`) and the SimReady asset manifest
  (`utils/robot/assets.js`, `MANIFEST_REV` pinned into every saved episode).
- **Determinism**: integer tick clock, BFS with fixed neighbor order
  (N,E,S,W), everything seeded. Same seed + same pads → identical hash in
  Node and Chrome (`floorbosscheck` proves both sides).
- **Occupancy law**: anything that moves asks `blocked()` before entering a
  cell — walls, racks, arm, dock and every other robot are hard refusals.
- **Jams** are emergent from congestion, not scripted: two robots stalled
  within Manhattan distance 2 for >1 s escalate to JAM; a click backs one off,
  otherwise self-resolve at 5 s.
- **Breakdowns**: drive-wear accrues per cell; a worn robot stops for 1200
  ticks of idle repair, ~15 ticks shorter per turbo-click — triage is the
  manager's job, ignoring it is a decision with a cost.
- **Belt pressure**: the stow arm holds one item; if no rack has space the
  belt queues up and overflows at the intake (fine). Racks ($60) and robots
  ($150) come out of the score — capacity competes with quota.
- **Servo arm** (#1872): the gantry is a worker. Cargo waits `ARM_PATIENCE`
  (90) ticks in the gripper; if no non-broken bot is detailed to the bay, the
  arm rotates and loads the nearest in-reach rack (`ARM_REACH` 4 cells, ties
  x then y) itself, paying `STOW_PAY` and counting `gs.stows`. The swing costs
  `6 ticks/cell + 20 settle` — a slow, free lane beside the fast bot lane. The
  bay handoff always wins: no swing starts while a bot is tasked `toArm`,
  dispatch (auto and arm-click) refuses mid-swing, and the bay pickup retries
  while the gantry is over a rack — so no cargo is ever contested. Servo bits
  (`swing`, `target`) join `stateHash`; the painter draws the boom rotating and
  the reach diamond in rack mode.
- **Servo presentation** (#1877): the carry rides the same ghost-item arc
  painter as the bay handoff (`arcItems`, duration pinned to `swingT0` so the
  arc cannot lie about the carry); the reach diamond pulses on `heldT` while
  cargo waits loaded (teaches the patience rule before the swing); and ALL
  painter clocks (truck back-in/park/drive-off, ghost arcs) advance in WORLD
  ticks (`gs.tick` deltas per paint, clamp 8), never display frames — software
  Chrome paints ~11 fps and wall-frame waits flaked `floorbossplay` on main.
- **Cursor decal (#9699 gap 3):** the manager cursor is painted floor, not a UI
  bracket — a fill wash at the walkway-lane alpha, a worn stencil outline whose
  chips and worn-through side are seeded per cell (same cell, same wear every
  frame), and a centre datum cross, all in the floor's `#c9971f` amber scaled by
  an analytic pool+vignette factor so the mark darkens at the perimeter exactly
  like the baked paint and sprites standing on the cell are not tinted. A short
  settle ramp gives the move its juice without a UI pulse. Draw-only: the sim
  never sees a glyph. The duel bracket (#2555) stays a bracket — it marks the
  opponent, not the room.
- **Load-out** (#1911): shipping is physical. A packed order stages a parcel
  (`{n: item count}`) on the dock pad; the pad caps at `PAD_CAP` 3 and a full
  pad holds the next ship on the line (silent wait, never a fine). Call law:
  the truck backs in when the pad is full or the oldest parcel ages past
  `PAD_AGE` 240 — or when the MANAGER taps the pad (and a tap while parked
  sends it early, losing nothing: the un-loaded parcel stays staged and recalls
  the trailer). Parked, it loads one box per `TRUCK_LOAD` 14 ticks, dwells
  `TRUCK_MIN` 40 once clear, and drives off carrying exactly what it loaded.
  Truck truth (mode, x, carry) and the pad are SIM state — the painter holds no
  forked truck, it draws `gs.truck`; `T[..]P[..]` joined `stateHash` (additive,
  #1373 law). Payouts and pack cadence are untouched — the truck is the pipe,
  not the till. The autopilot calls the trailer like an attentive manager (two
  waiting, trailer away), so attract shows staging and loaded departures.
- **Freight line** (#1921): the truck is the till. A packed order BOOKS its
  payout into escrow that rides the parcel (`{n, since, esc}`); the credits land
  when the trailer loads the parcel's LAST box (`freight` event). A haul that
  physically carries `FULL_TRAILER` (3) or more boxes pays `FREIGHT_PER_BOX` (6)
  per box — full trailers earn, dribbles ride free of bonus. Scheduled pickups
  (cap/age law) are free; a MANAGER tap-call is impatience and pays
  `DISPATCH_FEE` (5) — the only tax on the floor. Stranded escrow pays nothing:
  money follows freight, so late-shift parcels must be recalled home. Ledger
  (`E[escrow:paid:freight:fees]`) and per-parcel escrow ride `stateHash`
  (additive, #1373 law) and `state()`. Autopilot freight economics: escrow
  counts as money-in-transit for purchases, expansion freezes after
  `SHIFT - 1500` (a late rack never earns back), and the last 20 s reel every
  parcel in. Measured: autopilot wins 14/15 seeds, avg ≈1197 (main ≈1160) —
  thin seed 12 lands ~60 short, an honest variance of the shifted cash flow.
  Two law repairs surfaced on the way: a refused purchase (poor) once wedged
  the autopilot's held `pad.b` (no rising edge could re-arm the tool — it now
  steps off the spot and retries), and a bot that went DOWN while detailed to
  the bay and repaired mid-swing raced the gantry (it now stands down; the
  servo's cargo is already landing).
- **Freight tiers** (#1927): distance prices the haul. Every parcel rolls a
  destination class when it packs — LOCAL 0.58 / REGIONAL 0.28 / LONG HAUL 0.14 —
  on a **side-stream rng** (`seed ^ 0x9e3779b9`); the module stream (orders,
  conveyor, rush) generates byte-identically to the pre-tier floor, pinned by
  golden order-signatures for 8 seeds. A full trailer (`FULL_TRAILER` 3, law
  unchanged) pays `FREIGHT_PER_BOX` (6) × `[1,2,3]` per box by the destination
  of each box actually aboard; dribbles ride free as ever. The road is the
  cost: at send-off the haul commits `TRIP_TICKS` `[0,750,1650]` by its
  farthest loaded class, and a truck on the road answers neither the cap/age
  call law nor a manager tap — a tap on the road is a silent wait, never an
  express fee for a truck that cannot come. The pad tags far posts (amber ×2,
  violet ×3), the dock counts the trip home in world seconds (`ON THE ROAD`),
  and the haul-out fx names the class. Dest, away and the per-class load ride
  `stateHash` (additive, #1373 law) and `simState` (`padDest`, `truckAway`,
  `truckFar`). The autopilot skips pad steps while the truck is away; economy
  measured at merge: autopilot wins 13/15 seeds (main 13/15, same thin seeds
  2/12), avg 1337 vs main 1268 — far hauls buy their multiplier with pickups
  the floor never gets back, so late-shift freight is a decision.
- **Load weight** (#1931): weight is the sibling rate-card to distance. Every
  parcel rolls a weight class when it packs — LIGHT 0.52 / STANDARD 0.30 /
  HEAVY 0.18 — on a THIRD side-stream rng (`seed ^ 0x5f356495`): the module
  stream AND #1927's destination stream generate byte-identically (dest and
  weight sigs both pinned for 8 seeds). A full trailer (law unchanged, dribbles
  free) pays `FREIGHT_PER_BOX × FREIGHT_MULT × WEIGHT_MULT` per box by each
  box's dest×weight cell (`tr.grid[d][w]` is the manifest) — so a LOCAL×HEAVY
  crate pays exactly what a LONG-HAUL×LIGHT crate pays (18), and the rare
  LONG×HEAVY box is the floor's richest cargo at 54. The dock is the cost: one
  box rides aboard after `TRUCK_LOAD × WEIGHT_LOAD` ticks (`[1,1,2]` — heavies
  are manhandled, 28 ticks), so a late-shift send of heavies holds the trailer
  and costs a pickup. The pad tags classes: heavies wear a steel bar + H badge,
  standard a grey bar (light rides bare, same no-label law as LOCAL); heavy
  boxes land with a low thud, and a heavy aboard names itself on the till
  (`HEAVY xN`). Weight joins `stateHash` (pad `w`, T `grid`; additive #1373)
  and `simState` (`padWeight`, `truckWeights`). **Surfacing fix:** #1927's dest
  ladder tested LONG first, then up to 0.86 — that gave REGIONAL ~72% and LOCAL
  ~14%, not the documented 58/28/14 (its spread gate only asserted LOCAL>LONG
  and passed at 18>16). Bands corrected; mix gates now demand LOCAL > REGIONAL >
  LONG and LIGHT > STANDARD > HEAVY across 16 shifts, and `--mutate-bands`
  proves the sentinel can fail. Measured 15-seed autopilot vs the live
  pre-weight main in one process: wins 14/15 vs main 13/15 (same thin seed 2,
  seed 12 recovers 853→1009), avg 1401 vs live main 1337 (baseline re-measured
  in the same process per the session-206 drift note) — heavies buy
  their multiplier with dock time, and the honest dest mix pays less than the
  inverted one did.
- **Rush hour**: a 20-second wave every 65 s doubles intake and order rate,
  tightens deadlines and pays ×1.5.
- **Autopilot** (attract demo + harness win-proof) drives only the pad — the
  same interface a Plaicraft model slot will use — triaging repairs/jams and
  buying racks.
- `snapshot/restore` are intentionally absent from the contract: the seeded
  rng is a closure JSON cannot copy (#391 family).

## Shift ladder — the night shift becomes a career (#2346)

- `sim.js`: `shiftParams(n)` is the whole ladder, pure in n — quota `1000 +
  200(n−1)`, the order wire tightens 540→380 (rush 320→220), deadlines shorten
  −4%/rung to a 0.72 floor, drive-wear cuts 15/rung to −70. Shift 1 lands
  exactly on the pre-ladder constants, so single-shift play is bit-for-bit the
  old floor (#1917 zero-footprint law — proven against git HEAD's engine with
  literal behavior traces, not vibes). `nextShift(gs)` clocks the career into
  the next night: the floor persists (hires stay hired, racks keep stock,
  freight caught in a gripper rides morning dispatch), bots come out
  wear-reset, the strike sheet is new, orders/pad/belt/truck wipe clean,
  escrow follows the parcels out (#1921 law) — and the quota is now measured
  against what THIS shift earns (`score − shiftBase`); on shift 1 (`shiftBase
  0`) that is bit-identical to the old absolute law.
- The run ends when a night is LOST (fired mid-shift, or short at the
  whistle); every cleared night banks (`cleared++`) and the over screen names
  the next rung and its price. The HUD carries the rung (`SHIFT n` + a green
  bank tally), the quota bar tracks earnings-vs-rung, the first-night lesson
  does not repeat on shift 2, and the leaderboard renamed BEST SHIFT → BEST
  RUN (runs now span the ladder). Contract: pad A on a cleared night advances
  (QA bots / replays / RL can climb it); `shiftInfo` is the DEV eye.
- Honest shape of the ramp (measured, autopilot): seeds 4242/1337/777/7/99
  bank 5–8 nights before the ladder out-earns the proven manager — winnable
  early, it bites late. Nothing here is scripted difficulty: the same
  determinism law (seeded streams, fixed BFS, integer clocks) covers every
  rung, and the shift bits join `stateHash` additively (#1373 law).
- Proof: `floorbosscheck` +31 gates (params law + caps + clamp, three HEAD
  parity traces, earnings-not-score quota, the full nextShift carry-over law,
  hash/state rungs, five career ramps, ten UI pins); mutants
  `--mutate-ladder` (quota stops climbing), `--mutate-advance` (advance
  without a cleared night), `--mutate-bank` (career resets to zero) — each
  dies, tree restores green. `floorbossplay` drives the ladder with real
  keys: win → Enter → shift 2 live (career 1689, quota 1200), a short night
  ends the run, restart lands a clean shift 1, zero page errors.

## Ladder polish — the clock-in reads the rung (#2352)

- **Clock-in ceremony** (#2352): advancing used to be instant — the sim stamped
  `shiftstart` and the painter ignored it. Now `advanceShift` hands the stamp to
  `handleEvents` and the floor gets a ~2 s ceremony: NIGHT n slams in over the
  rush-style wash, the quota reprices on a card, the carry-over is said out loud
  (`BOTS MAINTAINED · STRIKES WIPED · FREIGHT STAYS` — exactly what `nextShift`
  does), and the rung prices itself: `WIRE +n% · DEADLINES −n% · WEAR −n` from
  `rungPrice(n)` — pure in n, derived from `shiftParams`, zero at rung 1.
  Painter-only: no sim state, no hash change, non-blocking (inputs steer during the
  wash; the ceremony never paints over attract or over).
- **DEEPEST SHIFT** (#2352): board entries carry the rung the run reached and the
  attract board shows `BEST RUN n · DEEPEST SHIFT n` (`floorboss.deep`) — the
  ladder itself is the scoreboard. Old entries without a rung read as shift 1.
- **Rung-parameterised rush clock, measured-pinned** (#2352): `rushOn/rushLen`
  ride `gs.params`; `rushNow`, the rush-event stamp, the HUD lamp, the wash and
  the scan all ask the rung clock instead of hardcoding 2700/1200. Two rung-shaped
  variants were MEASURED against the career ramp and rejected: late-biased waves
  cost seed 4242 a banked night (rush freight can't get home before the whistle),
  early-biased waves fired seed 1337 at shift 5. The #2346 ladder law outranks
  polish, so the values ship pinned at the classic and `--mutate-rush` kills any
  un-measured nudge. The mechanism is proof-tested with an artificial rung clock
  (2500/1400); one line varies it once a shape survives 5-seed careers.
- Proof: `floorbosscheck` +24 gates (rung-clock literals + pin law + mechanism,
  `rungPrice` laws 0/0/0 · 4/4/15 · 42/28/70 monotone, ceremony/carry-over/board
  source pins, no-hardcode guard); mutants `--mutate-rush` (clock drifts without a
  re-measure), `--mutate-price` (the card claims a free rung) — each dies.

## Duel seats — model vs human at one console (#2555)

- One console, two seats: **seat H** is the existing human channel (mouse/touch/
  pad); **seat M** is the model manager — the quota-proven autopilot driving its
  own cursor/tool channel from `pads[1]` (AGENTS.md: a CPU opponent is the
  default; there is no second on-screen pad). Entry: `D` at the attract or the
  cyan DUEL chip.
- One budget stays the floor's: `gs.score` and every purchase/fee/fine/quota law
  are untouched, so the autopilot plays an economically identical game at either
  seat and the win proof transfers (#1917 zero footprint — solo hashes are
  byte-identical). What the duel adds is **production credit** on three laws:
  a stow pays the RACK owner (bot or gantry); a packed order's escrow rides the
  parcel to the seat that staged MORE of its crates (no strict majority → the
  HOUSE); the full-trailer freight bonus accrues per box onto the loading ledger
  (`truck.bonus[0..2]`) and pays at drive-off. Ownership stamps: racks/robots
  carry `owner` (0 you, 1 model, −1 the house legacy fleet); staged crates
  remember their bot's seat in `stOwn`. Conservation law (gated every tick):
  `score = 100 + Σcredits − spent`.
- Verdict at any end: the richer seat-till is **MANAGER OF THE NIGHT**, named on
  the over screen; the house is not a manager. Career shifts carry the ledgers
  (credit persists; the freight tally resets with the trailer like the pad).
- Seat marks: racks wear owner frames (green you / cyan model / classic house
  orange), hired bots wear an employer dot, seat M steers a cyan bracket; the
  twin till rides the HUD between the escrow chip and the tool chips.
- The Plaicraft episode finally seats the model: duels record
  `players: 2, sources: ['human','model']`, slot 1 carrying the model's own pad
  states per tick — the second slot the #1144 format always pinned.
- Duel hash segment `D[...]` (credits, spent, verdict, owners, seat-M channel) is
  duel-only — additive (#1373) and absent from every solo hash.

## PLAICRAFT S2 — the floor records itself with consent (#1712)

Floor-boss joined the PLAICRAFT auto-capture family (Part of #1712, big build
S2). A human start (`Space`/tap at attract, `D` for the duel) now meets the
#1711 consent gate BEFORE seed-birth; decline plays identically, the recorder
just never opens. When the player grants:

- **Banked stream**: every play tick banks exactly what `step` consumed —
  d-pad cursors + `a`/`b` verbs, and canvas taps on the pad's
  `pointer{x,y,down}` channel (onePad #420 units: 0..1 canvas space).
  A SOLO tap applies at click time (instant feel; applying between steps is
  invisible until the next step, and replay re-applies it before that same
  step, so every checkpoint matches). A tap that finds the queue busy waits
  its row: the drain applies it at the tick it banks on (#2966) — the bank
  can only promise one pointer per row, so its mutation rides the same row
  (`scripts/plaicraft-dataset.mjs floorBossRows` → `taps.js applyTap`).
  #2992: that drain tick also RINGS the tap — `step()` wipes `gs.ev` at
  entry, so between apply and step the drain handles the tap's fresh events
  (`gs.ev.slice(from)`); without that, a fast-tapped refusal obeys the law
  but names nothing — no banner, no lesson, no sound. Only painter/audio
  state, so the banked hash row is untouched (#1373 law).
  `npm run plaicraft:datasetcheck` pins clean-tap verify + deleted-tap refusal.
- **Seat stamps** (autoRecord resolves sources at finish): seat 0 is
  `human` UNLESS the brain ever took the shift (any WATCH use stamps the
  whole take `model` — model hands never train as a person's); duel seat M
  is always `model`. `rules.duel` rides the take. `humanSeats:false` — the
  game labels itself (Rally's #2058 precedent).
- Replay contract: `__game.reset(seed, 2)` rebuilds a duel floor; a two-pad
  `step` drives seat M's channel like the phone's stream did.

## Verify
```bash
npm run floorbosscheck          # Node: boots/rules/win/determinism/episode (mutant-proven) + servo presentation source pins (#1877) + load-out (#1911) + freight-line conservation/bonus/express laws (#1921) + freight tiers: side-stream golden, tiered bonus, road law, dest spread (#1927) + load weight: dest+weight goldens, mix sentinels, rate literals 60/54, dock speed 14/14/28 (#1931) + tail law: pivot geometry ×8 bearings, whole-net≡kneeNet dead-code proof (6543 boards), career clip-audit (pre-PR planner clips 2009, live 0), repath back-diagonal rig + control, liveTails eye, twin determinism (#2760)
node scripts/floorbosscheck.mjs --mutate-yield   # servo bay-yield law can fail
node scripts/floorbosscheck.mjs --mutate-reach   # servo reach law can fail
node scripts/floorbosscheck.mjs --mutate-cap     # the dock cannot pack past the pad (#1911)
node scripts/floorbosscheck.mjs --mutate-taps    # the drain banks pointers the floor never applies — live == replay dies (#2966)
node scripts/floorbosscheck.mjs --mutate-freight # the old pack-line till cannot come back (#1921)
node scripts/floorbosscheck.mjs --mutate-bonus   # dribbles cannot claim the freight bonus (#1921)
node scripts/floorbosscheck.mjs --mutate-tiers   # far posts cannot pay the LOCAL rate (#1927)
node scripts/floorbosscheck.mjs --mutate-miles   # the truck cannot answer instantly from any distance (#1927)
node scripts/floorbosscheck.mjs --mutate-weight  # heavy crates cannot claim their rate (#1931)
node scripts/floorbosscheck.mjs --mutate-slow    # heavies cannot cost the dock their ticks (#1931)
node scripts/floorbosscheck.mjs --mutate-bands   # the inverted dest band (REGIONAL 72%) cannot return (#1931)
node scripts/floorbosscheck.mjs --mutate-tail    # loaded carts turn into their own counterweight — the tail clause dies in the router, ghost-clips return (#2760)
node scripts/floorbosscheck.mjs --mutate-tail-land # the land scan goes blind to the back diagonal — racks drop onto committed backswings (#2760)
node scripts/floorbosscheck.mjs --mutate-duel    # bot stows cannot bypass the rack-owner credit law (#2555)
node scripts/floorbosscheck.mjs --mutate-career   # the replay seam dies — career takes cannot clock in on replay, demand RED (#2958)
node scripts/floorbosscheck.mjs --mutate-whistle  # whistle-stop returns — a cleared night closes the take at the sheet, demand RED (#2958)
node scripts/floorbosscheck.mjs --mutate-lane    # long tight aisles cannot be sealed into one-way traps (#2614)
node scripts/floorbosscheck.mjs --mutate-corner   # racks cannot choke a tight elbow at its swing (#2627)
node scripts/floorbosscheck.mjs --mutate-flow     # dead-end spurs cannot claim two-way arrows (#2622 item 3)
node scripts/floorbosscheck.mjs --mutate-flowheat # the second route on a cell cannot stop counting — live heat dies (#2680)
node scripts/floorbosscheck.mjs --mutate-duck   # carts stop yielding into bays — the avoidable freeze comes back (#2692)
node scripts/floorbosscheck.mjs --mutate-manners # the first duck never names itself — courtesy stays decoration (#2700)
node scripts/floorbosscheck.mjs --mutate-attract # the shop window goes cold — the demo seed stops ducking on screen (#2700)
node scripts/floorbosscheck.mjs --mutate-stamp # the tick-stamp dies — a steered take goes unlabeled and model hands launder as human (#2987)
node scripts/floorbosscheck.mjs --mutate-peek # the press-time stamp returns — a glance that never drove poisons the take (#2987)
node scripts/floorbosscheck.mjs --mutate-ring # the drain rings silent — a fast-tapped refusal obeys the board but never names itself (#2992)
npm run floorbossplay           # headless Chrome, real keys/taps: start→play→end→restart, pixels track the sim; servo carry ghost + loaded-diamond pulse gates; truck waits budgeted in WORLD ticks (#1877); real-tap pad call/send + drawn-truck-is-sim-truck gates (#1911); escrow-books-at-pack + freight-paid-at-drive-off gates (#1921); violet far-post tag pixels + road-commit + tap-on-road-silence gates (#1927 — verb gates run with auto-dispatch off and settle dock+truck+road together); steel heavy-tag pixel [154,215,255] + padWeight simState eye (#1931); DUEL live drive: D enters the duel, cyan model cursor moves on its own, twin till updates, verdict banner lands (#2555); yield holds on live traffic — the dashed cyan courtesy ring sampled atomically with the yields eye (#2692)
npm run floorbossrailcheck      # the phone rail (#11812): live + 12 px + content + honest empty state + pointer-free + canvas tap still lands under the rail on a phone-class viewport; desktop hides it; mutant-proven
CONTRACT_ONLY=floor-boss npm run contractcheck
node scripts/floorboss-smoke.mjs [seed]   # quick one-shift print
```

## Honest gaps

Scout round 1 (#11812, slot e, 2026-12-27) — played as a player: desktop
1280×720 real keys + mouse, TWO full shifts (one fired at 3 expirations, one
won 1819 with rack buy, hire, order pin, five truck calls and a DOWN triage,
then clocked into shift 2), phone 390×844 trusted CDP touch (tap-to-start,
pad box audit while live, tap build / truck call / dpad hold, full shift won
1274) and one landscape glance. Zero page errors on every leg. The Node side
measured eight full autopilot shifts for breakdown and jam frequency.

- **The wear strip lied about wear (scout r1, measured).** **CLOSED by #11819:**
  `bot.wear` is a COUNT against `wearMax` (~260-440 cells), but
  `paintFooter` read it as a percentage — the bands flipped amber/red at ~45/75
  counts (~15-25% wear) and the 60 px bar overran its slot past ~100 counts
  (~30%), so by mid-shift the strip stood full-red on bots nowhere near
  stopping. The one meter the shift law ("watch the wear bars — a worn-out bot
  stops until clicked") asks a manager to read was noise. The bar now
  normalizes once (`wp = wear / wearMax`) and the bands mean the documented
  75/45 percent; proof at 80%/40% wear: red at 80% of the slot, blue at 40%.
  `floorbosscheck` pins the normalization (mutant: the raw read dies the pin).
- **On a portrait phone the whole canvas HUD is sub-4 px type (scout r1).**
  **CLOSED by #11819:** the stage is width-bound — 800 game px into a 390 CSS
  px viewport is 0.49×, so every canvas string rendered at ~4-6 CSS px:
  throughput/quota/clock, the chip prices (RACK $60 / BOT $150), the order
  cards (what an order wants and how cold it is), the wear strip, and the shift
  sheet a player just earned. Landscape (844×390) and desktop read fine; the
  gap was portrait, the default phone hold, and it sat in the core loop — an
  order's contents and deadline are what pinning and triage run on. The fix is
  a **phone rail**: a DOM mirror of the canvas HUD — till + quota bar + strike
  lamps + clock + shift + escrow + rush lamp, order cards with their glyphs and
  deadline bars, the wear strip, and the over-sheet lines — at 12 px type in
  the letterbox void above the canvas, live whenever the canvas is under 520
  CSS px wide (desktop and landscape keep the canvas alone). Mirror only:
  `pointer-events: none`, no sim writes, no banked rows, `taps.js` law
  untouched. Proof: `floorbossrailcheck` 7/7 — live on phone-class, 12 px type,
  content legs, honest empty state, pointer-free, a canvas tap under the rail
  still moves the cursor, desktop hidden; the mutant (activation off) dies
  three of its gates.
- **The portrait board itself was a 0.49x strip (#11821 item 2, measured).**
  **CLOSED by #11821:** the rail mirrored the NUMBERS; the FLOOR still read at
  ~12.7 CSS px a tile on a phone — bots a dot, racks a ghost. The fix is a
  **portrait board camera**: on a phone-class viewport (<520 CSS px of canvas)
  the board window keeps its canvas-space frame (hazard stripes, HUD band, order
  rail, footer never move) and inside it the world draws at 1.5x, centred on the
  cursor and clamped to the board — a tile reads ~19.5 CSS px and the first-night
  lesson plate rides the window (undo the camera for its block only) instead of
  clipping away mid-board. Renderer-only: no sim write, no hash, no banked row.
  The tap law holds: a board tap inverse-maps through the SAME camera before it
  applies or banks, so the banked 0..1 pointer stays world canvas space and
  dataset replay lands on the cell the thumb hit (taps.js law, #1712/#2966); a
  thumb tap teleports the cursor, which is also the pan control. Desktop and
  landscape: camera off, every paint byte-identical. Proof: `floorbossrailcheck`
  — camera live at 1.5x on a phone viewport, a board tap lands on the cell the
  inverse-map names, the banked pointer stays world canvas space, camera off on
  desktop; `floorbossplay` pins camera-off at a desktop viewport.
- **The chip prices were canvas-only on a phone (#11821 item 3).**
  **CLOSED by #11821:** the rail mirrored the HUD but not the price band, so
  what a build costs meant squinting at sub-5 px chips. The rail now carries a
  read-only price row — AUTO / RACK $60 / BOT $150, the chip strings with the
  chips' own active law (amber when armed, the chip's colour when not). The chips
  themselves stay canvas taps at their taps.js rects; the rail stays
  `pointer-events: none`. Proof: `floorbossrailcheck` — the row mirrors the chip
  strings, arms amber from a real canvas chip tap, BOT keeps its own colour.
- **A negative till reads as "0-24" (scout r1).** **CLOSED by #11819:**
  `String(gs.score).padStart(4, '0')` zero-fills the sign, so once spending
  outran earnings (observed at −24 on the fired sheet's own HUD) the
  THROUGHPUT number rendered `0−24`. Sign first, magnitude padded; positive
  reads are byte-identical to before.
- ~~Jams are taught but almost never shown (scout r1, recorded not built)~~
  **CLOSED by #11821 item 1 — the bay gets a queue line.** The escalation law
  is untouched (documented rule is the spec, #7294); the *geometry* changed. A
  toArm cart frozen past `YIELD_WAIT` with the bay shut past the servo's own
  patience (`ARM_PATIENCE`) now holds the nearest door-adjacent approach cell
  ((15,2)/(16,3)/(17,2)/(18,1)) instead of freezing mid-floor, so deep
  congestion pairs up at the doors where the jam law's distance-2 predicate can
  see it — visible, clickable, triage-able. Doubly gated so the line is never
  decoration: a short block stays the duck law's (#2692), and in normal flow
  the doors cycle and no cart ever leaves its floor. Measured: rung 1 replays
  byte-identical (#1917 zero-footprint holds); rung-5 autopilot wins hold 4/5
  with four of five seed scores byte-identical to baseline (the ungated variant
  walked carts off doors about to open and cost wins 4/5 → 2/5 — rejected by
  measurement). Autopilot sweeps still measure zero jams: the autopilot's own
  routing keeps the floor flowing, which is the honest state of the law — it is
  a safety valve for player-created crushes (4 bots, manual routing, late
  rungs), and the line is what makes those crushes form at the doors instead of
  spreading across the floor. Related, reported then shipped as #11893:
  `yieldCd` was set at the end of a yield hold but never decremented — after
  its first duck a cart could never duck again for the night. The countdown
  now ticks: `stepRobot` decrements it every sim tick, and `floorbosscheck`
  pins the cadence — a cooldown-watch sweep over the duck seeds, rig pins on
  the shoulder gate and the real loop (mutant: `--mutate-yieldcd`, the stuck
  cooldown dies the pins).

- ~~The stow arm is decorative physics~~ **CLOSED by #1872**: the servo arm
  rotates and self-stows in-reach racks when no bot is detailed to the bay
  (see Engine notes); full arm-on-bay *pick* from the belt is still the
  scripted handoff, but the transfer is now real gantry work with a swing cost.
- ~~No trucks/visual departures; shipping is a dock pulse + payout~~ **CLOSED
  by #1911**: the truck is sim-truth — ships stage parcels on the pad, the pad
  caps the pack line, taps call and send the trailer, and it leaves carrying
  exactly what it loaded (see Engine notes). ~~Payout timing is still at pack.~~
- ~~Truck economy is thin: shipping still pays at pack, the haul costs nothing
  and arrives free~~ **CLOSED by #1921**: the freight line — pack escrows the
  payout onto the parcel, money lands when the trailer hauls the last box, full
  trailers (3+ boxes) earn 6/box, and manager tap-calls pay an express fee (see
  Engine notes).
- ~~Freight tiers are unexplored: distance or load-weight classes beyond the
  box-count bonus could price the haul further~~ **CLOSED by #1927**: distance
  classes price the haul (LOCAL/REGIONAL/LONG HAUL at 58/28/14 on a
  side-stream rng, freight 6x[1,2,3] per box aboard, road-wait
  [0,750,1650] blocks call law and tap — see Engine notes). The
  stranded-escrow half of the old gap stays accepted law (#1921: money
  follows freight, refunds would be counterfeit).
- ~~Load-weight classes remain unexplored: #1927 priced distance only; heavy
  parcels (slower to load, higher rate per box) are the sibling idea left on
  the shelf~~ **CLOSED by #1931**: weight classes price the haul beside
  distance (LIGHT/STANDARD/HEAVY at 52/30/18 on a third side-stream rng, full
  trailers pay 6x[1,2,3]dest x[1,2,3]weight per box, heavies load at 2x
  TRUCK_LOAD — see Engine notes). The rate ladder stays flat on LOCAL dribbles:
  dribbles ride free, distance AND weight only pay aboard a full trailer.
- ~~Only one shift template; difficulty varies by seed, not by level ladder~~
  **CLOSED by #2346**: the career ladder — clearing a shift clocks into the next
  with an honest, pure ramp (see "Shift ladder" below).
- ~~Two-player manager seats (model vs human, one slot each) are the #1144
  follow-up: the episode format already pins `sources`~~ **CLOSED by #2555**:
  DUEL seats — the model manager (autopilot) drives its own slot beside the
  human; credit follows work (rack-owner stows, shipper escrow, per-box freight
  bonus), the whistle names MANAGER OF THE NIGHT, and episodes record
  `players: 2, sources: ['human','model']` (see "Duel seats" above). Hot-seat
  two-*human* managers (a second keyboard channel) stay a future idea — the gap
  as written asked for model vs human, and that is what shipped.
- **DISCLAIMER** — Point-plus-diagonal body model — DECIDED state (#2787 audit
  closed the question 2026-11-19; #2488 doctrine: a documented judgement is not
  work). Carts are points that sweep a nose knee (#2711) and a tail
  counterweight diagonal (#2760) through loaded pivots; overhang beyond those
  diagonals and forklift-lane widths stay unmodelled. Every fix design was
  measured, not assumed, and the audits refused them all: radius-2 placement
  (curated blueprints are already non-compliant — netdiff −2,230 over 500
  boards; that half needs floor re-authoring), straight-line tip-space (49/10
  careers; collides with the jam-distance doctrine), turn-hold at the pivot
  (seed 107 ran 97 holds, jam-escalation over-called ×56), and plan-time
  body-reservation (`qa/floorboss-plan-reserve` @ `ccfec75`: zero cadence cost
  but −1.6% net on the violation tally, +21 on seed 55 — the residual is
  post-plan drift, prediction error on stalling rivals, which no plan-time view
  can see). Turn rights (#2783's swing-aware duck) remain the shipped
  courtesy. Salvage kept: `rivalTimeline`/`planRight`/`sweepTimeline` +
  `scripts/lib/rights-baseline.mjs`. For the record, what IS law on this
  floor: stranding (#2546), no-passing lane (#2614), corner stack (#2627),
  two-way flow marks (#2622), knee (#2711) and tail (#2760) sweeps,
  turn-count routing + repath-on-land (#2724), swing-aware courtesy (#2783),
  with the traffic read (#2680) and seat-stamped refusals (#2622) carrying it
  to the screen — the point-plus-diagonal body is the deliberate edge of that
  grammar, and nothing beyond it is scheduled.

Recording honest gaps (#1712):
- **CLOSED by #2974** — sheet truth (#2964 items 1,3; seams followed via
  #2977/#2981): the cleared sheet beats CLEAR — quota struck
  through, `EARNED n ✓` beside it, and the ladder rungs (banked steady, the rung
  just cleared lit, the next cyan) on an opaque plate, so win reads differently
  from loss at phone scale — not just colour + fanfare. And while a consented
  career take (#2958) holds the sheet, a `REC · TAKE OPEN` chip discloses that
  the take is still banking: gated on `isRecording()` (the bank's own truth,
  #2058) — never mid-play, never on a declined floor. Proof: floorbosscheck +6
  source pins; floorbossplay pixel gates — beat pixels on the cleared sheet,
  none on the lost one, zero hot-red chip pixels declined (the rig's own state).
- ~~The take ends at the whistle — clocking into the NEXT shift from the over
  screen plays on but is not recorded as part of that take.~~ **CLOSED by
  #2958**: career takes — a cleared night keeps a consented take open; clocking
  into the next shift banks on as ONE take (same seed, same rng stream, the
  shift bits ride `stateHash` across the seam, #2346 law). The bank is
  contiguous because the over screen pauses wall-time, never ticks: rows run
  straight through the clock-in, and the adapter (`plaicraft-dataset
  floorBossRows`) replays the seam — rows past a win mean the player clocked in
  (the over-screen key/tap itself banks nothing), so `nextShift` advances the
  replay and every checkpoint past the seam must still match. The take ends at
  the REAL end: a lost night closes at the sheet (`finish`), a cleared night
  closes when it is walked back to attract (`closeTake` — key exit, tap exit,
  contract reset, unmount). Harness: synth career take (seed 4242, two nights,
  one 18k-tick stream) verifies clean, invented post-whistle rows refuse,
  mutants `career` (seam gone) and `whistle` (whistle-stop returns) die by
  name. Known frozen-hashes gap (documented, not new): rows invented behind a
  LOST take hash nothing and stay invisible — the recorder never banks past an
  end, so a take ending in defeat remains the one shape where appended rows go
  uncaught; a win-ending take catches them.
- ~~Two taps landing inside one frame bank on consecutive ticks; a replay of
  such a take refuses on the hash rather than shipping unverified rows —
  a human thumb cannot click faster than the tick, a scripted rig can.~~
  **CLOSED by #2966**: live obeys the bank's drain. A solo tap still lands
  at click time (between-steps apply == replay-before-step at every hashed
  checkpoint), but a tap that finds the bank busy only queues — its mutation
  belongs to the row it banks on, and the drain applies it there. Two thumbs
  in one frame now drain over consecutive ticks and the take verifies; queue
  latency is at most one tick. Harvested off the same path: `clickOrder`
  referenced its own initializer (`o` inside the predicate for `o`) — every
  contract-card tap was a silent `ReferenceError` (dead tap, no prio, no
  event); the predicate now asks its candidate, and a real finger on a card
  lights the priority bit. Harness: seed 7 drives the OLD shape (both taps
  before step 300) straight into `floorBossRows` and it refuses exactly at
  checkpoint 300; the NEW shape replays clean; source pins hold the drain
  law; mutant `--mutate-taps` dies by name. **#2992 follow-through**: the
  drain applied its tap but never rang it — `step()` wipes `gs.ev` at entry,
  so a banked refusal's events died unheard and 24 floorbossplay legs went
  red (lesson banners, seat stamps and refusal names missing; rigs read their
  own late taps as lost). The drain now rings the fresh events at the row
  tick (`gs.ev.slice(from)`, mutant `--mutate-ring`), and the harness waits
  `pending() === 0` — the bank DRAINED, verdict in — instead of a fixed
  90 ms sleep that was click-time-apply-era calibration racing the drain
  on software-rendered frames.
- ~~The WATCH stamp is conservative: one glance at the brain labels the whole
  take `model`, so a mostly-human shift with a single Y press stays out of
  train. Better an honest loss than laundered autopilot hands (#2058 law).~~
  **CLOSED by #2987**: the stamp got *tick-true* — the take is named `model`
  when the autopilot pad drove at least one live sim tick (seat the brain and
  hand back before a tick runs and the take stays yours); conservatism is
  untouched, every steered tick still poisons the career take across clock-ins
  (#2958 seam) and only a fresh floor clears. And the sheet now says so: a
  steered AND banked take gets an amber `BRAIN STEERED — TAKE OUT OF TRAIN`
  plate under the beat (opaque-plate law, static verdict, amber family — the
  chip's hot-red discipline stands); a declined floor has no take to confess
  and stays silent (#2964/#2058 bank truth). Proof: floorbosscheck source pins
  (tick-stamp, no press-stamp, sources() by tick truth, wink gate = bank
  truth, advanceShift keeps the stamp) + mutants `stamp` and `peek` dying by
  name; floorbossplay real-Y laws (a live tick stamps the take, the stamp
  survives hand-back and the clock-in, the declined sheet winks nothing).
- ~~**A solo tap re-rings the last tick's backlog.** The solo path
  (`onCanvasClick`) hands `handleEvents` the whole `gs.ev`, not just its fresh
  events — and the tail of the last completed tick left its already-rung events
  there (only `step()` clears, at entry). A click between frames can therefore
  echo the previous tick's sounds, and duplicate one fx ledger line if that tick
  produced one. Pre-existing since #1712; the drain path got the precise shape
  in #2992 (`slice(from)` after snapshotting `gs.ev.length`) — the same
  pattern completes the law here. No player complaint and no leg asserts on
  the echo, which is precisely why it stays listed instead of silently fixed.~~
  **CLOSED by #2997**: `onCanvasClick` snapshots `gs.ev.length` before applying
  its tap and rings only `slice(from)` — each event rings exactly once whichever
  path rang it. Proof: a DEV ring ledger (a WeakSet over rung event objects
  counts re-rings as `echoes`; `backlogClicks` counts solo applies that landed
  on a non-empty backlog, so the echo condition is OBSERVED, not assumed) with
  a floorbossplay real-click leg (hot floor, taps between ticks: backlogClicks
  ≥ 3 while echoes stays 0 — mutant `--mutate-echo`, the solo ring widened back
  to the whole queue, names the echo red); plus two anchored source pins in
  floorbosscheck (drain and solo each pinned on its own applyTap adjacency, so
  neither twin can mask the other going silently soft).
