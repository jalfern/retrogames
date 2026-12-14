# ARMOR OPTIONAL

A Ghosts 'n Goblins (Capcom, 1985)-style platformer rebuilt in code at cabinet
scale — our own cast, our own rampart, our own lines (#7417, slices 1–2). The
signature cruelty is the whole design: **the armor IS the health bar.** One hit
strips the plates; the next hit kills. The torch arcs on a real parabola and
only ONE flies at a time. The stage is a fixed, authored sequence — never
rolled — and the attract demo is the planner's no-hit clear, which is the
winnability proof. Slice 2 adds the stage's item surface: **the warning bells
ring and drop the gifts** — the spread shot, the shield, brief invincibility —
and death reverts you to the plain torch.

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
- `planner.js` — the autopilot: defence first (jump spikers inside 34 px, pit
  lips 14 px ahead), score with the torch inside the arc's descent window
  (56–96 px out). It drives the attract demo AND is armorcheck's no-hit bar.
  Slice 2 leaves it untouched — the no-hit proof stays power-free.
- `art.js` — the look: 256×224 pixel ink (fillRect + pixel discs only), our
  own 3×5 HUD font, the knight drawn from the feet up (plated vs. the red
  tunic — the peel is legible at a glance), the death spin, the parallax night
  castle, the camera (`camXOf`) and the HUD (corner-clearance law #2899: the
  top corners stay empty). Slice 2 adds the bells (swaying bronze on stone
  brackets, a glint every 90 ticks), the gifts (fanned torches / shield /
  cross, breathing glow, a hover-pixel once settled), the holy light (a gold
  glow + orbiting sparks behind the knight, blinking out in its last second),
  the shield bubble (a pixel ring over him), and the gift strip on the HUD.
- `sounds.js` — SFX recipes walked by the shell through `AudioController`
  (synthesized at runtime, nothing before the first gesture). Slice 2 adds the
  bell's ring (a struck bronze partial pair), the grab's rise, and the
  shield's pop.
- `attract.js` — the one-message-at-a-time cycling copy.

Juice (particles, shake, flash, popups — including the strip cry "MY PLATES!"
and one line per gift) lives in `index.jsx` and never reaches sim state.
Controls: Arrows/d-pad walk and jump (up is the leap), SPACE throws the torch
— the spread rides the same button. The seed decorates the run: the stage is
authored, the bell's contents are seeded, and seed + pads always agree.

## Verify

```bash
npm run armorcheck        # 44 laws in plain Node: the economy, the torch arc,
                          # the one-torch law, the fixed sequence, the no-hit
                          # autopilot clear, seed+pads determinism — plus the
                          # slice-2 laws: the bite-and-spend, the settle-and-
                          # grab, the volley/fan/bite, the shield-as-third-
                          # layer chain, invincibility + the pit, death-
                          # revert, loop-restore, the seeded literal orders
                          # (seeds 1 and 42) and a powered determinism run
npm run lint:armoroptional
```

## Honest gaps

- **Loop escalation** — the act starts over when held (the loop counts, the
  score is kept), but the difficulty never rises: "harder" is not yet true.
- **Bosses and the two-form finale** — the gate ends the act; nothing waits
  behind it yet.
- **One enemy type, one stage** — only the spiker; no flying or leaping foes,
  no hidden passages, no bonus stage. (The bells gave the platforms a reason
  to exist, but the rampart is still one flat run.)
- **The bells are the only item surface** — no hidden pots, candles or
  secret walls; the original hides more than bells.
- **The cast has no names** — beyond the attract copy, the strip cry and the
  gift lines, the knight and the spikers are silent; the dialogue the issue
  asks for is unwritten.
- **Two-player** — untouched (the CPU-opponent default would come with the
  next slice that adds a mode).
