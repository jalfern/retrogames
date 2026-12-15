# WHIP & CANDLE (#7415, slices 1–7)

**Graymount Keep**, three halls deep. You are the last Vigil-keeper; the
bonewright lit the keep's candles for itself in the Gate Hall, the Iron
Knight guards the Vigil Hall below — and beneath that, past the gallery's
last step, the Ashen Sovereign keeps a vigil of his own in a throne room the
keep forgot. Break the candles, bank the hearts they cough up, and descend:
the keep is a room graph now, and every hall is a decision. The last one is
one-way.

## Look — Graymount Keep (#7548 rule 1)

The title's identity, designed from the original (Castlevania, NES 1986),
not from its siblings:

- **Cold blue-grey stone, not purple-navy.** The 2026-12-14 batch shared a
  dark-navy/purple family. Graymount's masonry sits at hue ≈220°, desaturated:
  mortar `#20242e`, brick body `#3a4150`, highlights to `#5f6a7e`. The
  weathering (chips, soot) stays deterministic — same hashes, new hue.
- **Warm oak, not neon.** The keeper's door is planked oak (the `#7a4a28`
  family) with iron bands — the one warm mass in the Gate Hall, and what the
  torch flames read against. No sunset stripes, no grid, no glow gradients.
- **Two halls, two temperatures.** The Gate Hall (room 0) is the warm hall:
  oak door, torchlight, a faint amber wash over the masonry. The Vigil Hall
  (room 1) is the cold hall: the same stone under a cold blue wash, an
  iron-banded door, bare-stone gallery. Descending should feel like walking
  out of the firelight and into the keep's cold heart.
