# ZORK — the trilogy on one Glk glass

Three Infocom tales, one shared engine component:

```
src/games/Zork/
  index.jsx      — the React terminal: CRT glass, transcript, prompt, AI strip
  GlkAdapter.js  — minimal Glk over the React terminal (windows, streams, input, files)
  scoreDing.js   — the score-chime law (#4886, pure, Node-importable)
  storySfx.js    — the soundscape laws (#4889 item 1, pure, Node-importable)
  hints.js       — per-title first-play examples (#3951/#3962 law)
  sensors/       — transcript→Percept arm (docs/AI.md)
  agent/         — ZorkExplorer, the proven ZORK I brain (#1637)
```

`ifvms`' ZVM runs the shipped story files (`public/games/zork/zork[1-3].z3`;
zork1.z3 is version 3, score in status **global #1**). `GlkAdapter` renders the
story buffer + the rock-202 TextGrid status line; `io.js`' `v3_status()` repaints
the grid **before every READ**, so a band is only final at the prompt boundary —
per-emit parsing would read partial digits ("Score: 1" mid-way through "10").

## The score chime (#4886, trilogy law amended #4905)

Original Infocom machines played their `ding!` at the score moment.
`scoreDing.js` diffs the score at the prompt boundary:

- silent on the session's first paint (nothing known yet);
- `ding` when the score RISES above the last anchored paint;
- silent on a score DECREASE — the sequels levy penalties (ZORK II takes ten
  per death), and the bell is the sound of earning, not of losing. The old
  any-change law (#4886) claimed the original chimed on losses too; that was
  lore — no shipped tale was ever driven to a loss until #4905 did it, and
  there the bell rang at the wrong moment;
- silent when a score arrives with **rewound turns** (RESTORE/RESTART deliver
  state from memory); a typed `restart`/`restore` additionally un-anchors the
  law in `index.jsx`.

Proven against the shipped ROMs by `zorkstatuscheck`:
- zork1.z3 — `N N CLIMB GET EGG` moves global #1 0→5 and the band lands
  `Score: 5` — one ding, exactly there;
- zork2.z3 — `S S JUMP` off the foot bridge is a deterministic death: the
  penalty −10 lands signed on the band (`Score: -10`) and stays silent, and a
  later gain still rings.

### The wrapped status word (#4905)

The v3 status word is UNSIGNED, and ZORK II's −10 deaths push it below zero at
start: the shipped tale painted `Score: 65526` on the player's own status line.
`GlkAdapter.signedScoreBand` folds any score word > 32767 back to signed at the
ONE emit choke point, so screen, law and checks all read the same number.

## The soundscape laws (#4889 item 1)

The chime answered a NUMBER; `storySfx.js` answers the story's own PROSE at the
same prompt boundary — and since #4933, its ROOMS too (the room column of the
same band). One law per signature, each proven against the shipped ROM:

- `hollow` (transient) — "A hollow voice says 'Fool.'": an open hollow fifth,
  slow and breathy. Answers every time the story says it (plugh twice, twice).
- `crash` (transient) — "The trap door crashes shut, and you hear someone
  barring it.": a noise burst with a low thud underneath.
- `grue` (steady) — "It is pitch black. You are likely to be eaten by a
  grue.": two low voices a breath apart, creeping up. The warning prints EVERY
  turn in the dark, so the law answers on ARRIVAL only — the cellar drop (the
  eight-command route window → kitchen → rug → trap door → down) dreads once,
  and lingering looks stay silent until you leave the dark and walk back in.
- `mist` (steady, colour-keyed) — "You are inside a huge crystalline sphere
  filled with thin red mist…" (the afterlife of ZORK II, #4911): a slow
  minor-third swell at mid-low register with a thin crystalline shimmer.
  Death drops you into the Room of Red Mist, and the mist colour-shifts as
  you walk west (red → blue → white) — so the law anchors on the mist COLOUR,
  not the law id, and each new room answers on arrival while a re-look in the
  same room stays silent. Driven against the shipped zork2.z3 through the real
  adapter (the same deterministic ravine death the chime section pins).
