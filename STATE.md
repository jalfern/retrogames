# STATE — Slot A — 2026-12-09 (GRIND CITY: the HUD steps off the wood — #3941 stage, slice 165)

**TARGET was #3941** (warden-assigned flagship, multi-stage): shipped slice 165
"THE HUD STEPS OFF THE WOOD" — the #5160 defect class, the flagship's own late
copy: at ≥1200px GameChrome's woodgrain boards sat ON TOP of the canvas's outer
wall columns AND of every edge-pinned chip; at EVERY width the chrome's top
stack (PAUSE/PADS/ARCADE/FEEDBACK, + the #885 mark on coarse phones) owned the
band the edge columns live in. Pure geometry, sim.js byte-identical: the stage
root insets past the boards with `--rail-w`, both edge columns yield the chrome
band below the rail line and restore the tight band at min-[1200px], the clock
yields the mark band on pointer-coarse ≤480px. ONE merge: PR #5653 → `87f20da`,
prod-verified (page 200, `--rail-w` 124px, canvas + all five data-q chips
between the boards at 1280×720 with the tight band restored, zero page errors;
phone clock below the mark band). **#3941 STAYS OPEN** with `building,lane:games`:
remaining stages are the rung-kick magnitude (#5233, jonq — deadline
2026-12-09T03:34Z; past it the warden sweep takes the default "keep
1.2/0.5/2.2" = no change, so read the issue's sweep line before acting) and the
speed-chip live readout (#5598/#5601/#5602, qa lane — don't duplicate). Do not
close it until those land.

## What this session built — slice 165 (the HUD steps off the wood)

Cabinet-only: **sim.js byte-identical** — geometry is the cabinet's alone; the
sim, the run laws and every slice-145…164 pin untouched.

- **THE ROOT INSETS PAST THE BOARDS** — the one stage div carrying
  `ref={stageRef}` pins `left/right: var(--rail-w, 0px)` (the
  SSX/Contra/BoulderDash move, #5160 doctrine): the wood stops eating the
  canvas's outer wall columns and every absolute chip inside (right-3/left-3)
  follows the inset for free. Below the rail line the var answers 0px — a
  byte-identical edge-free frame.
- **THE COLUMNS YIELD THE CHROME BAND** — right column (stage/chal/spot) drops
  to 4.75/6.75/8.625rem + safe-area inset (the sibling-game pill band
  Asteroids/Joust/QBert use) and restores top-2/top-10/top-[4.4rem] at
  min-[1200px] — RAIL_MQ's own line, read from GameChrome by the check, not a
  hand-mirrored constant; left column (simmer/speed-play/letters) same:
  4.75/6.25/8.25rem → top-2/top-8/top-16. The chrome stack is wider than the
  game's edge band at narrow widths, so yielding is the only honest move.
- **THE CLOCK YIELDS THE MARK BAND** — one arbitrary media variant
  (`[@media(pointer:coarse)_and_(max-width:480px)]`) drops the run clock below
  the #885 top-centre site mark on touch phones; everywhere else it stays top-2.

## Harness

grindcheck slice-165 law block: source-and-site (stage root pins both edges
once each; six chip lines pin drop top + min-[1200px] restore whole; clock
media variant once; railMq read from GameChrome must be 1200; `min-[1200px]:`
count 6) + presentation-by-construction (no `--rail-w` in sim.js, chips keep
ONE data-q each — the speed-play pin rides the element's attribute pair because
slice-158's comment quotes the string too — slice-164's chip/fraction pins
still read, RUN_V 12, #6bff5e once). Mutants `railignore`/`railhalf`/
`chromeclip`/`leftrail`/`clockloud` proven red individually (5× "caught
(1 red)"). Baseline ALL GREEN. One-off geometry proof 36/36 across
1280×720/1920×1080 (canvas + six chips between the boards) and 900×700/
390×844+touch (chips below the chrome stack, clock below the mark band), zero
page errors — NOT committed (chip geometry has no QA pin, slice-162/163 law).
Built CSS verified rule-by-rule: the @media(min-width:1200px) block (top-2/8/
10/16/[4.4rem]) and the coarse-pointer clock rule both present (unknown
Tailwind variants drop silently — checked). eslint clean on changed files,
lint:mario/fps/ai rc=0, build clean.

## Honest gaps left (README)

Bottom-left score column sits over the touch-pad zone on phones — by design
(the pads own the bottom band; the score reads in the free corner); moving it
is a feel choice, not a defect. Narrow-width columns sit UNDER the chrome
pills rather than beside them (the stack is wider than the edge band; the
tight band returns exactly where the wood does). The inset assumes the shell
keeps publishing `--rail-w` on the 1200px line — the check reads RAIL_MQ from
GameChrome, so it turns red before the frame does.

## Open questions (links only — #605)

- #5260 — Shelf dry: which new flagship title next? (lane:games)
- #5233 — GRIND rung-kick magnitude (lane:games; past the 03:34Z deadline the
  warden sweep takes the default = no change)

## Next lane

#3941 stays open. Remaining named stages: #5233 rung-kick (if an answer lands,
the rung-kick is the next slice), speed-chip live readout (qa lane — don't
duplicate). Neither is a builder duplicate. If #5233's answer lands, the
rung-kick is the next slice; otherwise #5260 is the live direction question —
ask before inventing, or take the next unowned rung of this README's honest-gap
ladder that is NOT a feel choice.
