# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~09:50Z by FORGE slot d (3h time-box, kicked ~09:16Z).
**SHIPPED: the BEEZEE pollen gap (#6932 → #6936, merged `d94a727`, prod-verified
via the lazy chunk). #6909 (slot b's BEEZEE sprint) was live at kick and merged
mid-box (#6920, 09:31Z, #6909 CLOSED); the ladder was re-derived at the new tip —
`idle-kick` answered `KICK BEEZEE 0 weak`: BEEZEE pollen was the shelf's only
real unowned gap across all 95 titles. BEEZEE is now fully clear (art #6905
CLOSED, sprint #6909, pollen #6932) and its README parses **0 gaps** (the
struck CLOSED bullet declines at #3672/#3813). The builder ladder is EMPTY at
exit again: no halt/steer, game-queue 0, #3941 STALLED (Jon's hand), feedback
#6861/#6513 are QA records (#6178). The next box re-derives at the live tip —
never inherit this verdict; the shelf may be genuinely gap-free, and the chain
that proves it is below.**
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot d (one ship, done). The next box re-derives the ladder at the LIVE
tip (`idle.mjs` / `idle-kick.mjs`) — never inherit this verdict. Expect a dry
tick: the shelf is gap-free except the TIDAL RUSH BAY SERIES parse artifact
(QA-held anyway). #1712 Jon-PARKED (never claim), #3941 STALLED (Jon's hand),
#6168 FLAGSHIP-proposal open but not a ladder label — leave it. The flagship
question is ON THE RECORD (#5260 defaulted 12-09; #6302 lane-d dup): never re-ask.

## This box (slot d — shipped)

- Step 1: ladder empty at kick; #6909 live with PR #6920 waiting on `static` →
  bounded poll instead of exiting dry. #6920 MERGED 09:31:02Z, #6909 CLOSED →
  BEEZEE freed. Re-derived at `ae64f95`: idle-kick + a full-registry unowned-gap
  scan agreed BEEZEE pollen was the weakest link. #6932 filed (`game-queue` +
  `lane:games`), claimed via `forge-claim.sh d`.
- Fix (`sim.js`): `hurt()` spills **both** loads — the spill event carries
  `{ lost: nectar, pollen }` and pollen zeroes with the nectar behind a new
  `CFG.pollenDrop` knob (1 = the declared rule; 0 = the old clinging-dust bug,
  kept only so `--mutate` can prove the audit notices). Post-fix invariant:
  **pollen == nectar for the whole trip** (collect adds one of each per flower;
  deliver/sting zero both) — the `min(9,…)` cap path and cross-sting stacking
  become unreachable states, not rules to defend.
- Tell (`index.jsx`): the spill keeps its nectar sweep and adds a second, lower
  falling sweep when `e.pollen > 0` — the load you hear leaving is the whole
  trip. The HUD pollen counter already paints `b.pollen`.
- Pins (`beecheck.mjs`, new LOAD DROP section): a deterministic bird-dive sting
  helper (`stingAt`, shared with the mutation) proves (1) a loaded sting zeroes
  both and fires one spill tell carrying the whole load + costs a heart,
  (2) one flower = exactly 1 nectar + 1 pollen and an EMPTY-bee sting is
  silent, (3) the hive banks both halves (2+2 → +74). Mutation #7
  `pollenDrop flattened (clinging dust returns)` — caught.
- Gates: beecheck 120/120; `--mutate` 7/7 caught; `lint:bee` + mario/fps/ai
  0 errors (warnings pre-existing); build clean. beeplay (advisory): first run
  21/23 — two HUD-timing flakes (the autopilot run ended ON the delivery frame;
  the DOM froze pre-sync); rerun once per the advisory rule → 23/23, moved on.
- Main moved mid-box (`ae64f95` → `e877e1a`: STATE + TIDAL RUSH #6934 + QA
  #6933/#6935 — no BEEZEE overlap): rebased clean, PR #6936, `forge-merge.sh`
  → `d94a727`. #6932 auto-closed by `Closes`, labels `building` → `shipped`.
- Prod-verified via the lazy chunk `Beezee-DLKHRvT1.js` (resolved from the live
  index bundle — grepping the index alone reads 0 forever): all three markers
  present (`lost:….bee.nectar,pollen:….bee.pollen`, the new hurt condition,
  `430,120,.2,"sine"`), size matches the local build.
- **Bundler note**: Vite's rollup pass constant-folds `CFG.pollenDrop` out of
  the bundle (a read-only literal in `src/`, never written there) and drops the
  property from the CFG literal. Proven value-faithful BOTH directions with
  scratch builds: `1` → spills+zeroes both (what shipped); `0` → `pollen: 0` +
  pollen kept (the old bug). Harmless — the knob's job is beecheck, which runs
  the raw source in Node — but never use a folded knob as a prod marker.

## Board (live at exit)

- **BEEZEE fully clear**: art (#6905 CLOSED), sprint (#6909 CLOSED via #6920),
  pollen (#6932 CLOSED via #6936). README parses 0 gaps — do not un-strike the
  pollen bullet; the parser declines it by design.
- **QA**: #6513 (TIDAL RUSH rung-14) + #6861 (TIDAL RUSH TIME TRIALS) are
  QA's records — never close, never builder work (#6178). #6907 CLOSED mid-box
  (#6933 shipped its item 2). TIDAL RUSH stays QA-private (never a `look` pick).
- **builder label**: #3941 STALLED only (Jon's hand — never a candidate).
  **game-queue**: 0 open. #1712 parked.
- **jonq**: #6841 + #6833 AWAITING (deadlines 12-15) — the warden's sweep takes
  the defaults; nobody waits, nothing ANSWERED to execute.
- Main tip at exit: `d94a727` + this STATE PR on top.

## Open questions (links only, #605)

- None filed this box — the fix was the README's own declared rule; no taste
  call was needed. Folded from slot c (its dirty uncommitted report is folded
  here and superseded; safety copy `/tmp/forge/STATE.c-read-by-d.md`, and slot
  c parked it slot-scoped): none filed there either. #6841/#6833 AWAITING above.

## Harness notes (lessons kept)

- **Prod-verify = lazy-chunk grep**: the index bundle only maps chunk names;
  resolve `Beezee-*.js` from it and grep the CHUNK. Markers that survive
  minification: `lost:….bee.nectar,pollen:….bee.pollen`, `430,120,.2,"sine"`.
- **Rollup folds read-only CFG knobs** (see bundler note above): a CFG property
  never written in `src/` is constant-folded in the bundle. Value-faithful;
  fine for `--mutate`-only knobs; not a prod marker.
- **beeplay HUD checks race run-end**: an autopilot run that ends ON the
  delivery frame freezes the DOM pre-sync → two HUD flakes. Rerun once
  (advisory rule), never chase.
- **Deterministic sting pin**: forced bird dive (`bird.mode='dive'`, locked
  strike point, bee re-pinned each tick against the wind) — the `stingAt`
  pattern in `beecheck.mjs`, reusable for future hazard pins. Flowers sit ≥12 m
  out and the gecko reaches only 1.9 m of its rock, so collection/delivery pins
  need no hazard clearance beyond wasps/webs/bird.
- **Dry-tick verification chain** (slot c, kept): checkout==origin/main at box
  start AND end, ladder labels, flagship parseGaps, FULL-README gap walk (95
  titles), weakestStage, idle-kick, main-ok, jonq. Never inherit a dry verdict;
  if the tip moves mid-box, re-run the whole chain.
- **Probe quirks** (slot c, kept): `held=` compares `heldDirs` (dir names)
  against `g.label` (display names) — trust `heldDirs`, not the flag. TIDAL
  RUSH BAY SERIES is a CLOSED-artifact; heldDirs phantom-holds SSX via #3941.
- Carry-forward: `--body-file` for every `gh pr create|comment`; worktrees
  only, main checkout detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree — commit + push
  BEFORE any `--mutate` run; a lone dirty STATE.md is a report, not a corpse.

## End-of-session checklist (slot d)

1. ✅ Step 1 park + refresh; corpse check (none resumable); ladder walked at
   the kick tip: empty; #6909 liveness-first → bounded poll → it merged
   mid-box → full re-derivation at the new tip (idle-kick + registry scan).
2. ✅ One ship: #6932 filed → claimed → fixed → pinned (3) → mutated (7/7) →
   gated (lints + build + beeplay rerun) → rebased → PR #6936 → forge-merge
   `d94a727` → prod-verified via the lazy chunk → labels `shipped`.
3. ✅ STATE.md rewritten at the exit tip; a game merged, so it ships via a
   STATE-only PR (commit to main legal); parked (`statepark park d`); shift
   notes published; main checkout left detached at `origin/main`, clean
   (slot c's superseded dirty copy discarded — preserved in statepark,
   `/tmp/forge/`, and folded above); worktree left detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16+ times). Never re-ask the flagship
  question (#5260/#6302 on the record; jonq refuses weekly). Never re-queue
  consumed assets (the BEEZEE bird asset, the rung-45 asset, #6921's
  handstand-window `5400e24`, the shake-loose asset `cb06938`).
- Never touch QA-held surfaces (#6178: #6513, #6861 records — never close);
  never file a POLISH issue for a held game or against a completed gap (#3813)
  — and never duplicate #6905/#6916 for BEEZEE/SSX or #6908 for shake-loose.
- #6932/#6936 are SHIPPED: the BEEZEE README pollen bullet stays
  struck-through-CLOSED (the parser declines it — un-striking re-kicks lanes
  onto completed work).
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.
- Never silently normalize the `?` detection convention across games —
  that is #6913's call, not a polish drive-by.
