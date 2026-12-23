# forge lane b — 2026-12-22 session wrap (14:38 PST start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **PR 1 — Emberwood phantom-kick closure marker (#10177, PR #10178, squash-
  merged 5ad0b84).** The KICK Emberwood 0 scout entry survived the #10139
  adjudication as a phantom (gap text already CLOSED by #10139 in the README).
  Closure marker bullet in `src/games/Emberwood/README.md`, not a parser
  change — the KICK entry is gone, #10177 closed.
- **PR 2 — COMET DRIFT HD watch-seat carry (#10191, PR #10194, scout round
  7 #10183).** Scout verdict **found: 1**: arm the COMET CUP (C), press Y,
  watch leg 1 out, tap through the standings break — leg 2 launched blind
  (kart on the grid, field gone). Two unconditional releases shipped with the
  cup PR (bf584e1), both citing #1637 which says nothing about cup legs, and
  contradicting the game's own attract law (#7636). Fix: the flag flip
  releases only when the new screen is not `cupbreak` (single-race end +
  final panel still release — #1637's law stands); the `startCupRace` leg-2/3
  eject is dropped — `st` survives the rebuild, so the carried seat is
  already there and a player who took the wheel or toggled Y off mid-leg is
  never re-seated. Toast + lit WATCH pill re-arm over each launch as the
  on-screen word. Proof: `cometdrifthdcupcheck` drives leg 1 seated with NO
  driver-side release, then the panel tap must launch leg 2 with `watching()`
  true and `v` climbing with no `setPlan` between — **red first** (`watching()
  false`, `v 0`), **green after**: full cup **20/20**, carry proof `watching()
  true`, `v 8.51`, standings sum 102, zero page errors; regression
  `cometdrifthdcheck` green on the single-race path. scout-log round 7 +
  README WATCH cup clause + honest-gaps bullet.
- Scout legs walked clean (no gaps): attract, full loss run, pause/resume,
  drift ladder + spin probe, phone both orientations, leg E — sandbank /
  corkscomb / drylake (the three courses rounds 1–6 never raced), all four
  single-race courses.

## Ruled out by play (recorded in scout-log — do not re-file)

- The loss-run empty horizon / no end card is a harness artifact: contract
  `step()` sets `loopLock`, freezing the rAF loop (camera follow + end-flip
  are loop-driven); players never call `step()`.
- `state().score` decreasing mid-race = track progress (`lap*T.len +
  pts[idx].s`), not points — decline means driving backwards/off-course.
- Drift never charging under slow keys = the certified `k.v > 4.5` floor
  (#478), shared with the 2D twin — rules are the spec.
- No spin in 14 wall-hug samples; camera pins the kart bottom-center off-road
  and wall-hugging — rule fine. PAD/STICK chip anchor = cross-game rule.
- No 2P code exists — single-player by design.
- Round 6's ruled-outs still stand (rival field strength, records, phone
  stick, attract demo).

## Not done / next session

- Parallel-round coordination (this merge): lane e ran a CONCURRENT CometDriftHD
  scout round 7 (slot e, #7294 rotation) — GO! lap gate BUILT (#10184/#10192,
  e6f12e2), end-card clock OPEN (#10187). The merged scout-log carries both
  slots (found 3) and the README keeps all three bullets (#10191 + #10184
  CLOSED, #10187 OPEN). `cometdrifthdcupcheck` now carries BOTH proofs — the
  #10184 GO! witness (`went`/`off === false`) and the #10191 carry — so the
  combined run re-proves both laws together.
- `idle-kick` true answer after the marker: `SCOUT COMET DRIFT HD`.
- Ladder snapshot at fold time: feedback rung top open unheld — #8624
  (CometDriftHD gap 0, `waiting-jon`, do not re-claim), #8693 (BubbleBobble,
  owned); #10139 (gpu3090's, do not touch). Game-queue empty.

## Handoff facts

- Dev server on **5178** this session (`--strictPort`); stopped with
  `scripts/devstop.sh` before the wrap merge. Check `lsof -i` before starting.
- Worktree `retrogames-forge-b-comet-r7` removed by mergeclean at wrap; main
  checkout re-detached at origin/main. Scratch
  `/tmp/forge/scratch/b/20261222-143846/`: r7-*.png frames, e0/e1/e2 leg-E
  frames, ph-* phone frames, drivers r7-*.mjs, cup-seat-bug.md,
  pr-10191-body.md, dev-5178.log.
- Fixture traps confirmed this session: (1) `Report` has no early-exit method
  — `await r.exit(browser)` (the un-awaited form lets the script run on past a
  closed browser). (2) **Do not merge/checkout while a browser check runs**:
  a `git merge --ff-only` mid-check fired Vite HMR, the page reloaded,
  `__cometHDTest` vanished, the run crashed after the proof leg. (3)
  `gh pr view`/`gh api` output is intercepted by an event-listen hint wrapper
  — use `gh pr list --json` / `git log origin/main` for status. (4)
  Playwright `page.evaluate` takes exactly ONE argument.
- Cup check legs are real-time (≤300 s guard each; countdown ~180 ticks):
  red run gated ≈5–6 min (gate exits after the failed carry assertion), full
  green cup ≈15–20 min. All checks need `DEV_PORT=5178`.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#10191 peak=81824 compactions=5
