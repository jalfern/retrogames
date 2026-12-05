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
same band). Five laws, each proven against the shipped ROM:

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

A typed `restart`/`restore` re-anchors all five laws (the chime's belt-and-braces):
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
                          #   + the #4889 soundscape laws + #4911 afterlife law (86 pins)
npm run zorkuicheck        # the browser surface (needs `npm run dev`)
npm run zorkpulse          # (dev) terminal liveness
```

Red proofs live in the law itself: stub `ding` → the two chime pins fall alone;
dead the turns-rewind guard → the reload-silence pin falls alone.

## Honest gaps

- The chime's GAIN route is proven on zork1.z3 only. The trilogy law and the
  signed-status fold are pinned on zork2.z3 by its real −10 death penalty
  (#4905), but no positive-score route is pinned for zork2/zork3. #4911's
  route hunt (2026-12-05) made the Land of Shadow reachable on a known
  deterministic line — `TAKE LAMP, TURN ON LAMP, S, S, SW` (Endless Stair →
  Junction → Creepy Crawl → Land of Shadow; the west entry `… SW, SE, W`
  via the Foggy Room reaches it too) — but the score stays 0 on entering
  from BOTH sides, and waiting there never triggers the "quiet footsteps"
  event; the fuzz's 0→1 attributed to that entrance does not reproduce, so
  the +1 lives in a deeper random-walk event and its route is still unknown.
  zork2's first positive route is unpinned as well.
- No other story audio beyond the five laws above: the troll's breathing, the
  leaky torch, the thief's club — routes to those moments are not pinned yet,
  so their laws are unwritten. The room-law machinery landed with the cellar
  drip (#4933 — room-keyed steady laws on the band's room column); the
  battery room's hum rides the same shape, but the Battery Room is NOT
  reachable from the ZORK III opening: lamp-first seeded random walks (300
  steps × 3 seeds, 2026-12-05) cover Endless Stair → Junction → Creepy Crawl
  → Foggy Room → Land of Shadow and the lake/cliff west, and the Battery Room
  sits beyond the sealed western dungeon whose route is unpinned. Wiring the
  `hum` without a drivable route would be dead code, so it stays a named gap.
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
