# THE BARD'S TALE

The 1985 first-person RPG, rebuilt whole in code for the arcade. Six heroes walk
out of Skara Brae and down through five seeded dark levels to Mangar's throne.

## Layout

- `sim.js` — the pure heart: state + a discrete command → new state + events.
  No `Math.random`, no clock. Town/dungeon/combat/menu modes, round-based combat
  at range bands, spells, songs, shops, treasure, the tower gate, the win, plus
  `stateHash` and `cloneState` for the harness and the DebugKit prognosis.
- `dungeons.js` — world data + seeded generators. Skara Brae is hand-authored;
  the five depths are mulberry32 mazes (braid / rooms / spiral) with a palette,
  monster table, supplies, ambushes, a strong monster, and — from the catacombs
  down — a locked door.
- `solver.js` — the autopilot. BFS walk, ranged-combat doctrine, town economy
  between dives, and the ascend-after-clear rule. The attract demo and the CI
  witness run this exact code.
- `art.js` — the painter. Coloured raycast corridors (DDA, shaded per palette),
  a daylight first-person town (DDA facades, doorway billboards), a fog automap,
  and animated procedural monster portraits sized
  by range band. No images.
- `sound.js` — maps every meaningful sim event to a synthesized tone through the
  shared `AudioController`.
- `index.jsx` — the arcade shell: fixed-timestep loop, keyboard + clickable HUD,
  attract/pause/over, the DEV hook (`window.__bardsTest`) and DebugKit.

## The locked door is a real chokepoint

From the catacombs down a floor is **locked**: the generator carves a sealed keep
around the goal (the strong monster and the stairs), walls the whole ring, and
reopens exactly one door cell that connects entrance→goal when open and
disconnects them when barred. The key hides outside the keep, reachable while the
door is shut. `bardscheck` re-proves this with its own BFS — a braid loop that
leaks past the door turns the audit red.

## Range bands

Monsters stand at 10/20/30/40 ft (bands 1–4). Steel needs band 1 (`advance`);
the Hunter's bow reaches any band; spells ignore range. Monsters close each round
unless a Lullaby slows them.

## Economy

