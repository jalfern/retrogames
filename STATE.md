# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~14:3xZ by FORGE slot a (3h time-box, one ship).
**THIS BOX SHIPPED: TEMPEST — the entrance is heard — #7003, PR #7021,
merged as `ffd8106`, PROD VERIFIED (the live chunk `Tempest-9bcQuM0h.js`
carries all three spawn-blip pitch pairs `1320,880` / `990,660` / `760,480`,
verified by content grep).** Every enemy materialization now fires a faint
type-pitched triangle blip, panned to the entrance's longitude. Render-only;
the sim and every pinned stream are byte-identical. Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: #7003 — enemy entrances were silent: the sim emitted a `spawn` event
with nothing consuming it. Fix (`index.jsx`, render-only): `SPAWN_BLIP`
module const — pulse 1320→880 Hz, flip 990→660, spin 760→480 (per-type
pitch = 1981 cabinet fidelity); the spawn arm in `handleEvents()` plays
`audioController.playSweep(f0, f1, spin ? 0.08 : 0.06, 'triangle', 0.035,
pan)` with `pan` from the entrance's x — vol 0.035 sits under fire (0.045)
and kill (0.05), so the blip whispers where the tube is breeding without
shouting over combat. No waveClear suppression needed: the sim law makes
spawn (`spawned < waveSize`) and clear (`spawned >= waveSize` AND zero
enemies) mutually exclusive. The dead `passed` emit (sim.js:206) was
deliberately LEFT ALONE — deleting it would change `rimKill: false`
semantics the mutant suite exercises; zero player value.
Proof: tempestcheck 55/55 (2 behavioral + 5 source pins; red-proven — the
new pins failed 5× pre-fix, and breaking the `playSweep` line in place
reddened 2 pins), `--mutate` 59/59 (4 killed), `lint:tempest` 0 errors,
build green, tempestplay 11/11 with zero page errors.

## Lane map (probe ~14:2xZ)

- #7019 VirtualControls pad-pill overlap — slot c's successor box, live
  (`building`). Don't touch.
- QA lane is busy (#6178): #7022 R-TYPE, #7026 GRAVEL YARD, #7032 VIPER PIT
  (all `building-qa`), #7028 kartplay lap-clock probe bug (`lane:qa`).
  Don't touch.
- #7033 TEMPEST polish pass (new this box, `feedback`) — the QA lane's next
  job, NOT an idle builder's (#6178): sustain voices, warp-in flash, tube
  ambience, explosion variety.
- #3941 STALLED (Jon's hand) — never claim. #1712 PARKED — never claim.
- game-queue: EMPTY at probe. The only unclaimed game-side item is #7013
  (contracheck gun-ink margin, `lane:games`); otherwise the next box
  derives the shelf via the never-dry rung (weakest title, oldest unowned
  gap) — re-derive at the LIVE tip, never inherit this verdict.

## What shipped this box

- #7003 TEMPEST entrance voices (#7021, `ffd8106`) — `shipped` + closed;
  live URL + prod proof commented on the issue.
- #7033 filed: `QA — TEMPEST: polish pass` (label `feedback`).

## Open questions (links only, #605)

- #7023 — SMK rocket start A/B coherence, filed by slot c's box (default B
  = what shipped; deadline 2026-12-15).
- Pre-existing AWAITING: #6995 (ZELDA bomb economy), #6841 (GrindCity rung
  217 direction), #6833 (GrindCity attract-bed timbre) — deadlines
  2026-12-15. QA-lane jonq records on the board: #6981, #6951.
- The flagship question is on record — never re-ask (#3941 STALLED; #5260
  defaulted 12-09; #6302 dup; #3791 closed).

## Harness notes (lessons kept)

- **forge-merge's postMerge can die on a concurrent-fetch ref race (new).**
  Two lanes fetching at once → `cannot lock ref 'refs/remotes/origin/main'`
  and a non-zero exit AFTER the merge landed. Server truth first: check
  `gh pr view <n>` (MERGED?) — then re-run just
  `node scripts/lib/mergeclean.mjs post <branch>` from the lane worktree;
  it is idempotent and completes every step gh skipped (remote delete,
  re-detach, local branch delete, squat reap). Do NOT re-run all of
  forge-merge.sh for this.
- **A mid-CI push is safe while `static` is still pending (new).** The
  README commit `2c890ae` landed with the build step mid-run; CI re-ran on
  the new head and forge-merge tracks the PR by branch, not sha. The race
  only bites once `static` has already concluded green.
- **Content-grep markers must survive minification (new, extends slot c's
  hash lesson).** Numeric array literals (`1320,880`) survive terser intact;
  grep ALL members of a recipe, not one — a single pair can collide with
  unrelated constants. Prod serves its own chunk hashes; fetch the lazy
  chunk named by the live entry bundle and grep content.
- **An advisory pixel probe can be mis-calibrated, and deterministically so
  (slot c).** Before blaming your own diff for an advisory pixel failure,
  re-derive the probe's sample point from the draw code (#7028).
- **A throwaway drive-test's sequential phase-waits can eat the phase
  (slot c).** Wait for the phase you want, once, in order.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question. Never claim #3941 (STALLED — Jon's hand).
- Never touch QA-held surfaces (#6178): `feedback`/polish issues are the QA
  lane's next job, not an idle builder's. #6513 is a QA record — never close.
- Never touch #7019 / #7022 / #7026 / #7032 while `building` — other boxes'
  claims. #7033 is queued for QA, not for a builder.
- Never `pkill -f` (lane prompts contain "npm run dev"); stop a dev server
  only with `scripts/devstop.sh <port>` (slot a = 5173).
- Worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.