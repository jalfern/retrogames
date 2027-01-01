# CENTIPEDE — engine notes

Atari 1981. A ten-segment centipede descends through a mushroom garden,
bouncing off anything it touches; you're the zapper at the bottom. Since
#3604 the garden walks: a spider eats it, a scorpion poisons it, and a
flea answers anyone foolish enough to fire into empty sky.

## The look (#8670 art pass — new page; the game predates rule 1)

- **What the player should remember seeing:** a night garden where the
  toadstools glow like lamp-light and one white zapper glides over the pad
  trailing spent sparks.
- **Technique:** chunky 16px pixel sprites over a near-black gradient
  garden; everything generated in code, no assets.
- **Palette and light:** no moon — the garden lights itself. Cap colors carry
  the laws (violet full, then teal → amber → pink as the cap is chewed down,
  red scorpion venom, green the chain's body), cream stems, an earth-and-grass
  strip under the pad — a readable ground plane, not a whisper: the earth wears
  three strata, topsoil catching the light over mid soil over a darkest foot,
  the seams dithered in 1px checks and worked furrows cutting the mid band
  (#11147), seeded clods keep the grain, and the turf is a tufted blade wall
  (#12222 gap 3): seeded tufts 8–16px wide with 5–9px of bare soil between,
  each an arch of 2px blades at quantised 4–9px heights (edges low, crest
  high), every blade a light-from-above ladder — dark base into the soil,
  mid body a step above the topsoil, one lit tip row — so the horizon wears
  a jagged crest line instead of a flat fringe; a doubled lit rim still
  marks the horizon behind the tufts (#10121);
  spore dither and stalk silhouettes give the mid-field depth. Every cap hangs its own lamp-glow halo in its hue (#10089 art pass) —
  the garden lights itself from within, caps included. The halo wears stepped
  bands with checker-dithered seams (#11123): lamp-light in the frame's pixel
  language, a tight ring so clover neighbours stay separate lamps, not bokeh.
- **The caps are toadstools, not dots (#12222 gap 2):** the silhouette leads,
  the halo no longer does. A lip overhangs the cap body a pixel a side — a lit
  top row over a dark underside row — one shade step falls where the lip
  shadows the stem, and the stem flares at its base into the garden, so a cap
  plants in the field instead of floating over it. The halo keeps its law: the
  garden lights itself from within; the shape leads it.
- **The chain reads as a body, not a bar (#11138):** every segment carries a
  light-from-above ladder at 1x — a lite crest on the dome, a checker-dithered
  seam into the mid body, a dark under-shadow band at the floor — and the leg
  pairs swap planted/lifted on a gait clock phase-offset per segment, so the
  stride wave travels down the chain instead of hiding under the neighbour's
  body. The corner highlight vanished at cabinet scale; the ladder is what the
  eye lands on.
- **The menagerie reads as characters, not specks (#12222 gap 4):** at 1x the
  scorpion is a plated carapace on the light ladder — dark underside, mid
  body, lit crest, two dark seams splitting the abdomen — with its tail
  curled over the back in three lit joints and the stinger hooked forward
  with a wet tip, and claws that open and snap on the gait clock so the
  reach reads as grip; the flea dives head-first: an arched hump back over a
  lit crest, jaw and teal eye leading the drop, antennae feeling ahead, one
  folded spring leg per side extending on the hop clock with a one-pixel bob
  so the fall pulses. Render-only — both stay inside the 16px cell the
  collision code tests.
- **The one thing that gets real care:** the zapper's glide (ART.md rule 2) —
  it leans into travel, a thrust plume flickers under the skirt while moving,
  spent sparks settle and fade after the motion ends; the life pips stay
  still, so the live ship reads apart from them. At rest the body carries a
  teal canopy window and the skirt flares into dark fin tips, so phone scale
  reads a character, not a white cluster (#10121).at a glance.
- **What it must not look like:** SPACE INVADERS (a static grid shooter on a
  void) nor ARKANOID (a glass playfield with no ground) — this garden has a
  floor, air and inhabitants, and its hero moves like a character, not a
  cursor.

## Rules that are load-bearing
- **Arcade point table**: head 100, body 10, destroyed mushroom 1
  (`scoreForSegment` / `MUSHROOM_POINTS` in `sim.js`). Pre-batch the port's
  `state.score` was dead code — centipedechek pins every line that pays.
- **Chain rule**: every cut turns the shot segment into a mushroom *and the
  segment behind the gap becomes a new head* (heads visibly carry eyes).
  The pre-batch code punted ("keep it simple"); the law now pins the line.
- Three lives. A touch costs one: the zapper returns to the bottom pad after
  ~1 s dark with ~1.5 s blinking grace, **mushrooms persist**, the centipede
  restarts from the top while **the menagerie clears and its cadence
  restarts** (a fair respawn is not a spider pit) — the arcade death, not a
  hard reset. Zero lives = GAME OVER (`done: true`); any key/click/tap
  starts a fresh run (`startRun`: score 0, lives 3, NEW seeded field).
- **Field bands (#1524)**: the opening field stays out of the top band where
  the centipede spawns AND out of the bottom strip the zapper owns — the
  arcade never plants mushrooms in the player zone (a walled-in start).
  `mushroomField` in `sim.js` clamps both edges; centipedechek sweeps 12
  seeds. The flea's mushroom rain obeys the same bands.
- Mushrooms take three hits (port baseline — Wikipedia says four, see
  Honest gaps) and shrink per state.

## The menagerie (#3604)
- **Spider** — the bouncing eater. Enters from a side inside its roaming
  band (never on the start pad), re-aims at the nearest mushroom every 90
  ticks, ricochets off walls and band edges, and eats every cap it touches.
  Three shots; the kill pays the bravery bands `SPIDER_POINTS`: <100 manhattan
  from the zapper = 900, <200 = 600, else 300 (arcade values pinned; the
  pixel distances are ours — UNVERIFIED which exact ones the machine used).
- **Scorpion** — the quicksilver streak. Crosses the garden band at 4 px/tick
  with a zigzag dip, poisoning every *full* cap it passes (`poisonMushroom`
  refuses already-chewed ones — the arcade's dying caps don't double-dip).
  Poisoned caps render red; a centipede segment that crosses venom keeps the
  red mark (`c.fast`) and — while above the crawl floor — commits to a
  straight-down dive (`poisonSegment`, `POISON_DIVE_SPEED` = 4 px/tick),
  returning to normal behavior the moment the floor pins it (#9554, the
  arcade law verbatim). One shot, 1000.
  Exits the far side; the cadence restarts.
- **Flea** — the reward you summon. A bullet that flies clear out of the
  field was aimed at empty sky; the sky answers with a flea at that column
  (`bulletEscapes` + a 240-tick cooldown so mashing can't raise a plague).
  It drops **vertically** and disappears at the bottom of the screen (#9554,
  the arcade law verbatim). When the garden runs low (≤ 8 caps, `TRAIL_FEW`)
  it **occasionally trails fresh mushrooms** along its path — one roll per
  row crossing (`TRAIL_DICE`), band-checked, never stacked. Two shots — and
  **every hit rains two fresh mushrooms** into the garden: the arcade's
  bonus mushrooms, seeded, on the grid, obeying the field bands. 200 points.
- All three kill the zapper on touch (the respawn grace covers all of them),
  and death clears them. The WATCH seat sidesteps any menace looming within
  reach overhead.
- **Cadence** (spawn `sim.js`): SPIDER_EVERY 420 / SCORPION_EVERY 560 /
  FLEA_COOLDOWN 240 ticks, one of each at a time, every die on the run's
  stream. The arcade's real cadences are unwitnessed in-repo — these are
  the honest shipped spec, pinned by centipedechek. Side heads join the
  same grammar (#9567): `sideHeadEvery(wave)` = `max(120, 240 - (wave-1)*20)`
  ticks between emergeces, `SIDE_HEAD_CAP` 4 alive at once.

## Seeding (#1473 batch 16)
One mulberry32 stream per run (`seedRng`), regenerated at every human start
honoring `?seed=N`; the 40-mushroom opening field is the only seeded field
die, and every menagerie die (side, entry column, flea trail rolls, rain
cells) rides the same stream — a seed replays its whole menagerie
byte-identical (centipedadrive's rollout). Leg animation is wall-clock
decor. `init()` clears the gun: a stale bullet crossing a reset was the
divergence centipedadrive caught (a fresh board is a fresh shot). Report
`{tick, score, done, seed, lives}`; QA contract `exposeGame` id
`centipede`, buttons `left/right/up/down/a`, and `state()` also reports
`spider/scorpion/flea` (0/1) and `poisoned` (count) for the harness.

## Verify
```
npm run centipedechek            # field replay + scoring law + menagerie law + wiring + sound grammar (218)
npm run centipedechek -- --mutant  # 65 mutants, all must die
npm run centipedadrive          # real Chrome: sky-shot summon, seeded rollout, honest death
npm run lint:centipede
```
The drive parks the game's own rAF loop behind `?` before the determinism
rollout (one driver per clock, the Zork lesson) — ticks land exact, and two
identical seeded drives answer identically including what was seen en route.

## Honest gaps
- ~~Field is 40 scattered mushrooms, not the original's authored clovers.~~
  #3620: each wave now seats 3 clover blocks (2x2) and 2 five-cap hedges from
  the seeded stream, remainder scattered; formations draw no extra dice, so
  `?seed=N` replays unchanged. Authentic per-wave *layouts* (fixed tables)
  **#BLOCKED** (#3664 ruling): the ROM's placement tables sit outside the
  network boundary ("GitHub, npm, and docs you already use"), and the premise
  itself reads wrong against the sources — Wikipedia describes the arcade's
  field as *accumulating* during play ("at higher levels, the screen can
  become increasingly crowded with mushrooms due to player/enemy actions"),
  a seeded garden that wears in, not a map re-authored per wave. Ours is the
  seeded-shapes reading; the fixed-table reading is no gap, it is a dead end.
- Restored in the #3664 pass: death had left poison and chips in the garden —
  the arcade heals them with the zapper. Wikipedia (verbatim):
  "The Bug Blaster is destroyed when hit by any enemy, after which any
  poisonous or partially damaged mushrooms revert to normal. 5 points are
  awarded for each regenerated mushroom." Poison clears, chips heal, 5 ×
  regenerated on every respawn; caps shot away stay gone (the § names exactly
  those two states). Dice-free, so `?seed=N` replays keep bit-exact.
- ~~One centipede per wave with no speed ladder across waves.~~ #3631: each
  cleared wave spawns ×1.08 faster (capped at ×2) and the rear sub-chain behind
  every cut compounds ×1.25 — dice-free, so `?seed=N` replays the whole ladder.
  The exact rates are this repo's pinned spec; the monotone climb and the
  cut-accelerates-the-rear law are the arcade's.
- ~~Sound is a tone sketch; no arcade munch/click sequence.~~ #3632: the
  swarm munches — a two-syllable clack whose pitch and interval follow the
  column's distance to the zapper (`munchCue` in `sim.js`, pinned), plus a
  re-synthesized grammar: crack zapper, woodblock mushroom chip / filtered
  crunch, layered pew with head sparkle, spider ricochet boing + squelch
  kill, scorpion entry hiss and venom sizzle, flea zoom-in (it exits silently
  at the bottom, #9554),
  three-note wave jingle, three-layer death. All synthesized at runtime via
  `audioController`; the exact machine waveforms are UNVERIFIED — this is our
  arcade-close rendering, not a claim about the original's output.
- **CLOSED by #3726**: The menagerie no longer passes *through* the centipede
  column. The spider devours segments on contact (same 12 px reach as its
  bullets): eaten ≠ shot — the lunch is gone, no mushroom planted where it
  fell, and only the shooter's kill pays (bug-kills bank 0) — while the chain
  splits by the existing cut law (segment behind grows a head, rear takes the
  #3631 boost), one chew per tick. The scorpion stings the column: segments
  its body touches (its 10 px venom reach) turn red and race, obeying the same
  poisoned-segment speed law the caps already keep. Both dice-free
  (`spiderDevours`/`scorpionStings` in `sim.js`), so `?seed=N` replays stay
  bit-exact; `centipedechek` §bite gates the law, `centipedadrive` proves it
  live via the DEV `devour`/`stingSeg` staging hooks; mutants: the eater
  ignores the column, bug-kills pay, the sting never races, the chew mows.
- **DISCLAIMER**: cadences, spider bounce grammar and the poisoned-segment
  speed law are this repo's pinned spec, not claims about the machine — the
  arcade's exact bug-vs-bug frames remain unwitnessed; the shipped reaches
  (`SPIDER_BITE`/`STING_REACH`) and the one-bite-per-tick cadence are ours.
- ~~Kill-pop debris (#3620) is our own juice grammar — fixed radial bursts and
  score digits, render-only; the arcade's exact destruction animation frames
  are UNVERIFIED.~~ #3736: the pop now speaks the plant law the sim enforces —
  a shot segment becomes a mushroom, so a body kill sprays the cap-skin colour
  the new cap wears (`MUSHROOM_SKIN[3].cap`) under a stepped sprout ring that
  opens at the cell receiving it, and a head reads bigger (10 chips to the
  body's 6) while paying its 100 like the machine table. Dice-free fixed
  angles, so `?seed=N` replays every pop byte-identical — the determinism
  rollout in `centipedadrive` catches a ring live, and both witnesses were
  proven to fail on a dead push. Spider-chomp and sting-entry tells stay
  #3733's (QA lane). The arcade's exact destruction frames remain UNVERIFIED;
  this is arcade-close grammar, not a claim about the original's output.

### Scout pass #9387 (2026-12-20) — fresh gaps vs the Wikipedia article
("Centipede (video game)", accessed 2026-12-20; quotes verbatim):

- ~~The column has no bottom behavior — it sinks off-screen and the wave
  can never end.~~ **#9387, fixed this session**: the movement law had zero
  bottom handling — every wall/cap bounce drops the segment +16px with no
  floor, `c.vy` is pinned to 0 by the block itself, and nothing culls or
  recovers. A headless copy of the block alone (sink-sim; 3 canvas sizes ×
  3 seeds) sank all 10 segments past `y = height` within ~7,000–9,500
  ticks, `y` strictly monotone, length constant — and bullets fly upward
  only (despawn `y < 0`), the spider's band ends at `height-16` with a 12px
  reach (can't eat below `height-4`), the wave ends only at
  `length === 0`: an uncontested wave could "end" only via player death.
  The fix is the arcade's crawl law — Wikipedia (verbatim): "Once the
  centipede reaches the bottom of the screen, it stays within the player
  area and one-segment 'head' centipedes will periodically appear from the
  side. This continues until the player has eliminated both the original
  centipede and all heads." Ours now clamps the column to a crawl floor
  (`crawlFloor(height)` in `sim.js` = `height-48`, a row the zapper can
  actually shoot: bullets are first tested at `player.y-8`, so the
  shootable window is `c.y ∈ (height-58, height-34)`) where it slides
  horizontally and wall-bounces without dropping, still contact-killing on
  the way. Dice-free — zero `rand()` per tick — so `?seed=N` replays stay
  bit-exact.
- ~~**Side-heads** (the same Wikipedia sentence): after bottoming out,
  one-segment heads should periodically appear from the side until the
  original and all heads are eliminated. NOT built — the crawl floor is
  this session's scope; heads are the next rung.~~
  **#9567, fixed this session**: the second half of the crawl law is
  built. The moment any segment crawls the floor the emergence latch
  arms; one-segment heads (`side: true`) then emerge from the screen
  edges on rows ON or ABOVE the crawl floor (`sideHeadSpec` in `sim.js` —
  a row below the floor would be an untouchable pad-killer, a tax
  instead of a threat), on the `sideHeadEvery(wave)` cadence, capped at
  `SIDE_HEAD_CAP` 4 alive. They ride the column's own array, so every
  law they meet — contact kill, bullet hit (head = 100), venom, the
  spider's appetite — is the shipped law, and `length === 0` stays the
  only wave gate: the field rebuilds when the column AND all heads are
  gone, the Wikipedia sentence exactly. A rebuilt column (wave-up,
  respawn, fresh run) re-arms nothing — death is the arcade's breather.
  Dice at spawn only (side, row, jitter ride the run's stream), so
  `?seed=N` replays stay bit-exact. Proof: centipedechek §sideheads
  (pure pins, 60-seed geometry proof, replicated emergence law, wiring
  pins, 5 mutants) plus a 10-check browser drive (first head on the
  staged tick, cap fills at 4 with no flood, identical seeded drives
  answer identically).
- ~~**Wave-ladder shape**: Wikipedia (verbatim) "The initial centipede is 10
  or 12 segments long, including the head; each successive centipede is one
  segment shorter and accompanied by one detached, faster-moving head. This
  pattern continues until all segments are separate heads, after which it
  repeats with a single full-length centipede."~~
  **#9554, fixed this session**: the wave-ladder shape is built. Each wave
  the column is one segment shorter (`waveColumnLength` in `sim.js` — wave 1
  seats the whole 10, wave 10 a lone head) and one more detached fast head
  joins it (`waveDetachedHeads` — 0 at wave 1, 9 at wave 10), until all
  segments are separate heads and the ladder repeats full-length (wave 11 =
  wave 1). Ours seats 10, the port baseline, not the 12 variant. Column +
  detached always sums to 10: the ladder scatters the swarm, it never grows
  it — a late wave is not a bigger wave, it is the same hundred points
  scattered into faster, harder-to-track heads. The detached heads
  (`detached: true`) ride the column's own array, so every law they meet —
  contact kill, bullet hit (head = 100), venom, the spider's appetite, the
  crawl floor — is the shipped law, and `length === 0` stays the only wave
  gate: the field rebuilds once the column AND all detached heads are gone.
  Their pace is `detachedSpd` = the wave speed ×1.5, capped at the shipped
  SPEED_CAP (#3631) — never slower than the column on its wave, and a column
  cut's split-boost is a no-op on them rather than a slow-down back to the
  cap. The scatter (position, direction) rolls on the run's stream at spawn
  only, so `?seed=N` replays stay bit-exact. Proof: centipedechek §waveladder
  (13 pins, 4 mutants).
- **Mushroom shots**: CLOSED (#9554) — Wikipedia (verbatim) "each takes four
  shots to destroy"; the garden now obeys. `MUSHROOM_HEALTH = 4` in `sim.js`
  — every spawn, heal, and guard reads the law, never a bare 3 — and the full
  cap wears a violet fourth-shot skin (`MUSHROOM_SKIN[4]`) above the
  teal/amber/pink chew ladder (cap widths 14/12/10/8, toadstool spots on the
  full cap only). Proof: centipedechek §#9554 (30 pins, 9 mutants).
- **CLOSED (#9554) — Flea motion**: Wikipedia (verbatim) "Fleas drop
  vertically and disappear upon touching the bottom of the screen,
  occasionally leaving a trail of mushrooms in their path when only a few
  mushrooms are in the player movement area". The port now obeys: a vertical
  drop (no drift, no bounce, no life timer), exit at `f.y >= state.height`,
  and a trail of fresh full caps (`MUSHROOM_HEALTH` = 4, #9554) at row
  crossings while the garden holds
  ≤ 8 caps (`TRAIL_FEW`), dice on the run's stream (`TRAIL_DICE`) so seeded
  replays stay bit-exact. It no longer *eats* the caps it touches — the
  arcade trail adds, it does not subtract. Points (200) and two shots to
  kill were already the arcade's. Proof: centipedechek §menagerie (4 pins,
  3 mutants) + centipedadrive's sky-shot summon.
- **Poisoned centipede**: CLOSED (#9554) — Wikipedia (verbatim) "A centipede
  touching a poison mushroom will attack straight down toward the bottom,
  then return to normal behavior upon reaching it." The port now obeys:
  `poisonSegment(c, height)` in `sim.js` keeps the red mark and arms the dive
  only while the segment is above the crawl floor; the movement block gives
  the dive its own straight-down branch (turns and cap-bounces cannot
  redirect it), and the floor pin releases it (`c.dive = false; c.vy = 0`)
  so normal behavior resumes verbatim. The old "double pace" venom rule is
  gone; both poison sources (cap contact, scorpion sting) route through the
  same law. The QA contract counts live dives (`diving`) beside the red
  segments. Proof: centipedechek §#9554.
- **Extra life**: CLOSED (#9554) — Wikipedia (verbatim) "An extra life is
  awarded every 12,000 points." Every score site pays through one `addScore`
  helper; the pure `extraLifeAward(score, nextExtraAt)` law in `sim.js` banks
  a life on each crossing of `EXTRA_LIFE_EVERY` = 12,000 and rolls the next
  threshold (12,000 / 24,000 / …) — a fat payment can cross two at once. A
  rising-triad chime marks the award. Proof: centipedechek §#9554.
- ~~**UNVERIFIED — on-screen shot cap**: the common account is that the
  arcade allows a single dart on screen at a time; Wikipedia is silent, and
  no allowed source was witnessed. Ours caps at 3 (`fireBullet`). Marked
  UNVERIFIED per repo law; not changed this session.~~ **#9728, verified +
  shipped**: the allowed source turned out to exist — the Atari, Inc. 1981
  manual, "The Firing Mechanism": the gun holds ONE dart in flight, the next
  waits for the last to land, hit or miss; mashing buys nothing (repeat fire
  is holding the button, rapid-fire is the cheat the cart never shipped).
  `MAX_BULLETS = 1` in `sim.js`, `fireBullet` reads the law, never a bare
  number; `centipedechek` §#9554 pins the constant and the fire site (mutant:
  the cap reverts to 3). The common account was right and the port was wrong
  — the bare `< 3` let three darts ride the screen at once.

### Scout round 2 (2026-12-31, slot d) — played as a player

Attract over the live demo on desktop 1280x720 (the demo ticks at ~68/s and
its pixels move), a full run on real keys plus the contract clock to GAME OVER
at wave 9 (score 7429, three deaths, 13 side-heads emerged, the spider took 30
bites), staged spider / scorpion / crawl-floor legs, and phone 390x844 +
844x390 on touch (tap-to-start, floating stick, FIRE face). Zero page errors
on every leg. Four player-visible bullets:

- **CLOSED (#12904) — The zapper's death is heard but never seen.** Every other kill in the
  garden pops debris and digits (#3620, #3736, #3749), but the player's own
  death — the game's loudest moment — leaves the pad empty for the whole
  second of darkness: no shards, no flash, no ring, just sound and a blank
  strip. docs/ART.md rule 5 asks for a death animation; ours is the one kill
  with none, and a player re-orients after every death instead of watching it
  land.
- **CLOSED (#12945 stage 1, `084b3ce`) — The column enters ragged — its tail
  trips the left wall before the wave begins.** `spawnCentipede` seats the head
  at width/2 with the body trailing
  to x=-32, so the last segments start off-screen and meet the wall-bounce
  law on tick one: they drop a row and flip while the head still rides right,
  and the wave opens with the tail already a row down and heading back out.
  The original's centipede enters from the top as one whole column (ten 16px
  segments fit the 224px field; the machine's exact seat x is UNVERIFIED, but
  a tail that starts off-screen trips before the player acts). The attract
  demo enters the same way. Fixed: `columnSeat` in sim.js seats the whole
  chain on screen, centred, CELL_SIZE apart — the tail never starts past the
  wall law; pinned by `centipedechek` §#12945 column seat (+ ragged-seat
  mutant).
- **CLOSED (#12945 stage 2) — The marquee carries no HIGH SCORE column and
  the run's best is never remembered.** SCORE is live on the strip; HI is
  absent, and a 7,429 run
  evaporates when the tab closes. The cabinet keeps the machine's best across
  runs, and the shelf's house pattern has since #12594 (`arcade.<slug>.top`,
  SpaceInvaders / Asteroids): load once at mount, draw-side only, attract
  never writes. Fixed: the marquee's right edge is a two-line score block —
  SCORE live over HI, the machine's best (`arcade.centipede.top`: loaded at
  mount, banked at the terminal with the compare as the guard, never written
  from attract, never reset by a fresh run); pinned by `centipedechek`
  §#12945 high score (+ three mutants: mirror, no-bank, erase-on-restart).
- **CLOSED (#12945) — Two-player: alternating seats (bullet 3).** The original cabinet
  shipped alternating two-player (the Wikipedia infobox lists Modes:
  single-player, multiplayer) — and that alternation is the spec. Two humans
  share one keyboard: seat 1 plays the garden out, its last life banks the
  total and hands over (fresh lives, fresh board from the same seed, blinking
  `PLAYER 2 — YOUR TURN` banner while the world holds); seat 2's last life ends
  the match and the higher banked total wins — a tie crowns nobody
  (`matchWinner`, a pure sim law pinned without a canvas). P1 amber / P2 cyan,
  only the hot seat burns bright; the marquee block becomes the two seatboards
  (banked total + the live seat's run, never the bank twice at the terminal).
  `2` at attract or game-over picks the duel, any other key starts solo, taps
  always start solo — Jon's multiplayer law (two players a desktop keyboard
  option, no second on-screen touchpad). The QA contract's `reset(seed, 2)`
  arms the duel for bots. Screenshots: `shots/12945-centipede-2p-*.png`
  (handoff + terminal); the attract look is unchanged
  (`shots/12945-centipede-attract-*.png`).

### Scout round 3 (2027-01-01, slot c) — played as a player

Cold attract on desktop 1280x720, seeded descents driven through the contract
(`reset` + `step`, ticks 240 / 1800 / 3000), a keyed run on real keys (move +
fire; score 10; a cut near the tail left the rear piece as one lone head — the
arcade's own outcome), and a phone 390x844 touch leg (the pad absent on that
capture is #290's keyboard-hides-touchpad law, not a gap). The movement law was
probed numerically, not eyeballed: the column stays a connected 16px train
through wall and cap bounces (consecutive-segment gaps hold 16 at every sample),
and the split law is faithful — pieces continue independently, the rear sprouting
its head. Zero page errors on every leg. One player-visible rule gap:

- **The column's entry was pinned — every wave opened traveling right.**
  Wikipedia (verbatim): "The centipede starts at the top of the screen,
  traveling either left or right." `spawnCentipede` seated the head with
  `vx: CENTIPEDE_SPEED` and the body trailing left on every spawn — wave 1,
  wave 40, every respawn — while the side-heads (#9567) and detached heads
  (#9554) already rolled their own direction. A player learns the opening is
  fixed: the first bounce is always the right wall. **Fixed this session
  (#13051):** `entryDir(rand)` in sim.js rolls the direction on the run's
  stream at spawn only (dice-at-spawn, so `?seed=N` replays stay bit-exact
  within a version); `columnSeat(colLen, width, dir)` mirrors the seat for a
  left-going column so the whole chain still sits on screen, centred, tail
  inside the wall law (#12945 stage 1's invariant, both directions); the body
  trails opposite the travel (`headX - dir * i * CELL_SIZE`) and head and body
  wear `dir * CENTIPEDE_SPEED`. Proof: `centipedechek` §entry (six pins — both
  directions across the seeded stream, one seed one direction, the seat law for
  both dirs, the head leading the travel, the wiring reading the law) plus two
  mutants (the roll pinned right; the seat ignoring the direction).