The Review Board grants the **tower key** only once every one of the five tower
floors is proven (`floorsDone[0..4]`). The gate to Mangar's tower refuses
everyone else. Between dives the town heals/raises (Temple), arms (Garth's),
supplies ale (Tavern), and spends skill points (Board).

## Phones (#5012)

The play HUD **mounts only while playing** — the old opacity-0 wrapper hid the
action bar from the eye but not from hit-testing, so invisible spell buttons
swallowed taps meant for the chrome stack (the fit audit caught
`ARFI MAGIC ARROW` sitting over the PADS button). On short viewports
(`innerHeight <= 480`, phone landscape) the centred column ran through the
top-right chrome anyway, so there the action buttons dock below it in a compact
two-column grid (`7.25rem` top — under mute/PADS; `8rem` bottom — above the
pad). `textfitcheck` pins both wirings and audits the attract screen live; the
in-play geometry was probe-verified at 844×390 (column 136..242px).

## Commands

`left right fwd back use wait potion` · `song:<id>` · `cast:<CODE>` · combat
`attack advance retreat flee target+ target-` · menus `m0`..`m5`.

The ask (#11536): `CREATE YOUR PARTY` rides between attract and town — ↑↓ move
the slot, ←→ cycle its class through the full `CLASSES` table (MONK and
CONJURER joinable), SPACE begins with the chosen roster, ESC steps back. The
default selection is the classic six, so an untouched start is unchanged.

## Gates

```bash
npm run lint:bards      # eslint, scoped to this game + scripts/lib
npm run bardscheck      # no-random · floor audit · engine pins · message layer ·
                        # character creation · proven win · slack rule ·
                        # determinism   (all in Node)
npm run bardsplay       # advisory browser smoke (needs `npm run dev`)
```

`bardscheck` proves the campaign winnable on the live sim and re-proves it
**with the slack rule**: one fewer starting ale, one fewer starting potion, and
both reduced together still reach Mangar and thaw Skara Brae. Two identical runs
produce identical `stateHash`.

## Honest gaps

- ~~**Scout round 1 (#11514) — the message layer is half-wired.** The sim pushed
  ~40 event types; the toast channel carried 15, so the tavern's ASK ABOUT
  MANGAR and the guild's LISTEN (events that **carry their flavour text**)
  looked like dead menu options, and every refusal (`poor`, `owned`, `empty`,
  `noBard`, `noAle`, `songDry`, `noMana`, `noback`, …) answered silence.~~
  **SHIPPED (#11514, same session):** every event a player can cause now
  answers in the toast channel (`rumor`/`guild` speak their text; the shop,
  Temple, Board, door and every refusal/confirm has a line), `sound.js` gained
  the missing voices, and `bardscheck` gained a MESSAGE LAYER pin: any sim
  event without a `handleEvents` case — or a declared silence — turns the gate
  red (proved by deleting the `rumor` line).
- ~~**Scout round 1 (#11514) — out-of-combat spell chips are dead buttons.**~~
  **SHIPPED (#11514, same session):** the explore bar is songs + potion only;
  spell chips ride the combat bar where the sim hears `cast:` (pinned in
  bardscheck: exactly one `doCmd('cast:'` in the shell).
- ~~**Scout round 1 (#11514) — ATTACK at range is a silent no-op.**~~
  **SHIPPED (#11514, same session):** the sim pushes one `far` event per round
  at band > 1 and the toast reads `TOO FAR — 20 FT — ADVANCE OR CAST`; pinned
  both ways (far at range with no strike, strike at band 1 with no far).
- ~~**Scout round 1 (#11514) — the phone's only face button reads FIRE.** The
  game passes `secondAction`, but the registry pad (`buttons: []`, no `reads`)
  made `faceLayout` hide it and the legacy FIRE face take its place: it
  dispatched Space (so it worked), yet the label misreported the game's
  use/attack verb and the mode-aware labels never rendered.~~ **SHIPPED
  (#11514, same session):** the pad declares `reads: ['b']` + a USE button, so
  the chip wears the verb it performs — USE exploring, ATK in battle (the old
  'A' letter read as the ADVANCE key) — verified live on a 390×844 touch page:
  one `b="USE"` face, tap descends; vpadcheck 1067/1067.
- ~~**Scout round 1 (#11514) — fidelity gap vs the 1985 original: no character
  creation.** The original prompts for the party at the start (six classes:
  Bard, Hunter, Monk, Paladin, Rogue, Warrior — MobyGames), while the roster
  here was the fixed six; `CLASSES` defines MONK and CONJURER that can never
  join, and the Board's convert maps magician→wizard, leaving its
  conjurer→sorcerer branch dead code — so 4 of the 10 spells (the conjuration
  and sorcery books MAFL/DISR/FLMB/KILL) are unreachable content, while the
  original carries four magic schools including conjuration and sorcery~~
  **SHIPPED (#11536, same session):** CREATE YOUR PARTY rides between attract
  and town — six slots cycle the full `CLASSES` table (MONK and CONJURER
  joinable at last) with a stat preview per row; the default selection is the
  classic six, so an untouched start is byte-identical; a conjurer in the
  party casts MAFL/DISR and the Board's conjurer→sorcerer branch — dead code
  while no conjurer could join — opens FLMB/KILL, so all ten spells are
  reachable. bardscheck's CHARACTER CREATION section pins the joinability and
  reachability laws through the real convert path (red-proved by dropping
  CONJURER from the joinable list).
- ~~**Scout round 1 (#11514) — fidelity gap vs the 1985 original: the town is an
  overhead map where the original walks Skara Brae in first person**~~
  **SHIPPED (#11564):** `drawTown` is a daylight first-person street view —
  DDA facades with ashlar/plaster/timber detail, lit windows, doors, a sky
  with sun and drifting clouds, perspective grass, and the seven landmarks
  as z-buffered named doorway billboards. The sim, the solver and the DOM
  legend are untouched; six mutation-provable pins in `bardscheck` turn a
  revert to overhead red.
- ~~The live text-fit audit runs on the attract screen only; the in-play
  chrome/pill/pad sharing is pinned by source wiring (#5012 pins in
  `textfitcheck`) and was probe-verified at 844×390, but no gate replays the
  geometry mid-run.~~ **CLOSED by #5082:** `textfitcheck` gained an in-play
  leg — it drives into play on touch contexts at all three audit viewports and
  replays the geometry law against live pads/chrome (HUD blocks in-viewport,
  no text leaf >10% over a control, six hero cells ≥52px, bar height ≤90px);
  proven red by reverting the dock line.
- ~~On short viewports the party bar (`bottom-2`) sits under the virtual-pad
  clusters — it is `pointer-events-none`, so input is unaffected; the crowding
  is cosmetic and not yet gated.~~ **CLOSED by #5082:** measured worse than
  filed — the pad mounts at every size here, so portrait buried heroes 1–3,
  landscape 1–2 and 6, desktop hero 1. The bar docks under the top HUD row
  (six across on wide/landscape, two rows of three in portrait; 81/114/207px
  cells), the status row reserves the chrome corners, and the legend/combat
  readouts follow each bar. The in-play leg above now gates it.
- ~~**Scout round 2 (#13496) — the potion pickup lied.** Walking over a
  potion cell fired the `pickupPotion` toast, but the sim incremented a
  phantom `st.pots` field — the HUD flask count never moved. Found by play:
  the event fired and the count stayed at 2 (the ale branch below it was
  correct).~~ **SHIPPED (#13496, same session):** `st.potions++`; bardscheck's
  ENGINE PINS now step onto real potion and ale cells and pin both counts
  (proved red by reverting to `st.pots++`).
- ~~**Scout round 2 (#13496) — four of the five songs had no combat route.**
  The combat bar offered only ♪ CANTO while the sim's `resolveRound` applies
  every song per round (STEEL +2 def, BLACK JACK +2 atk, LAMENT softens the
  hits, LULLABY slows the advance) and the explore bar's own caption promised
  "1 ALE A SONG — BUFFS IN BATTLE". The 1985 original's combat carries a
  SONGS command listing all five songs.~~ **SHIPPED (#13496, same session):**
  the combat bar's ♪ SONGS chip opens the five-song list (BACK closes it;
  the list closes when the fight ends); bardscheck's COMBAT SONGS section
  pins every song singing in combat (ale spent, song adopted, ledger
  counted — CANTO and LULLABY are upkeep songs and spend one extra ale per
  round while they stay up) and the bar offering all five (proved red by
  breaking the list branch).
- Ruled out by round-2 play, not filed: the featureless first-person dungeon
  view (no items, monsters or stairs drawn until triggered) is faithful to
  the 1985 original — navigation rides the fog minimap (cyan stairs) and the
  pickup toasts. The full organic loop ran on real keys with zero page
  errors: sewer descent → potion/ale/treasure pickups → the floor-0 strong
  monster → stairs → floor 1 → ascend to town; the classic six beat the
  floor-0 king at level 1, so the over-card flow stays a round-1 ruling.
