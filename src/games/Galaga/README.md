# GALAGA

The arcade's scripted-swarm shooter (route `/galaga`). 224×288, fixed 60 Hz,
**zero `Math.random()` in the sim** — the entire game is a pure function of
`(state, input)`, which is what lets the harness audit it in plain Node.

## Look (ART.md Rule 1)

- **Remember seeing:** a hive of banded insects marching in formation under a
  violet nebula sky, and one white fighter that leaves a fading exhaust plume
  and a hull-smear when it strafes.
- **Technique:** integer-pixel `fillRect` sprites at 224×288, no smoothing;
  flat bodies with 1 px sheen tiers, never gradients on sprites.
- **Palette and light:** deep-space void `#0d0828→#040309` with violet/indigo
  nebula wisps (never warm — the bee palette and pixel probes own the warm
  band). Carriers: hull white `#f4f4ff`, bee gold/orange, thruster cyan
  `#59f7ff`. Light source is the ships themselves (thrusters, canopy glass);
  there is no ground and no sun.
- **The one thing that gets real care:** the hero's exhaust (#8417) — a tiered
  plume that runs longer on the bright thruster frame, leans against travel,
  and trails ghost hull slices while strafing. The hero never leaves the sky
  empty.
- **Must not look like:** MISSILE BATTLE (a symmetric duel of intercept
  missiles on a flat field) and WWI DOGFIGHT (a side-view ace duel). GALAGA is
  a formation swarm against one bright hero, seen top-down, with the capture
  chain.
- **Ours:** the insect design, the flagship and the nebula sky are invented
  here in code; the named classic is the bar for feel, never a model sheet.

The whole point of this title is the contract between the four modules:

| File | Job | Who proves it |
|------|-----|---------------|
| `paths.js` | every enemy flight is a **named, sampled path** (`zig`, `swoop`, `loop`, `beam`, `carry`, `rejoin`, entries) | `galactcheck` PATH AUDIT — every path is sampled offline: continuity (step ≤ 9 px), entries land exactly on their slot, loops return to their anchor, one-ways exit the bottom |
| `waves.js` | the three stages as scripts (`SWARM / BOSSES / GUARD`), formation math | audit + both harnesses |
| `sim.js` | one `step(gs, input)` — pure. Behavior tree `decide()` per enemy: **captive dives first → tractor beam (once/stage) → dive roster (max 2 divers)** | `galactcheck` LIVE AUDIT (same path audit re-run on the *actual* per-tick positions of a real run), TREE PINS, mutation suite |
| `planner.js` | the autopilot: lane-margin dodging + lead-aim, **lateral only** (the fighter owns one band) | its proven run IS the attract-mode demo, replayed tick-for-tick through the real `step()` |

## The capture chain (the title's actual feature)

The red Flagship runs the `beam` path once per stage; inside the band the
fighter is **captured** (a life, but `escorts` grows). The next stage the
captured fighter flies as a *captive* in the hive's formation — diving first,
shooting at you. Shoot **your own escort** down and it falls as a rescue
pod; catch the pod and you fly the **DOUBLE** (two fighters, two shot pairs).
`galactcheck` runs the chain in Node (84 checks, 92 with the 4 mutants —
all four die);
`galactplay` runs it in Chrome with **real key events only** (24 checks,
including steering into the visible beam by sampling the canvas the browser
actually painted).

## The HUD is code, not DOM (#5912)

The banner reads — `1UP` + score, `HIGH SCORE` centered, `STAGE` + wave
digit, the pulsing `X2`, reserves as mini fighter icons — are drawn by
`drawHud()` into the canvas' reserved top band at sim resolution: last in
`paint()`, **outside the shake transform** (cabinet furniture does not
shake), gated on `screen === 'play'` (the old DOM opacity gate). The glyphs
come from `font.js`, one 5×7 code-generated face blitted run-length; unknown
characters advance without throwing. The toast stays DOM — a
viewport-centered transient message, not a banner read.

`galactplay` re-contracted off `[data-hud="box"]` (the box is gone, pinned):
positive pixel signals per read (red `1UP`, hull-white score digits), a
state-tied life-row law (ship icons paint iff `lives > 1`, under a strict
hull-white predicate no star, nebula or enemy pixel reaches), and the
phone-width chrome clearance measured on the canvas band rect the reads sit
in. `galactcheck` pins the font itself: glyph shape, coverage of every HUD
string, no blank faces, `drawText` box containment.

## Rules that came from bugs

- **A dive never targets the wall columns.** `tx` is clamped to `[40, W-40]`
  or the autopilot (lateral-only) can be driven into an undodgeable corner.
- **The timer ends the stage, not the player** (classic rule): escaped bees
  re-form for the next assault.
- **Max 2 simultaneous divers** — pinned by a live-audit rule, and one of the
  four mutants (`diveMin=inf` must also make the audit *unable to observe any
  dive*, which is why the dive probe demands ≥3 dives before it can pass).
- The heist lesson holds: the frame catch-up is capped at **250 ms of world
  per frame**, so a slow runner slows the world instead of skipping it.

## Verify

```bash
npm run galactcheck          # Node: paths, live audit, tree, chain, mutants (~2 s)
npm run galactcheck -- --mutate   # + 4 mutants that MUST die
npm run galactplay           # Chrome, real keys (needs `npm run dev`)
npm run lint:galaga
```

`__galagaTest` (dev only): `probe()` (positions, band x, pt, evLog),
`start()`, `hash()`, `setup({wave, player, lives})`.

## Galaga

**GALAGA** (`/galaga`) is the scripted-swarm shooter: every enemy flight is a
**named sampled path** (`paths.js`) so the harness can audit dives offline —
continuity ≤9 px/step, entries landing on their slot, loops closing. The sim
(`sim.js`) is pure `(state, input)` with zero `Math.random()`; the behavior
tree is pinned by live audit (captive dives first, beam once/stage, max 2
divers). The title's feature is the capture chain: Flagship's tractor beam →
captive escort next stage → shoot your own escort down → catch the pod for the
DOUBLE. Attract mode replays the autopilot's proven run tick-for-tick. Deep
notes in **[`src/games/Galaga/README.md`](src/games/Galaga/README.md)**; verify
with `npm run galactcheck` (in the `static` CI gate) and `npm run galactplay`.
