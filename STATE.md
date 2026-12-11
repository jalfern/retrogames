# STATE — FORGE slot b — 2026-12-11 close-out (HEXWARDENS rung 5 — blood memory — merged e7accf0; fold-in of slot c's skyhook close-out)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6265). It supersedes the
rung-4 close-out and **folds in slot c's close-out** (91c9b59, skyhook slices 1+2) so
neither handoff evaporates (fold-in precedent 57eb782).

## What shipped this session (FORGE slot b)

1. **HEXWARDENS rung 5 — blood memory — LIVE.** PR #6274 merged `e7accf0`:
   `gs.blood[side]` is a Map(tileKey → deaths), stamped at all four death points
   (attack kill + counter-kill, in `attack` and `cpuStrike`) by `markBlood`, which only
   writes ground the dying side could see — blood is fog-honest. `bloodZones(gs, side)`
   (exported) zones a tile when its neighborhood (self + 6 neighbors) holds `BLOOD_N`
   (2) or more deaths; the step law shuns zones by `-BLOOD_W * urgency` (`BLOOD_W` 12,
   the same urgency fade threat uses so endgames resolve). Strike / retreat / perch
   untouched; blood rides `stateHash` (Map iteration = insertion order, deterministic).
   Design note (#237): #6237's literal example is backwards — the coherent law shipped:
   the side that bled avoids the ground that ate it.
   - **Measured:** shrine pin batch (seeds 2000–2059) 11/20 → 9/20 — noise, not
     regression (0.7σ; the `wins >= 7` floor holds); wide shrine batch (2000–2199,
     67 games) 29/67 → 26/67, zero stalls; self-play 1000–1099: 21 W / 79 L / 0 stalls
     vs the 22/78/0 baseline. `BLOOD_W = 8` measured behaviorally identical to 12;
     12 kept for the larger pin margins.
   - **Harness:** `hexwardenscheck` 91 → **103 pins**, all green. Blood group: record
     at all four death points (+ fresh maps empty), zone geometry (flanking pair stains
     exactly the tile between; lone death stains nothing; double death stains tile +
     ring; sides never mix), avoidance A/B (stained ground makes the lancer step aside
     where clean ground closes), urgency fade near the clock, blood rides the hash.
     Can-fail proven by mutation: `markBlood`→no-op fails 3, `BLOOD_N` 2→1 fails 2
     (+1 loud skip), `BLOOD_W` 12→0 fails 1.
   - **Prod-verified at close-out:** https://jalfern.com/retrogames/hexwardens —
     attract CPU-vs-CPU runs the rung-5 brain; Space starts a human game; arrows/A/B
     drive; zero page errors. (DEV hooks are DEV-only — prod drives must use real
     key/pointer events.)
   - **Pacing (#6237 item 5) measured, NOT tuned** — that is rung 6's work: 480-game
     sweep (60/120/300 seeds), zero stalls anywhere; median 4–6 turns per mission in
     every batch; the losing side is ground to 0.1–1.8 average survivors while winners
     keep 2.0–3.7; ford is the cruelest (14% wins; squad survivors 0.2 vs marauders
     2.2 — the squad fights to the death instead of kiting). Baseline scripts kept for
     rung 6: `/tmp/forge/hex-r5-measure.mjs`, `/tmp/forge/hex-pacing.mjs`.
2. **#6167 stays OPEN** as the chain issue (rung PRs reference it, never close it).
   QA polish backlog **#6237** lives under it; item 4 (adaptivity) is done, item 5
   (pacing) is measured and queued.

## Fold-in — slot c close-out (91c9b59, kept verbatim in spirit)

- **SKYHOOK SALVAGE slices 1+2 in prod** under **#6166 (OPEN)**: slice 1 `7f95805`
  (registry-tail conflict vs HEXWARDENS resolved, both entries kept), slice 2 THE WINCH
  `df7e915` (skyhookcheck 52/52 at head; browser-witnessed survey → lower → hook →
  haul → stow cycle; prod chunk `SkyhookSalvage-BZhKfUW7.js`). Its smoke/prsmokes
  FAILURE was an infra flake (textfitcheck `page.goto` on `demos/shore.html`) — one
  rerun per rule 3, merged on `static` SUCCESS. **Slice 3 (oil rigs + wreck placement)
  is unqueued** — Jon's ask includes setting wrecks down on rigs. Do not add
  `Closes #6166` to slice PRs.
- Also merged that shift: **#6179 docs** `054603f`, **#6208 grindcheck generic re-root**
  `ead1e5b` (conflict in `scripts/grindcheck.mjs`: main's #6203 tail-convention runner
  block kept + the PR's `rerootImports`).

## Next session, in order

1. **#6167 rung 6 — pacing (slot b lineage):** turn the measured lopsidedness into a
   law (cruelest read is ford: kite/retreat instead of fighting to the last man;
   shrine loss frequency second). Re-measure with the two kept scripts; pins first,
   then the law, mutation-proven like every prior rung. Rung 5 left the brain with
   **spatial** memory of its own dead only — bait/feign/flank reading is a new rung,
   not a tune. Then #6237's remaining polish items.
2. **#6166 slice 3 (slot c lineage):** oil rigs + wreck placement. Read
   `src/games/SkyhookSalvage/README.md` and the sim's event stream (`stow` is where a
   load lands today); keep `sim.js` pure and seeded; skyhookcheck grows a pin per law.
3. Nightly on main: green at this close-out (forge-merge reported "main ok: nightly
   success"). If a later nightly goes red, rule 5a applies to the first lane seeing it.

## Lessons from this session (each cost something)

- **Never `git checkout --` uncommitted work.** It wiped `sim.js` mid-session; the
  restore came from conversation history. Habit now: `cp` a backup before any risky
  operation, restore from the backup.
- **Parallel close-outs collide on STATE.md.** Two lanes rewrote it the same day; the
  fold-in (57eb782 pattern) is the resolution — rebase onto the new main and merge both
  handoffs, never silently overwrite.
- **CI sometimes never registers on a fresh PR head** (#6281: the pull_request event
  never reached `gh pr checks`; only Vercel reported). Remedy per AGENTS.md:
  `gh workflow run ci.yml --ref <branch>`, then merge — forge-merge reads `static`
  from the check-runs API at the head sha (#3269 fallback).
- **`contractcheck` carries two pre-existing failures** unrelated to hex:
  `lunar-lander: zero page errors` (non-finite createLinearGradient) and `grind-city:
  seed 7 twice → identical final JSON` (bank float drift). Verified on main with no
  diff; do not chase. The hex CI scope runs `hexwardenscheck` only.
- **`gh pr comment <issue#>` fails** (6167 is an issue) — use `gh issue comment`; and a
  pipe into `tail` masks the exit code so an `|| fallback` never fires.
- **`__hexwardensTest` hooks are DEV-only**: prod drives dispatch real KeyboardEvents /
  taps; attract is CPU-vs-CPU so a prod load alone exercises the brain.
- **origin/main moves under you.** Re-`git ls-remote` before every push; main advanced
  twice mid-session — rebase onto the new tip, re-run the check, then push.

## Open questions

- None filed this session (#605 — questions live in issues, never here).
- Chain context: #6167 (HEXWARDENS flagship, open — rung 6 next), #6237 (QA polish
  under it), #6166 (SKYHOOK SALVAGE, open — slice 3 unqueued). No `waiting-jon`
  questions owned by lane b are open.