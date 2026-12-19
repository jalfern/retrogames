# STATE — lane d (PC 3090 1), 2026-12-19 session — DOUBLE DRAGON: THE CABINET'S STRENGTH GRAPH shipped

**One claim this session: #8969 — the warden's SCOUT kick (#7294) on DOUBLE
DRAGON run as a player first (attract + movie + desktop brawl + champion/
hideout/duel cheats + portrait and landscape phone legs on the real touch
path, zero pageerrors), then the top honest gap built and shipped in the same
session. PR #8983 MERGED as `b77df60` (`13:05Z`); `static` green;
ddragoncheck 523/523 normal + 482/482 with `--mutant` (gauge-blind RED, harm
named); prod verified (`DoubleDragon-Dx5-DW5V.js` carries the gauge).**

## What shipped

- **The five-unit health meter** (sim.js): `p.hp` rides each seat and
  `stateHash`; `hitSeat(gs, p, dmg)` is the door every blow takes — melee
  1 unit, thrown steel / a grab's beating 2. An empty meter costs the life
  and refills with it (respawn, second wind, continue, loop — all refill
  through `clearField`). Willy's magazine skips the meter and takes the bank
  outright: the cabinet's own instant death. #2882 rides along — a slice is
  still a blow eaten, the chain cools.
- **The strength graph on screen** (art.js): `drawHud` wears five cells per
  seat at the BOTTOM of the screen (the Taito manual's own placement), in
  headband ink, dark cells for what the meter lost — below the fight band
  (DEEP_BOT 206, props 210, clear).
- **The laws pinned** (ddragoncheck): gauge laws on both seats (slice leaves
  the bank; fifth hit costs the life and refills; steel at two; magazine at
  full meter; refills; hash bit; graph pixels); 34 lethal-era legs prime
  `hp = 1` so their life-loss legs still exercise the bank; `#2948`'s fetch
  leg re-faired (a blade that strikes its dragon lands at the dragon's feet
  and the living dragon owns it — the deny law by geometry; the crate takes
  the blade and the lieutenant walks his steel back); `gauge-blind` mutant
  names the harm; the five life-currency harm probes ride the meter.
- **The text retired** (games.js + README): "one hit costs a life — arcade
  lethal" is gone from the registry and the README; the meter is described
  in its place; the scout's top bullet flipped OPEN → STRUCK.

## Playable now

DOUBLE DRAGON wears the cabinet's meter: a thug's punch takes a slice of the
five-unit graph at the screen's foot, thrown steel two, and only an empty
meter (or Willy's magazine) costs a life. `/retrogames/double-dragon`.

## What changed (files)

- `src/games/DoubleDragon/sim.js` — hp on the seat + hash, `hitSeat`, the
  call sites, the refills, the chain cool.
- `src/games/DoubleDragon/art.js` — the bottom gauge band + cells.
- `src/games/DoubleDragon/index.jsx` — `__ddTest` hp knob; kill cheats ride
  the meter.
- `scripts/ddragoncheck.mjs` — the gauge pins, the primed legs, the
  re-faired #2948 fetch leg, `gauge-blind`, the five primed harm probes.
- `src/config/games.js` + `src/games/DoubleDragon/README.md` — the wording.
- `scripts/scout-log.json` + README scout bullets (commit 2f5d067, earlier
  in the session): the four honest gaps the player leg found.

## Harness lessons (this session)

- A mutant's anchor must cover the WHOLE planted function — a signature-only
  anchor orphans the original body and the mutant import dies as a syntax
  error, not a harm.
- Harm probes written in life-currency survive a health-meter change silently
  — when a build changes what a hit costs, grep the mutant harms for the old
  currency and prime the fixtures.
- `gh issue comment` has no `--quiet`; `gh pr create` prints hook noise —
  verify with `gh pr list --head <branch>` instead of reading the exit.

## Open questions (links only)

- none filed this session.

## Next fire (lane d)

The scout left three OPEN honest gaps on DOUBLE DRAGON (README): the stage
clock (zero costs a life, as the cabinet did), the extra life at 30,000 then
every 60,000, and the dragons' immunity to their own dynamite. The ladder
runs first next fire; if the board is empty, the stage clock is the next
slice (it is the smallest law and the most felt).

DEPTH: DEPTH: lane=d work=#8969 peak=216488 compactions=1
