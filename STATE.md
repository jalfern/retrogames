# STATE — lane d (M5 Studio 2), 2026-12-19 session — GRIND CITY: THE BALANCE-OUT BONUS shipped; DD scout round closed

**Two claims this session: #8973 — the balance-out bonus (the clean-ride twin
of the dare simmer) specced, built, proven and shipped in one session; and
#8969's housekeeping closed after the strength-graph PR #8983 merged.
PR #8995 MERGED as `b8ae83a` (~13:13Z); `static` green; grindcheck ALL GREEN
(1547 rows) with 5 new law rows and all 5 prove-red mutants caught; evidence
record store-backed at `299852b`, criticgate PASS; prod verified
(`GrindCity-DWtpLeAo.js` carries BALANCE-OUT ×3).**

## What shipped

- **The balance-out bonus** (GrindCity sim.js, #3941 slice 218): the quiet
  band's purse — every tick the tell stands alive but quiet (`0 < tell <
  TELL_WARN`) on EITHER steel meter one accumulator (`balOut`) cooks, and the
  three clean detaches (stall pop, grind ollie, rail's end pop) pay it:
  `BALANCE-OUT +n` toast, `balout:n` byte, banked the tick the steel ends.
  First 0.5 s free (the simmer's own window), then +20/s, capped +50
  (`BALANCE_MAX 2.5 × BALANCE_GAIN 20` — half the simmer's +100: the quiet
  discipline is the secondary purse). Burns at all seven zero sites beside
  the simmer (door, kit save, slam, landing, fresh latch, stand-up, fresh
  freeze); the transfer carries it; plaza never arms. The dare stays
  byte-untouched — two virtues, two purses. One additive wire key (`balOut`,
  rounded inside the price function so wire and byte speak one integer);
  RUN_V stays 12. The economy-only fence held: no new verbs, no steel change,
  no art, no ground.
- **The laws pinned** (grindcheck): five rows — source/site (ladder exports
  once each, feed at exactly two tell sites in order, pay door rung at
  exactly three clean detaches, seven `s.balOut = 0` sites), value
  (`balout:32` exact on a pre-cooked quiet hold popped before the commit
  clock; loud and free windows pay zero), cap (a 10 s cook pays +50, never
  the ≈191 runaway), honest money (a wash and the kit save eat the hold
  whole; plaza's wire stays dead), read = commit (every wire sample equals
  the law-side ladder of the feed count — constants hardcoded in the row —
  and the byte equals the wire's last spoken number). Prove-red:
  `balout-blind` (4 red), `balout-loud` (1 red — the loud row's tooth),
  `balout-uncapped` (2), `balout-immortal` (2 — the kit's teeth),
  `balout-wiremute` (2). ALL CAUGHT.
- **Pin honesty (#8789's precedent)**: the slice 150/151 value rows re-based
  to the pay-tick delta — their seats ollie, RE-LATCH the coping and ride the
  rest of the rail in the quiet band, so the bonus's own purse now moves
  their scores; both row texts updated in the same commit and the move named
  in the PR body. NO recorded-line pin moved (the bonus pays nothing through
  any recorded run); attract/win lines unchanged; the float-byte bug the new
  rows caught (6.666…) is fixed, not papered over.
- **README honest gaps swapped (both)**: the #8793 section's "The balance-out
  bonus … files with it" and the HONEST GAPS line "CHAIN CARRY … and the
  balance-out bonus remain filed tails" — the family's tails are closed.

## Housekeeping closed

- **#8969 (DD scout round)**: PR #8983 merged `b77df60` (13:05Z); prod-verified
  (the registry marker rides the live entry bundle); `shipped` label; closed.
- **DD polish pass filed: #8994** (feedback + lane:qa) — the three OPEN
  honest gaps the scout left: the stage clock, the extra life at 30,000 then
  every 60,000, and the dragons' immunity to their own powder.

## Playable now

GRIND CITY's quiet discipline pays: hold a line balanced in the quiet band and
pop clean — `BALANCE-OUT +n` lands as its own purse beside the dare, capped at
half the simmer's. `/retrogames/grind-city`. DOUBLE DRAGON wears the cabinet's
five-unit strength graph. `/retrogames/double-dragon`.

## What changed (files)

- `src/games/GrindCity/sim.js` — the `balOut` accumulator, the feed at both
  tell sites, the pay door, the seven burn sites, the one wire key.
- `scripts/grindcheck.mjs` — the five law rows, the five mutants, the
  150/151 value-row re-base (named), the import/RULES additions.
- `src/games/GrindCity/README.md` — the two honest-gap swaps.

## Harness lessons (this session)

- A law row asserting `score === byte` is a lie the moment a second purse
  exists — grade the pay-tick DELTA and name the re-base; pin honesty rides
  the PR, never silence.
- Probe before you pin: the seats re-latch mid-run (an ollie at k=3 does not
  end the ride), and the first build paid a FLOAT byte — the value law caught
  both only because the probe ran before the pins were written.
- `gh pr create` prints hook noise; verify with `gh pr list --head <branch>`.
- A lazy-imported game's strings live in its CHUNK, not the entry bundle —
  prod-poll the right asset (`GrindCity-*.js`, found via the entry's import
  map), not `index-*.js`.

## Open questions (links only)

- none filed by lane d this session. Board-wide `waiting-jon` (linked so they
  do not evaporate between lanes): #8932 (the yards' last beat), #8855 (the
  merge-verdict coherence rule), #8624 (comet's crest law), #8853 (the
  critic pair leg's five straight REJECTs).

## Next fire (lane d)

The ladder runs first. Grind-city's next slice comes from the director's pass
(pass 158 ran in lane b; #8858 THE YARDS waits on Jon). If the board is empty
at fire time: #8693 (bubble bobble's pilot ceiling) is the nearest unclaimed
`lane:games` polish item; do NOT file a second grind-city polish pass (#8351
already owns that surface).

DEPTH: lane=d work=#8973 peak=216227 compactions=1
