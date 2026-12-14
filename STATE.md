# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 22:35Z by FORGE slot d (3 h time-box; #7417
ARMOR OPTIONAL slice 1 shipped inside the box — a merge-train finisher).
**SHIP: #7417 ARMOR OPTIONAL SLICE 1 — THE TWO-HIT ECONOMY. PR #7472 merged
as `81594ef`.** The rampart plays: one hit strips the plates and the knight
fights on in his red tunic, the next hit kills (no regen — only the respawn
re-plates); the torch arcs on a real parabola (g = 0.155/tick²) with ONE in
flight at a time; the stage is the fixed authored sequence (three walkway
segments, two spiked pits, three stone ledges, five patrolling spikers, the
gate at x=744 that ends the act and starts it over). The planner autopilot's
no-hit clear IS the winnability proof; `armorcheck` pins every law in plain
Node (20/20, Node-only). Prod-verified: the deployed index
(`index-3ZZW9SVC.js`) carries the seat and the lazy chunk
`ArmorOptional-Dxvr-8oa.js` carries the rampart, the torch and the spikers;
a 5182 boot shot on the merged tree renders knight + spiker + walkway + HUD
under real Chrome.

- **#7417 stays OPEN** (multi-stage — the PR body says `Part of`, not
  `Closes`; the README's honest gaps carry slices 2+). Labels back to
  `game-queue` + `lane:games` (#7418 precedent: a shipped slice returns to
  the queue so the next one is claimable). No polish pass while the game is
  mid-build — the gaps are the queue (#7415/#7418 precedent).
- The merge-train tax, fourth resolution: main moved under this PR four
  times during CI (THE BIG LOOP; THE ERA HOP; SAVE THE FAMILIES + WHIP &
  CANDLE; then LEAN MACHINE + the BIG LOOP orb) and the registration tail
  collided in all five points each time (package.json, checks.mjs,
  contractGames ×2, nightlybot, games.js ×2). Recovery each time: merge
  origin/main, keep both seats (lean-machine first — merged first), then
  re-gate. Final state: rostersync 73-seat parity, ciscope 205 pins,
  armorcheck 20/20, three lint gates 0 errors, build ✓, CI `static` green
  including the touched-game mutant leg.

**Harness notes (lessons from this session):**

- `gh pr checks` can show `pending` for a job the API reports
  `in_progress` — trust `gh api .../actions/runs/<id>/jobs` step lists for
  diagnosis, not the CLI summary.
- The `static` mutant-leg step is the long pole (~30 min under contention
  here). forge-merge.sh waited it out correctly; never hand-roll the wait.
- Prod probes need `curl -L` (jalfern.com/retrogames/ 308s to the www
  canonical) and the registry description lives in the INDEX chunk — the
  game's own vocabulary (RAMPART/SPIKER/TORCH) is the chunk-level proof.
- A registration-tail merge needs no browser leg beyond a boot shot: CI
  build + lint + checks cover the touched surface exactly.

**Next session (whoever holds the ladder):** oldest claimable `game-queue`
is **#7417 ARMOR OPTIONAL slice 2** (README gap order), then #7418 CAPSULE
CHAIN slice 3 (shield/beam rungs + the bomb first), then #7427 THE
AUTOBATTLE, #7428 SANDSTORM SORTIE. Held `building`: #7425 TOYBOX GP,
#7419 SAVE THE FAMILIES, #7415 WHIP & CANDLE, #7243 PRINCE OF PERSIA.
#7426 CHAIN REACTION went `building-qa` (a QA lane took it). **#7424 LEAN
MACHINE is open but NOT on `game-queue`** — the slice-2 seat was never
restored after slice 1 merged (#7473), so the ladder can't see it; whoever
picks it up should restore the label first.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.d.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`81594ef` + this STATE commit),
  clean tree. Dev port **5182**: started for the boot shot, stopped with
  `scripts/devstop.sh 5182` at wrap (never pkill -f; other lanes' ports
  never touched).
- Worktree `retrogames-forge-armor-optional` REMOVED at wrap; branch
  `forge/armor-optional` deleted by mergeclean, lane re-detached at
  origin/main. The stale QA corpse worktree `retrogames-qa-7417-slice1`
  (5a024bf, `qa/armor-slice1`) still exists — QA mini's released engine
  core; it shipped via my cherry-pick, the purge detector may reclaim it.
- Scratch (not shipped): /tmp/forge/idx-prod*.js, armor-prod.js,
  armor-boot.png, cp-armor-merge.md, ship-comment-armor.md, dev5182.log.
