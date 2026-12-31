# SONAR ABYSS — engine notes

An original: pitch-black sea caves you explore with sound. The whole title is
built around ONE law, enforced in code: **the painter may draw knowledge, never
truth** (`paint()` only ever sees `known()`/`eelContacts()` — a live eel
position is literally unreachable from the draw path).

## The look (ART.md Rule 1 look page)

- **Remember seeing:** a black cave that only exists where sound has been —
  and a small diver trailing bubbles into the dark.
- **Technique:** hard-edged pixel shapes (1px strokes, `fillRect` stamps, no
  soft blur) on a 49x27-cell board at 16px cells; knowledge fades on a
  perceptual curve, never a linear one.
- **Palette and light:** abyss black `#020509` ground; one cyan family
  (150,225,255) carries terrain, wavefronts and the diver's own-light pool;
  one warm yellow (`#ffdd55`) — the forehead lamp, the only warm *light* the
  game emits. One warm *object* hue: the pearl rose family — the bead's
  white→rose→shadow core (#7373) and the hollow `rgba(255,190,225)` ghost
  ring that survives the fade — reserved for the objective and its memory,
  the marks still lit on the fade frame most of play lives in. Threat marks
  are the only heat scale (cold violet-blue → burn red by proximity, #2365);
  the vent's teal swirl (`rgba(90,240,200)`, #2367) is the only green.
  Night with a reason: the dark IS the fog of war, heard not seen.
- **The one thing that gets real care:** the diver — two-phase fin kick,
  rim-light, lamp cone, and the bubble wake that keeps rising, wobbling and
  settling after the last stroke ends (ART.md Rule 2's trailing element).
- **Must not look like:** ASTEROIDS or CENTIPEDE — the vector-era neighbours
  on black. Those draw objects floating in empty space; here every stroke is a
  wall of remembered sound, the board forgets on a timer, and nothing is drawn
  that a ping has not earned.
- **Ours:** original title, original lexicon (caves, eels, pearls, vents).

## Layout
- `sim.js` — the game: seeded cave gen, ping wavefronts (BFS that does not
  cross ROCK, lights cells as the wave arrives), fade memory, fixed-route
  ping-pong eels, pearls, vent descents, lives. Plain Node-importable.
- `index.jsx` — the shell: deferred-reveal renderer, fixed-timestep loop
  (`SIM_MS = 50`, sim runs 20/s), input, HUD, DEV hooks.
- `attract.js` — cycling attract copy.

## The planner (`planStep` / `planRun` in sim.js)
The gate's witness, the attract demo's script, AND the WATCH driver. A BFS over
(cell, move#) states where the eel timeline is EXACTLY `step()`'s ping-pong
transition — a legality window is only honest if it agrees with the sim. It
reads truth (it is a prover, not a player) but emits only arrows and pings on
the player's own cadence (`CFG.moveEvery`, `CFG.pingCd`), so the cave its
route lights is lit honestly.

## Distance cue (#2365)
A contact blip records `ring` — the wavefront delay (ping bucket) at which sound
physically touched the eel. That is knowledge, captured inside `light()` at the
same BFS arrival that lights the cell, so heat/pitch can read nearness without
the draw path ever touching a live eel cell. `contactHeat(ring)` (sim.js) is
the pure, strictly monotonic map 1 → 0.12 over `CFG.cueRange` rings; frozen by
mutant switch `CFG.cue`. The painter lerps the mark cold violet-blue → hot red
with it (thicker, haloed, fast-pulsing when hot), and `handleEvents` rings an
echo per contact — nearer returns read lower and stack two ticks.

## WATCH (#1637 batch 14)
Y seats `planStep` into the real `playerMove`/`ping` on the sim's own cadence
(`watchingRef` gates the play branch of `doSim`). Reactive per tick — honest
mid-cave. Any driving key or tap hands back (shared blips); the end of the run
releases the seat silently. DEV probes: `__sonarTest.watching()`,
`watchSfx()`, `hint()` (planner's next call).

The in-play pill is chrome over the pixel board: it sits dimmed (40%) while a
dive is live (#10415-2) — hover, focus, press and the seated TAKE state bring
it back to full, so the board owns the frame and the control is one gesture
away.

## Verify
```bash
npm run sonarcheck            # 281 checks: gen, wavefront honesty, determinism,
                              # eel timelines, distance-cue ring/heat (#2365),
                              # vent signal fresh/ghost/dark boundaries (#2367),
                              # attract showcase (#2383), vent-win crossings,
                              # DESCENT LAW (#10708): no wrap, pressure never
                              # easier, makeEels reads eelPressure, depths 5-6
                              # crossed clean by the planner
DEV_PORT=<p> npm run watchcheck -- --only sonar   # 182: seat pilot + source pins
DEV_PORT=<p> npm run sonarplay                    # real keys + pixels (#2365/#2367/#2383/#3713)
```

## The pearl's echo (#2601)
A wavefront that RE-ARRIVES at a pearl cell remembered-but-faded (the dim→
bright revival) pushes a `pearlEcho` event; the shell rings ONE low, flat
155 Hz sine — below the contact-blip floor (170 Hz) and the ping-sweep
landing (240 Hz), no sweep of its own — so the audio channel carries the
fresh/remembered distinction the pixels already make. The FIRST hearing and
an ordinary re-light of a still-fresh pearl stay silent. Pinned in
`sonarcheck` at the computed re-arrival tick plus both negatives; a
`pearlEcho:false` mutant and a shell-handler mutant die by name.

## The vent signal (#2367)
`ventSignal(g)` (sim.js) grades the vent cell through `known()`: 0 never heard,
1 remembered (dim ghost on canvas), 2 a front landed within `CFG.swirlFresh`
ticks — only then does the swirl ripple. The vent is fixed geometry, so
remembering it is ordinary knowledge; freshness is what keeps it *teaching*
("sound just confirmed this"). `sonarcheck` pins all three transitions to
computed wavefront ticks (ripple@arrival, ghost@arrival+swirlFresh+1, dark at
the fade edge) plus a re-hearing revival, and a `ventRipple:false` mutant dies
by name. Each live ping also strokes a faint expanding ring (with three trailing
echoes) from its source — the ring→distance mapping the #2365 heat cue leans on,
now visible; it draws from `gs.pings`, cells still light solely by BFS arrival.

## Water grain (#3713)
Water used to be one flat rgba fill per cell — beside the grained rock faces it
read like poster board (docs/ART.md bar 3). The fill now carries the same speck
family rock uses: a per-cell tonal drift (every lit cell sits on its own patch
of seabed, ±8 blue/green, riding the fade), two dim silt specks at hash offsets
while the cell is known, and a bright drift fleck gated to `fr` alone — so the
wavefront carries a little glitter through open water and it is gone once the
memory settles. Knowledge-only as ever: positions are per-cell constants, tones
read `mem` age, never truth. Kept under the pixel baselines it shares a canvas
with: the grain's red top stays far below the cold-mark floor (r ≥ 85), the silt
darkens `plain` where the ring-spike gate measures, and ghost pearl cells are
knowledge-dark so the branch never draws there. `sonarplay` pins it: any water
cell 3–8 rings from the diver whose knowledge age is settled (`memAge` 9–50 —
past stroke, trail and fresh shell, into readable brightness; `openAt` is
truth, harness eyes only, like `eels`), sampled in its interior, must show
≥3 distinct green levels; a flat fill shows one.

## The seed ledger made actionable (#2601 items 4+5)
The over screen printed `seed 636f6666` and the DEEP LOG printed one per row,
yet no key acted on any of it: `?seed=` (#1473) pinned EVERY dive with no way
back but editing the URL, and the just-finished seed was display-only. Now:

- **E / hold re-swims the finished seed.** On the over screen (after its 900 ms
  grace) `KeyE` starts a dive on `endRef.current` — the seed `finish()` just
  recorded. Touch has no E key, so the over-screen decision moved to
  pointerup: hold ≥600 ms re-swims, a tap keeps any-tap-to-attract. Caves are
  pure functions of seed+depth, so the replay is the SAME caves.
- **U pulls the pin.** The query pin is read ONCE at mount into `pinRef`;
  `KeyU` wherever the pin is felt clears it without starting a dive (any key
  on attract starts — the hatch had to be a non-starting key). Attract and
  over both announce the pin (`SEED xxxx PINNED — U UNPINS`) — an invisible
  pin is indistinguishable from a broken RNG.
- Keys chosen against live collisions: `KeyR`/`KeyG`/`KeyL` are already
  sonarplay's any-key drivers, so replay is E and unpin is U. DEV probes:
  `__sonarTest.pin()`, and `forceOver()` which only sets the sim's own death
  state — the live loop calls `finish()` itself (rig the setup, never the
  outcome). Pinned by `sonarplay` (§SEED LEDGER: pin announced + honored,
  E replay, hold replay, U unpin without start, random after U).

## The descent law (#10708)
The vent goes ONE depth deeper, forever: `nextDepth(d) = d + 1`, and the shell
reads that one function instead of wrapping at an old `MAX_DEPTH = 4`. The
wrap sent a carried run — score and lives riding on — back to depth 1's TWO
slow eels after depth 4's fast patrols: the promised "next, darker depth"
turned brighter at the top, and nothing escalated past 4. The eel pressure
curve is now one function both `makeEels` and the checks read:
`eelPressure(depth)` = count `min(1+depth, 6)`, step interval
`max(3, 8-depth)` — strictly never easier per depth, climbing to the map's
fair ceiling (six patrols at 3-tick steps) and plateauing there rather than
resetting. `sonarcheck`'s DESCENT LAW section pins no-wrap, monotone pressure,
the depth-5 escalation over depth 4, the ceiling, `makeEels` reading the
curve, and ten clean planner crossings at depths 5-6 (prove-red: floor 4
instead of 3 reddens the escalation pin).

## Honest gaps
- **CLOSED by #12822 (scout round 2, slot c):** the bite was invisible — a hit
  rang its sound and a phone buzz and nothing else: no flash, no shake, no
  invulnerability cue, and the diver kept swimming the exact same sprite in place
  while the eel that ate him was still on top of him. A hit now throws a warm
  flash disc over the diver's own cell (the touched cell is knowledge the contact
  blip already gave the player), shakes the board for 320 ms and pulses a warm
  hurt ring around his cell for the grace window — light added at the player
  cell, never darkness taken from a sampled one.
- **CLOSED by #12822 (scout round 2, slot c):** the run ended on a hard cut —
  `die` rang its sound and the over card was up on the same frame, so the death
  had no beat at all. It now gets 700 ms: the frozen tableau holds while the lamp
  pool fades with the sinking sprite (the read that works on a dark board, where
  a dim plate over black water is invisible), a burst of regulator bubbles rises
  and the water dims under the card.
- **CLOSED by #10708 (scout round 1, slot e):** the descent wrapped at
  DEPTH 4 — a carried run returned to depth 1's two slow eels while the HUD
  counted BACKWARDS and the score rode on; the "next, darker depth" promise
  inverted into an easier depth at the top. Built this session: depth climbs
  forever and the eel curve compounds to its ceiling (see The descent law).
- **CLOSED by #10745 (POLISH stage, slot c):** the phone-portrait HUD row
  wrapped mid-label at 390 px — "DEPTH / 1" and "PEARLS / 0/14" split across
  two lines with the value stranded under the label. The phone base is now
  compact (gap-2, text-xs labels, w-16 meter, text-base score) with
  whitespace-nowrap on every label and the meter as the only shrink target;
  sm: restores the desktop row exactly. Measured: one line at 390×844 and
  360×800, worst-case row fits at 360 px with the meter full.
- **CLOSED by #10749 (POLISH round 2, slot b):** the all-pearls +150 bonus
  fired as a silent score jump — `touchCell` added it with no event, no sound,
  no toast, so a player who cleared the cave's last pearl heard only the
  ordinary pearl chime and could never tell the bonus exists. The sim now emits
  `pearlBonus` on the taking tick; the shell rings a rising triangle sweep
  (523→1568 Hz) under a sustained C6 tone and shows its own amber
  "CAVE CLEARED +150" toast below the descent one (the main toast's text is
  JSX-static, so the bonus cannot reuse it without a text race). `sonarcheck`
  pins the event — exactly once, on the completion walk — and the shell wiring,
  the same law as `pearlEcho`.
- **CLOSED by #10749 (POLISH round 2, slot b):** a first death at zero points
  rendered DEEP LOG as an empty framed box — a record header with no records
  read as broken chrome (the board only logs scores > 0). The empty state now
  says why: "no dives logged — score a pearl (50) to earn a row".
- **CLOSED by #2365:** eels telegraph only via contacts; no distance cue on a
  ping's first lit ring — contacts now carry the ring that lit them and
  heat/pitch maps nearness (#2365).
- **CLOSED by #2367:** the vent swirl was drawn as soon as its cell was known —
  it now ripples only on a fresh front and ghosts otherwise; the ping ring
  teaches the distance mapping in pixels.
- **CLOSED by #2601:** the remembered pearl was a static 2×2 dot at α 0.34 —
  terrain-noise-quiet. The ghost is now a hollow ring (r 4.5) with a slow
  2-phase shimmer α 0.30–0.58: terrain never outlines (the glyph vocabulary is
  the same as the vent/eel marks), hollow-vs-solid keeps it under the fresh
  bead, and the whole band rides inside `sonarplay`'s dim window while staying
  below the bright floor (α 0.745) — so a ghost can neither hide nor read
  fresh. The descent toast teaches the sim's own reset law ("THE MAP FORGETS")
  and `sonarcheck` proves the wipe (new depth ⇒ knowledge-zero).
- **CLOSED by #10415 (rung-3 polish pass):** at 16px the fresh bead read as a
  near-flat pink smear and the ghost ring never read on the fade frame. The
  bead's gradient stops now ride at full alpha with a 1px full-alpha deep-rose
  rim (r 4.3) closing the circle — the hard edge is the mark-glyph vocabulary,
  and the dark rim is the counterweight that makes the white core read bright.
  The ghost keeps its hollow shimmer (band raised 0.42–0.62, still inside the
  dim window: composited R ≤ 170 ⇒ α ≤ 0.667, far below the bright floor) and
  gains a 1px deep-shadow halo under the band — a hard edge on any ground that
  composites below the dim window's green floor, so it adds legibility without
  adding countable light. `sonarplay` 45/45 unchanged.

## Remaining polish candidates (#2367 follow-ups)
- **CLOSED by #2383:** colourblind SHAPE cue on the heat mark — a hot mark
  grows a second stroke (a chevron fully below row 10 of its cell; cold stay
  single), pinned in `sonarplay` by counting lower-band red pixels; haptics —
  short pulse on a hot contact, long on a hit, `navigator.vibrate` gated
  behind the harness contract (`window.__game` present ⇒ motors silent, every
  intended pulse logged to the DEV probe `haptics()`); attract showcase —
  `attractJoinAt()` joins the proven replay `ATTRACT_LEAD` ticks before its
  first NEAR contact so a five-second viewer watches a hot mark land (the
  join runs the script itself, no commands added; `sonarcheck` pins the
  aim and a `attractJoin:false` mutant dies).

## Diver fidelity (#6148)
- The diver used to be a static blob regardless of which way he swam. He now
  faces the direction of his last successful stroke and kicks on the move
  cadence (fins cycle power/recovery/glide for 8 ticks after each stroke, then
  settle into an idle breath-bob). Facing and kick phase are closure vars
  (`face`, `moveT`) written by `movePlayer` and reset in `loadDepth` — never
  sim state, so `stateHash`/replays/sonarcheck are untouched. Paint stays in
  the existing rect+arc vocabulary at the same α bands (glow 0.16), so the
  `sonarcheck` α-window checks keep passing.

## Remaining polish candidates (#2383 follow-ups)
- Attract could also surface the SHAPE cue in copy (a cycling line about the
  chevron), if the heat cue gets adopted widely.
