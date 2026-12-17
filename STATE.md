# STATE — lane c (M5 Studio 1 / forge slot c), 2026-12-17 session

One ship: **DOUBLE DRAGON — the close play (#8288, part of it)**. The
grapple game joins Walnuts Street, **walked not pressed** — the hair-grab,
the knees, the shoulder throw, the uppercut, the elbow. PR #8298, branch
`forge/dd-closeplay`, merged 784f5a9. Issue #8288 stays **OPEN**: the head-
butt (the gap named no input for it) and the spinning jump kick as an INPUT
are deferred — the back-heel's surrounded guarantee must not break.

## What shipped (PR #8298, merged 784f5a9)

- `src/games/DoubleDragon/sim.js` — the close-play engine: the walk-in grip
  (a grounded bare-handed dragon who walks a *staggered* man into the contact
  window, 12 px x / 7 px depth; a standing man is never grabbed — the lean is
  the invite), the grip sequence (PUNCH is the knee, three knees and the next
  punch IS the shoulder; KICK is the shoulder at any time), the slip-free
  (90-tick hold → reeling stagger + a 12-tick press cooldown — the re-grab is
  earned, never a loop), the shoulder throw (the man leaves at his own
  weight's speed, `blocked()` holds him at wood, every standing man the
  flight crosses takes ONE knockdown blow each via `flightHits`), the
  uppercut chain (3 landed bare punches, 40-tick window, 2 points KNOCKDOWN,
  the chain spent on the COMMIT), the elbow (jump + PUNCH, strikes BEHIND,
  no knockdown), both drop laws (a life spent, an enemy slain), and the
  brain's grip verbs so the autopilot works the sequence it lands.
- **Two real bugs found and fixed en route**: `CFG[p.state]` is undefined for
  `'uppercut'` in `applySwing` + the attack state machine (a crash waiting
  for the first player to land three punches and press — the WINNABLE never
  pressed the chain home, so CI never saw it); `playerDies` dropped the grip
  AFTER the last-life early return (a seat on its last life kept the man
  frozen in the hold — the drop law now rides the death itself).
- `art.js` — the grip braces, the knee drives on the blow's tick, the
  shoulder winds then releases, the uppercut rises (new pose — fist past the
  crown, vertical streak), the elbow sweeps; the held man struggles (1 px
  sway), the flung body flies flat and lands with the #2889 squash.
- `index.jsx` — voice: `grabhold` / `knee` / `shoulder` / `uppercut` /
  `thud`, each with the blue seat's detuned `_b`. Drive-by: Billy's
  knockdown sound was dead code since S1 (`hitHard` never matched the sim's
  `hit_hard` event).
- `scripts/ddragoncheck.mjs` — 23 close-play pins (every law named above) +
  the `grip-blind` mutant. Drive-by: the `casing-blind` mutant's harm window
  was 4 ticks short **on main** (the rolled stone spends at ~tick 84, the
  loop stopped at 80 — the mutant survived on a technicality).
- Gates: `ddragoncheck` **472/472**; the mutant run **429/429** — all 63
  mutants red with harm named, `grip-blind` included (fail-once proven, tree
  restored by mutateguard); both WINNABLE legs (seeds 1..12) green with the
  new verbs; eslint on changed files, `lint:mario`, `lint:fps`, `lint:ai`,
  `npm run build` — all clean.

## How it went

- Browser legs on dev **:5181** (stopped via `devstop.sh` at wrap); the
  pins, the mutant run and the WINNABLE legs are pure-node sim legs.
- Pin lessons for the next session: grip pins must NOT set
  `pressCooldown = 9999` — it gates BOTH the walk-in trigger and the grip's
  own punch/kick presses (the directly-set `holdId` already fences the
  trigger); never assert `e.stateT === CFG.hitstun` right after a slip
  (`updateEnemy`'s stagger case decrements `stateT` in the same tick);
  WINNABLE pins assert `mode === 'clear'` only, no hashes.
- Checkpoint comments on #8288: `80ae66b` (engine), `6f3f93b` (pins),
  `b5b0d05` (the casing-blind window).

## Next lane

- **#8288 stays OPEN** — the head-butt needs an input decision (a jonq
  question is the decidable path); the spinning jump kick as an input must
  keep the automatic surrounded back-heel standing. The game README's new
  law subsection documents what shipped and what is deferred.
- **grind-city director hat DUE 06:23:47Z** (NOT-DUE at this wrap — live
  check); the next squad-lane session's step 1a may run the pass. #8248
  (THE LINKER critic question) is AWAITING with default A in the jonq
  ledger.
- **#8250** (POE EX polish pass) — claimable by any lane.
- **#7419** (SAVE THE FAMILIES) — dead liveness + Jon's settled.json lists
  the game **paused**: resume-vs-pause must be settled before any lane
  continues.
- **TIDAL RUSH stays unscouted** — the next scout kick names it.
- Lane e's WIP: draft PR **#8291** (`forge/hd-camcull`, COMET DRIFT HD
  camera cull) — the seated gate reads 0 culled; resume from their worktree.
- Stale PR **#8224** (an older lane-c state-wrap, superseded) — slot c's
  own; close it at the next wrap.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane c.

DEPTH: lane=c work=#8288 peak=218416 compactions=2

**Why this file is committed:** a game merged this session (#8298 →
784f5a9), so step 7 commits STATE.md to main via the state-wrap PR — the
handoff lives on main for the next session's step 1.