# LEMMINGS-LITE — engine notes

Lemmings (DMA Design, Amiga, 1991), cut to its load-bearing parts: a stream of
mindless walkers, one-click skill assignment, fatal falls and drowning ponds,
and a solver that proves every ledge is actually crossable. The -LITE is by
design (issue #65 asked for a cut-down build). Bar: **RETRO** (docs/ART.md) —
Amiga palette and proportions, 48×27 logical tiles, `imageSmoothingEnabled =
false`. The gate is a Node solver that may only speak like a player
(`{tick,id,skill}` commands, no peeks), so a level it cannot clear with its own
supplies fails the build.

## Engine

- `sim.js` — the whole game as a pure forward model: no DOM, no React, no
  canvas. Plain Node imports it, and that is the gate: every level proof and
  the attract replay run on exactly the code the browser runs.
  - Geometry: a lemming's feet sit on a row boundary (`y = k` ⇒ row `k` is the
    ground under it, body = row `k−1`). The three cells ahead — foot, chest,
    next floor — decide step / wall / fall. Matter: AIR/DIRT/STEEL/WATER/PLANK.
  - Agent-per-entity: each lemming is a small state machine (walk/fall/climb/
    dig/block/bomb/corpse) stepped in id order ⇒ the game is a deterministic
    function of (level, grid, command list). `stateHash` pins that; the attract
    demo IS the solver's recorded script, replayed, hash-checked.
    **Determinism is the contract**: anything the solver can see, the player
    can reproduce.
  - Rules that carry the game: climbers need DIRT handholds (steel refuses,
    overhangs refuse); the digger TUNNELS one tile at a time so the swarm
    follows single file; bombs clear dirt (and splinter planks) only, chain
    other bombers, and corpses block walkers; a fatal fall is > `CFG.maxFall`;
    **water drowns** (#3828) — chest or feet in a WATER cell kills from any
    height, water is not ground, and neither dig nor blast yields it. Planks
    (#3863) are ground but NOT dirt: they support walkers, landings and the
    whole plank-road, climbers refuse their face (no dirt handhold), blasts
    clear them; the digger never chews wood because the mount/turn checks read
    the same row the chest would — wood faces arrive as walls first.
    **Step-down** (#3908): a floor-end with a shelf exactly one row below is
    *walked*, not fallen — the mirror of the one-tile mount. Feet land on the
    shelf at walking pace and no fallDist accumulates; falls begin where the
    shelves run out, and > `CFG.maxFall` still kills.
    **Wind vents** (#3879, terrain-variety family item 1): levels declare
    `vents: [{x, y, dir, reach}]` — a mouth cell blowing a two-row airstream
    downwind. Since #3930 wind moves CANOPIES **AND FEET**: a FLOATER falling
    through a stream is pushed at `CFG.windSp` (3.4 c/s, faster than a walk),
    and a WALKER standing in the stream drags downwind at the same speed —
    tailwind carries the crowd faster than walking, a headwind pushes caught
    walkers backwards (3.4 > 2.3: you cannot walk out of a gust). The shove
    asks the chest row ahead, so a wall at body height pins the walker and an
    open lip blows them over it (into a real fall, into water a drown).
    Diggers, climbers, blockers, bombers and bare fallers hold their line.
    `candidates()` never offers FLOATER (#3827 law), and both streams sit off
    the proof lines: THE SPIRE's flow is a tailwind (it can only push bodies
    toward the door), THE MASSIF's sits rows 20–21, above the row-23 plank
    road and inside the doorstep mount's start column — its solver line never
    senses wind (lemcheck pins the touch-count at zero). THE SPIRE's grate
    tails floaters onto the exit plinth (overshoot feeds the bay, walkers get
    delivered to the door); THE MASSIF's shoves parachutes off the plinth
    doorstep back toward the trench. Canopy drift lands on the pre-landing
    test, so wind decides WHERE a body lands, not just where it wobbles.
    **Trampolines** (#3879, terrain-variety family item 2): levels declare
    `trampolines: [{x, y}]` — a sprung mat on the face of a cell. ANY body
    arriving on a mat (a faller's landing or a walker's footstep) is launched
    at the FIXED `CFG.padJump` (apex 2.5 cells, fast or slow arrival alike)
    with its fallDist wiped — the mat absorbs the drop, so even a lethal
    landing survives. A body may not re-bounce within `CFG.padHold` ticks
    (flight + crossing a two-cell mat + margin): mats ping once per arrival,
    never ping-pong. A mat whose two rows of sky are not clear is dead steel.
    THE MASSIF lays two mats on its trench floor: what falls in still cannot
    get out (the apex cannot reach the plinth top), so `proves: build` and
    the plank road ride byte-identical — lemcheck pins that the proven script
    never touches a mat — but the trap gains a spring, and vent-shoveled
    canopies land on cloth instead of steel.
  - Skills: BLOCKER, BOMBER, CLIMBER, DIGGER, **FLOATER** (#3827),
    **BUILDER** (#3863). Climber, digger and floater are flags for life —
    re-granting any of them refuses rather than burning supply (#422). The
    floater's parachute caps descent at `CFG.floatSp` and makes no landing
    height fatal. The solver's `candidates()` never offers FLOATER, so every
    level's proven solution, load-bearing proofs and slack margin ride the
    four original mechanics; the two floaters per level are pure player-side
    slack. BUILDER joined the search space in stage 2 (#3866): `candidates()`
    offers it at exactly the cells walker() lays wood (one-tile descent + solid
    shelf, plus #3908's span: a two-row drop whose LOWER row is solid — so the
    solver can never ask for a plank the world would refuse),
    `scoreState` counts standing planks as progress, and THE MASSIF's trench
    makes wood load-bearing there (see Builder below).
- `levels.js` — levels CARVED from solid rock in code (IronKeep lesson), each
  with a `proves:` list lemcheck re-solves at zero supply (a skill you can take
  away is decoration) and a slack pass (one fewer of every supply the winning
  script consumes must still win — lemcheck's slack loop is the reference
  implementation AGENTS.md points at).
- `index.jsx` — canvas painter + shell. Original look: sky gradient, parallax
  ridges, clouds; the floater rides a striped canopy even while walking, as in
  the original (#3827); the skill panel docks at the top edge (`layout.js`,
  clear of the pad zone); attract replays the solver script with a cursor
  ghost; SPACE/tap assigns. All audio synthesized at runtime via
  `audioController` (deploy is a swoosh, the drown a soft splash + descending
  "oooh", never a harsh splat; drowned lemmings sink — no corpse floating).
  #3879 SOUND: the game rides the original's dark-baroque mood — an ORIGINAL
  homage loop (`MUSIC.lemmings`, A-minor lament bass under a chromatic-
  descent lead) that plays low through attract, full in play, and stops on
  pause/over; `M` or the SOUND row on the pause screen mutes the whole title
  (persisted in `lemmings.muted`, restored unmuted on exit so the choice
  never leaks onto another game). Every skill's grant has its own voice —
  thunk, hiss, grunt, rumble, swoosh, knock.
  #3879 LOOK: the painter leans boards into descents — a plank keeps a flat
  tread (feet land on whole cells; the grid never moves) and drops a nose
  toward its nearest downhill neighbour, overhanging columns tucked under
  whatever the row-first scan paints there next. Sprites are the original's
  little brown figures: hair cap with a flick that flutters mid-stride, a
  4-frame walk (stride reaches a column past the body, recovery pulls in,
  body bobs) with arms swinging opposite the feet along the body-side
  columns (#12679 — lead arm lifts to the shoulder row on the stride, trail
  arm drops to the hip on the recovery, tucked on the even frames; a faller
  throws both arms out at the sides, hugging the torso columns so they never
  read as floating pixels), per-skill poses (digger crouches with a pumping
  shovel,
  bomber a fuse spark, faller dangled legs, climber alternating arms), and
  landings squash for a beat (`squash`, keyed by id, decayed on the WORLD
  clock like splashes). Wood breaks loudly: a blast that clears PLANK cells
  throws two-tone chips (mask-before-step compare, gravity, fade) and every
  laying shakes loose nail-dust.
  #3992 SPEED DIAL (the original's right-panel release gauge): `g.dial`
  (1–10, home at 5) sets the entry cadence — `dialEvery = spawnEvery × 5 /
  dial`, so position 5 is byte-identical to every level's designed rate and
  the needle is purely player-side (`candidates()` never offers it, so every
  witness, proof and the attract replay ride 5). The needle, its ticks and
  the numeric readout live in the docked panel (SVG, `index.jsx`); `[` / `]`
  and the panel −/+ taps turn it (synthesized detent click, pitch rising with
  the rate); the needle rides `stateHash` (release cadence gates when every
  body enters) and is copied into the WATCH/PROGNOSIS clones. The original's
  dial was an absolute lemmings-per-second taper; ours scales the level's own
  rate so each board keeps its designed default and the knob stays honest on
  crowds of different sizes.
  #4001 NUKE ALL (the original's red panic button): `nukeAll(g)` turns every
  living body into a bomber on the short panic fuse (`CFG.nukeFuse` = 1.0 s —
  shorter than the bomber's 1.6 s; free, it burns no supply; no confirmation,
  no undo — forfeiting is the joke). The fuse rides the BODY (`L.nukeAt`, the
  detonation tick): walker-style fuses freeze when a stance flip takes the body
  out of the bomb posture — and a blast caving the floor under a bomber does
  exactly that — so step()'s armed-sweep detonates every lit body whatever its
  stance. That sweep is load-bearing: delete it and the clustered-carpet and
  same-tick pins go red (proved by hand, restored green). The whole swarm
  falls on the same tick (blast chain spares bombs, so neighbours light on
  schedule). The stamp rides `cmds` (`{tick,id:-1,skill:'nuke'}`) and
  `replay()` speaks it, so nuke runs are deterministic like everything else.
  Player-side only per the #3827/#3992 law: `candidates()` never offers nuke,
  so every witness, proof and attract replay stays byte-identical. The red
  face sits leftmost on the panel (original position), key `N`, synthesized
  alarm-rise; probe exposes `nukes`, `armed`, and per-body `nukeAt` — the
  armed truth is the body flag, not the posture (a mid-air convert reads
  'fall' while its clock burns; that misread was a live-law flake).
- VirtualControls dispatches Arrows/Space; the pad's "A" assigns the selected
  skill; skill buttons ride Digit1–5 / pad slots. DEV hooks:
  `window.__lemTest` (probe/hint/give/teleport/kill) and `exposeGame` per
  docs/GAME-SHELL.md.

## Verify

```bash
npm run lemcheck            # ~2 s, no browser: solve all levels, rule pins
                           # (water rules, float immunity / slow descent /
                           # supply discipline, #3853 attract parachute,
                           # #3863 BUILDER placement/cargo/wood-rules,
                           # #3866 solver-side wood: MASSIF trench road replay,
                           # offer-level pond/deep-hole refusal, block-tamper
                           # determinism), slack, determinism, readability, #470,
                           # #3992 SPEED DIAL: home=level rate, clamp (incl. the
                           # falsy-0 position), cadence law, determinism,
                           # solver-blindness, load-bearing divergence, UI wiring
                            # #4001 NUKE ALL: all-convert/free supply, honest
                            # refusals, same-tick carpet + defuse-trap (the
                            # body-mounted fuse), threshold honesty, re-arm,
                            # replay of the nuke stamp, solver-blindness +
                            # byte-identity, UI wiring
npm run lemcheck -- --mutate  # planted load-bearing CFG bugs, each must go red
npm run lemcheck -- --map 2 # ASCII view of a level
npm run dev -- --port 5178 --strictPort   # then:
npm run lemplay            # real Chrome: keys/taps only, start→play→die→
                          # restart, pond pixels + live drown, Digit5 → FLOATER,
                          # #3863: Digit6 → BUILDER, plank pixel, panel tap,
                          # #3866: solver's BUILDER rides the aim-bot through
                          # real keys + tan road pixels sampled mid-lay,
                          # #3992: SPEED DIAL keys/thumb/clamp/needle pixels +
                           # the entry really doubling cadence in the browser,
                           # #4001: N/thumb-tap arm every live body (body-mounted
                           # nukeAt), the carpet lands, death-card iff ended
```

The `--mutate` suite mutates CFG values only; the drown guard, the float
immunity clause, and #4001’s armed-fuse sweep were each additionally proved
breakable by hand (comment the guard out → the matching pins go red, restore
→ green). Keep sim rules breakable — every pin here has survived a manual
mutation.

## Honest gaps

- **BLOCKED** (#3879/#3992): the unowned remainder of the teleport gap is
  mouths that MOVE or switch — a pair you can re-LINK mid-level. That is a
  Lemmings 2 mechanic: the 1991 original's teleports are fixed pairs (shipped
  — map-wide pairs in #3932 THE ISLE, trap-interior shuttles in #3879, see
  Closed), and a spec-defining L2 source is not in the repo and out of the
  network boundary, so we do not guess it. Fixed-pair teleports are the game.
- **BLOCKED** (#3879/#3992): vents blow forever — switched on/off gusts are the
  unowned remainder, and that too is Lemmings 2 territory (the original's
  vents run continuously). Same rule as the moving-maw line and the flowing-
  water DISCLAIMER below: an L2 mechanic whose spec we cannot reach is
  fidelity-blocked, not an open gap. (The other half of the old vent gap —
  walkers ignoring the stream — shipped in #3930; see Closed.)
- **DISCLAIMER** (#3859): water NEVER flows and never will — the 1991
  original's water is static; draining ponds are a Lemmings 2 mechanic.
  What the original DID have, ponds everywhere, shipped in #3859; flowing
  water is out of scope by fidelity, not an open gap.

## Closed

- #12520 (scout round 3, #12503) — **THE SURVIVOR LEDGER READ TOMORROW**. The
  ledger stamped each run's day with `toISOString().slice(2, 10)` — UTC
  fields — so a player west of Greenwich who finished a run after 17:00 local
  got the NEXT UTC day on the record (and east of Greenwich, yesterday). The
  stamp is now the player's own calendar day (`sim.js ledgerDate()`, local
  fields, same `YY-MM-DD` display). Pinned by lemcheck: the stamp runs in
  child processes pinned to America/New_York and Asia/Tokyo at instants where
  the UTC day has already rolled (the child reports its UTC offset, so a host
  that ignores TZ fails loudly), plus a format pin and a shell-source pin —
  proved red by mutation (the UTC slice reads `26-12-30` west / `26-12-29`
  east at the pinned instants).

- #12516 (scout round 3, #12503) — **PORTRAIT PHONE: the HUD row fought
  itself**. One flex row carried the level name, the clock bar, the
  OUT/IN PLAY/LOST counts and the score; at 390px the name — the row's only
  `min-w-0` item — truncated to `1. …` under its `max-w-[38vw]` while the
  score jammed against the counts. Below 480px the row splits into two
  (level + clock above, counts + score below) and the dock's reserve yields
  the second row (`LAYOUT.hudNarrowExtra` 22, measured). Off-narrow the two
  row wrappers are `display:contents`, so desktop and landscape keep the
  exact single row. Pinned by lemplay: the portrait leg (name whole, counts
  + score on their own row below it, score clear of the counts, the taller
  row still clearing the stage) and a new desktop leg (wrappers stay
  `contents`, one row, nothing truncated).

- #12512 (scout round 3 gap 0) — **PORTRAIT PHONE: the skill panel ran off
  the screen**. The panel's 466px of controls — NUKE + six skill chips + the
  SPEED DIAL group + PAUSE + FF — sat on one `flex-nowrap` row behind an
  `overflow-x-auto` scroll: PAUSE and FF, the two buttons a lost run needs
  most, were invisible until the swipe was discovered. Below 480px the panel
  wraps to two rows (skills above, dial/PAUSE/FF below) and the dock yields
  the second row's height (`LAYOUT.panelWrapExtra` 38), so all eleven controls
  sit on screen at once and the HUD row + stage clear the wrap; landscape
  `dockShort` and the tall desktop dock are untouched. Pinned by lemplay's
  portrait leg (390x844: wrap on, every control inside the viewport, no
  hidden scroll, panel clears the HUD row).

- #12503 (scout round 3) — **LANDSCAPE PHONE: the board was a postage
  stamp**. Measured on an 844×390 screen: the tall dock (panel 80 / HUD 146 /
  stage reserve 178) ate 46% of the height, the fit's integer backing scale
  then dropped the board to 192×108 CSS — a quarter of the portrait board —
  with both sides standing empty black. The orientation a phone player holds
  for a game like this got the smallest board in the game. `LAYOUT.dockShort`
  (panel 64 / HUD 112 / reserve 144) now serves viewports ≤500px tall: the
  stage keeps ≥216px, the board holds FULL scale 384×216 CSS (4× the pixels),
  and the landscape pad's actzone — right edge, x 646+ — clears the centered
  board horizontally, so nothing fights the dock. Portrait and desktop docks
  are untouched; `lemcheck`'s `panelReserve` gates still hold.

- #9424 (scout round 2) — **NEXT LEDGE: a cleared ledge advances — the 1991
  rule**. The win card promised a series ("LEVEL CLEARED", the numbered HUD,
  "ALL LEDGES CROSSED" on the last board) and then offered only RETRY (the
  SAME ledge) or TITLE → attract → THE SPIRE again: boards 2–8 were
  unreachable in normal play. `retryLevel`'s own comment carried the
  question — "(the arcade question: continue?)" — and the card now answers
  it: on a win that is not the last board, NEXT LEDGE ▸ rides above RETRY
  (Enter or tap; its sweep steps up a third from the retry's), RETRY stays
  for the practice run (#3949's contract untouched — both cards keep it),
  and a LOST run offers no NEXT: advance is earned. The last board still
  ends at EVERY LEDGE CROSSED with RETRY, as before. Round 1 of the same
  scout fixed the panel stealing the WATCH oracle's seat: the
  `[data-lem-panel]` early-return now sits ABOVE #1637's release, so
  holding FF, the dial, PAUSE, a skill chip or NUKE no longer unseats the
  watcher (probe: the FF'd board wins again — exited 4 / dead 0, hash
  79e8d574, byte-identical to the 1x win; the stage-tap takeover still
  unseats). lemplay pins round 2 end-to-end: the win card's NEXT button,
  ENTER loading THE MASSIF live, and the next board played to its own end
  (dial-cranked spawn, NUKE's carpet, a loss card with no NEXT).
- #3932 (board ladder 4/4) — **THE VAULT, the teleported shortcut inside a
  trap**: the ladder's last board turns the trap's verdict inside out. The
  vault (cols 12–17) is entered by a one-row lip step then a survivable
  two-row drop onto a steel floor row 26 — three tiles below the bank, out
  of the span's two-row reach and past any mount, with dig/bomb/climb at
  zero: what falls in stays in, dry (a no-warp run pins drown/splat at 0),
  with ONE exemption — a maw sunk at (16,26) warps a floor-walking body to
  its mate on the ledge crown (30,22), a bank one row over the walking lane
  that feet never mount and wood never reaches. The warp is the only
  vocabulary up, and the escape is honest: the replay pins tp ≥ need, and
  behind the ledge the SHELF's own two-row moat gates the exit at col 34 —
  zero build strands the warped quota in its moat (exit 0, pinned), zero
  maws leaves the crowd pacing the vault forever (exit 0, pinned). The pair
  can never ping an arrival back (tpHold, ISLE's law) and no road ever
  roofs a sky row (seal law pinned dry). Board 4 did NOT ship the windward
  DELIVERY GORGE deferred to it — the glide math in the entry above says why
  it needs a shape not yet proven; that idea stays open for a dedicated PR.
  Lemcheck 511 → **526** (15 VAULT pins); hand-honest: board added with no
  sim, solver, or UI change — every law it rides is one the trench boards
  already proved.
- #3932 (board ladder 3/4) — **THE GORGE, the vent-assisted crossing**: the
  wall board (cols 14–26, nine rows off the slab) re-grounds the digest's
  wind idea inside a proven shape: the solver crosses THROUGH at feet row 22
  (`proves: dig`, zero-dig exits 0 pinned), and the vent in the wall's east
  face blows the exit lane east at rows 20–21 — SPIRE's assist law: a
  tailwind can never strand a board (the exit test runs every tick), so the
  gust speeds canopies and stragglers TO the door and the pin proves the
  proof never leans on wind (same script wins with the vent removed). The
  west pond taxes the dawdle. What this board does NOT ship, honestly: a
  WINDWARD DELIVERY — gliding a body across a kill-drop onto a far bank.
  A canopy can only descend, so delivery needs a rim the solver can't
  weaponise; the first geometry drafted for it (mesa + shaft) deaded the
  solver's dig road, and a trampoline rim hands the terrain a launch the
  solver can't avoid riding into the drop. A dedicated follow-up
  owns that idea; the glide math (windSp 3.4 ÷ floatSp 2.6 ≈ 1.3 cells of
  drift per row of fall) is recorded here so it doesn't have to be re-derived.
- #3932 (board ladder 2/4) — **THE ISLE, the warp-declared crossing**: the
  honest gap the trench pair left open now has its home board. A pond two
  rows deep (cols 12–15) splits the spawn bank from the isle, and every pond
  law still holds there: water reads walkable and claims the step (#3828),
  planks refuse it (water is never a shelf, #3866/#3908), and a faller
  carries no drift — so the ONLY crossing inside the solver's vocabulary is
  the maw pair (11,23)↔(16,23): arrive walking, leave walking, the crossing
  ends mid-stride. The proof rides what the warp cannot do — the isle is cut
  from the mainland by a DRY moat (cols 24–27, steel floor, the SHELF's own
  laying site), so the warped quota still needs its cargo road at row 24.
  Zero build strands the crowd ON the island (exit 0, pinned); take the
  maws away and the crowd drowns at the lip (exit 0, pinned) — both sharper
  than the `proves: build` loop, plus a replay pin demanding ≥ need `tp`
  events so the warp sits in the RECORDED line, not merely in the rules. A
  vent off the bank lip (rows 20–21) carries the player's visible shortcut
  — a chuted body drifts pond-side — a road the solver can never ride
  (#3827's no-float law), so the drift never touches a proof.
- #3932 (board ladder 1/4) — **THE SHELF, the plank-shelf climb-over**: the
  fifth board makes the road do the original's second trick — wood lifts the
  crowd onto terrain feet can't reach. A two-row moat (the sloped span's own
  laying site) traps everything that falls in: both rims are two-tile walls
  from the steel floor, so the pit is one-way dry. The plank road at row 24
  bridges it, climbing out onto the ground strip is the mount the wood
  enables, and the shelf top (row 22) is a doorstep from that strip and a
  wall from anywhere else. The same cargo law then paves the far-side descent
  at row 23 to the door, and the bay eats overshoots. Cargo is twice
  load-bearing (`proves: build`; zero build strands the quota at 0 — pinned
  sharper than the proves loop, plus road-in-world and replay pins).
  Lemcheck 425 → 436; hand mutant (moat 1-row) reddened depth + road pins.

- #3930 (POLISH never-dry stage) — **vent wind drags ground walkers**: the
  stream now grabs feet as well as canopies. A walker standing in a vent's two
  rows slides downwind at `CFG.windSp` — SPIRE's tailwind delivers the
  plank-road crowd to the door (exit-test granularity makes the door
  unmissable at any speed; the board now finishes 4/0 instead of 4/3), and a
  headwind walks a caught walker backwards. The shove asks the chest row ahead
  only: steel pins, open lips blow the body over them into a real fall, and
  water still drowns (all three pinned in the lab). Diggers, climbers,
  blockers, bombers and bare fallers keep holding the line — #3879's list,
  minus the walker. THE MASSIF's mouth moved one row up the plinth face
  (y 22 → 21): at row 22 the stream lay directly on the plank road, and the
  plank road *is* the `proves: build` answer — a 3.4-c/s headwind would have
  erased the crossing the level exists to teach. At rows 20–21 the solver line
  never touches wind (lemcheck pins `windAt`-touch count at 0 over the whole
  replay), while parachutists over the trench mouth still get shoved west into
  the trap (pinned, dx < −0.5). No new player command, no solver search-space
  change; all four boards still solve with their supplies and with one fewer
  of every supply (the slack loop). Harness: lemcheck 397 → **407** — the
  wind section renamed and
  rebuilt (tailwind exit proof, both-directions lab, walker wall-pin,
  lip-drown, proof-line wind-blindness, relocated-trap shove), with the old
  "walkers hold" pin flipped to demand the drag. Proven red
  5 ways (drag disabled), restored green.
- #3879 (terrain gadget 3 of 3) — **teleports**: linked maws sunk into the
  trench floor (`teleports: [{x, y, pair}]`). A body STANDING on a mouth —
  a walker's footstep, a faller's landing — leaves the surface there and steps
  off the partner mouth walking, same direction, same stride; the arrival
  absorbs the fall like a mat does (the maw test runs ahead of the splat
  verdict, the precedence the mats claimed). Family laws: a maw needs its own
  sky AND its mate's (a roofed mouth, a mouth under laid plank-wood, or a
  mouth spilling into rock is dead steel — which is how the plank road the
  proofs ride seals the pair shut for every crossing), and every warp stamps
  `CFG.tpHold` ticks of cooldown so facing mouths can never strobe a body.
  THE MASSIF hosts the first pair inside the trap: what falls in now bounces
  AND warps, yet the plinth wall still towers two tiles over the floor — the
  tenant rides the pair, the verdict is the one the trench was carved with,
  and `proves: dig, build` ride the road byte-identical (lemcheck: the proven
  script opens zero gates).
- #3925 (the dig shaft ports) — **float-while-digging**: an airborne digger that
  meets dirt no longer splats onto it; it chews straight DOWN, one cell per chew at
  the horizontal tunnel's own `digSp` rate, so the shaft follows it to the floor and
  the crowd behind can ride the open column (`faller`'s new branch). This is the
  "second dig mode" the gap asked for — `digger()`/walk keep tunnelling sideways,
  untouched. No new player command, so the solver's search space is unchanged and
  chewing down cannot strand a solvable level; all four proof boards still solve with
  their supplies (and with one fewer of every supply — the slack loop). The chew, not
  gravity, lowers the lemming (`fallDist` resets each chew), so a dig descent is
  never a lethal fall; steel is a floor (chews the dirt onto it, then stands), water
  still drowns upstream (a shaft into a pond is a death, not a road), and a FLOATER
  keeps its canopy — a parachute and a shaft are contradictory. The carved column is
  the visual (the terrain draws open cells; diggers still carry their badge) and the
  `dig` event plays its rumble on every chew. Harness: lemcheck 355 → **362** — a
  FLOAT-WHILE-DIGGING section (a digger dropped into a steel-bottomed column carves
  it, descends onto the steel, resumes walking, and never splats; a plain faller on
  the same column lands on top — the control proving the branch is digger-gated, not
  "always digs"; dirt-over-steel chews exactly one cell then stands) with a
  vacuous-pass guard; carve disabled goes red three ways, restored green.
- #3908 (the sim walks the stair) — descents are now the original's, at both
  ends of the plank: **step-down** mirrors the one-tile mount in `walker()`
  (floor ends, shelf one row below → feet land, walk continues, no `fall`,
  no fallDist — a staircase can be paced forever; two rows with nothing to
  step onto still fall, and >3 still kills, #3849 rides untouched); **the span**
  reaches the lower shelf of a two-row drop, laying wood one row down — the
  board spans the stair at the angle the LOOK already draws, and the crowd
  steps onto it. Three rows stays out of reach; water is not ground at either
  reach. SPIRE got a two-row notch mid-stair (the all-stepped face had no air
  left once steps were free — the notch keeps a survivable fall in the game,
  and #3853's parachute has its stage again). Feel: the `stepdown` event
  plays a heel-plant under the mount chirp. `stateHash` format unchanged —
  no new state fields; solver scripts shift (descents are faster), every hash
  re-derives. Harness: lemcheck 333 → **338** — new SLOPE ROAD section
  (staircase walked: zero fall, zero fallDist, exact step count; leaned boards
  carry the crowd; two-row drop without wood still falls, four-row still kills;
  span refuses deep ponds; sloped road replays to one world and the audit can
  see it), B2 rewritten under this issue's warrant (the two-tile descent IS
  spanned now), and the deep-hole OFFER pin rewritten — wood is now a proposal
  at a two-row hole and still forbidden over a three-row void.
- #3879 (LOOK slice) — the game moves like the original now: boards LEAN into
  descents (render-only: flat tread where feet land, nose toward the nearest
  downhill board at reach 2, overhang tucked under the row-first scan — the
  grid and every hash ride untouched); sprites are little brown figures (hair
  cap with a stride-fluttering flick, 4-frame walk with body bob, per-skill
  poses — pumping digger shovel, fuse-spark bomber, dangled-leg faller,
  two-arm climber), landings squash on the WORLD clock, the canopy rocks on a
  three-step drift, and wood splinters: blasts that clear PLANK cells throw
  arcing two-tone chips (wood mask taken before the step, so dirt blasts stay
  clean), plank layings shake nail-dust. Honest scope: this engine's digger
  never chews wood (#3863 rule), so splintering rides the blast — the way
  wood breaks here; per-plank age would need sim state and is not faked.
  Harness: lemcheck 314 → **333** (LOOK source-audit: lean reads both
  directions at reach 2, nose profile, flat branch intact, sprite pose clocks,
  squash wired on both land events, splinter mask-compare, chips on the world
  clock), lemplay 66 → **71** (attract SPIRE nose-strip pixels — 32 tan px on
  the laid chain, deterministic where the replay guarantees the road; stride/
  recovery foot poses on isolated walkers; live chips and squash counters).
  Hand mutations: diagonal neighbours blind → audit pin AND attract pixel pin
  red (nose px=0), restored green; splinter call neutered → splinter pin red,
  restored green. `--mutate` 355/355.
- #3892 — the replay phase, honest at last: `replay()` fetched
  `byTick.get(g.tick + 1)`, so every scripted command fired **one tick before**
  the phase `solve()` had verified it in (stamp T applies between the steps;
  the step advancing to T+1 moves the body — the same phase a human keypress
  has). On THE DOOR the cascade drowned two walkers the oracle never claimed
  (6/1 solve, 6/3 replay); the attract and WATCH drivers in `index.jsx` and
  lemcheck's demo mirror carried the same `+1` on screen. All three now apply
  stamp T at `g.tick === T` — DOOR replays 6/1, identical to its proof;
  SPIRE 4/0, MASSIF 5/0, LEDGE 5/3 unchanged; replay-vs-replay stays
  bit-identical. BoulderDash/Sonar/ArenaArchery already fetched by the current
  tick; Lemmings was the shelf's only offender. Side effect worth its notice:
  the honest world holds its crowds, so the crowd-falls that #3853's picker
  relied on for its mid-air canopy vanished — the demo float is now
  CERTIFIED, not hoped: `attract.js certifyDemoFloat` scans the replay world
  for the picker's candidates and accepts a grant only when replaying it keeps
  win/exited/dead identical. Result on today's boards: SPIRE deploys TWO
  chutes mid-descent, DOOR catches the post-bomb drop mid-air (better than the
  desync-era demo ever showed), MASSIF and LEDGE grant proof-neutral walker
  stripes. Harness: lemcheck 282 → **314** — a REPLAY PHASE section (per-board
  replay-outcome-equals-solve pins, THE DOOR direct probe demanding every
  command silent at stamp T and live at T+1, shell-source audit of the attract
  and WATCH applies), the rewritten parachute drive (certified grants applied
  exactly as the shell applies them, demo outcome demanded equal to the
  certificate), and the #3876 plant-probe observation moved to plantT+1 — the
  early fetch's old visibility signature was itself the bug encoded in a pin.
  Hand mutation: restore `+ 1` in `replay()` → 5 pins red (phase probe, DOOR
  outcome, demo certificate), restore → green. New product law for this game:
  pins may now compare solve outcomes again — replay runs the oracle's world.
- #3879 (SOUND slice) — the game has a voice: an ORIGINAL Graveyard-era
  homage bed (`MUSIC.lemmings`, 64 steps × 0.16 s, square lead + triangle
  lament bass + two heartbeat kicks) with the bed following the game
  (attract 0.45 → play 1 → out on pause/over, transitions only), `M`/SOUND
  mute persisted per game and lifted on exit, and one grant voice per skill
  replacing the shared ladder blip. Shared plumbing note: `PauseOverlay` now
  takes an optional `mute={{on, toggle}}` prop — games that don't pass it
  render byte-identical help. Harness: lemcheck +23 (tune structure — lengths,
  register, finite notes, perc density — plus wiring pins; removing the tune or
  a skill branch goes red in seconds), lemplay +9 (bed low in attract, full in
  play, out on pause, back on resume, M mutes/unmutes, choice persists across
  visits, zero page errors through the lifecycle; hand mutation: disable the
  `syncMusic` driver → both bed pins red, restore → green).
  Look/animation, terrain variety and board count from #3879 stay open there.
  **CLOSED by PR (sound slice)**
- #3876 — phantom BUILDER hygiene: the autopilot never flashes a skill it
  never uses. `solve()` now certifies its own script against the replay world
  (`stripPhantomBuilds`): every recorded BUILDER commit must attribute to at
  least one `plank` event in replay, or it comes out — DOOR's t240/id2 and
  LEDGE's t1667/id6 are gone from the attract demos. Removal is demanded
  neutral, not assumed: the stripped script must still win with no extra
  deaths, else the full script stands (dead grants touch no grid, no supply
  and no body, so on today's boards the stripped replay is bit-identical —
  pinned). SPIRE's 12-plank road and MASSIF's 4-plank bridge pass through
  untouched; lemcheck plants a live phantom and watches the validator remove
  it, and disabling the validator reddens 3 pins.
- #3866 — stage 2: the solver learns BUILDER. `candidates()` now offers wood
  at exactly the cells walker() lays it (one-tile descent + solid shelf under
  the landing — pond rims and 2-tile holes can never even be proposed; the
  offer is pinned at proposal level, not just commit, because a commit-level
  pin went vacuously green while the offer was still stage-1 empty).
  `scoreState` counts standing planks (+2/wood, with the unspent-supply +25
  end-bonus still dominating — scenery burn loses the ledger). THE MASSIF was
  retrofitted into the proves board: a four-tile trench (row-23 gap over the
  steel floor) at cols 37–40 with a steel west lip, the exit plinth raised to
  (43,21), bomb supply 1→0 (a bomber could otherwise blast the plinth into a
  staircase and wood would be optional); its digger route still delivers and
  now a BUILDER road of 4 planks walks the crowd across — `proves: ['dig',
  'build']` with the build proof verified by taking the offer away (removing
  the build clause reddens the board, 9 pins, restored green). Re-solve of all
  four boards: SPIRE goes 4/3 → **4/0** — the autopilot climbs its tutorial
  climber onto the spire and lays the full 12-plank cargo down the east face,
  a road the whole crowd rides, retiring every death the board used to take
  while `proves: climb` and the one-shot block still hold; MASSIF 5/1 →
  **5/0**; DOOR and LEDGE win unchanged (6/1, 5/3) with optimistic build
  commits they never cash (see gaps). Slack (+1) green everywhere,
  determinism green with wood (two replays bit-identical; the tamper probe
  shifts a BLOCK, since a late BUILD self-corrects — laying is
  position-triggered, not time-triggered). lemcheck 232 → **249** (+17: trench
  road replay pins the four planks at their exact cells, offer-level pond /
  deep-hole refusals with positive controls, build-script determinism,
  solver-spends-cargo); lemplay 47 → **55** (+8: skills 6/12 on the panel,
  the solver's BUILDER command ridden through real keys by the aim-bot, cargo
  spent in the browser sim, tan road pixels sampled during the laying window
  matched to the wood palette — post-win captures race the attract restart and
  flaked until the sampling moved into the drive loop); `--mutate` 270/270;
  recmethods PASS 37 (pointer rec regenerated — SPIRE's script changed).
  **CLOSED by #3866**

- #3864 — blocker-wake: the block is one-shot like the original. A CLIMBER
  treats a blocker ahead as a handhold — mounts his head, lands on the far
  side (ground if ground, the pond if that's what the far side is) — and any
  live body crossing the head line spends the block: `releaseBlocker` puts the
  blocker back to `walk` in the direction he faced when he blocked (at a pond
  rim that walks him under — the original judges the player's shoreline).
  `traffic` keeps turning non-climbers; corpse-blocking untouched. THE SPIRE
  ships `block: 1` so the law is live on the marquee board: the solver spends
  it at the west pond rim (attract shows the line) and SPIRE carries block +
  climb together, so a player can open their own line — climb over your own
  blocker, watch it wake. Re-solve: all four levels win with slack,
  load-bearing proofs and determinism unchanged; three new pins (climb-over +
  release, head-line landing, uncrossed-line-holds) with the release neutered
  as the red drift. **CLOSED by #3864**

- #3863 — BUILDER stage 1 (the sixth skill, player-side): PLANK is placed
  matter — solid for walkers, mountable one-tile steps, soft landings; the
  carrier lays a plank at each one-tile descent while its cargo holds wood
  (12-plank original loadout, `Digit6`, panel slot six), and the plank road
  follows a staircase step-for-step — THE SPIRE's east face is its showcase
  with CLIMBER + BUILDER on one lemming. Economy is the original's panel:
  assigning is FREE (flag for life, re-grant refuses per #422), the counter
  drops per LAYING; empty cargo refuses and lays nothing. Wood is not dirt:
  climbers refuse its face, blasts splinter it, ponds and deep holes take the
  builder instead (no shelf, no plank). `candidates()` never offers it, so
  all solver scripts, proves and slack replay bit-identical — stage 2
  (solver-side) stays on the board as this README's first honest gap.
  lemcheck +17 pins (232/232: placement, one-wood-per-laying, pond/deep-hole
  refusal, staircase tracking, cargo exhaustion, supply law, climb/dig/blast
  interactions, determinism-with-wood, solver-never-builds, cargo per level);
  hand-drift proof: removing the shelf rule reddens 3 pins, removing the
  cargo decrement reddens 3, restored green — every rule is load-bearing.
  lemplay +6 drives (Digit6, Space assign, free-grant through the input path,
  wood pixel paint, panel tap) — 47/47.
- #3859 — ponds everywhere: three of four boards were drought-dead and the
  solver could not even SEE a pond rim (its edge test was AIR-only, so no
  autopilot or attract replay would ever block one). Now every level carries
  open water — THE DOOR and THE LEDGE voids have shores at the walking row,
  so the punishing east walk ends in the original's drown (splash, sink,
  tone) instead of a silent splat below the map; THE SPIRE gained a second
  body, a bay east of the exit plinth; THE MASSIF's pace-ground west of the
  massif drowns dawdlers at the west foot, and the level ships a second
  BLOCKER because holding that rim is now load-bearing solver work (slack
  rule — the solver spends one there in its winning script). The edge rule:
  `candidates()` reads WATER at foot level as floor-gone — a blocker is
  offered at the pond rim, and the blocker's own footing must be `solid`,
  never a pond cell; CLIMB stays AIR-only (nothing to grip across water).
  Winning scripts held: all four levels win with slack, loads-bearing and
  determinism proofs replay unchanged (void deaths switch cause fall→drown,
  counts identical). **CLOSED by #3859**

- #3853 — attract-parachute: the demo now spends its OWN float charges showing
  the fifth skill. `attract.js` exports a pure picker (`demoFloatPick`): an
  unsripted lemming caught airborne gets the canopy first (DOOR opens one
  mid-air at the step-off); after a 5 s grace the first unsripted walker wears
  one, and the canopy auto-opens on its next fall by the sim's own law. Two
  canopies per level cycle, never over the pond (floaters drown — mockery, not
  rescue), never a script target (proven lines are never re-timed), and the
  player's supply is untouched because `startPlay` rebuilds the level.
  lemcheck pins the picker, the per-level demo replays (win + canopy + supply
  cap) and a live Chrome run paints the striped canopy (16 cream + 8 red px).
  **CLOSED by #3853** — superseded in part by #3892: with the replay phase
  fixed, DOOR's airborne pick came from the desync, not the game; the grant is
  now certified per board (`certifyDemoFloat`) and mid-air deploys live on
  SPIRE and DOOR, script targets included (the certificate, not the exclusion,
  guards the proven line).
- #3849 — fatal fall distance: `CFG.maxFall` was 7, the original kills past ~3.
  Now 3 — falls off the spire kill, floaters become precious. THE SPIRE's east
  stair dropped its last step ~6 tiles to the floor (the old lax value hid it);
  carved down to ground level and re-solved (win 4/4, climb still load-bearing,
  slack holds at climb 5; MASSIF/DOOR/LEDGE proved unaffected pre-claim). The
  fatal pin is now **absolute** — 4 tiles must die, a stepped descent lands
  within 3 — because the old relative pin (`maxFall + 1`) stayed green at 7 and
  could not catch drift; mutation `maxFall = 7` covers the same hole. **CLOSED by #3849**
- #3844 — OH NO! death cry: a shared two-syllable synth wail (worried "OH",
  falling "NO!", sawtooth) answers EVERY death batch — fall, drown, bomb — under
  the per-cause stings, and a hand-drawn 5×7 bitmap `OH NO!` sprite pops on the
  corpse, rising and fading on the WORLD clock (FF-true, cap 4, oldest recycled).
  Death events carry `x,y` for the sprite; `lemcheck`'s OH NO! section pins all
  three causes plus the shell wiring. **CLOSED by #3844**
- #3827 — FLOATER skill (parachute: capped descent, no fatal landings, canopy
  on show while walking, Digit5/L1, deploy swoosh). **CLOSED by #3827**
- #3828 — water + drown rule, THE SPIRE's west-foot pond. **CLOSED by #3828**
- #422 — docked skill bar, badges, hover ring, re-grant guard. **CLOSED by #422**
- #432 — press/preview/release pointer gesture. **CLOSED by #432**
- #470 — visible assign result (grant flash, refusal sound, charge accounting).
  **CLOSED by #470**
- #1637 — WATCH autopilot replay with sound. **CLOSED by #1637**
- #3841 — press-preview lag across the nearest boundary. The frame loop now
  steps the gesture AFTER the sim catch-up, so `gest.aim` is the argmin of
  the same body state the probe reads; before, the aim named the pre-step
  column and a walking column could flip the nearest mid-catch-up, lagging
  the preview by exactly the crossing tick. **CLOSED by #3841**
