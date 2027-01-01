# WWI DOGFIGHT (`/dogfight`)

A fixed-wing scout over the line. The issue's muscles: **a flight model and
instruments on the three.js stack** — altitude is ammunition, speed is the
coin, and the sky keeps books.

## Look — dawn patrol (look page, ART.md rule 1)

- **Remember:** a scout biplane climbing through golden dawn haze over
  patchwork farmland, amber sun low off the left wing, cloud decks with mauve
  undersides.
- **Technique:** full 3D on three.js at screen resolution; every texture
  code-generated, no assets.
- **Palette and light:** dawn, ~23° sun. Amber key `#ffb46a` from the left
  horizon, gold horizon fog `#f5c88f` melting the fields into the sky, deep
  blue zenith `#24406e`; cool blue ambient so shadows stay blue. Fields are
  olive-green but read gold-warm under the low light.
- **The one thing with real care:** the paired Vickers tracers — streams that
  arc with the sight picture and bloom at the muzzles.
- **Must not look like:** SKYWARD (saturated noon island) or SKYHOOK SALVAGE
  (night storm). DOGFIGHT is warm hazy dawn over farmland — neither noon nor
  night.
- **Ours:** the roundels, the patchwork and the dawn are our own.

## The split (the house rule)

- `sim.js` — the whole world as `step(state, input)` at 30 Hz. Zero
  `Math.random`, zero `Date.now`. Plain Node imports it unchanged
  (`npm run dogfightcheck`).
- `levels.js` — two carved patrols as spawn contracts: every bandit starts
  ABOVE the scout, so the opening zoom climb is not flavour, it is the first
  transaction of the energy budget the sim keeps.
- `index.jsx` — cockpit only: chase cam mounted to the SIM's own attitude,
  instrument DOM written straight from sim state, attract demo = the
  autopilot's proven witness fed back through the real `step()`.

## The energy ledger

`v' = thrust·throttle − (d0 + dK·v²) − g·sin γ` — and velocity is forward ×
v, so **pitching up spends airspeed**. The harness pins this three ways:
trim converges to the closed terminal form √((T−d0)/dK) ≈ 79.6 m/s (155 kt,
a real scout), a pull from 90 m/s must buy metres AND pay for them, and a
glide's total energy `h + v²/2g` may never rise, not for one tick.

Below `stall` (33 m/s) the wing stops flying: elevator authority fades with
speed, the nose drops by itself, the ASI needle lies in the stall arc and the
STALL light blinks. The deck is the only enemy that never misses.

## The guns

Synchronized Vickers, belts of 200/240, ~7.5 rounds/s. Tracers leave at
400 m/s + a share of the airframe and **drop under gravity** — a 250 m shot
falls 1.7 m, a 420 m shot nearly 5. Bandits lead you because the autopilot
leads them: two lead passes on the bullet's own flight time, then the
trigger only moves when `predictHit` — a forward-simulation of the exact
bullet integrator against the foe's future position — prints a receipt.
The ledger `belt + flying + hit + missed == total` is asserted per plane,
per tick, in both harnesses. (This ledger was written because a bandit spec
without a belt field fed the guns `undefined` — `NaN > 0` is false, so the
patrol looked *peaceful*, not broken. A fake-dangerous sky is exactly as bad
as a frozen one.)

### Burst discipline (#2310 — spray costs hits, belts and receipts)

An air-cooled Vickers held closed-belt reddens and starts to walk. Each round
adds `heatShot` (~13 rounds to redline, ~1.7 s of trigger); every silent tick
sheds `heatCool` (~5.5 s back to cold). Below `heatSoft` (0.25) the barrel is
cold and shoots dead straight; past it each round leaves on a deterministic
cone of `heatSpread × (heat − soft)` radians (~±0.045 rad ≈ 7 m across at
250 m, wider than the biplane) — and the cone **walks** by the golden angle
per round, so a long burst scatters instead of drifting to one side. The
determinism law holds: the deviation is `f(own fired counter, heat)`, never
`Math.random`, so replays stay bit-identical.

