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
same band). Six laws, each proven against the shipped ROM:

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

- `troll` (steady, ROOM-keyed + prose-gated, #4954) — The Troll Room, ZORK I's
  first fight: a low guttural chest hum, two rasping breaths an off-beat from
  each other, and a growl curling down underneath (loudness at the cellar hum's
  level, never near the grue's dread). This law introduces the `also` prose
  gate: the voice answers the ROOM arrival only while the prose names the
  LIVING troll — "A nasty-looking troll, brandishing a bloody axe, blocks all
  passages out of the room." prints at arrival, look and short-form re-entry
  — so an empty room (or a dead one) is silent, and its arrival does not
  consume the anchor: the turn the wanderer comes back answers then. The voice
  follows the creature, not the walk. The route is twelve commands from the
  first prompt (`s, e, open window, enter window, w, move rug, open trap door,
  open case, take lamp, turn on lamp, d, n`) — the #4933 lamp chain carried
  through — and zorkstatuscheck drives it on the shipped zork1.z3, rebooting
  up to four times because ZORK I monsters move when you do (RESTART asks "Do
  you wish to restart?" — the `y` is load-bearing). Red proofs: dead the gate →
  the presence pair falls; dead the room pattern → the four answering pins fall
  while the two silence pins stand; steady flipped → the enumeration and
  look-hold pins fall.

A typed `restart`/`restore` re-anchors all seven laws (the chime's belt-and-braces):
a state delivered from memory must not re-answer as if just walked into.
Red proofs: dead the grue signature → the drop pin falls alone; steady laws
fire every time → the two dark-look pins fall alone; hollow marked steady →
the second-Fool pin falls alone; dead the mist signature → the three
colour-arrival pins fall; anchor keyed on the law id only → the blue and
white arrival pins fall.

## Verify

```
npm run zorkcheck          # the AI gate: story booted in Node, brain seams (no browser)
npm run zorkstatuscheck    # status-line law + hint truth + the #4886 chime law + #4905 sequel pins
                          #   + the #4889 soundscape laws + #4911 afterlife law + #4933 room laws + #4941 shadow law + #4946 voice schedule + #4954 troll law & route (107 pins)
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
- Beyond the seven laws, the leaky torch and the thief's club still have no
  voice: routes to those moments are not pinned yet, so their laws are
  unwritten. The troll's breathing IS pinned now (#4954 — twelve commands from
  the first prompt, driven on the shipped ROM). The room-law machinery landed
  with the cellar drip (#4933 — room-keyed steady laws on the band's room
  column) and has since claimed Land of Shadow for ZORK III (#4941) and The
  Troll Room for ZORK I (#4954); the battery room's hum rides the same shape,
  but the Battery Room is NOT reachable from the ZORK III opening: lamp-first
  seeded random walks (300 steps × 3 seeds, 2026-12-05) cover Endless Stair →
  Junction → Creepy Crawl → Foggy Room → Land of Shadow and the lake/cliff
  west, and the Battery Room sits beyond the sealed western dungeon whose route
  is unpinned. Wiring the `hum` without a drivable route would be dead code,
  so it stays a named gap.
- The proven WATCH route lives on ZORK I only (#1637); the sequels say so.
- The `mist` law covers the crystal-sphere rooms (red → blue → white) but
  not the afterlife prose beyond the sphere — the corridor of black mist and
  the face materializing in it get no sound yet (they are prose states, not
  colour states, and the face is the tale's own beat).
- The save story is honest now (#4889 item 4): ifvms never calls
  `fileref_create_by_name`, so `SAVE` — bare or with an argument — rides ONE
  slot per title (`zork-i-save` in localStorage for ZORK I), and the bare-save
  moment labels it on screen in the system channel. By-prompt streams other
  than the save (the input stream, the transcript) get their own keys and can
  never read or clobber the slot. A real slot list would need an interactive
  prompt inside ifvms's synchronous fileref call; that stays unwritten.
