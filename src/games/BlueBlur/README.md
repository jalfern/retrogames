# BLUE BLUR — engine notes

Slice 1 of #7416: momentum + the loop. A Sonic-style momentum platformer in
HEADWIND HILLS at 320×224, own cast (Zeph, THISTLE, windrings, draft strips),
everything synthesized — no assets, no brands.

## Files

| file | role |
| --- | --- |
| `sim.js` | the pure sim: physics, terrain, loop dynamics, rings, thistles, events, `stateHash`. No DOM, no `Math.random` — all randomness from the seed (mulberry32). |
| `planner.js` | the attract/winnability autopilot: holds the loop entry inside the legal-minimum band, runs the recovery ladder after a slide-back. |
| `art.js` | the look: parallax sky/hills/windsocks, grain dirt, riveted loop, draft chevrons, spinning windrings, hopping thistles, Zeph (run / spin-ball / hurt poses, scarf that streams at speed and droops at rest), 5×5 code-drawn font. Headless-safe (`document` guarded). |
| `sounds.js` | the SFX table — every recipe plays through `audioController` only. |
| `attract.js` | attract copy (`MESSAGES`, `PRESS`). |
| `index.jsx` | the shell: attract/play/over, `?` pause, VirtualControls, `exposeGame`, DEV hooks, top score. |

## The laws (all pinned by `blueblurcheck` with literal numbers)

- **Momentum**: foot accel `ACC 0.055` to a flat top `MAX_V 6.4`; friction `0.075`
  bleeds to zero; opposite input brakes at `DECEL 0.16`; air control `0.03`.
  40 ticks held right = exactly 2.2 px/tick.
- **Slopes**: grounded accel `+= SLOPE_G · grade` (`SLOPE_G 1.0`). Height trades
  for speed: the payback fall pays v4 → v7+; the climb costs v5 → v3.
  Hard cap `MAX_SLOPE_V 11` — slopes and drafts may exceed `MAX_V`, not this.
- **The loop is an energy gate, not a trigger.** Tangential dynamics on the ring
  (`v += -g·sin θ`, θ: 0→2π); the top needs `v0² > 4gR`, so the legal minimum
  entry is `LOOP_MIN_V = sqrt(4·g·R)·1.02 ≈ 7.633` px/tick (2% margin).
  `MAX_V` (6.4) is under the gate: flat running can never clear it. The jump
  apex (103.7px) is under the ring (112px): you cannot skip it either. Below
  the minimum the runner climbs, stalls and slides back out leftward.
  Entry is a rightward crossing of the plane `x = LOOP_X` (grounded or airborne);
  `LOOP_COOLDOWN 45` ticks re-arms it. Exit friction 0.995.
- **Recovery ladder (sim-owned, one-way)**: a slide-back sets `recovery:
  'retreat'` — the planner holds left past `RECOVER_X` (flat ground; the fall's
  left face is too steep to retreat over at input speed), then `'charge'`: the
  apron draft plus the payback fall pay the entry price. Re-entering the loop
  clears the ladder. Proven: a forced slide-back recovers and clears in ~226 ticks.
- **No soft-lock**: the climb's slope outruns foot acceleration, so the basin
  draft `{710,880}` guarantees the crossing from any standstill. Drafts are
  **direction-conditional** (`vx >= 0` only): knockbacks and slide-backs pass
  through free — no strip can ever wall the player in.
- **Rings are insurance**: one hit scatters the purse in a **seeded fan**
  (re-collectable after 24 armed ticks); an empty purse costs a life (3 lives,
  death hop, respawn at x40 with 60 invuln ticks). Each ring books 10.
- **Thistles**: hop in place on a patrol sine (84-tick cycle, 26px hop, ±20
  wander). Stomp from above (`!grounded && vy > 0.5`) pops them (+100, bounce
  `-4.6`); side contact hurts. Three on the line: x210 (behind the start ring
  line — rings are the insurance that teach), x1760, x2080.

## Geometry

`WORLD_W 2600`, goal sign at `GOAL_X 2520`, loop bottom at `LOOP_X 1450`.
Terrain is nine linear segments (flat start → gentle fall → basin → climb →
payback fall → loop apron → flat run → long glide → goal flat); drafts at
`{240,320}` (the teach), `{710,880}` (the recovery), `{1160,1240}` (the
slide-back run-up). Ring lines: ten groups, 46 rings standing.

## Verify

```bash
npm run blueblurcheck              # 72 checks, plain Node — the laws above, literal
node scripts/blueblurcheck.mjs --mutate   # prove-it-can-fail: 4/4 mutants die
```

Mutants: gate opened below the minimum · friction never bleeds · slopes stop
paying · rings stop scattering. Plus eslint on the game, the three scoped lint
gates, `npm run build`, and a browser playtest (full stage cleared through real
input; pad verified on a touch viewport).

## Contract

`exposeGame({ id: 'blue-blur', buttons: ['left','right','a'], … })` — `state()`
reports `seed` (determinism law), feedback state does **not** (no seed-pinning).
`snapshot`/`restore` are JSON deep copies (the sim holds no functions). DEV
hooks: `window.__blueblurTest { probe, start, hash, gameTime, simSleep }`.
Contract drive: `scripts/lib/contractGames.mjs`.

## Honest gaps (slice 2 and beyond, per #7416)

Springs, terrain spikes, item boxes, the act boss, the continue countdown and
the results rank are **not** in this slice. The slice-1 polish pass is
deliberately deferred: the issue is multi-stage and slice 2 re-claims it from
the queue, so filing a polish item now would double-file against a still-open
slice.