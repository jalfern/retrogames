# PRINCE OF PERSIA EX

The massive upgrade of the shelf's Prince of Persia (#7243, Jon's ask): a new
shaft from scratch — the 1989 rules taken further with recent-PoP-grade
presentation. The untouched 1989 rebuild (`/prince-of-persia`) stays live until
this reaches playable parity; this title registers `visibility: 'private'` and
only Jon promotes it.

`/retrogames/prince-of-persia-ex` — stage 2a: **THE NIGHT COURT** and **THE
MOON TERRACE**, two playable courts.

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

## Stage 2a of #7243 — the void and the spikes

- `levels.js` — the second court, THE MOON TERRACE: a ledge step, a
  bottomless shaft punched in the floor row, a two-tile spike run, a terrace
  and the door. The legend grows one glyph: `^` is a spike — SOLID like
  stone, lethal on touch.
- `sim.js` — two new teeth, checked every tick in every state (run, fall,
  hang, climb alike): below the grid is the **VOID** — a floor-row hole is a
  bottomless shaft (`deathReason='void'`), and because the grab rule already
  refused the bottom row (no course below it, inside the grid), the shaft
  cannot be caught; a spike kills on contact from flank or crown
  (`deathReason='spike'`) — the 1989 rebuild's rule: solid but lethal, jump
  the run. The fall tiers still measure floors on solid ground; the void is
  checked before any landing can snap.
- `art.js` — spike blades on a dark plinth with the tips at the tile top (the
  tile kills anywhere on it — the art must not promise a safe rim); pit mouths
  fade to black so the drop reads bottomless; `groundBelow` returns -1 over
  the void and counts spikes, and the contact shadow skips -1 — nothing hangs
  over nothing.
- `planner.js` — the brain clears both courts at full health: the spike run
  gets a longer-lead probe and a held jump (a tap does not reach past the
  row); the taps clear the ledge, the shaft and the terrace. Fixed on the way:
  `jumpT` counted down only on grounded ticks, so a jump decided before a
  hang/climb re-fired as a residual hop on every landing.
- Copy — the attract warns of both courts and both hazards; death names the
  cause (THE SHAFT IS BOTTOMLESS / IMPALED ON THE SPIKES); the win reads BOTH
  COURTS ARE CLEARED.

## Verify

```bash
npm run popexcheck     # 65 pins: boots, the rules, the fall tiers, the hour,
                       # the void and the spikes (shaft death, no ledge to
                       # grab, spike flank and crown, solid-but-lethal), both
                       # courts winnable by the brain, the full two-court run
                       # to won on one clock, deterministic to the hash, the
                       # animation system, the determinism grep
npm run contractcheck -- prince-of-persia-ex   # the __game contract drives it
npm run popexplay      # advisory browser drive, incl. the shaft and spike deaths
```

`popexcheck` is proven able to fail: breaking `FALL_HURT` (2 → 99) reddens
"two floors cost blood"; restoring it greens the suite.

## Honest gaps (stage 2b+ of #7243)

- **Two courts of the twelve-level run.** The room-flip chains, the mirror
  image, the Shadow, Jaffar, the flasks as items, the sword and the duel —
  stage 2b/3.
- **No combat yet.** The hazards (void, spikes) are this stage's teeth; the
  guard, the sword and the duel come with the level set.
- **Thin platform edges are not grabbable** — the grab needs a wall face (a
  course below the ledge). One-way tiles and edge-catches come with the level
  set.
- **Banners are analytic cloth**, not a simulated grid; water, reflections and
  the palace interiors are ahead.
- **No music bed yet** — SFX only; the score lands with the level set.
- The climb-over interpolates the body over the ledge corner (a few px of
  overlap at speed); a tuck-and-swing rig pass will clean it.