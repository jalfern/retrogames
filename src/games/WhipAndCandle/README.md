# WHIP & CANDLE (#7415, slice 1)

The first hall of **Graymount Keep**. You are the last Vigil-keeper; the
bonewrights have lit the keep's candles for themselves. Break the cursed
candle, catch the heart it drops, and put the bonewright down before the
torch-clock dies.

## Engine notes

- **256×240**, drawn at the original's resolution with
  `imageSmoothingEnabled = false`. Palette and sprites are procedural
  (`art.js`) — stone courses with deterministic weathering, arched windows,
  two torches, a corbelled ledge, and a 5×5 font of our own glyphs.
- **Pure sim** (`sim.js`): deterministic, no `Math.random`, fixed timestep
  (`FIXED_DT = 1000/60`). Every rule is audited by
  `scripts/whipcandlecheck.mjs` (`npm run whipcandlecheck`, Node-only).
- **The whip** is the whole game: tap = 26px lash, hold ≥14 ticks = 38px,
  hold ≥32 = 50px full charge (`WHIP_TIERS`). Charging is a state — you
  cannot walk while wound up, and the release commits. Charge glows by tier
  (leather → gold → violet) so the timing is readable without the HUD.
- **The heart is ammo, not a heal** — banked hearts are score and the slice's
  economy; HP only ever goes down until a life is spent. (The check pins
  this: a full-HP run that collects every heart still ends at full HP.)
- **The bonewright crowds** (`SKEL_RANGE = 130`, `SKEL_THROW_MIN = 24`): it
  walks until you are inside its axe-throwing room, then stands and contact-
  checks bite. It never throws point-blank — the arc needs room. That stance
  is why a cornered keeper dies by touch and a careful one kills at range;
  both outcomes are audited (blind aggression must end `lost` with
  `lives === 0`).
- **Attract** is the same brain playing: `planner.js` is a deterministic
  autopilot (dodge descending axes → charge the candle → catch the heart →
  full-charge the standing bonewright at reach → stroll). It clears the hall
  in 822 ticks with the ledger exactly 700 — the demo and the winnability
  proof are the same run.
- **Sensitivity**: audit 6 mutates the sim (60-hp bonewright, immortal
  player) and demands the autopilot *fails* to clear — the check proves it
  can fail.
- Shell: Karateka-pattern (`index.jsx`) — one RAF loop, `contractHoldsLoop`
  gate, `topHud: true` (the game owns the top band, chrome pills recede,
  #4715), `footer: 'none'`. Music: `underground` loop, started on play,
  stopped on finish/unmount. SFX are data recipes (`sounds.js`) played
  voice-by-voice through `audioController`.
- DEV hooks: `window.__whipCandleTest` (probe/start/hash/gameTime/simSleep)
  + `exposeGame({ id: 'whip-candle', buttons: ['left','right','down','a','b'],
  snapshot, restore })`. The sim state is plain JSON-copyable data.

## Controls

| Input | Action |
| --- | --- |
| ← → | walk (no air control — commit before you jump) |
| SPACE / A | whip — tap to lash, **hold to charge** (3 tiers) |
| X / B | jump (onto the ledge where the bonewright stands) |
| ? | pause + rules |

## Honest gaps (slice 1)

This is one hall, not the game. What Castlevania's first stage has that this
slice does **not**:

- **Stairs / multiple floors** — one flat hall, one ledge. The genre's
  signature diagonal movement is absent until a later slice builds the
  keep's verticality.
- **Hourglass / bonus stage** — no timing bonus, no bonus stage.
- **Sub-weapons** — the heart is banked ammo but no dagger/axe/throwing
  weapon is fireable yet; the whip is the only verb.
- **Multi-form boss** — the bonewright is one skeleton with 3 HP and an
  axe. No Dracula, no second form, no castle throne.
- **Crouch** — the d-pad's down is wired to the sim but the sim ignores it
  (no crouch mechanic yet); the registry no longer claims otherwise.
- **Doors / stage flow** — one room, win or lose, no corridor between halls.

Every gap above is a deliberate slice boundary, not an oversight; the issue
thread (#7415) tracks them for later slices.