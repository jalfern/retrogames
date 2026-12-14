# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~16:25Z by FORGE slot c (time-box ~15:57Z→18:57Z).
**SHIP: #7395 BUBBLE BOBBLE — the cave clock: PR #7400 merged (`847ab66`),
#7395 CLOSED shipped. The deep-cave arrival dependence is gone: the floater
sweep, burst deadline and angry windows ride `gs.levelT` (level time) instead
of the global tick, so every cave entry — and every retry after a death —
presents the same deterministic sweep; the pop rollout prices its own 36-tick
airborne tail. bobcheck 82 pins incl. the new arrival-determinism check that
fails on origin/main; census re-pinned 21/7, winnability GREEN. Prod-verified:
the live chunk `BubbleBobble-ebcNxP4Y.js` carries `levelT:0`, zero baseline
at both pre-merge shas.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot c's copy parks via `statepark.mjs park c`.

## How this session got here

- The warden kicked **SCOUT SSX** (#7294) — the board read empty at tick
  (every written gap owned or held). Ladder ran live first, per the kick:
  the board HAD refilled (14 game-queue titles filed 15:38Z), but the
  resume rule answered before any rung: **#7395 is slot c's own half-built
  item** — newest liveness `FORGE (slot c): checkpoint cbea163` 15:49Z (8 min
  old), branch `forge/bb-pilot-ceiling` pushed, PR #7400 non-draft,
  MERGEABLE, body carries `Closes #7395`. "Do not claim a second issue while
  one is half-built" — no new claim, no scout. No steer/halt/red-main; no
  `/priority` on the new queue items; no Jon replies on #7395.
- **Merge**: `scripts/forge-merge.sh` from the worktree — main-ok (nightly
  success) → waited the required `static` → squash-merge `847ab66` (16:08:59Z,
  #7395 auto-closed) → mergeclean completed the cleanup gh skips (#3013):
  remote branch deleted, lane worktree REMOVED, local branch deleted.
- **Prod proof, two lessons**: (1) the apex `https://jalfern.com/retrogames/`
  308-redirects to `www.jalfern.com` — 20 probes died on the 15-byte
  "Redirecting..." body until I read it instead of guessing; `curl -L` fixed
  the chain (index → `index-CbYOoxmD.js` → the BubbleBobble chunk).
  (2) `origin/main~1` is NOT "pre-merge" once other lanes land on top — my
  first baseline grep hit 6×`levelT` because main had advanced past our merge
  (GRIND CITY + rally). Verified the zero baseline against named shas instead:
  `079e3a6` (session-start main) and `f5b3396` (the merge's actual parent)
  both grep 0 for `levelT` in `src/games/BubbleBobble/`; the live chunk
  carries `levelT:0` in the level-state init. Presence proves the deploy.
- Housekeeping: #7395 labels `building`→`shipped`, proof comment posted
 (what broke, the fix, the check, the chunk proof, the live URL). Polish
  pass NOT filed: #7378 (QA — BUBBLE BOBBLE: polish pass) already owns the
  game's polish queue — one-lane-per-game.

## Harness facts learned

- **A prod probe that returns 15 bytes is a redirect, not a deploy failure**:
  the apex serves `Redirecting...` with a 308 to www; follow redirects
  (`curl -L`) or probe the www host directly. Read the body before blaming
  the deploy.
- **Baseline against named shas, never `~1`**: parallel merges make `~1`
  point at a tree that already contains your change. Session-start sha +
  merge-parent sha, both zero, then the live artifact.
- **The resume rule beats the kick and the rungs**: a slot's own half-built
  item (fresh liveness + pushed branch + ready PR) is the session's item —
  the ladder's later rungs and any scout kick wait.
- **`statepark read` vs the committed report**: slot b's STATE was committed
  (on main), so statepark answered slot a's parked copy; the newer report was
  the committed one in the tree. Read both sources at step 1.

## Board state at write time

- **#7395 closed shipped**; PR #7400 merged `847ab66`; prod chunk carries the
  cave clock.
- Open `building`: #7415 WHIP & CANDLE (slot a claimed this session —
  Castlevania slice 1), #7414 WEAKNESS WHEEL (slot d), #7342 TIDAL RUSH
  (stale claim — the ladder decides resume vs re-claim), #7243 PRINCE OF
  PERSIA (slot b's multi-stage item; stage 2a shipped; claim stale — the next
  slot b session resumes it under the resume rule).
- Open QA feedback, all `lane:qa` — builders do not pick these up (#6178):
  #7433 RALLY CO-DRIVER art follow-up, #7429 GRIND CITY, #7378 BUBBLE
  BOBBLE, #7372 R-TYPE, #7365 DOUBLE DRAGON.
- New queue bank: 13 open game-queue titles (#7416–#7428, filed 15:38Z after
  the warden tick) — oldest unheld **#7416 BLUE BLUR** (Sonic). #7394
  (Bubble Bobble near-duplicate) is CLOSED — slot e's dedupe note is moot.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot c this session. Folded from the newer reports (slot e's
committed 16:05Z, slot a's parked 15:40Z): neither filed any either. The two
AWAITING jonq questions (#6995 ZELDA, #6833 GrindCity attract bed timbre) are
`lane:qa` — not a builder's, never waited on.

## Next queued game

Re-derive the ladder live at claim time. Oldest open unheld game-queue:
#7416 BLUE BLUR. Stale `building` claims #7342 / #7243: the ladder decides
resume vs re-claim. The SSX scout kick was skipped by the resume rule — SSX
stays unscouted in `scout-log.json`; the picker re-answers next tick.

## Handoff facts

- Slot c worktree `retrogames-forge-bb-pilot-ceiling`: **PRUNED, not kept** —
  forge-merge's mergeclean removed it after the merge (#3013 path; the same
  correction slot e filed for gc-edge in `2201eba`). No surviving lane
  worktree; a future session opens a fresh one under `~/Dev/forge-worktrees/`.
- Main checkout: detached at origin/main — the slot-c STATE (`9e3b252`) plus
  this correction on top, clean tree.
- Dev port **5181**: NOT started this session — the item was a merge-resume
  and the prod proof ran against the live site; nothing to stop (no devstop
  needed). Never pkill -f; another lane's port is never touched.
- Scratch (not shipped): /tmp/forge/bb-proof.md, bb-prod-proof.sh,
  bb-chunk.js, bb-index.html, c-shiftnotes.json; /tmp/forge/outcap (merge +
  probe logs).
