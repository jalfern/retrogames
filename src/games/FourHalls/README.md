# FOUR HALLS — first-person

The first-person dungeon crawl this arcade shipped first (as GAUNTLET, #237).
Atari's 1985 cabinet is top-down, so issue #276 renamed this one: FOUR HALLS
keeps every rule, maze and the autopilot, and the GAUNTLET name now belongs to
the overhead build at `/gauntlet`. Route `/four-halls`.

## Look (RETRO, #7548 rule 1)

First-person view of the Atari-era dungeon crawl: a 224×200 raycast canvas
(DDA, 1px columns) plus a 96px status panel and narrator strip, pixel-scaled
with `imageSmoothingEnabled = false`. One light source per world — torches
pour amber pools onto brick — and each of the four worlds carries its own
wall palette (fire reds, cave ochres…) over the shared navy HUD.

- **Palette:** warm world stone (reds/ambers) over `#07070f` night; panel
  rules `#2b3348`; text `#e9f7ff` / `#ffd23f` / `#ff5d5d` — one light story
  per world, one HUD language.
- **Typography:** bold monospace only, with a 7px legibility floor — never
  shrink below it; drop the redundant prefix instead, ellipsise as last
  resort. Glow = 2–3px double draw.
- **Stroke language:** one pixel language everywhere — 1px walls, 2px sprite
  pixels, circle lives; no gradients on geometry, grain only (seeded, hashed
  per cell — no shimmer).
- **Motion:** torch flicker, warm pools, bobbing pickups, walk bob.

## What is where

The engine is shared with GAUNTLET and lives in `../Gauntlet/`
(`sim.js`, `levels.js`, `planner.js`, `art.js`, `sound.js` — all
camera-agnostic). This directory holds only the first-person shell:
`index.jsx` — DDA raycaster (224×200 view + 96px side panel + narrator
strip), hero select, attract replaying `plan(2)`'s deathless first-person run.

## Fixes shipped with the rename (issue #276 item 1)

- `KEYS` and `LVL` no longer print on top of each other in the narrator strip
  (spread apart, no overlap at any key count).
- The level name is centered over the full strip instead of running off the
  right edge of the panel ("LEVEL 1 · THE FIRE WOR…" no longer clips).
- The side panel's GOLD/KEYS lines sit inside the panel again (they were
  bleeding into the narrator strip below it).
- The hero-select screen paints an opaque backdrop, so the attract HUD no
  longer ghosts through the hero cards.
- The health drain is the arcade's ~1 hp/s (was ~2.5 hp/s — too fast to
  learn the game). This is a shared-engine change; GAUNTLET shares it.
- Floor and ceiling cells now carry a seeded grain (world-projected 1px
  speckles, hashed from the cell — no `Math.random`, no shimmer) and a
  5-bucket tone spread; joints read darker against the stone. The minimap
  hints unexplored walls as a dim silhouette (`#262f44`) so the maze reads
  before you walk it, and the side panel's rows were re-spaced to close the
  dead band above the narrator strip. Art-only; no gameplay change.

## Polish pass (#9785, follow-up to the #9781 art pass)

- **Grain survives the upscale.** The #7702 speckles read as flat paint once
  224×200 was letterboxed up: each slab now carries its OWN pit/glint pair
  (the slab tone pushed toward black / pulled toward white — on the ceiling
  toward the wall `lite`, so the vault still reads unlit), two of each per
  stone, 2px on near stones where the mark still reads after the scale.
  Still seeded and hashed per cell (no `Math.random`, no shimmer), still
  world-projected from cell-local coords.
- **Gold reads as gold three tiles out.** The pickup is now a shaded
  coin-pile silhouette baked locally in this shell: bright upper coins, one
  glint, a shadowed base row that grounds the pile — stepped, not a smear.
  The shared `art.js` gold is untouched; the overhead GAUNTLET keeps its own.
- Art-only: no gameplay, controls or difficulty change; the shared Gauntlet
  engine (`sim.js`, `art.js`, …) is untouched.

## Art & fidelity pass (#12044, rung 7 — the floor's value spread)

- **The floor reads as stone, not void.** The #7702 band spread five tones
  across base→dark, but for the fire reds that band is only luminance 45–60 —
  at 1x the bottom of the frame went near-black and the nearest stones carried
  joints and grain but no stone read. The table now lifts the rarest bucket
  (10% of slabs) toward the wall `lite` — a torch-kissed flagstone, the
  ceiling glints' own grammar — spreads the middle three wider across
  base→dark (0.08–0.58) and sinks the deepest slab toward the mortar, so the
  joint still cuts against it. The weighted mean stays under the wall base:
  the floor keeps its shadow, the stones keep their separation. Same seeded
  hash, same bucket thresholds, the grain pairs follow the table; ceiling and
  walls untouched. Art-only: no gameplay, controls or difficulty change.

## Honest gaps — scout round 1 (#11486, played 2026-12-26)

