# THE ERA HOP (#7422)

Time Pilot's sky (Konami, arcade, 1982) rebuilt honest — **our own cast**:
CANARY the canvas-winged biplane of the CANOPY YEARS, TERN the jet of the
MACH YEARS, PHOENIX the swept-wing burner of the PHOENIX YEARS, the HORNET
scouts, and the CHRONO RING's two hops. One screen, no
scroll, no walls but the seam: the field is a **torus** — player, scouts and
bolts all wrap on both axes. Each era has its own flight law and weapon, and
the laws are contracts, not vibes.

**Winning is reaching era III** — the second ring — not era II. `won` is set
only in the era-2→3 transform; the score screen's era text and the heading
follow.

## Engine

- `sim.js` — the pure simulation (no DOM, no `Math.random`; mulberry32 from
  the seed). The era flight laws live in `ERAS`:
  | law | CANARY (era I) | TERN (era II) | PHOENIX (era III) |
  |---|---|---|---|
  | thrust px/tick² | 0.075 | 0.16 | 0.26 |
  | drag (kept/tick) | 0.955 | 0.985 | 0.978 |
  | top speed px/tick | 1.9 | 3.6 (cap-pinned) | 5.4 (cap-pinned) |
  | fire every (ticks) | 16 | 7 | 5 |
  | bolt speed / life | 3.2 / 90 | 4.6 / 110 | 6.4 / 130 |
  | hornet speed / dive | 0.9 / 0.085 | 1.25 / 0.12 | 1.6 / 0.16 |

  Steady state is `T·D/(1−D)`: the biplane converges to 1.592 and takes ~51
  ticks to 90% of it (the sluggishness you feel); the jet's steady state would
  be 10.5, so the cap pins it at exactly 3.6 in ~25 ticks. The phoenix's would
  be ~11.6 — the cap pins it at 5.4. And **drag drops back to 0.978, below the
  jet's 0.985 — the phoenix is the fastest craft but NOT the slickest**: its
  line decays faster off the stick (half-life ~32 vs the jet's 46), more weight
  in the turn; era III is a different feel, not era II with bigger numbers.
  Release the stick
  and the biplane's speed halves in 16 ticks (drift); the jet holds its line
  (half-life 46). The hornet speed cap (1.6× its altitude speed) binds every
  state — enter, orbit, dive.
- Scouts: **enter** from a seeded edge point → **orbit** you at ~55px (their
  dive cadence is `t > 100 + (id % 7)·14`, readable off the state) → **dive**
  (the eye burns red — the tell). A touch costs a life; the scatter pushes
  every scout back to an edge; 3 lives, then game over → marquee. Scouts also
  **expire**: `life` is derived from `hornetId` (`1200 + (id·137) % 900`
  ticks — never an rng draw, the spawn path's stream is contract-frozen), and
  expiry pushes a `scoutLeave` event and runs the same wave-clear check as a
  kill — without it, an immortal scout on the torus stalls the wave forever.
- The **CHRONO RING** opens when era-I wave one is cleared, at a seeded spot
  ≥70px from you when placement allows. Fly through: +1000, era II, the ring
  is **spent**. In era II it **reopens** once wave 4 is cleared (`ring2Spent`
  gates it): fly through again for +1000, era III and the **win** — `won` is
  set only in that transform. Waves escalate: `min(2 + wave − 1, 6)`
  scouts, faster per wave and per era (cap 1.7).
- Score: kill `100 × era`, wave clear `250`, the hop `1000`. The **chain**
  (#7476 item 5): a kill within 90 ticks of the last stacks the streak — the
  n-th link pays `50 × era` on top of the base; death breaks it. Every
  `20000` points banked is an **extra ship**, threshold stepping up each time.
  The payout reads off the kill (`+150 x2` popups) and the streak deepens the
  boom shake.
- `bot.js` — the attract autopilot; it IS the win proof (see Checks). It reads
  the dive cadence off the state and breaks away before stingers land.
- `art.js` — 320×224, RETRO bar: our own 5×5 lettering, canvas wings +
  flickering prop + fluttering scarf, delta jet with a burning throat,
  swept-wing phoenix with an ember wake, warning-striped scouts, the ring's
  out-of-phase pulse, comic booms. Each era owns a sky: canopy dusk,
  stratosphere night, and a molten dawn with rising embers (procedural — no
  cached layer; the embers ARE the parallax). The HUD keeps the
  corner-clearance law (#2899).
- `sounds.js` — synthesized recipes via `AudioController` (the biplane plods,
  the jet barks, the phoenix spits flame; the hop is a rising saw into a
  fanfare).
- `engineVoice.js` — the sustained engine bed's law (#7476 item 4): pure
  numbers, no side effects. One law per era rides the player's speed ratio —
  CANOPY YEARS a low dark prop whir, MACH YEARS a higher brighter jet roar,
  PHOENIX YEARS a burn above both — with a blade-pass wobble and a shot-duck;
  the voice itself is AudioController's dual-saw `startLoopEngine` (#3300).
  Pinned by erahopcheck.

## Verify

```bash
npm run erahopcheck                            # 120 pins, Node, no browser
CONTRACT_ONLY=era-hop npm run contractcheck    # the driving contract
npm run dev -- --port 5181                     # then drive it for real:
#   start (any key/tap) → 8-way flight → wrap the seam → fire → kill a scout →
#   wave clear → ring → hop to era II → (wave 4 → ring → era III) → die →
#   restart, zero page errors; phone 390×844: stick + FIRE through the pad path.
```

**Checks** — `erahopcheck.mjs` proves: boot; determinism (seed + pads ⇒
identical hashes at every checkpoint, and a different seed diverges); the
toroidal wrap on both axes for player, scout AND bolt (including a scout
diving across the seam onto a player on the far side — toroidal collision);
both flight laws behaviorally (steady state, time-to-speed, decay half-life,
cadence counts 6-vs-14, bolt expiry) plus the ERAS table ordering contract —
including era III's deliberate drag inversion;
the deterministic transform schedule (same seed ⇒ same ring tick + place,
twice identical; different seed ⇒ different place); the **win** — the bot
reaches era III on seeds 0–4 (two transforms, ≥2s lived in era III, ≤2 deaths
at the hop, 5400-tick window); the second-ring schedule (shut below wave 4,
reopens in era II at wave 4, spent once taken); scout expiry (a life of 3
ticks ends in a `scoutLeave`, removal and the same wave-clear check; an
undefined life stays immortal); wave escalation numbers; score exactness
(scripted kill + wave + hop = 1350);
the **juice table** (#7476 item 5): link 1 pays base only, link 2 inside the
window pays base + 50 × era and the kill event carries the link + payout, the
window expires with no kill, death breaks the streak, the wave-holder keeps a
scripted chain from mixing in a wave clear, and the extra ship banks exactly
at the threshold with the next one stepped up;
death/respawn/invulnerability/scatter/game-over freeze; hash sensitivity
(1/1000 integers — sub-quantum jitter does not move it); bounds + dive caps
throughout; the bot's digital-only pad; and no `Math.random` call in sim or
bot. The **engine voice law** (#7476 item 4): all three eras own a law and the
jet rides higher/brighter than the prop while the phoenix burns above the jet; the speed ratio is 0 at rest, 1 at
the cap, clamped above it and never divides by a zero cap; every voice is
finite and inside the gain ceiling across the whole input space; cruise rides
above idle on all three load axes; a shot ducks the gain by exactly
DUCK_SCALE and touches nothing else; the wobble stays inside the law; and each
hop steps the pitch up — twice. Plus the shell's wiring: the loop-engine lifecycle,
the shot-duck and the pause-stop are pinned by source regex.
**Can-fail (by hand, the new-game rule — each verified red, then restored):**
removing the bolt's wrap (`b.x = wrap(b.x + b.vx, W)` → `b.x += b.vx`) reddens
the bolt-seam and win-clean-run pins; giving both eras the jet's `thrust`
reddens the law/canary, law/order and eras-table pins; zeroing the ring's
pass-through radius (`< 169` → `< 0`) reddens the transform, win and
score-hop pins; raising era I's `fireEvery` 16→20 reddens the cadence count.
(16→17 does NOT redden it — the count over the 96-tick window is unchanged,
which is exactly why the pin counts bolts across a window instead of one gap.)
Engine-voice mutations: `DUCK_SCALE` 0.45→1 reddens the duck pins; dropping
the ratio clamp (`Math.min(1, sp / top)` → `sp / top`) reddens the clamp pin;
swapping the two eras' `f0` reddens the jet-above-prop and hop-steps-up pins;
deleting `duckTicks = DUCK_TICKS` from the shell reddens the shell duck pin.
Juice-table mutation: forcing the chain to never stack
(`gs.chain = gs.chainT > 0 ? gs.chain + 1 : 1` → `gs.chain = 1`) reddens the
stacking pins (verified: the link-2 payout and the event payload, 2 FAIL).

## Honest gaps (the remaining laws — one slice each)

- **Era III — the CHROME YEARS**: **STRUCK — shipped (#7476 item 1)**:
  PHOENIX, the swept-wing burner, lives — its own flight law (fastest, but the
  drag inversion makes it heavier in the turn, not lighter), its own guns
  (fireEvery 5, flame-spit), a second ring in era II (reopens at wave 4) and
  the win on the second hop. The issue's ladder biplane → jet → swept-wing
  future is complete; what remains of the era is depth, not existence.
- **More scout kinds**: the roster now flies HORNET (orbit-then-dive),
  CHARGER (one locked straight line at your launch spot, never turns) from
  wave 3 and SAUCER (a slow constant-turn arc that sweeps ground a straight
  line misses) from wave 5, with formation volleys from wave 3. Still open:
  the bomber that shadows.
- **Real stage backdrops per era**: the canopy rows and jet-lane lights were
  stubs of the original's painted stages (sea, city, mountain, space).
  **STRUCK — shipped this session (#7476 item 3)**: each era now owns a
  painted stage — dusk over ridge and crop field with the scan-lined sun
  (CANOPY YEARS), stratosphere night with crescent moon, cirrus and the
  lit city grid below (MACH YEARS) — and the ring-take is a time-machine
  event: the old sky gives way row by row to the new one, the reveal
  frontier tearing, the era plate split-flapping over. Era III adds a molten
  dawn with rising embers — procedural, no cached layer. Still short of the
  original's sea/mountain/space set — the three eras we have each own one.
- **Engine voice between shots**: no sustained-voice primitive in
  AudioController yet — the craft are silent in cruise; a prop whir / jet
  roar loop is a gap (ART.md wants a sound on every action; cruise is one).
  **STRUCK — shipped this session (#7476 item 4)**: the note was stale —
  AudioController has had the dual-saw `startLoopEngine` since #3300, and
  ERA HOP now drives it: a prop whir under CANARY / a jet roar under TERN,
  pitch + lowpass + gain riding the speed ratio, a blade-pass wobble, the
  guns ducking the bed for ~83 ms per shot, the transform audible as a
  pitch/filter step, and the bed stopping on pause, game-over and unmount.
  The law lives in a pure `engineVoice.js` so erahopcheck pins it without a
  browser; sim laws untouched.
- **Bonus table depth**: no chain bonuses, no extra life at a score
  threshold — the original pays a table; slice 1 pays the flat score.
- **Era ladder length**: the ring opens after era-I wave one, and reopens in
  era II at wave 4 — **partly struck (#7476 item 1)**. The original runs
  several stages per era before the time machine; a longer ladder (and more
  rings per era) is still the next slice's shape.
- **Two players**: Jon's multiplayer law — a CPU opponent by default (works
  on phones, gives the harness an autopilot); solo only for now.
- **DebugKit F1 panel**: not mounted yet (live state + a PROGNOSIS-style
  probe for the ring schedule).