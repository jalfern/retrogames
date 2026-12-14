# PRINCE OF PERSIA EX

The massive upgrade of the shelf's Prince of Persia (#7243, Jon's ask): a new
shaft from scratch — the 1989 rules taken further with recent-PoP-grade
presentation. The untouched 1989 rebuild (`/prince-of-persia`) stays live until
this reaches playable parity; this title registers `visibility: 'private'` and
only Jon promotes it.

`/retrogames/prince-of-persia-ex` — stage 1: **THE NIGHT COURT**, one playable
level.

## Stage 1 of #7243 — the rules of 1989, taken further

- `sim.js` — the pure deterministic engine, `step(g, input)` at 60 Hz. No
  randomness anywhere (the harness greps the spine for it). The 1989 rule set:
  the run builds and skids, the jump is speed-scaled and hold-to-extend, falls
  are measured in floors (one lands safe, **two costs blood, three kills** —
  the shelf's reading), no lives (death restarts the court **while the hour
  keeps running**), sunrise is terminal (`status='lost'`). The fork's deltas,
  per the issue's recent-PoP guidance: the ledge is **caught automatically**
  as you fall toward it (no button-hold grab) and the climb-over is one fluid
  26-tick pull; steering away mid-fall refuses the grab — that is the leap of
  faith, and the floors are measured. The grab is a WALL face, never the floor
  you are landing on (the candidate column must be solid a course below the
  ledge top, inside the grid).
- `anim.js` — the animation system, the ask's centre ("the biggest animation
  jump on the shelf"): the prince is a procedural skeleton driven by keyframed
  pose tables (idle/walk/run/jump/fall/land/hang/climb/hurt + two deaths),
  every clip in-betweened with per-joint easing and cross-faded on clip change
  (no pops). Secondary motion: the crimson sash and the beard are verlet
  chains anchored to the body, trailed by its velocity and a deterministic
  tick-arithmetic wind. Pure math — the harness pins it in Node.
- `levels.js` — the court as ASCII. Stage 1 ships one level; the room-flip
  chains and the twelve-level run are stage 2.
- `planner.js` — the reactive brain (hold right, jump at walls and gaps, climb
  over what it catches). ONE brain, three jobs: the attract demo, the
  DebugKit's PROGNOSIS ("can this still be won from here?"), and the
  winnability proof in `popexcheck` — which re-solves the court at FULL health
  (the slack rule: it never needs the blood it could take).
- `art.js` — every pixel in code, MODERN bar per docs/ART.md (the issue asks
  for recent-PoP-grade presentation: layered worlds, dense ambient animation,
  atmospheric lighting): parallax skyline and arcaded wall with breathing
  windows, torches pooling trembling light with rising sparks, banners in
  analytic cloth sway, dust motes, a vignette, contact shadows under every
  landing, the hourglass HUD top-centre and the 1989 flasks bottom-left.
  The 1989 identity stays readable in five seconds: the palace, the prince
  (white tunic, crimson sash), the hour, the flasks.
- `index.jsx` — the shared shell: fixed timestep, attract-first (any key or
  tap starts), `'?'` PauseOverlay, VirtualControls, DebugKit, the DEV
  `window.__game` contract + `window.__popexTest`, SFX on every action via
  AudioController, `?lite=1` trims particles.

## Verify

```bash
npm run popexcheck     # 48 pins: boots, the rules, the fall tiers, the hour,
                       # winnable-by-the-brain twice to identical hashes, the
                       # animation system, the determinism grep
npm run contractcheck -- prince-of-persia-ex   # the __game contract drives it
```

`popexcheck` is proven able to fail: breaking `FALL_HURT` (2 → 99) reddens
"two floors cost blood"; restoring it greens the suite.

## Honest gaps (stage 2+ of #7243)

- **One level.** The twelve-level run, the room-flip chains, the mirror image,
  the Shadow, Jaffar, the flasks as items, the sword and the duel — stage 2/3.
- **The court's bedrock is the screen's bottom edge.** A missed gap-drop is a
  shallow, recoverable pit (the level bottom is solid by rule); stage 2 gives
  the court real depth, spikes and the proper pits.
- **Thin platform edges are not grabbable** — the grab needs a wall face (a
  course below the ledge). One-way tiles and edge-catches come with the level
  set.
- **Banners are analytic cloth**, not a simulated grid; water, reflections and
  the palace interiors are ahead.
- **No music bed yet** — SFX only; the score lands with the level set.
- The climb-over interpolates the body over the ledge corner (a few px of
  overlap at speed); a tuck-and-swing rig pass will clean it.