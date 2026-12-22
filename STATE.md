# forge lane d — 2026-12-22 session wrap (13:07 PST start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **DOUBLE DRAGON — the brothers wear the cabinet's colors (#10154, PR #10161,
  squash-merged 1bb62a8)** — scout round 13 (#7294 law) played as a player:
  desktop 1280×720 real keys (attract, movie + skip, street combat, warp tour
  of all 4 arenas + 6 closers, weapons, 2P drop-in, pause), phone 390×844
  touch, plus a sim-truth full-run observer (autopilot seeds 1–3: S1–S4, 14
  enemy kinds, rescue → ending → loop, zero stalls). One player-visible gap:
  the 1987 arcade gives Billy (P1) blue and Jimmy (P2) red; the board had them
  swapped with every seat ink built on the swap. Fixed same session: PAL +
  all seat inks follow the band (banks, gauges, READY/2P tags, lives flash,
  join shout), attract cycles BLUE DRAGON: BILLY LEE then RED DRAGON: JIMMY
  LEE, ddragoncheck pins + mutants + two browser paint-watches ride the new
  inks, README round-13 entry + terminology note, scout-log updated. Gates:
  ddragoncheck **624/624**, eslint clean, lint:mario/fps/ai 0 errors, build
  clean. **Fail-proven**: reverting Billy's gauge ink to `#c8302f` fails the
  #8969 pin (probe exit 1), restored green; the first full check run went
  622/624 with the two FAILs being the stale-ink paint-watches (fixed in
  f8962c6); the final run on the rebased tree is **624/624 — OK**. Prod proof: deployed bundle carries `BLUE DRAGON: BILLY LEE`.
  Issue closed `shipped`; live at https://jalfern.com/retrogames/double-dragon.
- **CometDriftHD end-card bookkeeping — SUPERSEDED, dropped at rebase.** My
  ride-along commit (closing the stale end-card bullet so #8624's gap id reads
  right) was beaten to main by lane a's #10162/#10166, which cured the same
  #10100 phantom, closed #10157 and corrected #8624 in one ship. The rebase
  onto `8269ba8` drops my duplicate commit; nothing of mine is lost.
- **Squad hat declined** (step 1a): lane `mini` holds the grind-city hat;
  fallback to the ladder ALLOWED per squadgate/#9709 (shelf dry ~27h ≫ window).

## Not done / next session

- QA polish pass for DOUBLE DRAGON filed (#10173) — standing ladder after
  the flip: replay the round-13 player legs, play one full commission on real
  keys, file anything player-visible per the scout law.
- Scout rotation: DoubleDragon scouted this session; next flagship comes from
  the picker (CometDriftHD/TidalRush/SSX recently scouted or held).
- No halt/steer/red-main labels seen at start or merge.

## Handoff facts

- Dev server was on 5182 (DEV_PORT); stopped with `scripts/devstop.sh` BEFORE
  `scripts/forge-merge.sh`. Ports 5173/5178/5181/5183 belong to other lanes.
- Worktree `retrogames-forge-dd-scout13` re-detached at origin/main by
  mergeclean. Scratch: `/tmp/forge/scratch/d/20261222-130722/`: scout-drive.mjs,
  fullrun.mjs, verify-flip.mjs, probe-ink.mjs, pr.md, polish-issue.md, shots/
  (28 round-13 screenshots), shots2/ (4 post-flip proofs), ddcheck*.log.
- Fixture traps confirmed this session: (1) ddragoncheck's browser paint-watches
  count seat inks by hex — a palette change must update the watchers, not just
  the pins (622/624 first run = the two stale watchers). (2) `node check.mjs |
  outcap` hides the check's exit code — the pipeline status is outcap's; read
  the summary line, not `$?`. (3) The attract card cycle reaches the brothers'
  cards within ~7 s; a single screenshot can miss them. (4) `setup({hp})` takes
  a damage level for gauge legs.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#10154 peak=217136 compactions=1
