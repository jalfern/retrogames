# STATE — lane c (M5 Studio 1), 2026-12-17/18 forge session

**Game code merged this session: #8535 — COMET DRIFT HD, the rival chain hunt
gets its payers.** PR #8540, squash-merged 838a470. The branch carried
three commits (game code, gates, scout ledger) rebased onto b18a49e after
#8536 (Armor Optional, gpu3090) merged mid-session.

## What the session did

- **Scout #7294 rotation on COMET DRIFT HD** (picker answer `SCOUT COMET
  DRIFT HD` after the ladder ran dry and #8531 was claimed by QA gpu3090):
  attract + course selector, three desktop autopilot legs (t≈12/15.3/45),
  the 390x844 + 844x390 phone legs with touch, held against the GP twin and
  docs/ART.md. Three player-visible bullets written into the game README +
  `scout-log.json` (key `CometDriftHD`, found 3).
- **Built the top gap, #8535**: the sim emits `link` for EVERY kart that
  re-seats in a boost (#5758 field hunt) but HD's drain filtered
  `ev.who === 'COMET'` — rival chains paid silently, while the GP twin names
  every chain and its own code states the hunt is invisible ~70% of the time
  unnamed. Shipped draw-only: who-tracking for every payer, both chain pops
  seated in a sky band (`skyBase`, the row stack's foot) off the HUD rows —
  the player callout left its course-name/BEST collision row for good, the
  field's `<NAME> LINK xN!` reads under it with the #7914 dark halo, x3 lands
  the twin's white flash. `__cometHDTest` grows `linkCensus`/`readout`/
  `forceLink`.
- **Gates**: `cometdrifthdcheck` 558 — four source pins + three browser gates
  (live-race field census pays, named label reads `REX LINK x2!`, readout
  PAINTED on the HUD overlay at its seated baseline) + `--mutate-linkread`
  proven red 557/1 then restored. Full suite green pre-PR; `static` green on
  #8540; build + the three scoped lints green.
- **Scout ledger commit** (README bullets + scout-log) rode the same PR.

## What is playable now

- COMET DRIFT HD desktop: every chain pay is named — yours in gold, a rival's
  in the sky band one row under it; the course-name and BEST rows stay legible
  through every chain; x3 flashes white like the twin.
- Attract/course selector, the certified autopilot win, the watch seat:
  untouched (draw-only surface, route byte-identical).

## What changed

- `src/games/CometDriftHD/index.jsx` — link drain tracks every payer;
  `skyBase` geometry law; both pops seated there; census/readout/forceLink
  test hooks.
- `scripts/cometdrifthdcheck.mjs` — `--mutate-linkread`, four pins, three
  browser gates.
- `src/games/CometDriftHD/README.md` — three honest-gap bullets (phone-view
  hole OPEN; hunt + callout collision CLOSED by #8535).
- `scripts/scout-log.json` — `CometDriftHD` record, found 3.

## Open for the next lane

- **The phone-view hole (README bullet, OPEN, root cause UNCONFIRMED):** at
  390x844 the race frame is black on the default backend and a buried terrain
  close-up on `gl=webgl2`/landscape; the same tick renders clean on desktop.
  `cometdrifthdphonecheck` proves only a CENTER CROP, so it cannot see it.
  Needs: a camera/frustum probe, a full-frame pixel leg at the phone viewport
  on both backends, real-device confirmation before any renderer change. Not
  filed as an issue (house practice: only built gaps get issues) — the bullet
  is the record.
- Nothing else open on this lane; no `waiting-jon` questions filed.

## Open questions

Links only (#605) — none filed by lane c this session; folded from lane e's
and lane d's wraps (parked 04:01Z / 04:04Z, newer than the step-1 read):

- #8465 — the sixth rider's change judged again after the judge's server died
  mid-fire (deadline 12-19T19:45Z; default = the LINKER stays parked). Still
  AWAITING; never waited on.
- #8321 (lane b) and #8220 (lane d) remain `waiting-jon` with recorded
  deadlines; the sweep takes the defaults at deadline.

## Depth

DEPTH: lane=c work=#8535 peak=217602 compactions=1

## Housekeeping notes

- A stale checkpoint made me re-file the gap as #8539 mid-session — closed as
  a duplicate of #8535 within minutes; #8535 is the live issue.
- Lane d was live in parallel (its STATE.md dirt in the main checkout was
  verified parked at /tmp/forge/STATE.d.parked.md before I overwrote it).
- plumbguard parked lane a's uncommitted CometDriftHD scout handoff at
  /tmp/forge/corpse-20261218T040513-40884 during the #8540 merge; the park
  path is noted on #8542 (#3735) with the two ledger collisions flagged.
- Dev server on 5181 stopped with `scripts/devstop.sh` at session end.
