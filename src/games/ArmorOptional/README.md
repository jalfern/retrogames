# ARMOR OPTIONAL

A Ghosts 'n Goblins (Capcom, 1985)-style platformer rebuilt in code at cabinet
scale — our own cast, our own rampart, our own lines (#7417, slices 1–3). The
signature cruelty is the whole design: **the armor IS the health bar.** One hit
strips the plates; the next hit kills. The torch arcs on a real parabola and
only ONE flies at a time. The stage is a fixed, authored sequence — never
rolled — and the attract demo is the planner's no-hit clear, which is the
winnability proof. Slice 2 adds the stage's item surface: **the warning bells
ring and drop the gifts** — the spread shot, the shield, brief invincibility —
and death reverts you to the plain torch. Slice 3 adds law 4: **the act starts
over, harder** — the march quickens per act and one authored ledge watch joins
each act, west to east, so the bell route is guarded act by act.

## Engine

- `sim.js` — pure, deterministic, pad-driven (`{left, right, up, b}`): the
  two-hit economy (strip → 96 ticks of mercy → death; a pit kills whatever it
  is wearing), the arcing one-torch law (g = 0.155/tick², the next throw waits
  for the last to land or expire), the fixed stage (three ground segments, two
  pits, three platforms, five spikers on authored patrols, the gate at x=744),
  the run clock (monotonic across the act's restart), and the fx event queue
  the shell drains for juice. `stateHash` covers sim truth only.
- Slice 2's laws, on top: three **warning bells** authored above the three
  platforms (28 px over each ledge — a ground-thrown torch peaks at y≈166 and
  can never reach a bell band, so the attract bar stays pure; only a ledge
  throw or a jump-throw rings one). The torch's bite extends to the
  environment: **one torch, one bell, spent**. Each bell drops one **gift**,
  drawn by the sim's own mulberry32 seed (a small seed starved xorshift32 —
  the first probe drew spread three runs straight), so the seed decorates the
  RUN, not just the art. The gift falls as light as the torch, settles on its
  platform, and is grabbed by walking or jumping into it. The three gifts,
  exactly the issue's list: **spread** (every throw opens a fan — two extra
  torches ride the volley; the one-throw cadence law keys on the primary
  alone), **shield** (pops for the plates: the hit is absorbed, the ledger is
  untouched, a 32-tick mercy keeps one contact from chaining into a strip),
  **invincible** (360 ticks: the ledger freezes, but the pit still kills —
  invincibility is not worn). **Death reverts to the torch**: respawn clears
  every gift; broken bells stay broken through respawns (stage truth); the
  loop restart restores them.
- Slice 3's laws, on top — **the escalation (law 4)**: the act restart keeps
  score, lives, the hits ledger and the monotonic run clock, and rebuilds the
  spiker set for the new tier. **The march quickens** ×(1 + 0.06·act), capped
  ×1.3 at act 6 — a MEASURED budget: the stage's landing and fall corridors
  are phase-fragile (×1.4 breaks the no-hit bar at the pit-2 landing and the
  platform-edge falls; the probe sweep is in the issue). **The watches take
  the ledges**: one authored ledge watch joins per act, west to east — act 2
  guards bell 1's platform, act 3 bell 2's, act 4 bell 3's — eight sentries
  by act 4, each pacing directly under a bell. The ledges are authored per
  act tier, seed-independent: law 3 extends to the escalation itself. The
  economy never changes (the armor law is the contract); act 1 is untouched
  (five ground sentries at the old crawl). The walk cycle keeps pace with the
  quickened march (no ice-skating legs), and the restart cries the new act —
  one banner line per tier plus a rising war-horn sting; the HUD's ACT
  readout already counted.
- `planner.js` — the autopilot: defence first (jump spikers inside 34 px, pit
  lips 14 px ahead), score with the torch inside the arc's descent window
  (56–96 px out). It drives the attract demo AND is armorcheck's no-hit bar.
  Slice 2 leaves it untouched — the no-hit proof stays power-free. Slice 3
  adds the **level law**: it reacts only to spikers in its own contact band —
  the same 14 px window the sim's contact rule reads — so a ledge watch it
  cannot reach is no business of a ground runner's pad (no blind jumps).
- `art.js` — the look: 256×224 pixel ink (fillRect + pixel discs only), our
  own 3×5 HUD font, the knight drawn from the feet up (plated vs. the red
  tunic — the peel is legible at a glance), the death spin, the parallax night
  castle, the camera (`camXOf`) and the HUD (corner-clearance law #2899: the
  top corners stay empty). Slice 2 adds the bells (swaying bronze on stone
  brackets, a glint every 90 ticks), the gifts (fanned torches / shield /
  cross, breathing glow, a hover-pixel once settled), the holy light (a gold
  glow + orbiting sparks behind the knight, blinking out in its last second),
  the shield bubble (a pixel ring over him), and the gift strip on the HUD.
  Slice 3 lets the spiker stand where its y says — the ledge watches pace the
  platforms under their bells — and the walk cycle keeps pace with the
  quickened march.
- `sounds.js` — SFX recipes walked by the shell through `AudioController`
  (synthesized at runtime, nothing before the first gesture). Slice 2 adds the
  bell's ring (a struck bronze partial pair), the grab's rise, and the
  shield's pop. Slice 3 adds the act's cry — a rising war horn over a drum
  click — when the restart hands the rampart to the next act.
- `attract.js` — the one-message-at-a-time cycling copy.

Juice (particles, shake, flash, popups — including the strip cry "MY PLATES!"
and one line per gift) lives in `index.jsx` and never reaches sim state.
Controls: Arrows/d-pad walk and jump (up is the leap), SPACE throws the torch
— the spread rides the same button. The seed decorates the run: the stage is
authored, the bell's contents are seeded, and seed + pads always agree.

## Verify

```bash
npm run armorcheck        # 59 laws in plain Node: the economy, the torch arc,
                          # the one-torch law, the fixed sequence, the no-hit
                          # autopilot clear, seed+pads determinism — plus the
                          # slice-2 laws: the bite-and-spend, the settle-and-
                          # grab, the volley/fan/bite, the shield-as-third-
                          # layer chain, invincibility + the pit, death-
                          # revert, loop-restore, the seeded literal orders
                          # (seeds 1 and 42) and a powered determinism run —
                          # plus the slice-3 laws: the measured escalation
                          # ladder and its cap, the authored watch order
                          # (seed-independent), THE bar across the escalation
                          # (twelve acts, zero hits, determinism across the
                          # restarts), the restart's loop event, and the
                          # level law in both directions
npm run lint:armoroptional
```

## Honest gaps

- **The ramp is capped at ×1.3** — the stage's landing and fall corridors are
  phase-fragile, so a stronger march needs per-act authored watch patterns
  (the ground patrols re-authored per tier so the needles thread at speed).
  The probes that set the ceiling are on #7417.
- **Bosses and the two-form finale** — the gate ends the act; nothing waits
  behind it yet.
- **One enemy type, one stage** — only the spiker; no flying or leaping foes,
  no hidden passages, no bonus stage. (The bells gave the platforms a reason
  to exist, and the watches put them to work, but the rampart is still one
  flat run.)
- **The bells are the only item surface** — no hidden pots, candles or
  secret walls; the original hides more than bells.
- **The cast has no names** — beyond the attract copy, the strip cry, the
  gift lines and the act banners, the knight and the spikers are silent; the
  dialogue the issue asks for is unwritten.
- **Two-player** — untouched (the CPU-opponent default would come with the
  next slice that adds a mode).