The honest part: `predictHit` folds in the **same** deviation with the **same**
azimuth as `flyGun` spawns it, so the autopilot's receipt is exactly the round
the sky will honour. A cold scout earns 250 m receipts; a red-hot one stops
being approved them — spray buys misses, discipline buys hits. This is why the
receipt-gated pilot never reddens: `drivePatrol` peaks `heat` at **0.077**
(one round's worth — its bursts are ≤ 2 rounds, so it stays inside the soft
band), and `dogfightcheck` pins that (`maxHeat ≤ 0.5`) so heat can never become
decorative for the pilot either. The cockpit shows a `GUNS` tape (yellow→orange
→red), an overheat call, and the world answers back: the breech glows, past
redline the shroud throws cooling wisps, and the ◎ sight blooms with the
barrel — the discipline rule is legible mid-merge without reading a gauge.

### The jam (#2313 — the honest epilogue of the heat rule)

Six rounds fired while the barrel sits at ≥ 0.9 (`jamHeat`) overheat the
synchronization gear and it **seizes for 5 s** (`jamTicks`, deterministic): the
trigger goes dead — no round, no belt draw, ledger intact — until a `jamclear`
frees it. A held trigger jams at round ~22 (~2.8 s of spray); `predictHit`
issues **no receipts to a seized gear**, so even the autopilot cannot promise a
bullet that cannot exist. `dogfightcheck` pins the whole arc: the seizure fires,
the held trigger draws nothing while seized, it clears on schedule and the gun
fires again, the ledger balances through it, receipts stay away while jammed,
and the pilot — whose bursts never touch redline — never jams at all. A
`soft-hands` mutant (`jamOn:false`) dies on the audit.

## Bandits with doctrine

P-D pursuit (pitch and bank both INTEGRATE their command; a pure-P aim
limit-cycles across the gun gate forever and the merge is gun-free theatre).
Circus doctrine: the closest bandit is the lead and guns at 300 m; wingmen
self-defend at 140. Three simultaneous guns is an execution, and no honest
autopilot wins — or loses — an execution. The autopilot dodges bullets it
can SEE (they are state): a hard break across the tracers' line, the other
way from where the deflection already aims.

### The second fight (#13186 — the lead re-attacks a silent hold)

A pilot who never fired has missed the merge — and no physical state tells
that apart from a fight in progress (the lead flies 74 m/s terminal in both).
So the gun IS the signal: a flight-level hold counts while `g.p.fired === 0`
and the pilot sits beyond `reattackRange` (340 m) inside the patrol box; at
`reattackHold` (5 s) the CURRENT lead commits `reattackRun` (18 s) — full
throttle, his own gun envelope kept (wingmen stay at 140 for self-defence).
The bookkeeping is flight-level (`g.met`/`g.hold` on the game object) because
the lead ROTATES — measured: the closest bandit changes 26–39 times in a
silent standoff — and a missed merge belongs to the patrol, not to whichever
plane is closest this tick. A `running` guard stops parallel runs; the commit
resets `g.met`, so the next run needs a second contact. The `reattack` event
is events-only: `met`/`hold`/`attack` never enter `stateHash`, so replays and
receipts are untouched. Because the trigger reads the gun, every witness that
FIRES (the audit autopilot, all slack variants) is structurally silent, and
the audit's observable state is bit-identical to pre-fix.

Scope is commit + press, not conversion: the run penetrates deep (measured
from the ~420–450 m hold to 161 m on DAWN, 20 m on CIRCUS — where the runner
itself fires 4 rounds) and a pilot who REACTS to it recreates the merge.
Conversion against a non-reacting orbiting witness is not guaranteed: the turn
law ω = turn·g·tanφ/v gives the BREAKING defender the tighter circle, and both
the pipper's receipt solve and energy-management cornering were measured and
refused (gate-pass 0 either way). A straight-and-level escape leaves the box
and is answered by the fence/fuel law, not this — the trigger stays silent on
an escape, correctly.

### The tail light (#11401 — the blind side gets a light)

