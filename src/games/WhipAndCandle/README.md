# WHIP & CANDLE (#7415, slices 1–5)

**Graymount Keep**, two halls deep. You are the last Vigil-keeper; the
bonewright lit the keep's candles for itself in the Gate Hall, and the Iron
Knight guards the Vigil Hall below — where the iron candle burns on a gallery
and the run ends only when he falls. Break the candles, bank the hearts they
cough up, and descend: the keep is a room graph now, and every hall is a
decision.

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

## Engine notes

- **256×240**, drawn at the original's resolution with
  `imageSmoothingEnabled = false`. Palette and sprites are procedural
  (`art.js`) — stone courses with deterministic weathering, arched windows,
  torches, the stair strip, the gallery, and a 5×5 font of our own glyphs.
- **Pure sim** (`sim.js`): deterministic, no `Math.random`, fixed timestep
  (`FIXED_DT = 1000/60`). Every rule is audited by
  `scripts/whipcandlecheck.mjs` (`npm run whipcandlecheck`, Node-only), and
  `--mutate` plants eight sim mutants the audits must kill.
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
- **The rooms**: Gate Hall (candle, ledge, bonewright) and Vigil Hall (stair
  strip, gallery with the iron candle, Iron Knight). Hold the direction at a
  hall's edge to descend / return (`DESCEND_R0_X`, `DESCEND_R1_X`); the swap
  happens mid-transition, the clock runs, the world holds its breath.
- **The stair is a law, not a texture**: the 45° strip is grabbable only on
  an edge-press of ↑ while inside the grab band (`STAIR_GRAB` above the feet,
  `STAIR_BASE_X..STAIR_TOP_X`), climbed slowly at `STAIR_SPEED` on both axes,
  ↓ walks back down. You cannot whip mid-climb — the genre's rule.
- **The foes keep their distance laws**: the bonewright crowds and throws
  axes (`SKEL_*`); the Iron Knight (`KNIGHT_*`) throws a low arc at a keeper
  on his own floor and a **high arc** (`KNIGHT_ARC_HIGH`) at one above him —
  the gallery is not safe, it is only safer. Neither throws point-blank; the
  arc needs room, and that stance is what the autopilot's charge gate reads.
- **The hourglass slows time** (slice 5): a cracked sconce on the Gate Hall
  ledge (`NICHE`) hides one charge per run; any whip tier or dagger breaks it
  and the glass drops like any drop (room-locked, same pickup promise). ↓+B
  on the ground with a charge in hand **flips** it — no jump, and
  `hallHold(gs)` (one expression) gates the torch clock, `stepFoes` and
  `stepProjectiles` to every other tick for `GLASS_TICKS` (420 ≈ 7 world
  seconds). The keeper and his own daggers never slow — the glass is his to
  spend, not the world's. `slowT` counts real ticks, so it expires through
  death and transitions; the niche stays broken across respawn, and continue
  clears a dropped glass but keeps the banked charge. No score for scenery —
  the glass is the prize. The autopilot never touches it: the ledger stays
  exactly 1650.
- **Lives, then the end — and the end offers CONTINUE**: a death spends a
  life and resets the hall you died in (a kill you already banked stays
  banked); at the last life the over screen counts nine seconds and
  `continueRun` puts you back in the hall with score and hearts kept.
- **Attract** is the same brain playing: `planner.js` is a deterministic
  autopilot — predictive axe dodge (it reads the whole flight, mirrors
  `stepProjectiles` tick for tick), gated charges, wall-aware retreat, stair
  discipline. It clears both halls in 1590 ticks with the ledger exactly
  1650 — the demo and the winnability proof are the same run.
- **Sensitivity**: the check's mutant leg plants eight sim bugs (the descent
  never swaps, a heart banks from any hall, the crumble never ends, lives are
  infinite, the candle never breaks, the dagger never spends hearts, the flip
  never spends the glass, the hall never slows) and demands the audits fail;
  test 6 arms the autopilot against a 60-hp Iron Knight and demands the run
  does NOT clear. The check proves it can fail.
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
| ↓ + B | **flip the hourglass** — spends a banked charge: no jump, the hall runs at half rate for ~7 world-seconds (clock included) |
| X / B | jump (onto the ledge where the bonewright stands) |
| ? | pause + rules |

## Honest gaps (after slice 5)

This is two halls, not the keep. What Castlevania has that this slice does
**not**:

- **Bonus stage** — the hourglass now slows the hall (slice 5), but there is
  no timing-bonus room behind it; the torch-clock still only counts down.
- **Sub-weapon variety** — the dagger is the only thrown steel; the axe is
  the foe's weapon, not yours. No double/triple heart shot, no boomerang
  cross, no stopwatch (the hourglass slows the hall; it does not freeze
  foes).
- **Multi-form boss** — the Iron Knight is one tougher foe with two arcs,
  not the final form. No Dracula, no hidden weak point, no throne room below
  the Vigil Hall.
- **Crouch-whip charge from the crouch** — ↓+A at 0 hearts stands you up
  into the normal charge pose rather than lashing from the squat.
- **Deeper keep** — two halls is the graph's first edge; the classic's
  corridor of optional rooms (the bone-pillar maze, the clock room) is still
  ahead.

Every gap above is a deliberate slice boundary, not an oversight; the issue
thread (#7415) tracks them for later slices.