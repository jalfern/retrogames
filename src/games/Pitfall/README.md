# PITFALL — engine notes

A browser reimagining of Activision's *Pitfall!* (Atari 2600, 1982): run, jump,
swing and fall through a 255-screen jungle of pits, tar, quicksand, crocodile
rivers, rolling logs and vines, collecting 32 treasures against a 20:00 clock,
with 3 lives — and since #4894, **escape with a prize**.

Game files: `src/games/Pitfall/index.jsx` (sim + renderer + shell),
`attract.js` (the attract reel) and `river.js` (the croc-contact verdict,
#4921). All art is pixel sprites
drawn at runtime from byte-tables; all sound is synthesized via
`audioController` — no assets, no entropy (`Math.random` appears nowhere: the
jungle and its treasures are the authentic room LFSR, seed `0xC4`).

## Look (Rule 1, #8290)

- **Remember seeing:** a lone explorer in olive and teal standing on a dark
  pool in a daylight jungle cross-section, vines overhead, pits in the ground.
- **Technique:** pixel sprites from byte-tables at 3× on an 800×600 virtual
  screen; the world is stepped color-RAM bands, never gradients or curves.
- **Palette and light:** olive dirt `#848424` carries the frame; teal sky and
  water `#4A7CA8`, canopy green, black cave depth. Midday: light reads from the
  horizon haze and the contact pools under feet and trunks, not cast shadows.
- **Real care:** the vine swing — grab, pendulum arc, release lead — the move
  every screen is built around, and the hero's full pose set behind it.
- **The liana wears a body (#9336, foliage #9819 r4):** the swing draws as a
  stepped chain of 8px color-RAM chunks with a dark spine, square leaf nodes
  stepping every 24px — each a bright 10px square with a 4px dark core and a
  clumped 6x4 tooth, plus a darker 6px interclump on the far side at each
  midpoint (the canopy's own tooth language) — and a 12px knot node: the era's
  own playfield weight, readable at the letterbox scale a phone runs; the offer
  wink flashes the knot as a 16px white square. Draw-time only: the pendulum,
  the grab box and the hash hear zero bytes.
- **Must not look like:** SUPER MARIO BROS (bright primary cartoon bounce) or
  WHIP & CANDLE (gothic night castle). Ours is muted daylight, stepped bands,
  weight and stillness over bounce.
- **Ours:** Harry in olive and teal in a 255-screen LFSR cross-section jungle —
  the 2600 game is the feel bar, never the model sheet.

## The world

- 255 screens walk in a cycle, each from the authentic LFSR room byte
  (`rightLFSR`, seed `0xC4`). The scene bits (5-3) read the ROM's
  `GroundTypeTab` (#5193): 0/1 one/three holes + ladder, 2 tar, 3 swamp —
  static blue water, a bog on contact and never a timing puzzle — 4 swamp
  with crocs, 5 black quicksand WITH treasure, 6 black quicksand, 7 blue
  quicksand (exactly 32 treasure screens per cycle — "all 32" is real).
  The ground bits (2-0) hang the ROM's ONE surface object at x=620 (#5193):
  0-3 a rolling log, 4-5 a stationary log, 6 fire, 7 cobra — suppressed
  where the scene carries its own (the croc river, quicksand+treasure).
- Two levels per screen: surface and underground. Falling into a pit costs
  100 points (authentic) and lands in the cave; walking underground crosses
  THREE screens per screen of surface travel — the ROM's own law, its scene
  transition stepping 3 whenever Harry is underground (#5193 corrects this
  README's old "design liberty" wording: a fidelity win, not a gap).
  Scorpions hunt the rooms without ladders, anchored at dead centre
  (x=380, the ROM's `SCREENWIDTH/2 − 4`) on every one (#5193), tracking
  Harry at 5px per 8 ticks (#5818 — the ROM's `moveScorpion`: one ROM
  pixel per eight frames, "towards harry").
- Crocodile rivers (#4915) are the original's timed swim, not a wading pit:
  walking into the water starts a SWIM (slow strokes at 2.5px/t + a 0.35px/t
  downstream current — never the cave). Crocs ride a staggered 180-tick cycle:
  surfaced (phase 0–109, back flush with the waterline = a platform), SINKING
  (110–139, the back slides down as a visible warning), submerged (140–179,
  only ripple rings). Boarding a surfaced back mounts you (`ride`); the mount
  sinking under you is fatal, as is touching a submerged croc; banks release you
  at either edge, and Space leaps you off a mount or hops you clear of the
  water. A river death resets the gang (#4915) — and #4951 verified and
  pinned what that promise really rests on: dead ticks return before the
  croc pre-pass, so the reset is frozen across the whole death animation
  and the drop lands into the spawn stagger from its top (croc 0, the
  west handhold, fresh-surfaced) — and the drop spot itself (canopy,
  x=80) sits ≥160px west of every pool (pool left ≥ 240), so the respawn
  can never be above a submerged gang. Logs drain 10 pts per 8 ticks
  while in contact.
- Varied crossings (#4921 law, #5027 data): the river is authored, not rolled.
  Pitfall! carries three jungle screens that loop forever — every third river is
  the same designed crossing, learned once and known always — so `crocLayout`
  keys each pool to that cycle. Three river ROMs — A 160px/2 crocs (the easy
  rhythm), B 240px/4 (that rhythm under pressure), C 320px/7 (the deep
  gauntlet, the #4943 class) — cycle period-3 over the shelf's 32 croc screens
  by crossing ordinal: screens 3, 10, 18 teach A, B, C; screen 21 repeats A,
  forever. Determinism survives untouched — the ordinal is a pure function of
  the index, so same screen, same river, every lap. Count stays COUPLED to
  width — centers ≥40px apart with a 28px bank margin — so a narrow stream
  never walls its banks behind an unavoidable thrash; phases stagger
  i·(180/count). Crowded gangs overlap their 26px reach zones, so the verdict
  is taken over ALL backs in reach (`river.js pickMount`, shared by the swim
  block, the air-catch and the harness): mount the nearest surfaced back,
  drown only when none is up.
- ~~The hand-tuned first chain (#4995 item 2): screens 3, 10, 18, 21 stopped
  hashing and carried a four-screen crescendo (160/2, 240/4, 280/5 deep,
  320/7 deep)~~ retired by #5027: the ROM cycle teaches the same three
  lessons by the original's own law — and then repeats instead of inventing.
  Every value stays inside the #4921 family (width step 40, counts coupled to
  width, deep ≥ 280, staggered phases), so every fairness pin holds screen
  for screen.
- The deep tier (#4943): rivers ≥ 280px — the big-back class — run DEEP,
  and the water does not carry you. Swimming a deep pool with no mount in
  reach sinks over one second (SINK_TICKS = 60: the pose slides below the
  waterline, the surface closes over with a gurgle, then a short bubble-down
  as the river takes him, 100 pts). The mercy verdict runs
  EVERY tick, so a surfaced back catches a sinking swimmer mid-plunge; the
  banks release at their exact edges (no inset) and clear the count — retreat
  west is always alive, east across the deep must be ridden. Streams ≤ 240px
  keep the #4915 safe swim, the cavern keeps its own laws untouched. The
  attract reel learns it: at a deep bank it takes a half-step back and waits
  while every back is down (#4951 — a statue at the waterline reads as a
  stuck frame; a pace back and a step-in reads as a decision), steps in when
  one surfaces, rides. Deep pools read bottomless from the
  bank — a darker floor band and slow rising bubbles — before Harry tests it.
- The deep reads at phone scale (#4951). Mid-sink the pose keeps a
  struggle-bob (purely visual — the physics sink count is untouched), the
  closing water is drawn OVER it (a dark mouth punched at the surface with a
  thick light ring and 3px bubbles), sunk crocs leave wide bright ripple
  rings + rising bubbles, and sinking backs get a surface ring the back
  slips under — the warning lands before the drop, at 640×426 and on a
  phone. The drown cue climbs and shortens (a low-passed rumble vanishes on
  a phone speaker) and its bubble tail starts under the death motif's second
  note, so DEATH reads instantly and the motif is never masked. Boarding
  squash eases over its 10 ticks (deepest at the landing, springing back —
  the old flat frame snapped), with the rider dipping into the submit.

## Surface laws (#5193)

The original's per-screen surface content is a table read, not an invention.
Stage 1 of #5193 makes ours the same reads, sourced against the Jentzsch v0.9
disassembly (the cycles-annotated ROM), keeping the 255-screen order — the
cave below is no invented network to keep untouched, it is the ROM's own
per-room layer (#7163):

- **Scene → `GroundTypeTab`.** Bits 5-3 name the hazard: 0/1 hole(s) + ladder,
  2 tar, 3 **swamp** (the ROM's BLUEPIT — static blue water, contact-bog with
  no pulse window: always dangerous, like a hole), 4 croc river, 5 black
  quicksand **with treasure**, 6 black quicksand, 7 blue quicksand. The old
  build called scenes 3/6/7 "shifting" variants of one pulsing sand; the ROM
  splits them by colour and content and the split is now real — quicksand
  keeps its pulse-kill, the swamp does not.
- **Vine → `LianaTab`.** Scenes 2/3/4/6 hang a vine, one bit per scene,
  unconditional. The old `objBits & 2` gate on croc scenes was invented — the
  table knows nothing of the ground object.
- **One ground object, at one x.** `ContRandom` hangs a single surface object
  at `xPosObject` (124 → 620 scaled ×5): objectType 0-3 a rolling log
  (vx −3, toward Harry), 4-5 a stationary log (`ID_STATIONARY`), 6 fire,
  7 cobra — suppressed on the croc river and quicksand+treasure, the scenes
  that carry their own. The invented multi-log spreads retire.
- **Scorpion at dead centre, and it hunts.** Ladder-less rooms seed the
  scorpion at `SCREENWIDTH/2 − 4` (76 → 380 scaled), the ROM's `ContRandom`
  anchor — not a per-screen hash. And the ROM's move law now ships (#5818):
  `moveScorpion` tracks Harry — one ROM pixel per eight frames, facing him
  every evaluation, stopping on arrival (`beq` on a zero difference). At ×5
  scale: 5px per 8 ticks, arrival = gap under one step (5px steps cannot land
  exactly on Harry's x the way 1px steps do). The disassembly is unambiguous —
  the "0xFF↔0x00 wrap quirk" was a misread (INC never sets carry, so the
  `bcs` after `inc` still sees the SBC's carry: the inc/dec-dec two-way
  idiom). The #5230 edge-pause and the turnaround are ours; they are retired.

One recorded liberty stays: **screen 0** keeps its plain ground + escape
ladder + Alligator Cavern override even though `decode(0xC4)` is a
single-hole scene (the #4894/#4930 endings and the home goal card ride it).
The cave-network liberty family (#4930/#4995/#5027/#5194/#5198/#5213/#5230)
is retired — #7163 rebuilt the underground as the ROM's own per-room ladder
chain, so nothing down there is an invention needing a pin. The cave gem and
its `caveTokenAt` x=380 ban retire with the network: there are no cave
tokens left to keep off the scorpion's centre anchor.

## The endings (#4894, #4930)

The original scored the END at the way out; so do we — and now the way out
has two doors:

- Screen 0 is the home screen — forced plain ground (the original's screen 1
  has no pit beside the exit) with a cream ladder at the left edge and a dark
  opening punched in the canopy above it (`WAY OUT`).
- Climbing it to the canopy (`CANOPY_Y`) ends the run **escaped**:
  all 32 treasures → **+20,000**; 10–31 → **+10,000**; fewer than 10 → an
  escape with no bonus. The screen says `ESCAPED!` / `ESCAPED! ALL TREASURE!`
  with the `BONUS +N` line and the treasure count.
- **The quick-climb (#4930)** — the deep way out, through the Alligator
  Cavern (below). Same prize law, and `state().route` records which ladder
  let you out (`'canopy'` / `'cavern'`).
- Interpretations, recorded: the original routed the all-treasure escape
  through the alligator cavern's quick-climb; #4930 rebuilt that route in
  our jungle. Escaping with fewer than 10 treasures still finishes the run
  (score kept, no bonus) — the manual frames the object as escaping with 10
  or more.
- Guards: the canopy is out of jump-reach (apex y≈378 > 140); the attract AI
  pins Up false so the demo can never win itself (on either ladder); the
  surface ladder's bottom IS the ground (Down grabs and steps off); the
  quick-climb can only be grabbed from the cave floor — it is an exit, never
  an entrance.

## The Alligator Cavern (#4930)

Screen 0's UNDERGROUND is the cave the endings implied: a river whose only
dry ground is gator backs, and the quick-climb home.

- The cave floor is cut open x 240–520 into a pool (waterline 28px below the
  bank). Three crocs at x 336/380/424 ride the #4915 surfacing clock with a
  thirdwise stagger (phases 0/60/120); their 44px spacing overlaps the 26px
  reach zones, so the #4921 mercy law rules the cave exactly as it rules the
  crowded rivers — mount the nearest surfaced back, drown only when none is
  up. Sunk backs are fatal to touch; a mount that sinks takes the rider; a
  cavern death resets the gang to its spawn stagger.
- The **quick-climb** on the west bank (x=130) climbs at 3px/t against the
  normal 2 — quick, it is — from the cave floor up through the canopy.
- **The route in is the jungle's own, not a teleport.** Screen 12 is an
  LFSR pit+ladder room whose underground wall sits RIGHT of the ladder foot
  (the ladder lands at x=400, west of the wall at 680), and rooms 9/6/3 are
  wall-free (sceneBits ≥ 2, scorpions only) — climb down at 12, walk west on
  the underground ±3 border hops (12→9→6→3), and the cavern is home.
  `pitfallcheck` re-derives
  that chain from the LFSR seed, so if the jungle ever changes and the route
  closes, the check goes red.
- From the surface the cavern reads as cross-section theater: pool, crocs and
  ladder all visible under home.

## The cave (#7163)

The underground is the ROM's per-room layer, read from the Jentzsch v0.9
disassembly — not a network. The invented multi-level cave (shelves/risers
#4995, shafts #5198, tunnels #5213, cave tokens #5230) is retired:

- **One flat floor, one fall depth.** The ROM's fall is uniform — Harry drops
  a row at a time until UNDER_GROUND, the same rows in every hole scene — so
  ours is too: GROUND_Y (450) → UNDERGROUND_Y (550), one screen, every pit
  room. The fall gate is `roomType === 'pit'`: the croc rooms' river replaces
  the fall (#4915) — even for a freshly boarded rider. The toll (WITHLADDER,
  −100) is unchanged, and the cave floor ticks its landings: one dry square,
  gated on impact.
- **The ladder is two-way, at x=400.** Every pit room (sceneBits 0/1) carries
  the ROM's ladder — the ROM's start-climb block has both gates: up from the
  cave bottom (y ≥ UNDER_GROUND−2) and down from the jungle ground. Ours:
  Up grabs from the cave floor (y ≥ UNDERGROUND_Y − 20, the sprite-height
  margin); Down grabs from the surface (onGround and y ≤ GROUND_Y — a hop
  over the ladder can't grab mid-air). The climb is owned by the ladder it
  grabbed (letting go frees only its own); a sideways step lets go mid-climb
  and the cave floor takes him back. The top dismount hops off sideways onto
  solid ground — x=400 sits outside every HoleBoundsTab band (they end at
  395/535), so it never re-drops; the bottom dismount stands at
  UNDERGROUND_Y. Recorded liberty: the ROM snaps to its own ladder x (76 →
  380 at ×5), which lands inside the single-hole band; ours stands clear.
- **The wall reads its bit.** Pit rooms carry the underground wall at the
  ROM's screen-edge position (85/680, #5817), and bit 7 of the room byte
  picks the side — the wall splits the cave floor into two pockets. Contact
  snaps Harry back to the wall face (his 20px half-width) and zeroes his
  velocity; the thud is onset-gated, one voice per contact.
- **The border hop is the ROM's.** Surface crossings hop ±1 screen;
  underground crossings hop ±3 (`player.y > GROUND_Y ? 3 : 1`), wrapping mod
  255 and paying the fuse once per crossing (#4995). This is the jungle's
  horizontal law now — the shelf walks died with the shelves. Screen 12's
  west edge still lands on 9 and screen 1's east on 4: the #4930 route by
  driving.
- **The ceiling owns the cave.** A sticky `inCave` flag (set by the fall, the
  ladder's bottom dismount, a sideways step below GROUND_Y or the cave-floor
  landing; cleared by the ladder top, a surface landing, a warp or a fresh
  run) clamps cave players at CAVE_CEIL_Y + HARRY_H — feet 530: a cave jump
  cannot reach the surface, head hits rock, the ladder is the only way up.
  Swimming and croc-riding are exempt (the cavern's pool law, #4930, stands),
  and the cave floor answers Space like the jungle floor does — the hop's
  arc lifts clear of the scorpion kill line (y ≥ 540), the ceiling keeps it
  under.
- **Sealed pockets stay sealed.** The no-soft-lock audit climbs every ladder
  pocket out — from both hop arrivals and the pocket middle (62 pit rooms,
  0 trapped) — and the 2-cycles that resist (4↔1, 15↔12, 36↔33, 90↔87,
  187↔184, 245↔242) are pinned as staying sealed: the fuse is their way out,
  as the ROM's timer is.
- `state()` carries `ladderXs, inCave, wallSide, pitHoles` (#7163), so gates
  audit the cave's live geometry and sticky state off the wire instead of
  re-rolling the LFSR.
- **The cave draws as rock, not brick (#7411).** The underground strip is
  black depth under four rock-luma strata that darken with depth, seeded
  chunks with dark seams and jagged crowns (the same `grain()` chain as the
  soil above, so each room keeps its own stable rock), a jagged ceiling lip
  under the dirt band, and the olive rocky ledge below the crisp
  UNDERGROUND_Y line — the standing read never moves. The bit-7 wall is a
  stacked-stone column, not a grey slab. Draw-time only; every law above
  stands. The climb cycles (two frames trading reach) and the top dismount
  plays a ten-tick hop-off beat — render-only, the sim always landed him.

## The trip speed-ramp (#5035)

Activision's jungle raises the pace every trip around it. Ours: every 26
DISTINCT screens under Harry's boots is one trip around the original's circuit,
and each trip steps the world clock up — `pace = 1 + 0.125 × min(trip, 4)`,
so the jungle runs at up to 1.5×: logs roll faster, gators snap faster (the
whole 180-tick cycle compresses), and the screen fuse burns faster — the
crossing pays against a timer that tightens every lap, exactly the original's
"the deeper you go, the faster you must run". The cap is deliberate: a rhythm
learned on trip 1 stays learnable forever, just quicker. Trip counts from
`screensPaid` (the #4995 visited set), so ping-ponging a border farms nothing;
the ramp is a pure function of the walk, so determinism and the same-screen
laws (#4921/#5027) hold untouched — the ramp scales clocks, never layouts. A
rising sweep marks each pace step; `state()` carries `crossings, trip, pace`.

## Driving it

- Keyboard: Arrows run/climb, Space jumps / releases a vine. `?` pauses.
- Contract (`#377`, DEV): `window.__game` — `reset(seed)` (seed ignored: the
  jungle is fixed), `step(pad, n)`, `state()` (`tick, score, done, lives,
  screen, treasures, escaped, bonus, hash, …`). Registered in
  `scripts/lib/contractGames.mjs` — smoke pattern oscillates around the exit
  ladder without escaping, so ticks always flow.
- DEV hooks: `window.__pitfallTest.collect(n)` marks the first n real treasure
  screens collected (bonus tiers are a law about the COUNT; pinning them via
  the walk would be a 32-screen expedition per tier). `warpScreen(n)` stands
  Harry at screen n's left edge (the river legs test the crossing law, not
  screens 1–2 platforming). `setCrocPhase(i, t)` pins a croc's cycle phase —
  the crossing law itself stays LFSR-clock deterministic. `mercyProbe(x)`
  answers the river.js verdict at world-x for the live gang (`{mountX,
  fatal}`) — the same function the sim runs (#4921). `state()` also carries
  `crocPhases, crocXs, pool {left,right,width}` so gates read each screen's
  river instead of hardcoding it, plus `ladderXs, inCave, wallSide,
  pitHoles` (#7163) so gates read the cave's live geometry and sticky state
  off the wire instead of re-rolling the LFSR.

## Sound (#5062)

The 2600's cues, approximated on `audioController` primitives — one voice per
event, no assets, and each firing exactly once (the countable proof is the
law). A silent hazard is a hazard a player can't hear coming:

- **Vine caught** — the bright rising ping: two square blips, 988→1319 Hz.
- **Bonus taken** — one short falling bloop, 880→660 Hz (the old four-note
  fanfare was ours, not the original's).
- **Into a pit** — the 0.5 s double yodel (880→110 saw + 440→60 tri), heard
  the whole way down. A toll, not a death: no wail rides with it.
- **Into the tar/quicksand** — three low rising glugs (300/230/170 Hz), then
  the death wail, `killPlayer(100, 0.24)` delaying the cry past the blips so
  the original's glug-then-scream order holds.
- **Into water** — a noise splash, fuller and lower on the deep rivers (#4943
  depth tier), brighter on the streams.
- **Death** — one two-part falling wail (560→170 then 240→80 sawtooth),
  replacing the Dragnet-style descending shorthand. Any death, one wail.

The escape fanfare is deliberately ours: the 1982 original loops forever and
never rang a prize; ours ends the run, so it earns its own triad.

The `cues` counters ride `simState.cues` (`ping/yodel/glug/bloop/splash/wail`),
reset by `resetCues()` at every `restartRun`, so a gate drives a hazard and
reads the voice it owed — headless Chrome can't hear a hertz, but it can count
a cue that fired. The four new mutants each mute exactly one event (wail, ping,
glug, yodel) and die on their own law.

## Verify

```
npm run dev -- --port 5173 --strictPort   # or your slot port; DEV_PORT is read
npm run pitfallcheck                     # 185 checks in real Chrome
npm run pitfallcheck -- --mutate       # 45 planted lies, each must die
CONTRACT_ONLY=pitfall npm run contractcheck
```

`pitfallcheck` proves: boot clean, screen 0 forced plain ground, ladder pixels
(cream rungs + canopy hole, mapped through the letterbox math), no accidental
escape at spawn, bonus tiers at exactly 0/9/10/31/32, climb breakable
sideways/down, jump cannot reach the canopy, attract cannot win, keypress
restart, deterministic hashes — and the river law (#4915): entering the croc
scene is water (not the cave), banks release harmlessly, a surfaced croc
carries, its sink takes the rider's life, a sunk croc is fatal to touch, the
crossing goes east alive on contract ticks, gangs stagger i·(180/count) on the
180-tick clock and wrap — and the crossings run the original's ROM cycle
(#4921 law, #5027 data): all 32 croc screens land on one of three authored
river ROMs (160/2, 240/4, 320/7), the shelf cycles A,B,C in visit order and
the first three crossings teach while the fourth repeats the first, every
river is ROM-fixed (same screens, same layout twice), counts stay coupled to
width (centers ≥40px, phases staggered), the mercy verdict mounts the dry
back beside a sunk one (and only that — a lone sunk back still drowns), and
the gauntlet (320px x 7 crocs) still crosses east alive.
And the deep tier (#4943): the depth flag is the width tier on all 32
screens (deep iff ≥ 280px, both tiers present), deep water drowns a pinned
no-back swimmer at one second (deadAt − swamAt within 55–65, sinkMax 55–60,
a life paid), the bank holds a retreater alive with the count cleared and
the next plunge counts fresh, and a 240px stream carries the same no-back
stroke bank-to-bank alive — the tier boundary is real.
And the Alligator Cavern (#4930): the LFSR route re-derived from the seed
(screen 12 opens westbound, rooms 9/6/3 wall-free), the cave pool carries the
swim/mount/sink/mercy laws at cave depth, the gang resets to its stagger when
it takes a life, and the quick-climb escapes with the same bonus tiers
(0 / +10,000 / +20,000) reporting `route: 'cavern'` — while the surface
ladder reports `'canopy'` and the quick-climb cannot be grabbed from above.
And the honest vine (#5052): the catch box is 20×40 at the swinging tip — a
tip 45px over the hand at apex height is DENIED (the old 40×60 net took it),
the near-miss throws Harry's arms and blips exactly once per jump (reachT/
reachFires counted off the state wire), a bank jump timed to the lead catches
and pays its 100, and the crest release carries the crossing east of the tar
(x > 500) alive — pinned with the constants named, the net and the blind
hole-mouth hop retired, and the reel wired to the arc.
And the cave (#7163): the ladder is two-way and pinned from both ends — a
driven Down climb from screen 12's surface lands at y=550 with `inCave` set,
the top dismount stands on solid ground, letting go frees only the ladder
grabbed; a cave-floor Space hop lifts to y=532, clear of the scorpion kill
line and under the ceiling; the border law hops 3 underground to the exact
screens (12's west edge lands on 9, 1's east on 4) and the screen-step law
pins the ±3/±1 split; a 255-screen audit re-derives the wall side from the
room byte's bit 7 (62 pit rooms carry wall + ladder, the rest neither) and
every ladder pocket drives out — with the sealed 2-cycles (1↔4 among them)
pinned as staying sealed: the fuse is their way out.

## Honest gaps

- **Surface laws are ROM-read at stage 1 (#5193); the cave's open halves all
  closed.**
  ~~The underground **wall x** (ours 350/450, the ROM's edge 85/680)~~ CLOSED
  by #5817: the wall stands at the ROM's screen-edge position — 85/680
  (17/136 ×5, bit 7 of the room byte) — collision, draw, the shaft pockets
  and the wall-room shelf spans all re-derived around the new bands, and a
  wall contact thuds once per approach (onset-gated, never machine-gunned).
  The **ROM-scale hole fall-bounds** (width + position) CLOSED by #5817: the
  ROM's HoleBoundsTab (Jentzsch v0.9) ×5 — single (360,395] 35px, triple
  (220,275] / (360,395] / (480,535] 55/35/55px. The narrow cracks replace the
  invented 200px/120px baths, and `drawPit` draws each band as the shaft it is;
  the wall-room shelf spans, riser bans and pocket-legality holes were re-pinned
  per room (derived against the old wider bands, they stay clear of the
  narrower — the spans and bans retired with the cave network in #7163). The
  fall-to-cave-floor toll (WITHLADDER) is unchanged.
  And the **scorpion move law** that waited here is resolved and shipped
  (#5818): the ROM's `moveScorpion` tracks Harry at 5px per 8 ticks, faces
  him, and stops on arrival — the disassembly's carry-reuse idiom is
  unambiguous, and the #5230 edge-pause patrol is retired. ~~The hole-depth
  half stays open on #7163 for a cave-network rebuild.~~ CLOSED by #7163: the
  ROM's fall is uniform — `inc yPosHarry` a row at a time until UNDER_GROUND,
  the same rows in every hole scene — so ours is too: one screen, GROUND_Y
  (450) → UNDERGROUND_Y (550), every pit room. There are no per-hole fall
  depths in the ROM, and the rebuild is the per-room ladder chain, not a
  network.
- ~~The varied crossings #4921 shipped match the original's shape (widths
  160–320px, gangs 1–7, fixed per screen), but the variety is our
  screen-index hash, not the original's per-level ROM.~~ CLOSED by #5027:
  three authored river ROMs (A 160/2, B 240/4, C 320/7) cycle period-3 over
  the croc shelf — the original's 3-screen loop, learned once, known always.
  The wadeable-pool half of this gap closed with #4943: wide rivers (≥ 280px)
  now run deep — only gator backs are dry, as on the original's screen-wide
  swim.
- ~~The original raises the pace every trip through the jungle — logs and gators
  run faster, the bonus timer tightens. Our cycle keeps one fixed clock: the
  trip speed-ramp is open.~~ CLOSED by #5035: 26 DISTINCT screens = one trip
  around the original's circuit, and each trip steps the world clock up 12.5%
  to a cap of 1.5× (trip 4 and beyond hold). Logs roll, gators snap and the
  fuse burns at the multiplier; a rising sweep rings on every pace step. Trip
  derives from screensPaid, so border ping-pong can't farm the ramp (#4995
  family). Screen fixes stay untouched — the ramp scales clocks, never layouts.
- ~~The cave network is connected vertically but not horizontally yet: #5198 put
  a hashed shaft in every scorpion room (up at almost every screen), but the
  original's cave map is a screen-by-screen walk — ours is still the ±3
  shortcut, and a shaft reaches its own screen, never a neighbour's.~~ CLOSED
  by #5213: cave tunnels — edges between two wall-free rooms carry a
  one-screen walk signed TUNNEL W/E, and the cave floor answers Space so the
  crossing times the scorpion. Pit-facing edges keep the 3-screen hop over
  their walls. Then #7163 retired the tunnels with the rest of the invented
  network: the border hop is the horizontal law now — ±3 underground, exactly
  the original's screen-switch read. Still short of the original: its cave
  passages carried treasure rows and their own hazards beyond the scorpion;
  ours stay single-file and treasure-free (the treasure lives on the
  surface).
- ~~Vine swing is our pendulum with a generous grab box; the original's grab is
  tighter. The late-release law is modelled (#4985): let go past the bottom of
  the arc and Harry slips — a ballistic spin, then a half-second stun on landing.~~
  CLOSED by #5052: the catch is contact-honest — a 20×40 box at the swinging
  tip (was 40×60 of thin air), so a crossing must MEET the vine: run to the
  bank, watch the arc, jump as the inbound tip reaches its lead (the knot
  winks white when that take-off is live — #4964's invitation habit). A
  near-miss inside 64×80 throws Harry's arms up and blips once per jump, so a
  miss reads as a miss. The reel crosses by the same law: bank wait, lead
  take-off, release at the speed crest, flying ~524–560 clear of the tar.
And the cave (#7163), re-audited after the network retirement: a 255-screen
  sweep says the wall side matches the room byte's bit 7 in every room (62
  pit rooms carry the wall and the ladder, the rest neither), every ladder
  pocket drives out from both hop arrivals and the pocket middle (0 trapped),
  and the sealed 2-cycles stay sealed — the fuse is their way out, as in the
  ROM. A driven Down climb from screen 12's surface reaches the cave floor
  with the sticky flag riding down with him; the drive-out audit climbs every
  pocket ladder to the surface, the up leg driven; a sideways step lets go
  mid-climb and the cave floor takes him back (pstate=jump, the run
  continues); the driven legs walk the real pad-input path, so both grab
  gates and both dismounts answer to a test. Five new mutants — the border
  hop, both grab gates, the bottom dismount's sticky flag, the fall gate —
  each dies its own law.
  The late-release spin/stun (#4985) stands untouched.
  And the ROM wall (#5817) stands: 85/680 at bit 7 of the room byte, pinned
  by the audit above; the contact snap and the onset-gated thud ride in the
  sim — one voice per approach, never a held-key machine-gun.
- ~~Sound is our own shorthand (fanfare, yell, dragnet death) — no attempt at
  the 2600's actual cues.~~ CLOSED by #5062: the jungle now speaks the
  original's onomatopoeia, one voice per event (synthesized, no assets — see
  "Sound" below). The escape fanfare stays ours: the original had no win.
- ~~Lives end the run at 0 with no extra-life screens; the original kept the
  clock honest the same way but tracked bonus timers per screen we ignore.~~
  CLOSED by #5107 — the bullet was stale on both halves, and it was the whole
  of PITFALL's never-dry weakness score (`KICK PITFALL 1 weak`). Audit, sourced
  against Wikipedia (en §Gameplay, de §Handlung, 2026-12-06): the original runs
  3 lives from a 2,000-point start on one unbroken 20:00 clock — it documents
  no bonus lives and no per-screen bonus timers. Here the start score lives at
  `score = 2000`, the clock burns through the dying, the drop lands at the left
  edge (x=80), and the per-screen fuse/payout shipped #4995 — all pinned in
  pitfallcheck. Both claims were shipped work or not the original's rules at
  all; the notation is fixed so the phantom never re-kicks.

### Restored in the #5107 pass

- Restored: the death-drop resets the WHOLE scene. The original's life-loss
  drop resumes the fixed screen (de.WP: the left-edge drop "so the scene is
  easier to run afterwards"); #4951 wrote that law for the croc gang only.
  Every rolling log and the scorpion now stamps its spawn at scene build
  (`spawnX`), and the landing restores them — the walk-up can no longer park
  a log in the respawn corridor or leave the chase mid-screen for the retry.
  Costs and clocks untouched: the drain economy (#4964), fuse burn-through
  (#4995) and the pace ramp (#5035) ride on; six pitfallcheck laws pin it,
  and the landing-restore mutant dies red.

- **The cave's hunter was a smudge until it was on top of you (#9395 scout
  round).** CLOSED in the same session: the scorpion drew under the crocs'
  cave shade (#4936 — "the pool's shadow, not the jungle's sun"): at 0.35
  the dark-end palette (#5865) alpha-blends to luma ~62 over the ~40 rock
  strata — a player sweeping the cave for the tracker sees nothing until the
  kill line is on them. The shade is the crocs' law, not the hunter's: the
  scorpion now draws UNDIMMED and the dark-end palette carries the cave mood
  on its own — olive-brown chitin against the black depth, the way the
  cabinet's own cave enemies read against black. The #9395 gate samples the
  live canvas through draw's own letterbox math and pins the read: sprite
  luma ≥ 75 and ≥ 30 above the bare strata beside it (the old 0.35 dim
  measures 62 / +22 — prove-red by hand, the suite went 190/191 and died on
  exactly this gate).
- ~~The attract reel was trapped: #4936 dropped the demo into the cavern at
  gameTime === 1 and the underground nav had no surfacing law, so the shelf's
  first frame strobed two scenes forever while the game's own hazards were
  never shown.~~ CLOSED by #12278 (same session, the top gap): the reel
  opens where a run opens — screen 0, on the surface, clock burning (#4964's
  law applied to the shelf card) — and an underground episode now ends the
  way a good player's does: the reel heads for the ROM's two-way wall ladder
  (#7163), grabs inside 15px and holds Up through the climb with the
  direction keys asleep (the surface branch's pinned ArrowRight met the
  ladder's own step-off law mid-climb and threw the climber off at the
  first right — a climb counts as underground at every height now), then
  walks on. A demo that dies out or times out restarts its attract instead
  of freezing on the game-over card (the card is a player's screen, not the
  shelf's). The cavern stays a player's route (#4930); the reel earns it by
  falling in. Measured before: 24 screen flips in 8s, y pinned at 550, the
  score frozen at 2580 from t=0.8s, 0 deaths in 100s. pitfallcheck re-derived
  the two premise checks and added the surfacing gate; 192/192, prove-red by
  hand with the cavern drop re-planted.