Round 2 of the scout played the merge and found the one readability hole left:
a bandit astern is **invisible**. TGT gives a distance, the ◎ ring only tracks a
target inside the frustum, and the first cue of a six-o'clock bandit was the
*reactive* hit toast — after the wound. The autopilot has always known better:
`pilotInput`'s `threatBehind` is a live bandit within 220 m behind the nose
(dot < −0.3), and it flies full throttle and breaks on it.

`tailThreat(gs)` lifts that geometry verbatim into one pure exported read —
`CFG.tailRange` / `CFG.tailDot`, nearest live foe wins, writes nothing — and the
pilot's inline test became a call to it, so the light and the autopilot can
never disagree about the sky (one law, two readers; the slack pins die if the
law breaks). The cockpit reads the same read at the 80 ms sync: a red
**TAIL <d>m** chip under SKY LEFT, blinking at the STALL cadence while a threat
lives, and on the rising edge a one-shot call — `BANDIT ON YOUR TAIL — BREAK`
plus a low urgent double beep — once per entry, reset per sortie. `step()` is
untouched: a tell, never a rule.

## Harnesses

- `npm run dogfightcheck` — Node, ~0.5 s. Construction, trim/stall/zoom/
  glide ledgers, bullet-integrator parity against an independent
  integration, per-tick round ledger, the heat model (cold shots straight,
  spray reddens, cone == sideways velocity, cone walks, silence cools,
  receipts dry up hot), the **jam** (held trigger seizes, seized draws
  nothing, clears on schedule, ledger intact, pilot never jams, no receipts
  to a seized gear), the real pilot winning both patrols **by the gun
  alone** with a barrel that stays cold, determinism three ways, **slack**
  (−20 rounds AND −40 m must still win), the **second fight** (#13186 — a
  non-firing evader must get a witnessed, timed, penetrating re-attack from
  the lead; the audit and every slack witness pin the trigger's structural
  silence), the **tail read** (ahead reads null,
  astern reads the foe at his distance, both bounds at 219/221 m, the dot
  boundary on a beam bandit, a downed bandit and a dead pilot read nothing,
  and the read is pure — the hash does not move under it), and `--mutate` for
  ten mutants that must die.
