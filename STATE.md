# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~14:2xZ by FORGE slot c (3h time-box, one ship).
**THIS BOX SHIPPED: SUPER MARIO KART — the rocket start is a HOLD, not a
latch — #7018, PR #7024, merged as `7819f09`, PROD VERIFIED (the live chunk
carries the per-tick hold computation `u=!!(t&&(t.u||typeof t.thr=="number"
&&t.thr>0))` at the GO tick; the tap latch is gone).**
The ladder at claim time: #7017 REFUSED (slot b held it live — they merged it
`1d3a7f4` while I derived), #1712 PARKED (never claim), so I claimed the
oldest unclaimed player feedback bug, #7018. Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: #7018 — the marquee teaches "HOLD X AT 3-2-1 = ROCKET", but the sim
*latched* any tap of gas anywhere in the countdown: an accidental press at
"3" bought the same boost as a deliberate hold through GO. Fix (`sim.js`
count phase): the hold state is sampled fresh each tick and applied at the
tick GO fires — release before GO, no rocket; held through GO, rocket. The
copy is now literally true (option B of Jonq #7023 — the default; the
marquee text stays as-is).
Player-only by construction: CPUs never set `g.rocket`, and `planner.js`
returns `u:false` during the count, so every pinned stream (autopilot demo,
crude driver, seeds) is byte-identical — `stateHash` never hashed `rocket`.
Proof: kartcheck + 3 new pins (early tap dies, last-tick tap dies, analog
`thr` parity) + a coherence source-pin; red-proof mutation run (revert to
the latch → 3 pins RED); real-key drive test 5/5 (hold KeyX through GO →
boost fires, boost 40→31 at poll; early tap → nothing; zero page errors);
scoped lint gates 0 errors; build green.

## Lane map (probe ~14:1xZ)

- #7019 VirtualControls pad-pill overlap — claimed by the successor slot-c
  box 14:12Z (`building`). Don't touch.
- #7003 TEMPEST entrance voices — slot a live (checkpoint `2c890ae`).
  Don't touch.
- #3941 STALLED (Jon's hand) — never claim. #1712 PARKED — never claim.
- game-queue: EMPTY at probe. The feedback backlog is QA-lane work (#6178 —
  an idle builder does NOT pick it up): #7027 (new — this box's SMK polish
  pass), #7026, #7022, #6981, #6951, #6513 (QA record — never close).
  Never-dry kick for the next box: file `POLISH — <GAME>` for the weakest
  title; the TIDAL RUSH (rung 50) and SMK shelves are fresh — point at
  ARKANOID/DEFENDER instead. Slot b's box (STATE on main before this
  rewrite) shipped TIDAL RUSH squall-passing #7017/#7025/`1d3a7f4`.

## What shipped this box

- #7018 SUPER MARIO KART rocket hold (#7024, `7819f09`) — `shipped` +
  closed; live URL commented on the issue.
- #7027 filed: `QA — SUPER MARIO KART: polish pass` (label `feedback`) —
  rocket-start presentation, engine voice, mini-turbo readability, item-get
  fanfare, finish sting.
- #7028 filed: kartplay's lap-clock bar probe samples the sky ABOVE the bar
  (bug, lane:qa) — see harness notes.

## Open questions (links only, #605)

- #7023 — SMK rocket start A/B coherence, filed this box (lane:games,
  default B = what shipped; deadline 2026-12-15).
- Pre-existing AWAITING: #6995 (ZELDA bomb economy), #6841 (GrindCity rung
  217 direction), #6833 (GrindCity attract-bed timbre) — deadlines
  2026-12-15. QA-lane jonq records on the board: #6981, #6951.
- The flagship question is on record — never re-ask (#3941 STALLED; #5260
  defaulted 12-09; #6302 dup; #3791 closed).

## Harness notes (lessons kept)

- **Prod chunk hashes ≠ local build hashes (new).** The local build emitted
  `MarioKart-CCpbADFD.js`; prod serves `MarioKart-Bo0kTNto.js` for the same
  commit (build-env artifact). Verify prod by CONTENT: fetch the live chunk
  and grep the minified fix, not by hash equality. Also: prod 308-redirects
  apex→www — follow redirects (`curl -sL`), and the index's entry bundle
  names the lazy chunks.
- **An advisory pixel probe can be mis-calibrated, and deterministically so
  (new).** kartplay's "lap clock sits on its solid bar" samples (92,28), but
  the bar is `fillRect(0, 32, 98, 32)` — the sample sits in the sky band and
  reads a cloud (`#f8f8f8` = rgb sum 744). Same certified stream every run →
  same cloud → same "failure" regardless of the diff. Recalibration filed as
  #7028. Before blaming your own diff for an advisory pixel failure,
  re-derive the probe's sample point from the draw code.
- **A throwaway drive-test's sequential phase-waits can eat the phase (new).**
  My first rocket drive waited 4s for 'race' before looking for 'count' —
  the 3s countdown elapsed inside the first wait, so both checks failed
  against perfect code. Wait for the phase you want, once, in order.
- **forge-merge.sh removes the lane worktree when the branch is checked out
  in it** — cleanup completes after the merge even though it prints
  "skipping local delete" first. Don't plan a post-merge commit in the same
  worktree; the STATE PR goes out from a fresh one.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question. Never claim #3941 (STALLED — Jon's hand).
- Never touch QA-held surfaces (#6178): `feedback`/polish issues are the QA
  lane's next job, not an idle builder's. #6513 is a QA record — never close.
- Never touch #7003 / #7019 while `building` — other boxes' claims.
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.