- **Accents carry meaning, nothing decorative is neon**: flame = fire and
  candle, violet = the curse, red = hearts, bone-white = the dead, iron-grey
  = the Knight, sand-gold + pale glass = the hourglass and spent time (never
  the curse's violet). Charge tiers keep their leather → gold → violet ramp —
  that is gameplay, not decoration.

### Slice-6 addendum — the throne room (revises the page, reason: a third hall)

- **A third temperature: the keep's heart has gone out.** The Gate Hall is
  warm, the Vigil Hall cold — the throne room below is neither: the same
  hue-220 masonry under a near-black ash wash, windowless (it is under the
  keep, not in it). No window may light this room; the only lights are the
  Sovereign's.
- **Two lights, both his.** Curse-violet iron sconces (violet = the curse —
  his flames, his bolts, the glow under the veil's hem) and one pale gold
  reserved for the crown and the win: the emerge column, the bare crown's
  gleam, the gold wash that fills the room as the king crumbles. The
  hourglass keeps its own sand-gold; the crown's gold is brighter and paler,
  and it never appears in the halls.
- **The throne is scenery, the king is the sprite.** A tall stone-and-iron
  seat set in a pointed alcove at his vigil post — the Sovereign steps off
  it to stalk, and the empty throne stays visible behind him. The veiled
  form is a hooded A-line robe with darkness where a face goes; the unveiled
  king is bone-white (the dead), a bare crown, and a tattered hem.
- **The one thing that gets real care: the unfold.** The veil burning away
  into violet sparks, the king rising bare in the pale column — the room's
  whole story in thirty-six ticks.
- **It must not look like** the purple-navy throne rooms of the 2026-12-14
  batch (the look page's standing ban), nor like the Vigil Hall with a boss
  pasted in — it is darker, windowless, and lit only by curse and crown.

### Slice-7 addendum — the Hour Chapel (revises the page, reason: the bonus room)

- **A fourth temperature: sand-gold in the cold keep.** The chapel is the
  Gate Hall's warm opposite — the same hue-220 masonry under a pale-glass
  wash, with sand-gold (`#f8d070` family) only where time shows: the wall
  hourglass, the candle flames, the HUD's TIME field. No flame-orange here,
  no curse violet, and never the crown's pale gold — the chapel spends time,
  not kings.
- **The wall hourglass is the room's story.** A tall glass set into the west
  wall, sand running while you are inside: the room's whole premise drawn on
  its back wall, readable before the first candle falls.
- **The time-candles are a stain, not a scar.** Six pale candles on stands —
  five on the floor, one high on a ledge you must reach with the whip's arc,
  not the feet. Breaking one is sand returning to the glass, drawn as a pale
  spill, never as blood or fire.
- **The niche seam is the door.** The broken sconce's arch is where the
  chapel hangs off the Gate Hall — the same stone, one shade colder, so the
  wall reads as continuous until you press it.

## Engine notes

- **256×240**, drawn at the original's resolution with
  `imageSmoothingEnabled = false`. Palette and sprites are procedural
  (`art.js`) — stone courses with deterministic weathering, arched windows,
  torches, the stair strip, the gallery, and a 5×5 font of our own glyphs.
- **Pure sim** (`sim.js`): deterministic, no `Math.random`, fixed timestep
  (`FIXED_DT = 1000/60`). Every rule is audited by
  `scripts/whipcandlecheck.mjs` (`npm run whipcandlecheck`, Node-only), and
  `--mutate` plants twenty-one sim mutants the audits must kill.
- **The whip** is the whole game: tap = 26px lash, hold ≥14 ticks = 38px,
  hold ≥32 = 50px full charge (`WHIP_TIERS`). Charging is a state — you
  cannot walk while wound up, and the release commits. Charge glows by tier
  (leather → gold → violet) so the timing is readable without the HUD.
- **The heart is ammo, not a heal** — banked hearts are score and the keep's
  economy; HP only ever goes down until a life is spent. ↓+A spends one of
  them as a thrown dagger (1 damage, flat at `DAGGER_VX`, one hall deep). A
  drop is room-
  locked: a heart left behind waits in its hall (`h.room === gs.room`), the
  check pins both halves.
- **The rooms**: Gate Hall (candle, ledge, bonewright), Vigil Hall (stair
  strip, gallery with the iron candle, Iron Knight) and the throne room
  (room 2). Hold the direction at a hall's edge to descend / return
  (`DESCEND_R0_X`, `DESCEND_R1_X`); the swap happens mid-transition, the
  clock runs, the world holds its breath. The throne room is **hidden and
  one-way**: the iron candle on the gallery must be broken first, then hold
  right at the hall's right edge (`DESCEND_R2_X`) — plain wall without it,
  the audit knows. No return gate: `ROOM2_SPAWN_X`, and the way down is the
  way through.
- **The stair is a law, not a texture**: the 45° strip is grabbable only on
  an edge-press of ↑ while inside the grab band (`STAIR_GRAB` above the feet,
  `STAIR_BASE_X..STAIR_TOP_X`), climbed slowly at `STAIR_SPEED` on both axes,
  ↓ walks back down. You cannot whip mid-climb — the genre's rule.
- **The foes keep their distance laws**: the bonewright crowds and throws
  axes (`SKEL_*`); the Iron Knight (`KNIGHT_*`) throws a low arc at a keeper
  on his own floor and a **high arc** (`KNIGHT_ARC_HIGH`) at one above him —
  the gallery is not safe, it is only safer. Neither throws point-blank; the
  arc needs room, and that stance is what the autopilot's charge gate reads.
- **The Ashen Sovereign — two forms, one law: the crown is the only weak
  point.** Steel on the robed body rings (clang, no toll); the crown pays
  only while it is bare — `BOSS_EXPOSED` = {emerge, windup, windup2,
  recover2}, one set read by whip, dagger and audit alike. Veiled (3 hp) he
  stalks at `BOSS_STALK`, folds away along the fixed `BOSS_TP` table every
  `BOSS_TELEPORT` ticks, and volleys two flat curse bolts (`BOLT_VX` 2.6,
  fired at the keeper's height when fired — never where he lands) gated on
  `adx ≥ 56`. Bare the king (5 hp) and the charge enters: windup 22 ticks
  (the lean locks `dashDir` = facing), dash 26 ticks at `BOSS_DASH_VX` 2.1 —
  **54.6 px, it passes through the keeper and ends 20–34 px past him, inside
  the crown-tap band**; that geometry is the whole fight (the old 88 px dash
  made `recover2` geometrically untappable: 46 windows, 3 taps). Contact
  bites at `adx < 13 && |dy| < 20`, exempting vanish / unveil / emerge's
  first 8 ticks (`BOSS_EMERGE_GRACE`). Fall him and the crumble runs
  `BOSS_DEAD + WIN_HOLD` (120) before the win — ledger +2000, reason
  `sovereign`.
- **The hourglass slows time** (slice 5): a cracked sconce on the Gate Hall
  ledge (`NICHE`) hides one charge per run; any whip tier or dagger breaks it
  and the glass drops like any drop (room-locked, same pickup promise). B
  on the ground with a charge in hand **flips** it (an empty hand jumps —
  the glass never eats the jump) — no jump, and
  `hallHold(gs)` (one expression) gates the torch clock, `stepFoes` and
  `stepProjectiles` to every other tick for `GLASS_TICKS` (420 ≈ 7 world
  seconds). The keeper and his own daggers never slow — the glass is his to
  spend, not the world's. `slowT` counts real ticks, so it expires through
  death and transitions; the niche stays broken across respawn, and continue
  clears a dropped glass but keeps the banked charge. No score for scenery —
  the glass is the prize.
- **The Hour Chapel — the spent-time room** (slice 7, #7871): behind the
  broken sconce hangs room 3, and the torch clock **holds its breath** while
  you are inside (`gs.room !== 3` guards the decrement and the time-death).
  The door is an **edge-press of right** at the niche arch (`BONUS_DOOR`,
  sconce broken, chapel unspent, planted on the ledge) — holding right never
  opens it, because the planner's route holds right through the band and a
  held button is not an intention. Inside, the chapel's own glass runs
  (`BONUS_TICKS` = 40 world-seconds); six time-candles (five on the floor,
  one high at `BONUS_CANDLES`' last stand) each pay `BONUS_CANDLE_SCORE` and
  hand `BONUS_REFUND` seconds back — **uncapped, the sand may run over**. All
  six down and the run is `cleared`: the clock's remainder pays
  `ceil(clock/60) * BONUS_SECOND_PRICE`, banked once in `bonus.paid` (no
  farming — the state hash sees it). Glass at zero is `spent`: you are
  returned to the ledge at `BONUS_RETURN_X` and the door seals behind you.
  The way back out (hold left at the west wall, `BONUS_EXIT_X`) is **always
  open** — spent or cleared, the chapel keeps its door. No foe walks the
  chapel; the only thing that hunts you is the glass.
- **Lives, then the end — and the end offers CONTINUE**: a death spends a
  life and resets the hall you died in (a kill you already banked stays
  banked); at the last life the over screen counts nine seconds and
  `continueRun` puts you back in the hall with score and hearts kept.
- **Attract** is the same brain playing: `planner.js` is a deterministic
  autopilot — predictive axe dodge (it reads the whole flight, mirrors
  `stepProjectiles` tick for tick), gated charges, wall-aware retreat, stair
  discipline, a reach-gated dash dodge (lean up inside 41 px, walk away
  outside it, corner takeoff when the charge would clamp on the wall), and a
  niche detour for the hourglass it actually finds. It wins the whole keep
  in one sitting — **4154 ticks, ledger 3650** (1650 halls + 2000
  Sovereign), three lives left, the throne room untouched — the demo and
  the winnability proof are the same run, reproducible tick for tick.
- **Sensitivity**: the check's mutant leg plants twenty-one sim bugs and
  demands the audits fail — eight on the halls (the descent never swaps, a
  heart banks from any hall, the crumble never ends, lives are infinite, the
  candle never breaks, the dagger never spends hearts, the flip never spends
  the glass, the hall never slows), seven on the throne (the crown stops
  being the only weak point, the fold-away leaves its fixed table, the
  hidden stair ignores the iron flame, the emerge grace never protects, the
  king never unveils, the crumble never ends the throne, the dash never
  locks its lean) and six on the chapel (the Sovereign steps even in the
  chapel, the chapel burns the keep clock, a time-candle gives no second
  back, the clear never pays the ledger, the spent door never seals, held
  right opens the chapel door). Test 6 arms the autopilot against a 60-hp
  Iron Knight and demands the run does NOT clear. The check proves it can
  fail.
- Shell: Karateka-pattern (`index.jsx`) — one RAF loop, `contractHoldsLoop`
  gate, `topHud: true` (the game owns the top band, chrome pills recede,
  #4715), `footer: 'none'`, plus the continue countdown on the over screen.
  Music: `underground` loop, started on play, stopped on finish/unmount. SFX
  are data recipes (`sounds.js`) played voice-by-voice through
  `audioController`.
- DEV hooks: `window.__whipCandleTest` (probe/start/hash/gameTime/simSleep)
  + `exposeGame({ id: 'whip-candle', buttons: ['left','right','up','down',
  'a','b'], snapshot, restore })`. The sim state is plain JSON-copyable data.

## Controls

| Input | Action |
| --- | --- |
| ← → | walk (no air control — commit before you jump); hold at a hall's edge to descend / return |
| ↑ / ↓ | climb / descend the stair strip (edge-press to mount) |
| ↓ (on the floor) | crouch — planted, no walking; the descend gate needs you standing |
| SPACE / A | whip — tap to lash, **hold to charge** (3 tiers) |
| ↓ + A | **dagger** — spends one heart: 1 damage, flat flight (no arc); at 0 hearts this is the crouch-whip, normal charge tiers |
| X / B (grounded, charge in hand) | **flip the hourglass** — spends a banked charge: no jump, the hall runs at half rate for ~7 world-seconds (clock included) |
| X / B (grounded, empty hand) | jump — onto the ledge where the bonewright stands; the glass never eats the jump |
| → (edge-press, on the ledge at the broken sconce) | **enter the Hour Chapel** — the keep's clock holds while you are inside; holding right never opens the door |
| ← (hold, at the chapel's west wall) | return to the Gate Hall ledge — the exit is always open, spent or cleared |
| ? | pause + rules |

## Honest gaps (after slice 7)

This is three halls and the Hour Chapel, not the keep. What Castlevania has
that this slice does **not**:

- ~~**Bonus stage** — the hourglass slows the hall (slice 5), but there is
  no timing-bonus room behind it; the torch-clock still only counts down.~~
  **Closed by #7871 (slice 7)** — the Hour Chapel is the timing-bonus room:
  its own glass, six time-candles, and the seconds they give back.
- **Sub-weapon variety** — the dagger is the only thrown steel; the axe is
  the foe's weapon, not yours. No double/triple heart shot, no boomerang
  cross, no stopwatch (the hourglass slows the hall; it does not freeze
  foes).
- **Crouch-whip charge from the crouch** — ↓+A at 0 hearts stands you up
  into the normal charge pose rather than lashing from the squat.
- **The throne room is one-way** — no return gate below the Vigil Hall: a
  death there restarts the fight, and the keep's upper halls are left
  behind. Deliberate (the way down is the way through), but the classic's
  backtracking is not here.
- **Deeper keep, and the cathedral** — three halls is the graph's first
  stairs; the classic's corridor of optional rooms (the bone-pillar maze,
  the clock room) and its cathedral top with Dracula proper are still
  ahead. The Sovereign is this keep's own king, not the original's final
  form.

Every gap above is a deliberate slice boundary, not an oversight; the issue
thread (#7415) tracks them for later slices.