Played as a player on both surfaces — desktop 1280×720 on real keys (attract
dwell with the demo alive, select + the C partner walk, a 75s organic run,
pause freeze and resume, the WATCH seat riding the full quest to the win card
at 147.5 world-seconds, any-key over-flow back to select, and a death leg
where a standing hero drains out) and phone 390×844 on trusted CDP touch
(tap-to-start, stick drag, BOW and sword chips, landscape 844×390) — zero page
errors on every leg. Three things a player would notice:

- **SHIPPED (#11486)** — the generator's wind-up was silent in the hall view;
  BUILT this round. The overhead build owns the telegraph — the spout grows
  and sways as its charge empties, goes amber past two thirds, opens a warm
  bloom over the last third — but this shell drew the spout as a static red
  glow, so a player watched the hall fill with monsters with no warning at
  all. The shell now draws the same language on the billboard: the same `p`
  ramp off `CFG.genPulse`, the same glow swap and bloom disc, view-local; the
  shared engine is untouched.
- **SHIPPED (#11508)** — the stairwell was a monolith, not steps: the exit
  cell is solid to the raycaster with its own cyan palette, so the goal of
  every maze read as a glowing block-face — visible, but a wall you walk into,
  and the climbable stair tile the cabinet shows (and the overhead build
  draws) never appeared as steps anywhere in first-person. BUILT this round:
  the shell's wall pass now draws the exit face as the stairwell shaft it is —
  dark jambs closing the sides, a flight of six treads receding upward (lit
  nose over shadowed riser, bands widening toward the viewer), and the old
  pulse kept as the landing glow at the top. Same palette, same fog, same
  zbuf; the tile is still solid and standing on it still clears the level —
  the cabinet's rule, untouched, shell-local.
- **SHIPPED (#11506)** — the CPU partner seat was keyboard-only: the select
  legend printed "C PARTNER OFF/ON" on every surface, phone included, so a
  390×844 probe found taps never seat a partner and the run starts solo, told
  about a control it does not have. BUILT this round: the select sheet now has
  a touch door — a tappable CPU PARTNER chip in the bottom strip (Gauntlet's
  #1636 chip precedent; the drawn box and the hit box are one definition), the
  hero cards answer taps through the shared `select.js` rects (#403's law: tap
  to pick, tap the seated card to delve), and the legend speaks the surface
  it is printed on — keyboard prose where keys exist, tap prose plus the chip
  on touch. The readout also stopped lying: it tracks `_pSel`, the toggle both
  C and the chip write, where it used to print `gs.partnerOn`, which never
  flipped on the select screen.

## Honest gaps — scout round 2 (#13205, played 2027-01-01)

Played as a player on both surfaces — desktop 1280×720 on real keys (attract
dwell over the live demo, select + the C partner toggle both ways, a ~93
world-second organic run with a turn/sword/arrow policy that ended in a real
game over at 3 lives down, pause freeze and resume, the WATCH seat seated on
Y and walking 4 tiles hands-free in 2.5 s before any input took it back, and a
death leg where a drained hero spent a life, showed the card and respawned into
play) and phone 390×844 on trusted CDP touch (tap-to-start, the CPU PARTNER
chip seating and unseating the partner, one tap on the seated card delving,
stick drag walking the hero onto gold, landscape 844×390) — zero page errors on
every leg. Ruled out with evidence: the WATCH seat, the death card + respawn,
the hunger narrator ("WARRIOR NEEDS FOOD, BADLY!"), DEATH walking the maze,
food/gold pickups and the partner chip all hold. Two things a player would
notice:

- **BUILT (#13205)** — on a short landscape phone the frame was cut off the
  top and bottom. The stage was width-driven (`w-full max-w-[720px]` over
  `aspect-[320/240]`), so at 844×390 the 4:3 box ran 720×540 CSS in a 390 px
  shell: measured canvas box `y:-87 h:540` — the top of the first-person view
  and the whole bottom HUD row (1UP · level name · HI) sat off-screen and the
  narrator strip — the game's only message channel — was half clipped. The
  stage now takes the house height cap (the TidyBot/GravelYard `--shell-h`
  family, same 4:3 shape): width `min(100%, 720px, (var(--shell-h) − 64px) ×
  4/3)`, so a short shell letterboxes the cabinet instead of cropping it.
- **BUILT (#13205)** — pause was dead on every surface the game names. The
  Controls list below says `?: pause`, and the chrome PAUSE button — the only
  pause surface a phone has — dispatches the house synthetic `?` (#437), but
  the shell answered Escape and Backquote alone: the button and the documented
  key did nothing (measured: overlay absent after both), and a phone player had
  no way to pause at all. The keydown now takes the house `?` dialect exactly
  where the overhead GAUNTLET took it in #11657.

## Controls

Arrow Left/Right: turn · Up/Down: walk along the facing · Space / A: sword ·
X / F / B: arrow or spell · C on the hero screen (touch: tap the CPU PARTNER
chip): CPU partner · ?: pause. On touch the hero cards tap too: tap to pick,
tap the seated card to delve.

## Verify

Covered by the shared harness: `npm run gauntletcheck` (and `-- --mutate`).
The first-person shell also wires the DEV game contract (`window.__game` —
#9784): `CONTRACT_ONLY=four-halls npm run contractcheck` proves reset/step/
determinism/release against a live dev server.