- `npm run dogfightplay` — Chrome, real key events only. Instruments
  (ASI/altimeter/belt DOM) read the probe to the unit; the painted dials
  (#2316) must carry ink and their needles (`dataset.needle`, canvas deg)
  must match the sim's knots/metres through the same scale the painters use;
  a projected bandit
  is confirmed in painted pixels; a real pull drains m/s into metres; a
  3 s spray reddens the GUNS tape and a 6 s wait cools it back to zero;
  the live stream replays hash-identical in the tab; death → R is clean;
  the TAIL light's arc is pinned dark → lit-with-distance → dark on a
  kit-parked bandit (#11401), with the break call on the toast.
  `DOG_LITE=1 --throttle 16` reproduces the CI runner (lite pipeline,
  640x426, 16x slow CPU).

## Honest gaps

- **CLOSED (#13152 gap 1, forge M5 Studio 1, 2027-01-01): the deck never
  answered the kill fall.** Jon's QA pass: the sim announced the kill fall
  (the `wreck` event at deadT 20) and the renderer dropped it — a bandit
  shot out of the sky simply stopped existing over the patchwork: no trail,
  no fire, no ground answer, the field forgetting every crash it ever took.
  The fix gives the fall its own story in both halves. Sim: one `impact`
  event per fall, fired in `flyPlane`'s dead branch the tick a dead airframe
  crosses `CFG.deck` — events-only, so `stateHash` never sees it and replays
  and receipts are untouched; a wing that crashed ALIVE at the deck starts
  its dead branch below the deck line and never double-announces. Renderer:
  on `wreck` the airframe becomes a burning wreck — one heavy dark puff per
  SIM tick, latched off `gs.tick` (a 60 fps frame that ran no tick must not
  double-spawn at a frozen position), with an additive fire glow riding the
  airframe down; on `impact` the ground answers at the fall's own
  coordinates: a dirt plume, a flattened warm ground flash (an ellipse on
  the patchwork, never the kill boom's airburst sphere), a distance-gated
  thud (a crash 600 m out is a whisper), and a lingering smoke column —
  source ON the ground, the rise carrying the smoke to ~25 m, leaning with a
  steady wind drift — that outlives the boom three times over, so a pilot
  250 m out can point at where the wreck landed. Fixed in the same handler:
  the `down` boom looked the foe up by `e.victim` (a faction STRING), so the
  find never matched and every kill boom sat on foes[0]; it reads `e.who`
  now. The WRECK section of `dogfightcheck` pins the rule — event order, the
  crossing tick, the frozen landing spot, two-run determinism with hash
  equality, ledger and finite state intact, faction-1 only, and the
  no-double-report deck-crash law: 128 pins, was 115, proven red (5 FAIL)
  when the rule was cut. Staged with the `wreck()` / `place()` cheats in the
  `tail()` family (DEV-only); captured at 1280×720 and 390×844. One honest
  edge: a win/'time' end freezes the sim mid-fall, so the last bandit's
  impact never fires — the after-sortie beat below (#13172) gives the
  visible part of that fall its full read before the card; the freeze
  itself stays #13152's law.

- **CLOSED (#13172 lane a forge, 2027-01-01): the world only answered the
  fall, not the fight — and the card cut the last crash off.** Gap 1's
  `impact` event and the column record were the hooks. (2) The ground now
  answers gunfire: `spendBullet`'s miss event carries the round's own mark
  (`x`/`z` — events-only, `stateHash` never sees it, replays stay law), and
  the renderer answers a `'dirt'` miss with one small dirt puff at that mark,
  capped on its own count (`DIRT_MAX` 10, tagged so it can never crowd the
  crash columns out of the shared puff pool). Both sides' guns: a bandit's
  short burst scars the patchwork too. `'flight'` misses stay silent —
  nothing below to answer. (3) Rounds no longer pass silently: a round that
  enters the near-miss band (outside `CFG.hitR` 6.5 m, inside 26 m) cracks
  past the canopy — renderer-side on purpose, the sim's event grammar
  untouched — one voice per round (WeakSet latch), at most one every 180 ms
  of render time, volume falling off with distance: a round at the hit
  radius screams, one at 26 m is a whisper. (4) The after-sortie beat: the
  end no longer slams the numbers panel over the sky the instant the last
  round lands. The card is held for 2600 ms — the last crash's column rises,
  the flash settles, the ground finishes answering — then opens, and the
  tap guard arms WITH the card, so keys held through the crash cannot bounce
  a card the pilot has not seen. Frozen tracers in flight at the end stop
  being drawn for the beat (a hang reads as a freeze-frame bug); the
  columns, fires and puffs keep living on render time. `dogfightplay`
  proves the beat itself: mid-window the probe reads `screen 'play'` with
  `end` set, past it `'over'` with the reason. The freeze-edge above stays
  honest: a win/'time' end still freezes the sim mid-fall, so an airframe
  frozen ABOVE the deck never announces its impact — the beat gives the
  visible part of the last fall its full read; the freeze itself is
  #13152's law.

- **CLOSED (#13106 scout b 2027-01-01): the gunsight had no lead cue — a
  human flying straight at a crossing bandit could not hit anything.**
  Player-measured on desktop and phone: ~0.6 s of bullet flight at 200 m
  puts a 60 m/s crossing target ~70 m sideways of where the pip sits, and
  the reticle (`◎`) tracked the target's CURRENT position — so the pip
  showed the past, and every shot at it missed. The fix is a hollow diamond
  pip beside the reticle that draws `sim.leadPoint` — the receipt-honest
  intercept: the target's velocity walked over the round's OWN speed
  (muzzle + the shooter's 0.4v share — the same add `predictHit`
  simulates and the spawned bullet carries), iterated twice, gravity drop
  included. A LEAD pin in `dogfightcheck` grades it on synthetic crossing
  geometry: pip ≥10 m ahead of the target, ≥1 m of drop climb, and nose on
  the pip must make `predictHit` agree — a pip the receipt refuses is
  worse than no pip. The autopilot's POLICY aim deliberately keeps its
  older over-leading solve (the patrols' winnable-by-human balance is tuned
  around it; see the open gap below for the measurements).

- **CLOSED (#13134 lane a 2027-01-01): the patrol box was a void — fly out
  of it and nothing answers.** Player-measured: 12 km off the patrol box in
  under a minute of full throttle, with the HUD silent, the bandits still
  home and the mission simply timing out at the fuel mark — no turn-back
  cue, no distance tell, no fade. The fence bends the autopilot at 0.82 r;
  a human gets no courtesy. The fix hands the cockpit the fence's own
  geometry: `sim.boxState` — a pure read of home distance, fence radius,
  crossed flag, and the centre's relative bearing in the pilot's frame —
  over the bandits' `BOX_FENCE` line, and the fence's hardcoded 0.82 now
  reads the same constant, so the tell and the autopilot can never disagree
  about home. While the line is crossed a steady amber HOME chip (bank-way
  arrow + distance: ◀ ▶ sides, ▲ nose-on, ▼ behind) stays lit and a one-shot
  "LEAVING THE PATROL BOX — TURN BACK" call with a falling sweep fires at
  the crossing; re-entry fades the chip and re-arms the call, the
  `tailCalled` shape of #11401. The chip sits top of the right stack: on a
  390 px phone the wrapped toast owns the band the stack's depth reaches.
  A BOX pin in `dogfightcheck` grades the read on synthetic geometry —
  centre never "out", 1 m inside reads inside, 1 m past reads out at the
  pilot's own distance, the fence radius IS the autopilot's line, nose-on-
  centre reads dead ahead — and a `place` cheat in the `tail()` family pins
  the chip's arc on demand instead of waiting on fuel.

- **CLOSED (#13186, forge lane a 2027-01-01): the trailing phase was silent —
  a competent pilot who missed the merge got no second fight.** Player-
  measured: straight-and-level into the DAWN PATROL, the bandits fire one
  round in a 170 s mission and then hold 200–500 m off; the mission ends on
  fuel, not on a fight. A two-knob sweep (fire-gate bearings/pitch and the
  fence, ~8 variants, audit-contract scored) proved it was not a trigger
  problem: widening the gate changes nothing (the bandits never get the <2 s
  head-on window to fire in), and every widening that lets them shoot kills
  the Circus autopilot or the slack win — the standoff is geometry, and the
  fire gate was never widened. The fix is a behaviour: the flight-level
  `fired`-gated re-attack (engine note: "The second fight" above). While the
  pilot has fired NOTHING and holds beyond 340 m inside the box, the hold
  counts; at 5 s the current lead commits an 18 s full-throttle run at his
  own envelope and re-arms on the next contact. The gun is the signal because
  no physical state separates "missed the merge" from "in the fight" — the
  lead flies 74 m/s terminal in both. Witnessed with a non-firing evader:
  second fight at 143.6 s on DAWN (the run penetrated 418→161 m and the
  wingmen engaged with 9 rounds) and 170.7 s on CIRCUS (penetration 20 m —
  the runner itself fired 4 rounds). Honest scope: commit + press —
  conversion is the defender's job, and against a non-reacting orbiting
  witness the runner's own gun never converges (ω = turn·g·tanφ/v gives the
  breaker the tighter circle; pipper aim and throttle-cut cornering were
  measured and refused, gate-pass 0 either way). The gap's headline shape —
  straight-and-level escape — leaves the box and is answered by the
  fence/fuel law; the trigger stays silent there, correctly. Dead ends, each
  probed: consecutive-hold trigger; per-bandit `met`/`hold` (the lead
  rotates 26–39 times); pipper/`leadPoint` aim during the approach (lands
  150–200 m ahead, chase limit-cycles). `dogfightcheck`'s SECOND FIGHT
  section grades the contract — the evader witness must get a witnessed,
  timed, penetrating commit (those pins fail pre-fix) — while the audit and
  every slack witness pin the trigger's structural silence, and the audit's
  observable state is bit-identical to pre-fix.

- **CLOSED (#12948 gap 1, QA lane studio 2026-12-31 — art & fidelity pass):
  the prop wash survives at chase distance.** After #12936 killed the coin
  edge the radial wash peaked at 0.6 × 0.18 = 0.11 alpha and nothing moved
  inside it, so at chase distance the nose read prop-less: measured at the
  chase cam, the nose band sat at luminance 123.4 against an unchanged 126.9
  control strip under the airframe. The band now peaks at 0.8 × 0.26 = 0.21 —
  rim still alpha zero, so #12936's coin edge stays dead — and a swirl layer
  of three soft arc streaks (two-pass round-capped strokes: no hard angular
  edge to alias into spokes) turns with the throttle under the strobe floor
  (0.04 + throttle × 0.05 rad/frame, ~16°/frame apparent over the three
  streaks). Measured after: nose band 116.8, and consecutive frames show the
  arcs in different places. Render-only: `sim.js` untouched.
- **CLOSED (#12375, QA lane studio 2026-12-29 — art & fidelity pass): the
  tracers never arrived.** The streams were one attenuated 2.4px point per
  bullet — sub-pixel at chase distance, and additive gold on the pale dawn
  horizon washed to nothing: a 12-round burst showed zero visible tracers.
  Each bullet now drags a camera-facing solid-gold streak (a billboarded
  quad along its own velocity, 14 m at the muzzle, with an edge-on fallback
  — WebGL's fixed 1px lines died on the horizon, hence quads) and carries a
  screen-constant head bead; every shot blooms a two-frame spark where the
  stream begins. Draw-only: `sim.js` untouched.
- **CLOSED (#10051, QA studio 2026-12-22 — art & fidelity pass): the airframe
  now wears the dawn.** The fields are painted BY the dawn palette (#7994);
  the airframe was the last lit object left, and the 23° key gives a lit
  surface ~26% N·L — at chase distance the scout read as a black blob. The
  wing/fuselage/tail/strut materials now carry an emissive dawn floor (the
  ground's `#ffc890` multiplier, wired as `emissiveMap` on the textured
  skins): dawn brightness from every angle with the key's shading and spec
  on top, never a flat fill. Roundels, stagger, struts and wires read at play
  distance. Measured at the chase cam, before → after: fuselage (28,4,4) →
  (170,117,83); lower wing (43,33,16) → (189,110,75).
- (CLOSED by #2310: burst discipline — sustained fire reddens the Vickers,
  golden-angle cone widened the tracers, `predictHit` receipts dry up on a
  hot barrel; `maxHeat ≤ 0.5` now proves the pilot was never scorched either.
  Shipped history, kept in place per house style.) The attract autopilot
  fires ~5 rounds a patrol because the receipt gate is honest; a human
  sprays. `missed ≤ 3` is a harness promise about the PILOT, not the player.
- (CLOSED by #2313: the gun-jam epilogue — a redline gear held closed-belt
  seizes for 5 s, `predictHit` goes deaf to it, `soft-hands` dies. Shipped
  history, kept in place per house style.)
- **DISCLAIMER** — The Circus can be won at hp 1. Measured this pass: the autopilot clears
  patrol 1 (Circus) at **hp 1** using only 6 rounds (`slack` still wins at
  belt −40). It is meant to be close; if it becomes a coin flip for Jon, the
  honest knob is the lead's gun range (300), not the player's hull. No blind
  tune made.
- (CLOSED by #2316: ASI and altimeter are painted round period dials now —
  canvas faces (stall arc + red band on the ASI, two-hand hundreds/thousands
  on the altimeter), needles driven from gs.p in syncHud; `#dog-asi`/`#dog-alt`
  stay DOM numbers for the harness, and dogfightplay grades the needle angles
  against the sim. The GUNS/belt/throttle bars stay bars — cockpit panel look.)
  No observer/tail-gunner third party; one wing colour per side.
- **CLOSED (#11205, slot-c scout round 1, 2026-12-25 — built the same
  session): the win card offers the next sky.** Clearing DAWN PATROL used to
  say only "R flies it back" — THE CIRCUS had exactly one door, the marquee's
  cycling "PRESS 2" hint, and a cleared pilot was sent straight back into the
  same fight. The win card now names the next patrol twice: an `N` key and a
  touch button (the phone players have no keyboard); the last patrol's card
  says the sky is yours and promises nothing behind it. `dogfightplay` flies
  both patrols through synchronous `drive()` chunks and pins the card, the
  button and the N key — red-proved by hand on the unguarded build.
- **CLOSED (#11235 gap 1, QA lane gpu3090, 2026-12-25): the phone pad
  carries throttle-DOWN.** The pad declared one throttle verb (TH = KeyE)
  and Q lived on the keyboard only, so a phone pilot was locked at ≥ 0.85
  for the whole sortie — the energy-lean half of "throttle is a weapon"
  was unreachable on the platform the pad exists for. The fix is the
  house shape R-Type set: a `thirdAction={{ label: 'LO', code: 'KeyQ' }}`
  chip beside the fire zone dispatches the same `KeyboardEvent` a real Q
  key would, so the lever walks 0.85 → 0 the same way TH walks it up.
  KeyQ is free in Dogfight (only the lever reads it) and `isTakeoverKey`
  accepts it, so the chip honestly takes the yoke back from WATCH.
- ~~**At phone portrait the HUD's right column clips.**~~ Fixed (#11230
  gap 2): below 640px the columns go compact (64px dials, mission chip on
  its own row) and the right column drops below the WATCH-pill and
  watch-toast bands at every width — on desktop the FUEL label hid under the
  same pill. `dogfightplay` pins the HUD rects on both viewports.
- **~~The phone's steering half is invisible at rest.~~** Fixed (#11230
  gap 3, QA lane studio, 2026-12-26): the FLOAT stick's zone is the left
  half of the screen and painted nothing until a thumb landed — DOGFIGHT's
  bright dawn hides the pad exactly as SSX's snow (#11129) and Grind
  City's concrete (#11144) do. The game now opts the pad into the house
  `stickWell` (#894's own dark radial, cyan family ring): the well floors
  the zone at the thumb's rest anchor (left-half centre, 76% height, 128px)
  under the active ring, `pointer-events-none` so it can never eat a drag.
  The drag itself was already honest (roll −1.1 left, pitch +1.09 up, +35 m,
  wings level on release) and is untouched; `dogfightplay` pins the well's
  presence, size, left-half anchor and pass-through on the 390×844 phone.
- **~~FUEL is a number with no alarm~~ — CLOSED (#11230 bullet 4, QA studio
  2026-12-25): the tank now calls.** The clock goes amber at T-30 with a
  two-tone call ("30 SECONDS OF FUEL — HOME OR DOWN HIM") and red-blinking at
  T-10 with an urgent one ("FUEL CRITICAL — FINISH IT NOW"), each exactly
  once per sortie — the sim pushes the `fuelow` event at the real seconds
  threshold, so the call lands with time to act, not with the number already
  at zero. `dogfightcheck`'s FUEL section flies a sortie to fuel dry and
  pins both call ticks to the second (`(clock − 30)·30`, `(clock − 10)·30`):
  a ticks-vs-seconds mixup once made the "T-30" call fire with one second
  left, and only the tick pin catches that as a failure. Verified in the
  browser at 1280×720 — amber 30 and red-blinking 10, toasts as above.
- **CLOSED (#11230 gap 5, QA lane studio, 2026-12-25): the scout's airframe
  shows its wounds.** Two mechanisms, one story. The tail trails the same
  world-space dirty smoke a wounded bandit does (every third tick at two
  crosses left, every second tick and heavier at one), and two wisps ride
  the airframe and climb clear of it — a world-space trail sweeps past the
  chase camera in a fifth of a second and reads as nothing from the pilot's
  own seat, so the riding wisps carry the read: a faint pulse at two
  crosses, a clear column at one. Verified in the browser at 1280×720 with
  `__dbg.act('HIT ME')` between captures (`HP=2` / `HP=1` probed): pristine
  at four crosses, haze at two, column at one.
- **CLOSED (#11230 gap 6, QA lane studio, 2026-12-25): the sky counts
  itself.** A SKY LEFT chip sits under the FUEL chip in the HUD's right
  column: one `✈` per bandit still flying, one `·` per one downed — the
  house glyph style the hp chip already set (`✚` full, `·` spent). The arc
  of the patrol closing now reads at a glance; the win card confirms what
  the tally already told you. `syncHud` grades the DOM against `gs.foes`
  every 80 ms, so the tally cannot drift from the sim. `dogfightplay` pins
  it at three instants: spawn (`"✈✈"` vs 2/2 flying), mid-gunnery (DOM vs
  the sim's own alive count after the tracers resolve), and the cleared
  sky (no `✈` left, glyph count == foes).
- **CLOSED (#11235 sound slice, QA lane gpu3090, 2026-12-26): the ear
  hears the state the eye already sees.** Of the issue's three sound
  bullets, one was already carried — the guns' per-burst identity is the
  heat-shaped crack (#2310's own report: a disciplined Vickers stays deep,
  a red barrel cracks thin and high). This closes the rest. The engine
  note now carries the wounds: at two crosses it coughs a low noise
  rattle every fourth engine beat, at one every second beat, and the
  sawtooth sags 3/7 Hz — the same tiers as the tail wisps (#11230 gap 5),
  so ear and eye tell one story. And a bandit hit that leaves it flying
  cries: the impact blip plus a falling 640→210 Hz groan and a
  `BANDIT WOUNDED` call, before the `down` sweep claims it; the killing
  blow keeps the plain blip. The issue's "escape cries" have nothing to
  voice — the sim models no retreat (no flee state exists in `sim.js`),
  so only the wound cry shipped, honestly noted here.
- **CLOSED (#11401, slot e 2026-12-26 — scout round 2, built the same
  session): the blind side gets a light.** The six-o'clock hole the fresh
  round found: a bandit astern was invisible — TGT gave a distance, the ◎
  ring only tracked a target inside the frustum, and the first cue of a
  tail bandit was the reactive hit toast, after the wound (the scout's own
  sortie took two hits with `TGT 43m` and no ring on screen). The autopilot
  always knew the geometry (`threatBehind`); the player never saw it.
  `tailThreat(gs)` now lifts that read verbatim into one pure export
  (`CFG.tailRange` 220 / `CFG.tailDot` −0.3, nearest live foe, writes
  nothing) and the pilot's inline test calls it — one law, two readers. The
  cockpit answers at the 80 ms sync: a red TAIL <d>m chip under SKY LEFT at
  the STALL cadence, and a one-shot `BANDIT ON YOUR TAIL — BREAK` call with
  a low double beep on the rising edge, once per entry, reset per sortie.
  `step()` untouched — a tell, never a rule. `dogfightcheck` pins the read
  eight ways (both bounds, the dot boundary, dead bandit/pilot, purity) and
  `dogfightplay` pins the chip dark → lit-with-distance → dark on a
  kit-parked bandit; red-proved by hand (mutating the range law killed the
  tail pin AND the pilot's slack — the shared law is load-bearing).

## WATCH (#1637 batch 5)

Y seats `pilotInput(gs)` — the same closed-loop pilot `dogfightcheck`
re-fights both patrols with (lead on the bullet's own flight time,
`predictHit` receipts before the trigger, energy-lean throttle). Anywhere
seats: it reads only state. The throttle lever follows the flown value
(`throttle = ai.throttle`), so takeover resumes exactly where the pilot
left the engine; any stick/gun/throttle key, a canvas tap, or Y hands back.
`watchcheck`'s `dogfight` pilot grades pitch/yaw/belt changes an idle plane
cannot produce — with a 14 s advance window, because software-rendered
Chrome runs this WebGL world well under real time while the patrol stays
deterministic in SIM ticks.
