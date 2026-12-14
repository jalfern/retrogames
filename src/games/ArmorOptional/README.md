# ARMOR OPTIONAL

A Ghosts 'n Goblins (Capcom, 1985)-style platformer rebuilt in code at cabinet
scale — our own cast, our own rampart, our own lines (#7417, slice 1). The
signature cruelty is the whole design: **the armor IS the health bar.** One hit
strips the plates; the next hit kills. The torch arcs on a real parabola and
only ONE flies at a time. The stage is a fixed, authored sequence — never
rolled — and the attract demo is the planner's no-hit clear, which is the
winnability proof.

## Engine

- `sim.js` — pure, deterministic, pad-driven (`{left, right, up, b}`): the
  two-hit economy (strip → 96 ticks of mercy → death; a pit kills whatever it
  is wearing), the arcing one-torch law (g = 0.155/tick², the next throw waits
  for the last to land or expire), the fixed stage (three ground segments, two
  pits, three platforms, five spikers on authored patrols, the gate at x=744),
  the run clock (monotonic across the act's restart), and the fx event queue
  the shell drains for juice. `stateHash` covers sim truth only.
- `planner.js` — the autopilot: defence first (jump spikers inside 34 px, pit
  lips 14 px ahead), score with the torch inside the arc's descent window
  (56–96 px out). It drives the attract demo AND is armorcheck's no-hit bar.
- `art.js` — the look: 256×224 pixel ink (fillRect + pixel discs only), our
  own 3×5 HUD font, the knight drawn from the feet up (plated vs. the red
  tunic — the peel is legible at a glance), the death spin, the parallax night
  castle, the camera (`camXOf`) and the HUD (corner-clearance law #2899: the
  top corners stay empty).
- `sounds.js` — SFX recipes walked by the shell through `AudioController`
  (synthesized at runtime, nothing before the first gesture).
- `attract.js` — the one-message-at-a-time cycling copy.

Juice (particles, shake, flash, popups — including the strip cry "MY PLATES!")
lives in `index.jsx` and never reaches sim state. Controls: Arrows/d-pad walk
and jump (up is the leap), SPACE throws the torch. The seed decorates the run
in slice 1 — the stage is authored, so seed + pads always agree.

## Verify

```bash
npm run armorcheck        # 20 laws in plain Node: the economy, the torch arc,
                          # the one-torch law, the fixed sequence, the no-hit
                          # autopilot clear, seed+pads determinism
npm run lint:armoroptional
```

## Honest gaps

- **Power-up drops** — the spread shot, the shield, brief invincibility (the
  issue's law 2b): not built. The torch is the only weapon.
- **Loop escalation** — the act starts over when held (the loop counts, the
  score is kept), but slice 1 holds the same difficulty: "harder" is not yet
  true.
- **Bosses and the two-form finale** — the gate ends the act; nothing waits
  behind it yet.
- **One enemy type, one stage** — only the spiker; no flying or leaping foes,
  no ladders or verticality, no hidden passages, no bonus stage.
- **The cast has no names** — beyond the attract copy and the strip cry, the
  knight and the spikers are silent; the dialogue the issue asks for is
  unwritten.
- **Two-player** — untouched (the CPU-opponent default would come with the
  next slice that adds a mode).