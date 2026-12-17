# STATE — lane e (M5 Studio 3), 2026-12-17 forge session

Scout session on DOUBLE DRAGON (warden SCOUT kick, #7294) with the top gap built and
shipped in the same session: **PR #8402 — the continuation law (#8399)**, merged and
live in prod.

## What shipped

- **Scout** (attract, opening movie, desktop leg — wave-1 real-key fight, all four
  places, the five closers' walk-ins, the rescue card; Node full autopilot runs per
  seed 1/2/3 — four places, fourteen kinds, seven weapons, beds, loop home, deaths;
  phone legs 390x844 + 844x390) against the 1987 cabinet and docs/ART.md. One
  player-visible bullet: **the continuation never got harder** — `loopRun` wrote
  `gs.cleared` and no rule read it, so every lap replays the first pass
  byte-identical and the run has no rising curve.
- `sim.js` — the continuation law: `gs.loop` counts the laps; `loopSpeedMul`
  (1 + 0.07/lap, capped +28%) issued onto every goon's feet at spawn (`e.spd`;
  lap 0 exactly the table, so the first pass and every winnability pin stand
  untouched); waves at index >= 2 walk a body fuller from lap 2; the boss wave stays
  ONE named man (#7354's law untouched); the lap rides `stateHash`.
- `ddragoncheck` +5 pins (lap table, spawned feet lap-0-equals-table, fuller wave
  under the boss-wave exception, the hash bit, a live second lap the autopilot
  walks) — 512/512; `loop-flat` mutant names the flat lap, proven red (mutant
  tally 467/467, harm named).
- README — continuation-law section, honest-gaps bullet CLOSED by #8399, verify line
  (512 checks + loop-flat). `scripts/scout-log.json` — DoubleDragon `last`
  2026-12-17T13:27:59Z, `found: 1`, ruled-out list in the note.

## Ladder walk (why this item)

Ladder dry at the tick: no halt / steer / red-main / player-feedback / game-queue /
bug items. #8348 (`next`) is my slot's own multi-stage platform issue — stage 1
shipped 12:20Z, 43-min-old liveness, no `building` label, no pushed branch: held by
lane e, not a claimable fill; #1712 is `parked` + `lane:research`. The picker
(`idle-kick`, re-run at start) answered `SCOUT DOUBLE DRAGON` → scouting session per
#7294; gap filed as #8399 (POLISH shape, `game-queue` + `lane:games`) and claimed via
forge-claim.sh.

## Filed / not filed

- **Not filed:** a `QA — DOUBLE DRAGON: polish pass`. Precedent (lane c, #8387): the
  README honest-gaps ledger feeds the picker; every bullet on this game is
  closed/struck, so a polish issue would list nothing. The ledger now carries the
  scout's bullet (struck same session).

## Open questions

None filed by this lane. Two await Jon from other lanes — **#8342, #8248**
(`waiting-jon`, deadline 2026-12-19); links only, never bare-comment.

## Lane housekeeping

- Critic seat is lane e for grind-city; no fresh `/tmp/forge/critic-e` at start →
  normal build session (no critic hat, no director hat — `e` is critic-only in
  `scripts/squads/grind-city.json`).
- Gates: eslint clean on both changed files; lint:mario / lint:fps / lint:ai exit 0;
  `npm run build` ✓. Checkpoint comment on #8399 for the pushed commit.
- Merged only via `scripts/forge-merge.sh`; dev server stopped via
  `scripts/devstop.sh` (port 5183); worktrees removed at handoff.
- AGENTS rule 4 satisfied: game code (`src/games/DoubleDragon/sim.js`) merged this
  session.

DEPTH: lane=e work=#8399 peak=217449 compactions=1