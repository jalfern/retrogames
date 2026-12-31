# DIG DUG (`/dig-dug`)

## Look page (ART.md Rule 1, #9118)

- **Remember seeing:** a digger carving glowing cave tunnels through four
  bands of night-lit strata, harpooning round masked/snouted enemies that
  wobble-walk away from the pump.
- **Technique:** flat shapes at the original's 288x224, no smoothing — balls,
  plates and 1px strokes, not sprite sheets.
- **Palette and light:** night, because the dig is the story: a starfield over
  indigo sky (`#06061a→#241e4c`) with a pixel moon; the earth carries the game
  in four warm strata under a grass horizon; cave walls stay near-black
  (`#171126`) so carved tunnels read as light in the mass.
- **Hurt is a pose:** the digger's death is a stagger-flash with the pump
  wrenched overhead, the wrench dropping and bouncing, the suit folding to the
  knees with the dome tipped off, and shards settling before the flash ring
  closes the beat (ART.md rule 2's hurt pose; the old single ring read as a
  stray blob in the sky band).
- **One thing that gets real care:** the dirt itself — hash-grained speckles
  (every third one a 2x2 clump with a lit crown or shadowed base), strata
  seams that wander ±1px per column like geology, and filleted tunnel walls so
  every dug cell continues the earth's grain instead of tiling a wallpaper
  (QA #12782).
- **Not this:** BOULDER DASH's uniform brown pit and LODE RUNNER's brick
  vaults — both are single-material mazes; DIG DUG's identity is the layered
  strata and the night above them.
- **Ours:** the digger is a blue-suited pump jockey with a steel harpoon and
  a white dome, and a yellow wind sash off the back of the dome that flutters
  while he moves and settles straight at rest (ART.md rule 2's trailing
  element; it only shows in open space, never buried in the strata); the
  Pooka is a masked orange ball, the Fygar a crested green snout-ball. Our own
  cast, the classic is only the bar for feel.

The 1982 Namco pump: dig tunnels, harpoon and inflate the Pookas until they
pop, drop the boulders, and catch the last one running. Every rule lives in
`sim.js` — a pure `(state, input)` step with zero DOM and zero `Math.random`
(spawn order rotates by seed), so `npm run dugcheck` audits the round the
player actually gets, in plain Node.

## File boundaries

- `sim.js` — the grid, harpoon/pump, enemies, Fygar fire, rocks, veggies,
  rounds, `stateHash`.
- `planner.js` — the autopilot: a forward **rollout** of the real sim scores
  every move (the model is the game, not a hand-drawn threat ring). The
  attract demo replays this exact proven run, tick for tick.
- `levels.js` — the three authored round rosters plus the endless-round
  generator (`makeRound`/`roundAt`): rounds 4+ are seeded, and the late-round
  escalations (cap 4 at round 13, +8% pace at round 37) live in `roundAt`.
- `index.jsx` — the shell: fixed 288x224, fixed timestep, attract/over
  screens, the `__dugTest` DEV hook, DebugKit panel.
- `scripts/dugcheck.mjs` — the Node gate (static CI). Run `-- --mutate` for
  the mutant arm.

## Load-bearing rules

1. **The pump chain is a stage machine.** Hook a SOLID enemy (stage 1), each
   further pump press inflates one stage, stage 4 pops, open-air kills pay
   half of layer 0 (`300/2 = 150` for a Fygar — the number Jon's QA note
   caught floating over the attract title), deep dirt pays the classic big
   numbers (Fygar layer 3 = 1200). Ghost (underground) enemies cannot be
   hooked. Each stage pin is against a literal number in `dugcheck`.
2. **Rocks fall only when their support column empties**, crush everything
   they pass (`300 * (layer+1) * n` each), and veggies sprout only after the
   SECOND dropped rock.
3. **Fygar fire runs straight down the row and PENETRATES dirt** (the
   original's documented rule: "his flames can penetrate solid dirt",
   arcade-history.com) — dirt is not cover; only leaving the row or hiding
   behind a HELD rock works. The jet also reaches down the full row
   (`fireMax` = field width, was a truncated 96px stub). The last survivor
   re-inflates, drops the harpoon and flees to the top corner.
4. **Spawns never stack.** Two live enemies on one tile read as a single
   blob (the round-2 double Fygar sat stacked ~70 ticks before splitting).
   A spawn therefore rotates to the nearest clear air column and retries next
   tick if all three are occupied — `dugcheck` replays all 9 graded runs and
   fails on any pair within 6px for 10+ consecutive ticks (side-by-side
   tunnel walking is legitimate and is not flagged).
5. **The pilot dodges with the game itself.** Every dodge/approach step is a
   48-tick rollout of the real `step()` with the move held: a hunter rounding
   the corner, Fygar fire, a rock on the column — all of it is the game, so
   the check demands a deathless full clear on every spawn rotation (seeds
   0-8), plus the lives-1 slack on round 1. The v1 flood-scored dodger lost
   on six of nine rotations because it only saw dirt.
6. **The dig is endless (#10871).** Clearing a round always starts the next —
   rounds 1-3 are the authored rosters, round 4+ come from the fnv-seeded
   generator (`makeRound`), which holds the same geometry invariants the
   authored rounds do (rocks hang in rows 4-9 one per column, every veggie
   spot dug-reachable). "THE DIG IS DONE" at the end of round 3 is a milestone
   fanfare, not an end; the field escalates to four enemies at round 13 and
   the pace steps up 8% at round 37, matching the original's loop. `roundAt`
   passes the authored rounds through byte-for-byte, so the deathless pilot
   grading is untouched.

## Honest deviations / known gaps (the QA lane's starting list)

- Enemies spawn from the air row in three seeded corner columns, not from the
  original's ground holes; the last survivor's corner lap is a simplification
  of the original's re-entry.
- No 2-player hot-seat, no hi-score table beyond the local 8-entry board.
- Bonus veggies follow the original's rule: they sprout after the second
  dropped rock, must be reached before they disappear (blink in the last two
  seconds, then gone for the round), and pay the documented ladder — 200
  garlic up to the 8000 pineapple, which the original only serves from round
  17 on (Internet Archive arcade_digdug). Only that round-17 gate is
  documented; the mid-tier windows (low tiers rounds 0–8, mid tiers 9–16)
  are a calibration choice. (#10870)
- ~~The dig ends at round 3~~ — fixed by #10871: rounds loop forever like the
  original, with the roster escalating after round 12 and the pace after 36;
  "THE DIG IS DONE" is a milestone, and every finished run now posts to the
  local board with its depth.
- Music/SFX are synthesized riffs in the original's rhythm, not the Namco
  melodies (per the no-assets rule).
- The pilot is the demo, not a promise about player deaths: a fresh human
  game starts with 3 lives and the classic's death/restart loop.

## Round-2 scout (#12611) — still open

Played as a player would on desktop and at phone size (390×844) against the
1982 Namco original and `docs/ART.md`. Fixed this round: **Fygar's fire now
penetrates dirt** (see mechanics note 3 above — the jet runs the full row and
a dirt wall is no longer cover; `dugcheck` pins both the kill-through-dirt
and the held-rock cover). Still open, player-visible, filed as follow-ups:

- ~~**A buried ghost cannot hurt you.**~~ **Fixed in #12614**: in the 1982
  cabinet the eyes-only form still kills on contact (the NES port softened
  this), and so does this one — `dugcheck` pins both the contact kill and the
  far-away harmless case, and the pilot treats ghosts as lethal. Ghosts stay
  un-harpoonable and cannot breathe flame, as in the arcade.
- ~~**Escaping the last enemy costs nothing.**~~ **Fixed in #12615**: the
  escape now docks the points the kill would have paid — the forfeited
  potential (`PUMP_POINTS[kind]` at the air row, half of layer 0: 100 pooka,
  150 fygar), floored at 0, with a red delta and down-sweep at the exit
  corner. No source documents a flat deduction, so the forfeited potential
  **is** the rule; `dugcheck` pins the drop, the floor and the re-entry.
- ~~**Fygar gives no wind-up before breathing.**~~ **Fixed in #12616**: the
  dragon now flares its crest spines (`#ffd23f`/`#ff5d2f`, alternating every
  4 ticks) with a pulsing mouth glow for the last `CFG.tell` = 24 ticks before
  the jet, plus a rising sawtooth charge sweep. The tell **eats into** the
  breath cooldown — `breathT` still hits 0 on the authored per-round cadence
  (320/220/190), so the rhythm is unchanged and the hazard just becomes
  readable. `dugcheck` pins the lead time, the cooldown eat-in and that
  digging on the tell clears the jet.

## Attract band (art pass, #4207)

- **Clean attract band** — the demo's live SCORE/HI row ghosted digits between
  the big title glyphs through the dim (text under text, ART.md rule 6).
  Attract suppresses the live band; the play screen still carries 1UP / HI /
  round / lives / kills. `dugcheck` pins the suppression.
- **One message at a time** — the attract now cycles a single informational
  line (`cycleAttract`, 144-tick holds) instead of stacking PUMP/DEMO lines;
  the WATCH hint and the WATCH button live in the DOM overlay (one hint, one
  button), not on the canvas — the canvas keeps the title, the cycling line
  and the blinking start prompt.
