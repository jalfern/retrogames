# SUPER MARIO BROS (ORIGINAL) — the museum one-shot build

The registry's `hidden: true` entry: the pristine first-pass engine generated in
a single prompt before any iteration, reachable from the main Mario title's
Options menu (`?`). It plays end to end (1-1 overworld, 1-2 underground, flag,
castle) and takes art passes like any other title (#6686, #7876, #8827, #9736).

## Look page (ART.md Rule 1, written with the #9736 art pass)

- **What the player should remember seeing:** a 256x240 NES window — banded
  blue sky with dithered seams, a brick ground band, and a small red-capped
  runner stomping goombas between a black HUD band of pixel glyphs above and a
  black bottom band carrying the museum chip (#12559).
- **Technique:** code pixel sprites at the original's resolution — 16px tiles,
  1px/2px rect strokes, stepped-lobe scenery unions, a 5x7 glyph font for every
  string. Never ripped art; the named classic is the bar for feel, never a
  model sheet.
- **Palette and light:** flat noon daylight — the sky blue #5c94fc family in
  four banded steps, brick orange #c84c0c for ground and brick, NES green
  #00a800 for scenery. No night, no glow: the era's light is flat and bright.
- **The one thing that gets real care:** the coin's spin — an octagonal yellow
  face with an embossed dark ring inset 1px, narrowing to dark-edged slivers
  and a thin edge bar; the same sprite draws in the world and in the HUD
  counter (#9736).
- **What it must not look like:** SUPER MARIO, the sibling main title — this
  one keeps the framer of the pre-iteration build; and BOULDER DASH, whose
  horizon is its own letterbox grammar rather than the cart's brick-and-?
  language.
- **Ours:** engine, glyphs, scenery and spin language are all generated in
  code from the era's rules; nothing is copied from the original's sprites.

## Engine notes

- One `useEffect` loop, fixed timestep (`FIXED_DT = 1000/60`), scaling the
  256x240 viewBox to fit with letterbox bands; `imageSmoothingEnabled = false`.
- Tiles: GROUND/BRICK/QUESTION/SOLID/USED/PIPE on a 15-row grid; two levels
  (`LEVEL_1` overworld, `LEVEL_2` underground) built from compact def tables.
- All text draws through the `GLYPHS` 5x7 bitmap font (`drawText`), never
  `ctx.fillText` — one stroke language across HUD, attract and popups.
- Decor parallax: far hazy cloud band at 0.2x, sky clouds at 0.4x with slow
  wind, hill mounds at 0.55x seated on the ground line (#7876), bushes and
  clouds in the foreground plane. Decor draws behind tiles; no gameplay effect.
- Juice: the `OUCH!` hit popup, invulnerability blink, coin/HUD spin, goomba
  squash frame, flag slide and castle at the level end. Sound follows the
  cart's signature moments (#9811): the stomp chain rises a semitone per
  consecutive air-stomp and resets on landing, and the 100-coin 1-UP plays
  the rising-arpeggio jingle shared with the sibling title.
- Shell plumbing: attract first (any key or tap starts), `?` PauseOverlay via
  the registry entry, `VirtualControls` with the stick pad + jump/run faces
  and `tapStart`, footer opted out (`footer: 'none'`, #6684), top HUD band
  (`topHud: true`, #4715) so the in-canvas band owns its corners.
- Bottom band (#12559 art pass): the museum chip ("ORIGINAL ONE-SHOT BUILD ·
  PRESS ? FOR MENU") draws in-canvas as a 10px black band at the canvas foot in
  every state — one centred line of the 5x7 glyph font — replacing the fixed
  DOM strip (`fixed inset-x-0 bottom-2`, black/40) that veiled the ground band
  on desktop and floated off the letterbox on phone. The sibling's #5492
  pattern this entry's registry comment already declares; the ground's sunlit
  course stays fully above the band.
- Fire form (#10349): the item table gains flower slots (1-1 cols 22 row 5 and
  78, 1-2 cols 18 and 104; a flower block hands a small Mario the mushroom
  instead — the cart's rule). Fire Mario swaps hat and shirt to white and the
  overalls to red, and the run button (the cart's B) throws a bouncing
  fireball, two in flight on a 16-tick cooldown; a hit takes fire straight to
  small. Flower and fireball draw in this build's 1px/2px grammar from its own
  palette (shroom red ring, coin-yellow core), never the sibling's sprites.
- Piranha plants (#10383): 1-2's pipes are no longer inert — the build's three
  pipes (cols 35, 128 and the exit 168) carry plants on a RISE 22 / OUT 72 /
  SINK 22 / GONE 64 tick cycle (~3.2 s), staggered by the level def's `delay`
  so they never breathe in sync. The cart's gate holds a plant while Mario
  stands on or beside its pipe (the rise freezes; a plant already out keeps
  its cycle); the hitbox is exactly the emerged part (`h = round(26 · out)`,
  the sprite clipped at the pipe top from the same number), so a retracted
  plant touches nothing and standing on a pipe lip is safe right up until the
  head breaks the surface. Never stompable, shell-immune; fire kills for 200
  and the plant is gone for good. Spawn scans the grid for the pipe top —
  never a hard-coded height. 1-1 stays plant-free (the cart's faithfulness).
  The exit pipe's plant slides home (retracts 2 px/frame) during the pipe
  descent (#10405), whose descend branch freezes every other enemy.
  `__feedbackInfo` carries `plants`/`plantOut` for live proofs.
- Starman (#10394): one hidden brick slot per level — 1-1 col 20 row 9 and
  1-2 col 17 row 9, the first bricks a plain jump's head-hit actually reaches
  (the two-tier clusters shield their upper rows). The star pops out and walks
  off the brick mushroom-style — hopping only on ground-level solids, because
  a star that bounced in place on the brick could never be grabbed (the
  head-bump parks Mario's head under it and the cluster rows pocket it). The
  window runs 600 ticks (~10 s): enemy contact flips any enemy for 100/200,
  plant contact deletes it for 200, pits and the clock still kill — the window
  is enemy immunity, not a force field. A 16-note pentatonic run through
  `audioController.playTone` every 5 ticks rides the update path, so death,
  clear and pause all stop it; Mario flashes the fire palette every 4 ticks.
  `__feedbackInfo` carries `star`/`stars`/`starX`/`foes` for live proofs.

## Verify

- `npm run mariocheck` — the SIBLING title's (SUPER MARIO) menu/boot check;
  it does not boot this build (its URL default is `/retrogames/mario`).
- This build's proof: `__feedbackInfo` carries `plants`/`plantOut` (#10383) —
  the cycle, the gate and the fire kill are read from there on a live page —
  plus `node scripts/shot.mjs` captures below.
- The Starman proof (#10394): `star`/`stars`/`starX`/`foes` in
  `__feedbackInfo` — brick yield, the walk-off, the contact grab, the contact
  kills and the pit-still-kills rule are read from there on a live page
  (five legs on real keys; TEMP-PROOF scene patches only, reverted before push).
- `npm run lint:mario` — the scoped gate covering this directory.
- Visual: `node scripts/shot.mjs --url http://localhost:$DEV_PORT/retrogames/mario-classic --out x.png --w 1280 --h 720 --scale 1` (attract: add `--no-start`).

## Honest gaps vs the original

Ranked from the #9736 art-pass critique; all five gaps have shipped:

(The attract-cycling gap — #9736 gap 5, ART.md bar 6 — was measured on a
real run in #9811: tick advances at 59.6/s through attract, the plate region
is pixel-identical within a beat (diff 0.00), changes across messages (diff
14–32), and the coin/white blink swaps colour inside the last message (diff
2.56) — 150 ticks per message, three messages, a 7.5 s cycle. Verified, no
code change.)

(The motion-set gap shipped in #9741: the jump arc split into a rise spread and
a fall stride — arms lifted a notch, one knee tucked, the other leg reaching —
and death got a real animation: a 12-tick freeze on the stiff arms-up pose, the
pop, then a flailing tumble (arms and legs alternating every 4 ticks) out of
frame. Big and small share the pose language; same palette, same 1px/2px
grammar. Walk cadence already scales with speed (`anim += |vx|`), so the run
frames needed no new art.)

(The goomba's-eyes gap shipped in #9788: the era's face — smaller angled
whites (a 3x2 block with a 1px outer-top step, 7 px of white per eye where the
stare carried 12) under a two-step brow that slopes down toward the middle,
the pupil riding the inner edge under the brow's inner tip. Same palette, same
1px/2px grammar; the stare became a scowl. Before/after in the PR.)

(The hills/bushes interior shipped in #9807: the mound wears a 2px cap-green
ridge tracing its contour 3px under the sunlit band, plus a staggered 1px
dot lattice in fixed 4px rows on the face — the tile-stipple order the era
draws with, clipped 7px under the contour so the taper keeps a clean rim; the
bush sits on a 2px pipe-dark base course where it meets the ground. Same
palette, same 1px/2px grammar, one batched path fill per mound; before/after
in the PR.

### Round 1 scout (#10349, slot d, 2026-12-23) — new gaps, ranked

Played as a player on real keys (desktop + phone 390x844 + landscape 844x390,
zero page errors) and compared the item/enemy tables against the cart.

1. **No Fire Flower, Fire Mario or fireballs — SHIPPED (#10355).** The cart holds flower slots in
   both levels (1-1: the triangle's top block and the ? after the first pit;
   1-2: three mushroom/flower blocks); here every ? block was coin but four
   mushroom slots. The phone pad even labeled its A face FIRE — a verb this
   title never had. Fire Mario is the named game's half of its power-up table.
2. **1-2's pipes are inert — no piranha plants — SHIPPED (#10383).** The cart puts four plants in
   1-2 (the mid-level pipe trio plus the exit pipe); they rise and sink on a
   timer, never emerge while Mario stands on or beside the pipe, cannot be
   stomped and die only to fire or invincibility. Every pipe in both levels
   here is a pure obstacle. (1-1's plant-free pipes are faithful: the cart's
   1-1 is the one level without plants.)
3. **No Starman — SHIPPED (#10394).** The cart hides one in a brick in each of 1-1 and 1-2 —
   ~10 s of invincibility with its own music. No invincible form exists here.
4. **1-2 ends on an invisible tripwire, not a pipe you enter — SHIPPED (#10405).**
   The cart's exit is a pipe Mario descends into, with an overworld coda ending
   at a flagpole. Here: contact with the col-168 pipe starts a four-beat script
   (hop onto the lip, sink behind a rim clip, hang, load a sky coda whose
   flagpole clear is 1-1's clear); `levelIndex` stays 1, so the clear's
   end-of-level branch still lands on the win screen and a death in the coda
   restarts all of 1-2 — no checkpoint, the cart's rule. The same PR fixed
   `drawFlag`/`drawCastle` drawing world x in view space, so the pole and
   castle now draw at every level's end.
5. **1-2's roster is short of the cart's — SHIPPED (#10441).** One red Koopa that turns at ledge
   edges (green koopas walk off) and the DK-style rising/falling lifts between
   the gaps; here every koopa is a green ledge-walker and nothing moves.

(Gap 1 shipped with the #10349 PR: flower slots in the item table with the
cart's small-Mario rule, the white-and-red fire form, bouncing fireballs on
the run button — two in flight, 16-tick cooldown — fire-takes-a-hit-straight-
to-small. The pad's A-face relabel (the face says FIRE but the button jumps)
is split into a follow-up so this PR stays out of the registry's all-game
sweep.))

(Gap 3 shipped with the #10394 PR: the cart's hide-in-a-brick rule with the
build's own geometry — the star lives in the first brick a plain jump's
head-hit reaches (1-1 col 20 row 9, 1-2 col 17 row 9), because the two-tier
clusters shield their upper rows; it pops out and walks off the brick
mushroom-style, 600-tick window, contact flips enemies and deletes plants,
pits and the clock still kill, the 16-note run rides the update path so every
state change stops it, and Mario flashes the fire palette every 4 ticks. The
live proof also exposed a pre-existing flip-body bug (from #19): knocked-away
enemies rocketed upward and stayed alive forever — they now fall off-screen
and die, which the shell sweep always meant.)

(Gap 5 shipped with the #10441 PR: the cart's end gap whole — cols 152-163
carve a pit with the 4-col island as its stepping stone, one red Koopa
patrols the island and turns at its ledges (the cart's rule: reds turn,
greens walk off; its shell and rim wear Mario's reds, no new palette
entries), and two 32x8 lifts run counter-phase — the left descending from
the top, the right ascending from the bottom, identical 120px spans at
0.75 px/tick. The lifts are one-way platforms: a rise passes through from
below, a fall lands, and the rider takes the lift's exact displacement
every tick, which carries him through the wrap jump at the ends too. The
coda loads lift-free. `npm run smccheck` pins both rules off the DEV hook.)

### Round 2 scout (#12861, slot e, 2026-12-31) — new gaps, ranked

Played as a player on real keys — a desktop 1280x720 full flow (attract cycle:
the plate swaps and the clouds drift; a 1-1 mechanics tour; flag → 1-2; plants
rising and sinking on their pipes; the exit-pipe descent → coda → win screen)
and phone 390x844 + 844x390 on CDP touch (tap-to-start, stick drag, the JUMP
and RUN faces); zero page errors on every leg. Variable jump measured live
(+62 px on a tap, +105 px held), stomp and shell-kick scoring confirmed.

1. **A death did not restart the level pristine — SHIPPED (#12861).** The cart
   (and the sibling's `loadRoom(level, false)`) restarts a death with the level
   as it was left the factory: spent blocks and star bricks come back, star
   slots reopen, Mario is small again — while score and coins carry (they reset
   only on game over). Here the grid mutated in place and `loadLevel` never
   restored it, so a block spent in a run stayed spent across deaths AND game
   -over restarts, and big/fire rode through the death. Fixed: `buildLevel`
   snapshots the pristine grid; death and `resetGame` reload with `fresh`
   (grid restored, `starTaken` reopened, Mario small). Proof: `npm run
   smccheck`'s `[death]` section — nine pins from the mushroom chase to the
   game-over restart, proved able to fail by dropping `fresh` (three red).
2. **No level music — the levels are sfx-only — SHIPPED (#12890).** The cart's
   levels carry their themes (overworld, underground, the Starman's); the sibling
   title synthesizes all three beds through the house `audioController.startMusic`,
   and the MUSIC table is house-original work (its header law: never a
   transcription). This build never called `startMusic` — every second of play
   was action sfx. Shipped the sibling's way: `loadLevel`/`loadCoda` start the
   room's bed (1-1 overworld, 1-2 underground, the sky coda overworld), the
   Starman window swaps in the house `star` bed and hands the room's bed back
   on expiry (the old 16-note pentatonic scheduler is gone — one bed, no
   parallel voice), and death / flag clear / the pipe descent stop the music so
   their jingles ride silence. No cart melody was transcribed. Proof: `npm run
   smccheck`'s `[music]` section reads `__smcTest.musicState()` through a real
   run — bed on load, underground in 1-2, the star swap, and the stops.
3. ~~**Flat stomp/shell scoring — no cart chain.**~~ **SHIPPED (#12931).** The
   cart's escalation is now the spec: consecutive air-kills without a landing
   pay `STOMP_POINTS` = 100 → 200 → 400 → 500 → 800 → 1000 → 2000 → 4000 →
   8000 and the 10th pays a 1-UP, per the cabinet table (#9893 sibling law).
   Chain partners: goomba stomp, koopa stomp → shell, airborne fireball kills;
   landing, death and warp reset the chain. Grounded fireball kills pay a flat
   200, shell kick/bump and shell wipes stay flat (400/200), plant-fire and
   star kills stay flat — only the stomp/air-fire chain escalates. #9811's
   semitone rise is preserved: `stompSound` reads `min(chain, 8)`, so the
   pitch still climbs for the first 8 kills while the price keeps climbing.
   Proof: `npm run smccheck`'s `[chain]` section — three legs (unseeded stomp
   pays 100 chain 1; a mid-air-seeded 9th kill pays 8000 + 1-UP; a grounded
   fireball throw pays flat 200, chain 0), plus a mutation run that flattens
   `chainScore` and reddens the two escalation legs.
4. **No skid on a turn at speed — SHIPPED (#12959).** The cart's signature
   feel: Mario decelerates with a skid pose when he reverses at run speed.
   Here a direction change was instant — no skid state existed in the code.
   Shipped: reversing above the walk cap (SKID_MIN 2.0, over WALK_MAX 1.9 — a
   walk turn never reaches it) latches a brake; facing flips on the press as
   the cart's, vx keeps its old sign and decays at SKID_DECEL 0.8 (faster than
   friction's 0.86 coast) until it crosses zero, then the new direction
   accelerates away. The latch holds a skid pose (front arm thrown forward at
   chest height, back trailing low, braced stance — both scales) and a one-shot
   descending chirp; airborne, released or re-pressed, it drops straight back
   to normal control, and the pipe descent never rides the brake. Proof:
   `npm run smccheck`'s `[skid]` section — three legs read off the vx/facing/
   latch telemetry (the run-speed latch with the slide observed across frames,
   the release through zero into the new direction, and the walk-turn control
   that never latches), star-covered so the level's early goombas can't
   interrupt.

(Round 1's five gaps stand shipped as marked above; this round found four new
bullets and all four have shipped (#12861, #12890, #12931, #12959). Ruled out by play, not
filed: the goomba
deaths during blind chase legs (goombas bounce off the col-128 pipe and walk
right at 0.6 px/t — the cart's law, driver error), the power-up mechanics
(mushroom → big, flower → fire for small Mario, the star — all live in code
and pinned by round 1; the probe failures were goomba traffic), and the
game-over → key → restart flow (it ran the cart's rule exactly).)
