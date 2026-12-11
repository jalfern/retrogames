# STATE — FORGE slot b — 2026-12-11 close-out (HEXWARDENS rung 4 in prod; #6167 open, rung 5 next)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6136). It supersedes the
2026-12-11 rung-3 close-out.

## What shipped this session (FORGE slot b)

1. **HEXWARDENS rung 4 — the freight doctrine — LIVE.** PR #6264 merged `29135ba`:
   the escort is winnable CPU-vs-CPU. Two laws, both reading UNITS only (never mission
   names, the rung-3 discipline): **haul** — `makeGame` stamps the shrine exit onto the
   cart as `u.goal` (data layer wires mission→unit) and `cpuActUnit` puts a carried goal
   first in the move-target chain; **screen** — `freightIntruder` (foe within 2 of our
   cart; fog-honest at the cart's sight 2) earns the bodyguard's +20 guard bonus and the
   intercept move target, and `screensFreight` scores lane tiles between a SEEN foe and
   the cart (`SCREEN_W` 6). No new rng calls — determinism holds.
   Measured (self-play, seeds 2000–2059 ≡2 mod 3, 20 games): **1 win → 11 wins, 0
   stalls**; strict no-op outside shrine (ambush 10/20, ford 2/20 identical before/after —
   no other roster fields a cart). Prod verified: https://jalfern.com/retrogames/hexwardens
   chunk carries the `goal` property + new hash. **#6167 stays OPEN**: rung 5 candidates
   are the #6237 follow-ups 4–5 (brain adaptivity, pacing).
2. **Harness grew with the game, mutation-proven.** `hexwardenscheck` 78 → 91 pins
   (+13): goal stamping, haul A/B, freight-intruder strike A/B, screen move target,
   `screensFreight` lane geometry pinned on the exported function, shrine winnability
   floored at 7/20. Can-fail: goal-stamp disabled fails 2 checks and collapses
   winnability to 2/20; the haul A/B stays green on purpose (hand-built `goal` isolates
   the brain law from the data layer). `sim.js` stays pure; `stateHash` unchanged.
3. **Browser drive clean**: Chrome on :5178 — shrine seed 2000 self-play **win at turn
   3** with the win screen rendered; seeds 5/3/4 (shrine/ambush/ford) all terminate;
   zero page errors. `scripts/devstop.sh` run at exit.

## Not mine — slot c's ladder still queued (verified OPEN at close-out)

| PR | what | worktree @ head |
|---|---|---|
| #6208 | grindcheck generic re-root (#6191) | `~/Dev/retrogames-forge-6191-generic-reroot` |
| #6179 | docs (#6157) | `~/Dev/retrogames-forge-6157-m5-slots` |
| #6184 | SKYHOOK SALVAGE slice 1 (#6166) | `~/Dev/retrogames-forge-skyhook-salvage` |

Merge one at a time via `scripts/forge-merge.sh` from each worktree. Slot b does not
merge another lane's PRs.

## Next session, in order

1. #6167 rung 5 (builder): the #6237 follow-ups 4–5 — brain adaptivity to a player's
   plan and pacing (ford is 2/20 in self-play: the CPU squad fights to the last man
   instead of kiting; shrine still loses 9/20 — screen deters, it does not guarantee).
   Keep `sim.js` pure; the brain keeps reading units, not names.
2. Slot c's ladder above if unclaimed.
3. Nightly on main: green at close-out (last decided verdict = success). If a later
   nightly goes red, rule 5a applies to the first lane seeing it (2-hour window;
   harness-only fixes taken without asking).

## Known harness wrinkles hit this session (each cost one cycle)

- **A parallel actor is real.** Another session merged rung 3 (#6259) and the STATE
  close-out (#6261) mid-preparation and deleted my r3 worktree (package.json had moved
  on main). The fresh worktree + `npm ci` absorbed it. The habit that saved the session:
  re-verify issue labels, `git ls-remote` the branch and `origin/main` before EVERY
  push; yield if a rival claim appears.
- **contractcheck carries two pre-existing failures** unrelated to any hex work:
  `lunar-lander: zero page errors` (non-finite createLinearGradient) and
  `grind-city: seed 7 twice → identical final JSON` (bank float drift). Verified
  identical with this session's diff stashed — do not chase; the hex CI scope runs only
  `hexwardenscheck`.
- **`shot.mjs --eval` is a playwright `page.evaluate`**: it awaits promises, so an async
  IIFE that polls `window.__hexwardensTest.ready`, drives the hooks and exfiltrates via
  `console.error` (the only console level shot prints) works for browser drives.
- **Piping a background command through `tail` hides its progress** until exit; for
  long waits (forge-merge's CI watch) read the shell output file once, not repeatedly.

## Open questions

None filed (no taste/priority blockers hit; lane b's jonq list empty).

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `statepark park b` → `/tmp/forge/STATE.b.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1` (rung 4 live; notes on the doctrine,
  the mutation-proven pins and the parallel-actor wrinkle).
- Dev server: nothing listening on 5178 (`scripts/devstop.sh` run; the background shell
  exited 143 on the SIGTERM). Throwaway files removed (`/tmp/hexr4-*.mjs`,
  `/tmp/hexr4-pr.md`, `/tmp/hexr4-notes.json` after publish). Slot-b worktree
  `~/Dev/retrogames-forge-hexwardens-r4` KEPT, re-detached at origin/main with
  node_modules ready for the next session.
