# PITFALL — engine notes

A browser reimagining of Activision's *Pitfall!* (Atari 2600, 1982): run, jump,
swing and fall through a 255-screen jungle of pits, tar, quicksand, crocodile
rivers, rolling logs and vines, collecting 32 treasures against a 20:00 clock,
with 3 lives — and since #4894, **escape with a prize**.

Single-file game: `src/games/Pitfall/index.jsx` (sim + renderer + shell) and
`src/games/Pitfall/attract.js` (the attract reel). All art is pixel sprites
drawn at runtime from byte-tables; all sound is synthesized via
`audioController` — no assets, no entropy (`Math.random` appears nowhere: the
jungle and its treasures are the authentic room LFSR, seed `0xC4`).

## The world

- 255 screens walk in a cycle, each from the authentic LFSR room byte
  (`rightLFSR`, seed `0xC4`): scene bits pick pit/ladder, triple holes, tar,
  quicksand, croc river, treasure (exactly 32 treasure screens per cycle —
  "all 32" is real), shifting variants; ground bits add logs/fire/snakes.
- Two levels per screen: surface and underground. Falling into a pit costs
  100 points (authentic) and lands in the cave; walking underground crosses
  THREE screens per screen of surface travel — a deliberate design liberty
  recorded here (the original's cave system differs); scorpions patrol rooms
  without ladders.
- Crocs bite when Harry lands on them with jaws open (mouth cycle 180 ticks,
  open for the last ~40); a closed snout is a platform. Logs drain 10 pts per
  8 ticks while in contact.

## The endings (#4894)

The original scored the END at the way out; so do we:

- Screen 0 is the home screen — forced plain ground (the original's screen 1
  has no pit beside the exit) with a cream ladder at the left edge and a dark
  opening punched in the canopy above it (`WAY OUT`).
- Climbing it to the canopy (`CANOPY_Y`) ends the run **escaped**:
  all 32 treasures → **+20,000**; 10–31 → **+10,000**; fewer than 10 → an
  escape with no bonus. The screen says `ESCAPED!` / `ESCAPED! ALL TREASURE!`
  with the `BONUS +N` line and the treasure count.
- Interpretations, recorded: the original routed the all-treasure escape
  through the alligator cavern's quick-climb; our cavern has no swimmable
  river, so one canopy ladder carries both tiers. Escaping with fewer than 10
  treasures finishes the run (score kept, no bonus) — the manual frames the
  object as escaping with 10 or more.
- Guards: the canopy is out of jump-reach (apex y≈378 > 140); the attract AI
  pins Up false so the demo can never win itself; the ladder bottom IS the
  ground (Down grabs and steps off).

## Driving it

- Keyboard: Arrows run/climb, Space jumps / releases a vine. `?` pauses.
- Contract (`#377`, DEV): `window.__game` — `reset(seed)` (seed ignored: the
  jungle is fixed), `step(pad, n)`, `state()` (`tick, score, done, lives,
  screen, treasures, escaped, bonus, hash, …`). Registered in
  `scripts/lib/contractGames.mjs` — smoke pattern oscillates around the exit
  ladder without escaping, so ticks always flow.
- DEV hooks: `window.__pitfallTest.collect(n)` marks the first n real treasure
  screens collected (bonus tiers are a law about the COUNT; pinning them via
  the walk would be a 32-screen expedition per tier).

## Verify

```
npm run dev -- --port 5173 --strictPort   # or your slot port; DEV_PORT is read
npm run pitfallcheck                     # 20 checks in real Chrome
npm run pitfallcheck -- --mutate        # 3 planted lies, each must die
CONTRACT_ONLY=pitfall npm run contractcheck
```

`pitfallcheck` proves: boot clean, screen 0 forced plain ground, ladder pixels
(cream rungs + canopy hole, mapped through the letterbox math), no accidental
escape at spawn, bonus tiers at exactly 0/9/10/31/32, climb breakable
sideways/down, jump cannot reach the canopy, attract cannot win, keypress
restart, deterministic hashes.

## Honest gaps

- No swimmable crocodile river yet — the croc scene is a wading pit with
  platforms, not the original's timed river swim; the alligator-cavern escape
  route this implies is the remaining fidelity step on the endings.
- The underground is a 3-screen shortcut, not the original's cave map with its
  own ledges and the quick-climb ladder.
- Vine swing is our pendulum with a generous grab box; the original's grab is
  tighter and its late-release spin (stun) is not modelled.
- Sound is our own shorthand (fanfare, yell, dragnet death) — no attempt at
  the 2600's actual cues.
- Lives end the run at 0 with no extra-life screens; the original kept the
  clock honest the same way but tracked bonus timers per screen we ignore.
