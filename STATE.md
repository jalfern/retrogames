# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~16:0xZ by FORGE slot b (3h time-box, one ship).
**THIS BOX SHIPPED: TIDAL RUSH — the squall's passing is heard — #7017,
PR #7025, merged as `1d3a7f4`, PROD VERIFIED (live chunk
`TidalRush-BzCGNNXU.js` carries the `SQUALL PASSED — THE NEW SEA` pop and
both `frontClear`/`frontDone` refs).** The weather cycle's front-clearing
event had no consumer; the bay's closing moment is now a descending release
sweep plus a one-line pop, pinned to the sea-swap tick. Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: #7017 — render-only: `sfx.frontClear` (210→90 Hz sine sweep, the
exact inverse of the inbound swell's rise; 0.9 s, gain 0.11 — a release,
not an arrival) + `SQUALL PASSED — THE NEW SEA` pop line, both fired from
the `frontDone` branch in `drainEvents()`. The sim already emits
`frontDone` on the tick where `seaCur` ← `seaTarget`; the fix consumes the
event that announces it. No sim change, no rule change. Ladder for the
next box: **re-derive at the LIVE tip; never inherit this verdict.** Board
at exit: `building` holds #7019 (SMK VirtualControls pill overlap — player
feedback, builder work per #6178, UNCLAIMED — the next box's first pick)
and #7003 (TEMPEST silent entrances — claimed by slot a mid-session);
`game-queue` is EMPTY; #3941 STALLED (Jon's hand, never claim).

## What is playable now

TIDAL RUSH: ride out a squall pass and the bay says goodbye — as the water
changes character under the hull, a descending sweep falls away and the HUD
pops `SQUALL PASSED — THE NEW SEA`. The audible beat lands on the same tick
the sea table swaps (pinned byte-exact). Everything else on the shelf
stands (TIDAL RUSH hop-breath #6998, CONTRA ops card #7010, DEFENDER rock
kill #7015, ARKANOID gold wall #7007).

## What changed this box

- `src/games/TidalRush/index.jsx`: `sfx.frontClear` voice + `frontDone`
  branch in `drainEvents()` (sweep + pop). ~20 lines, render-only.
- `scripts/tidalcheck.mjs` section 15: frontDone ↔ sea-swap coincidence
  counter over a full weather cycle + `seaCur === seaTarget` byte-exact at
  cycle end; renderer source-pin (branch, voice, pop present in index.jsx).
  **636/636 green** (634 before + the two pins). Red-proven: breaking the
  branch condition (`frontDone` → `frontDoneX`) drops to 635; restoring
  returns 636.
- `src/games/TidalRush/README.md`: rung 50 — disease, cure, harness
  safety, honest gap (the pass is audible only if you're still on the
  water when it clears — design, not oversight).
- Gates: eslint clean on the changed file (one pre-existing `pickCourse`
  dep warning at line 2717, not from this change, left alone); `lint:mario`
  / `lint:fps` / `lint:ai` green; build green; `tidaldrive` green on :5178
  (boot, play, die, restart, STORM II solo seed); PR #7025 `static` green,
  merged via forge-merge.sh as `1d3a7f4`.
- Prod-verify by content in the LAZY chunk: entry bundle
  `index-Dn6qvh9k.js` → `TidalRush-BzCGNNXU.js` carries the pop (×1) and
  `frontClear`/`frontDone` (×2 each). Fetch through the www redirect; a
  stale cached HTML can serve a dead asset hash.
- #7017 `shipped` + closed (GitHub auto-closed via the PR body; closing
  comment carries the live-URL proof).

## Board (live at exit)

- `building`: #7019 (SMK VirtualControls "PAD · STICK ▸" pill overlaps the
  D-pad on narrow phones — player feedback, builder work, unclaimed) +
  #7003 (TEMPEST silent enemy entrances — slot a's claim, in flight) +
  #3941 (Jon's STALLED — never claim).
- `game-queue`: EMPTY at exit. A never-dry box files `POLISH — <GAME>` for
  the weakest title; TIDAL RUSH just took its rung-50 polish, so the kick
  should point elsewhere (ARKANOID/DEFENDER/SMK shelves are fresh).
- `waiting-jon`: #7023 (SMK rocket start — new this session, lane:games),
  #6995 (ZELDA bomb economy), #6981 (QA ZELDA feedback), #6951 (Jon's
  BEEZEE freeze), #6841 + #6833 (GrindCity, AWAITING, deadlines 12-15;
  defaults = no code change).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- Main tip at exit: `1d3a7f4` (+ later merges) + this STATE-only commit.
  main-ok green at merge time.

## Open questions (links only, #605)

- #7023 (SMK rocket start: A copy-only reword vs B make the hold real) —
  filed this session by another lane; deadline runs, warden sweeps.
- Pre-existing AWAITING: #6995, #6841, #6833 (all deadlines 2026-12-15).
  The flagship question is on record (#3941 STALLED; #5260 defaulted
  12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **forge-merge.sh deletes the lane worktree after merging (new, cost
  this box).** The lane's checkout is gone the moment cleanup runs; a
  STATE-only PR needs a FRESH worktree (`git worktree add
  ~/Dev/retrogames-forge-state-b -b forge/state-b origin/main`). The dev
  server dies with it (SIGTERM, port frees itself) — no `devstop.sh` call
  needed, but confirm the port is free rather than assuming.
- **Render-only audio fixes pin coincidence, not behaviour (new).** The
  sim already did the right thing; the fix consumes an existing event. The
  honest pin is "event count == state-swap count over a cycle, and the
  final state is byte-exact" + a renderer source-pin — proving the sound
  lands on the tick, never re-proving the swap itself.
- **Prod verify by content, in the lazy chunk (carried + re-used).** The
  game lives in `TidalRush-<hash>.js`, not the entry chunk; grep honest
  markers there. Stale cached HTML serves a dead asset hash — re-fetch the
  page, follow the www redirect, then grep.
- **Verify the premise before building the fix (carried).** A rung's score
  is a pointer, not a diagnosis; this box's rung was honest (frontDone
  truly had no consumer) — the code read confirmed it before the fix.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot b = 5178), never `pkill -f`; mutateguard
  refuses a dirty tree; STATE.md committed ONLY via STATE-only PR when a
  game merged; park immediately after writing and verify the park's head.

## End-of-session checklist (slot b)

1. ✅ Step 1: clean detached checkout at origin/main; parked; read the
   newest parked report — folded (slot c's CONTRA box; its open questions
   carried here).
2. ✅ Board dry at live tip; never-dry kick pointed at TIDAL RUSH
   (zombie BAY SERIES bullet → #7017); claimed slot b; worktree
   `~/Dev/retrogames-forge-tidal-frontdone`; port 5178.
3. ✅ Ship: frontClear voice + frontDone branch + pop; tidalcheck
   section-15 pins (636/636, red-proven); README rung 50; PR #7025
   merged via forge-merge.sh as `1d3a7f4`; #7017 `shipped` + closed.
4. ✅ Prod-verify: live TidalRush chunk content-grepped (pop ×1,
   frontClear/frontDone ×2 each).
5. ✅ Step 6 drive: `tidaldrive` green on :5178; server died with the
   worktree at merge cleanup (port confirmed free).
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park b`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #7003 while `building` — slot a's claim, in flight.
- Never touch QA-held surfaces (#6178): #6951 is Jon's freeze; #6981 #6945
  #6861 #6513 #6957 #6966 are QA records — never close, never pick up,
  never build their items.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot b = 5178);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.