- `drip` (steady, ROOM-keyed, #4933) — the Cellar of ZORK I: a low
  stone-hollow hum with two slow water drops over it, the second lower and an
  off-beat later (cellar water never falls in rhythm). The gap asked for this
  shape by name: "the droplet-hum of the cellar … want[s] a per-room ambient
  law, not a prose law" — the law answers the band's ROOM column, the story's
  own word for where you are, painted before every READ whether the room is
  lit or pitch black (the Cellar keeps its name in the dark). The anchor is
  the room: arriving by the proven trap-door drop answers crash + grue + drip
  together, looks and lamp-clicks in the same dark keep the steady silence,
  and any other room's band clears the anchor so walking back in is a new
  arrival. Red proofs: dead the room pattern → the drop pin loses drip alone
  and the return pin falls; steady laws fire every time → the two cellar
  silence pins fall alone.
- `shadow` (steady, ROOM-keyed, #4941) — Land of Shadow, the nemesis lands of
  ZORK III: a floor-level sub-bass hum, a breathless noise over it, a faint
  thin whistle sinking away, and (#4946) a SECOND breath an off-beat later
  with a very quiet heartbeat pulsing under the hum — the hush of a land that
  heard you arrive and is waiting. The voices live in `voices.js` (#4946:
  extracted from index.jsx, pure and Node-hearable), so zorkstatuscheck pins
  the schedule against a spy audio object: hum + whistle stay, the second
  breath is off-beat, the heartbeat is two beats under the hum's own level,
  and no voice reaches the grue's dread. The room is the trilogy's
  score-mystery room (its first +1 rides the random
  figure-appearance event — see Honest gaps), so the law answers the ROOM
  column, not the prose: `take lamp, turn on lamp, s, w, sw` — five commands
  from the first prompt — arrives into the hush, looks and steps across the
  shadow's ends stay silent while it holds, and another room's band clears the
  anchor so return is a new arrival. Red proofs: dead the room pattern → the
  arrival pin falls alone; steady laws fire every time → both hold pins fall
  (with the dark-look and cellar siblings); no invalidate → the restart pin
  falls with the others.

- `troll` (steady, ROOM-keyed + prose-gated, #4954, deepened #4961) — The
  Troll Room, ZORK I's first fight: a guttural chest hum, two rasping breaths
  an off-beat from each other, and a growl curling between them (loudness at
  the cellar hum's level, never near the grue's dread). This law introduces the
  `also` prose gate: the voice answers the ROOM arrival only while the prose
  names the LIVING troll — "A nasty-looking troll, brandishing a bloody axe,
  blocks all passages out of the room." prints at arrival, look and short-form
  re-entry — so an empty room (or a dead one) is silent, and its arrival does
  not consume the anchor: the turn the wanderer comes back answers then. The
  voice follows the creature, not the walk. The route is twelve commands from
  the first prompt (`s, e, open window, enter window, w, move rug, open trap
  door, open case, take lamp, turn on lamp, d, n`) — the #4933 lamp chain carried
  through — and zorkstatuscheck drives it on the shipped zork1.z3, rebooting
  up to four times because ZORK I monsters move when you do (RESTART asks "Do
  you wish to restart?" — the `y` is load-bearing). Red proofs: dead the gate →
  the presence pair falls; dead the room pattern → the four answering pins fall
  while the two silence pins stand; steady flipped → the enumeration and
  look-hold pins fall.

  #4961 (the polish pass) deepened the VOICE and settled its open questions on
  the ROM:
  • REGISTER SPLIT — the grue's dread owns 48–101 Hz (its twin sweeps, and the
    cellar drop crams crash+grue+drip in there), so the troll now lives on
    both sides of that band: chest hum E1 41.2 Hz BELOW, growl curl G3→A2
    196→110 Hz triangle ABOVE. The dark walk never reaches the room (the grue
    eats a wanderer one move past the cellar — driven pin), so the live
    collision is d-then-n timing; with the split, the breath cannot phase into
    the dread's swell.
  • PHONE CARRIER — phone speakers roll off below ~150 Hz, and the old
    sub-60 Hz voice left only its two rasps there: the "two glitches" case the
    pass suspected. The low-mid curl carries the creature on small speakers,
    and the schedule reads as ONE breath: short bright inhale, growl between,
    long dull exhale an off-beat later (direction audible).
  • CORPSE HONESTY — settled driven, not assumed: the fight is drivable from
    the first prompt (`take sword` — the elvish blade above the trophy case —
    inserted before the lamp chain, then `kill troll`; bare hands are refused,
    the parser insists on the troll's own bloody axe). Win chatter: "The troll
    takes a fatal blow and slumps to the floor dead." — and the carcass
    VANISHES in a sinister black fog; the corpse room prints only bloodstains
    and the dropped axe. No post-kill prose names a troll, the gate stays
    silent at the kill turn, the look and a fresh re-entry (anchor cleared via
    the Cellar), and `take axe` takes the bloody axe. No corpse exclusion is
    needed on this ROM.
  #4961 red proofs: hum-in-band → split falls alone; curl-submerged → split +
  carrier fall, the direction pair stands; direction-swap → the one-breath pin
  falls alone; gate-dead → the presence pair AND both driven corpse pins fall
  (the leave-prompt must be fed to the law instance or re-entry silence rides
  the anchor and the mutant walks free — caught here).

- `thief` (transient, prose-keyed, #5015) — the "lean and hungry" gentleman,
  ZORK I's roaming pickpocket, the last half of #4954's voice gap (#4990
  shipped curtains + gleam, before it). His wordings are driven-only — the
  gap's own instruction — captured 2026-12-06 by a stakeout bait: take the
  elvish sword down into the Cellar, drop it, wait (the sword he once moved to
  the Troll Room floor is the same habit). Three APPEARANCES answer, verbatim
  from zork1.z3: the steal-passage ("A seedy-looking individual with a large
  bag just wandered through the room. On the way through, he quietly
  abstracted some valuables…"), the empty pass ("A \"lean and hungry\"
  gentleman just wandered through, carrying a large bag. Finding nothing of
  value, he left disgruntled.") and the garrison with loot ("Someone carrying
  a large bag is casually leaning against one of the walls here. … the bag
  will be taken only over his dead body."). His pure exit ("The thief,
  finding nothing of value, left disgusted.") and the stiletto exchange
  ("The thief attacks…", "You parry a lightning thrust…") stay SILENT — the
  troll precedent: the voice follows the creature's appearances, not every
  syllable about it, and his victim's death already rides the death law
  (#4966). Living-room floors are NOT his beat: 200 driven waits over the
  dropped sword in the house, zero visits — the dungeon is. The voice: two
  off-beat shoe-taps on stone, a low-mid mumble sinking a minor third
  (his mumbling), the snatch last — a bright glide down a fifth; register
  split and carrier law per #4961 (nothing pitched in the grue's 48–101 Hz,
  all above 150 Hz), peak 0.018, under the cellar hum. His schedule rides the
  ROM's dice, so the driven pins are the #4946 shape: every appearance the
  ROM actually printed must answer, best-effort on zero visits, three baits.
  Red proofs: drop the empty-pass alternation → exactly the two pins carrying
  that wording fall; append the exit wording → exactly the exit-silence pair
  falls (synthetic + driven, two false fires seen).

A typed `restart`/`restore` re-anchors every law (the chime's belt-and-braces):
a state delivered from memory must not re-answer as if just walked into.
Red proofs: dead the grue signature → the drop pin falls alone; steady laws
fire every time → the two dark-look pins fall alone; hollow marked steady →
the second-Fool pin falls alone; dead the mist signature → the three
colour-arrival pins fall; anchor keyed on the law id only → the blue and
white arrival pins fall.

## The first-timer surface (#4966)

QA played zork3.z3 as a newcomer and the glass answered three questions badly.
All three fixed on the shared trilogy component, from driven prose:

- **death's beat** (`deathFx.js`) — the driven ROM prints `    ****  You have
  died  ****` per death and `*** Game session ended ***` on the third quick
  grue (both verbatim from the seam; resurrection prose rides the SAME reply,
  which is why the line alone was invisible under the scroll). Law keys the
  starred banners — bare prose ("dead end", "stairs are endless") is silent,
  pinned. Those lines paint per phosphor: hot red + glow on green P1 (the
  error family pushed bright), dark-on-cream reverse video on amber P3 (one
  ink family — brightness carries what colour tubes call red), plus one hard
  0.46 s full-screen wash at the prompt boundary (`z-death-flash`).
- **help's door** (`hints.js`) — driven on ALL THREE tales: `help`, `h`, `?`
  all answer `I don't know the word "…"`. That stays faithful; when one of
  these returns to the prompt, the site prints `press ? for controls` as its
  own italic system line (the opening hint scrolls away long before help is
  typed — the door must sit at the question).
- **the idle strip speaks player words** — outside DEV, with no brain running,
  "▶ AI / SENSING: TRANSCRIPT" is plumbing about a machine that isn't doing
  anything. Production idle gets one bar in player words: ZORK I — "press Y
  (or the WATCH button) — the computer walks the proven route"; the sequels —
  a real ▶ WATCH button + "let the computer explore — the proven route lives
  on ZORK I" (honest: the brain runs here, but the proven route is ZORK I's).
  The AiBadge renders where it is true: DEV (zorkuicheck's SENSING honesty
  keeps its teeth) or while a brain actually drives.

## Verify

```
npm run zorkcheck          # the AI gate: story booted in Node, brain seams (no browser)
npm run zorkstatuscheck    # status-line law + hint truth + the #4886 chime law + #4905 sequel pins
                          #   + the #4889 soundscape laws + #4911 afterlife law + #4933 room laws + #4941 shadow law + #4946 voice schedule + #4954 troll law & route + #4961 troll voice deepening & driven corpse-honesty + #4966 deathFx law & driven grue route & help door + #5015 thief law & driven stakeout bait + #5026 face law & driven black-mist seam + wiring source pins
npm run zorkuicheck        # the browser surface (needs `npm run dev`)
npm run zorkpulse          # (dev) terminal liveness
```

Red proofs live in the law itself: stub `ding` → the two chime pins fall alone;
dead the turns-rewind guard → the reload-silence pin falls alone.

## Honest gaps

- **BLOCKED** — the chime's GAIN route is proven on zork1.z3 only, and that is
  the ROM's truth, not an unfinished route hunt: on the shipped zork3.z3 the
  first positive point rides the FIGURE-APPEARANCE event at Land of Shadow
  ("Through the shadows, a cloaked and hooded figure appears…") and is
  stochastic per visit — three seeded lamp-first walks earn the +1 at that
  room, while the identical short arrival (`take lamp, turn on lamp, s, w, sw`
  — five commands, every boot, pinned by #4941) comes in silent. The old fuzz
  log's routes were walk fragments (replayed from boot they wander nowhere),
  which explains its "does not reproduce". zork2.z3 carries no positive event
  in 4 seeds × 420 lamp-first steps — only its −10 death penalties (#4905).
  #4944 shipped and pinned everything provable: the deterministic arrival and
  the steady hush law on the room; when the figure does show, the #4886 GAIN
  law rings any point as it always has. #4946 added the observation the bell
  rode trust on: zorkuicheck loops looks at Land of Shadow (best-effort,
  non-blocking), and the moment the band's score moves it must have gained a
  ding at the same prompt — observed → hard pin; never shown in budget →
  recorded and passed. No GlkAdapter hook was needed: the band, the chime log
  and the send seam expose the encounter from the outside. Pinning the +1
  itself would need a deterministic route to a random event — there is none,
  so this stays blocked, not unknown.
- **BLOCKED** — the battery room's hum rides the room-law shape the cellar drip
  proved (#4933 — room-keyed steady laws on the band's room column), but the
  Battery Room is NOT reachable from the ZORK III opening: lamp-first seeded
  random walks (300 steps × 3 seeds, 2026-12-05) cover Endless Stair →
  Junction → Creepy Crawl → Foggy Room → Land of Shadow and the lake/cliff
  west, and the Battery Room sits beyond the sealed western dungeon whose route
  is unpinned. Wiring the `hum` without a drivable route would be dead code,
  so it stays blocked, not open.
- **BLOCKED** — the leaky torch still has no wording, and this session proved
  why it is unreachable, not merely unobserved. The ROM DOES hold the words
  (decoded offline from zork1.z3's static memory with ifvms's own text
  unpacker: "Sitting on the pedestal is a flaming torch, made of ivory." /
  "The torch is burning." and the room "...In the center of the room sits a
  white marble pedestal." — the deep hall of the mountain king). But a full
  driven room-graph hunt from the opening (`scripts/zorktorchhunt.mjs`:
  lamp-lit DFS, troll bypassed by fleeing east, the Studio fire-chimney found
  and climbed to the Kitchen and Attic) maps every reachable room — Cellar,
  Troll Room, East of Chasm, Gallery, Studio, Kitchen, Attic — and the
  pedestal hall is NOT among them: it needs the endgame (cross the chasm,
  best the cyclops). A voice keyed to wording no drivable route prints would
  be ours, not the story's, so it stays blocked, exactly as its sibling laws
  were. What WAS reachable and unvoiced — the afterlife past the spheres —
  now has its voice (`face`, #5026, shipped; below).
- **CLOSED by #5015** — the thief now HAS a voice (driven and pinned): the gentleman with the
  large bag answers his three ROM appearances — steal-passage, empty pass,
  garrison — and stays silent on his exits and his stiletto. The law, the
  driven corpus and the stakeout bait route live in the `thief` bullet of the
  soundscape laws above and the #5015 block in `zorkstatuscheck`; #4990's
  curtains/gleam half of the gap shipped before it.
- **DISCLAIMER** — the proven WATCH route lives on ZORK I only (#1637); the sequels say so.
- The `mist` law now answers the whole afterlife, not just the colour rooms:
  **CLOSED by #5026** — the corridor of black mist, the huge and horrible face
  materializing in it, and the keeper's word get their own voice (`face`),
  driven and pinned verbatim on the zork2.z3 seam (`s, s, jump, w, w, w`).
  The keeper's parting and the return to the Barrow stay silent — appearances
  only, the thief precedent.
- **CLOSED by #4889 (item 4)** — the save story is honest now: ifvms never calls
  `fileref_create_by_name`, so `SAVE` — bare or with an argument — rides ONE
  slot per title (`zork-i-save` in localStorage for ZORK I), and the bare-save
  moment labels it on screen in the system channel. By-prompt streams other
  than the save (the input stream, the transcript) get their own keys and can
  never read or clobber the slot. A real slot list would need an interactive
  prompt inside ifvms's synchronous fileref call; that stays unwritten.
