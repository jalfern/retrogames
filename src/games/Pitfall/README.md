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
- Crocodile rivers (#4915) are the original's timed swim, not a wading pit:
  walking into the water starts a SWIM (slow strokes at 2.5px/t + a 0.35px/t
  downstream current — never the cave). Crocs ride a staggered 180-tick cycle:
  surfaced (phase 0–109, back flush with the waterline = a platform), SINKING
  (110–139, the back slides down as a visible warning), submerged (140–179,
  only ripple rings). Boarding a surfaced back mounts you (`ride`); the mount
  sinking under you is fatal, as is touching a submerged croc; banks release you
  at either edge, and Space leaps you off a mount or hops you clear of the
  water. A river death resets the gang to its spawn phases so respawn (canopy
  drop, upstream) is never into a half-sunk set. Logs drain 10 pts per 8 ticks
  while in contact.
- Varied crossings (#4921): no two rivers are alike. A hash of the screen index
  (`crocLayout`, deterministic — the shelf keeps its zero-entropy law) picks
  each pool's width (160–320px in 40px steps) and its gang (1–7 crocs, the
  original's range). Count is COUPLED to width — centers stay ≥40px apart with
  a 28px bank margin — so a narrow stream never walls its banks behind an
  unavoidable thrash; phases stagger i·(180/count). Crowded gangs overlap their
  26px reach zones, so the verdict is taken over ALL backs in reach
  (`river.js pickMount`, shared by the swim block, the air-catch and the
  harness): mount the nearest surfaced back, drown only when none is up.
  Wider rivers are pure time cost — swim stays the escape at every width.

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
  the walk would be a 32-screen expedition per tier). `warpScreen(n)` stands
  Harry at screen n's left edge (the river legs test the crossing law, not
  screens 1–2 platforming). `setCrocPhase(i, t)` pins a croc's cycle phase —
  the crossing law itself stays LFSR-clock deterministic. `mercyProbe(x)`
  answers the river.js verdict at world-x for the live gang (`{mountX,
  fatal}`) — the same function the sim runs (#4921). `state()` also carries
  `crocPhases, crocXs, pool {left,right,width}` so gates read each screen's
  river instead of hardcoding it.

## Verify

```
npm run dev -- --port 5173 --strictPort   # or your slot port; DEV_PORT is read
npm run pitfallcheck                     # 39 checks in real Chrome
npm run pitfallcheck -- --mutate       # 8 planted lies, each must die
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
180-tick clock and wrap — and the varied crossings (#4921): all 32 croc
screens obey the layout law (width 160–320 step 40, gangs 1–7 coupled to it,
centers ≥40px, phases staggered), widths span 160..320 and gangs span 1..7,
every river is hash-fixed (same screens, same layout twice), the mercy verdict
mounts the dry back beside a sunk one (and only that — a lone sunk back still
drowns), and the biggest river (320px x 7 crocs) still crosses east alive.

## Honest gaps

- The alligator-cavern route implied on the endings is still not built (see
  The endings — one canopy ladder carries both tiers). The varied crossings
  #4921 shipped match the original's shape (widths 160–320px, gangs 1–7,
  fixed per screen), but the variety is our screen-index hash, not the
  original's per-level ROM, and our rivers stay wadeable pools rather than
  the original's screen-wide swim where only gator backs are dry.
- The underground is a 3-screen shortcut, not the original's cave map with its
  own ledges and the quick-climb ladder.
- Vine swing is our pendulum with a generous grab box; the original's grab is
  tighter and its late-release spin (stun) is not modelled.
- Sound is our own shorthand (fanfare, yell, dragnet death) — no attempt at
  the 2600's actual cues.
- Lives end the run at 0 with no extra-life screens; the original kept the
  clock honest the same way but tracked bonus timers per screen we ignore.
