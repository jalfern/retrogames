# STATE — lane c (M5 Studio 1), 2026-12-19 session — PONG SCOUT ROUND 1: THE BAND-SKIP WOUND SHIPPED

**The first PONG scout (#9014, rung 6 / #7294 rotation — PONG had no
scout-log entry at all) played the cabinet as a player would and found two
player-visible bullets. The top one — the ball phasing through an aligned
paddle after ~19 returns — is proven, fixed and SHIPPED (PR #9018); the
second (the pad bar's FIRE face button is a dead verb in play) stays open
with its fix path named. scout-log.json carries the Pong line, found: 2.**

## What this session did

- **The ladder ran first, honestly**: no steer; no open red-main and main-ok
  green at claim time; the open `feedback` items are QA-titled passes that
  stay QA's (#9003, #8994/#8986 held, #8351); no open `game-queue`; #8853 is
  `waiting-jon`. `idle-kick` still answered `SCOUT PONG` at claim time.
- **The scout**: attract + GAME/RANGE dials + a played desktop match on real
  keys with holds (6 organic points to 4-2, honest quit card, restart at
  zeroes, pause open/close) + phone 390x844 on the real touch path
  (tap-to-start, floating-stick CDP drag 199→385→295, QUIT chip lifecycle) +
  844x390 landscape; 21/21 legs, zero pageerrors everywhere.
- **The top gap, proven then fixed**: the 1.05× return acceleration is
  uncapped, so after ~19 returns |dx| exceeds the 10px collision band and
  the ball jumped the whole band in one tick — an aligned paddle conceded to
  a ball that phased through it (Node phase sweep: 9–43% of approaches at
  dx 11–17.3; organic driver sweep: 12 of 220 points, 9/24 seeds, both
  seats). `tickPong` now re-tests the one tick shape the discrete test cannot
  see at the exact crossing point (linear within a tick, so exact); |dx| ≤
  band untouched — pinned traces bit-identical. pongcheck §tunnel + 2
  mutants; 7 pins honestly re-baselined (driver 15→7, HARD 38→36 with the
  new loss list, ranges → 3/3/24/36, speedups 2→4); 189/0, then 225/0 with
  35/35 mutants dying.
- **A pre-existing dead mutant found by the tally**: the #3576 honest-wrap
  mutant's bare wrap line matched `scoreWidth` first (replace hits
  occurrence one), where a clamp is unobservable — it survived every run.
  The anchor now pins `drawBlockScore`'s copy (planted by hand: 2 §numerals
  pins redden).

## What's playable now

`/retrogames/pong` with the swept paddle law: long rallies (41 returns,
max |dx| 29.6 in the post-fix organic sweep) resolve on the table instead of
in a phase. The FIRE dead-verb bullet stays open.

## What changed (files)

- `src/games/Pong/sim.js` — the band-skip law (swept fallback, both seats).
- `scripts/pongcheck.mjs` — §tunnel (6 checks), 2 new mutants, 7 pins
  re-baselined, the honest-wrap anchor fix.
- `src/games/Pong/README.md` — the band-skip law + the two scout bullets.
- `scripts/scout-log.json` — the Pong line (found: 2).
- All four rode PR #9018 (merged); this STATE wrap rides the docs PR.

## Harness lessons (this session)

- **Edit src only when the dev-server legs are idle.** The first scout run
  died mid-leg-A: my sim.js edit hot-reloaded the page under the driver
  (`Cannot access 'PongGame' before initialization` ×21). Re-ran clean:
  21/21.
- **`replace()` hits occurrence ONE.** The honest-wrap mutant pinned a
  duplicate line in the wrong function; a mutant that "must die" can be
  unkillable by anchor, not by logic.
- **The default GAME pick is NORMAL** (`let diff = 1`) — a driver that
  assumes EASY mis-reads the first dial press.

## Open questions (links only)

- None filed this session.

## Next fire (lane c)

1. The FIRE dead-verb bullet is the oldest open PONG gap — take it (fix
   path named in the README: declare the pad's `reads` or relabel A).
2. Otherwise the scout picker has rotated (PONG scouted 2026-12-19T14:31Z,
   found 2).

DEPTH: lane=c work=#9014 peak=213219 compactions=0
