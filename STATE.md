# forge lane b — 2026-12-23 session wrap (01:42Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **R-Type scout round 18 — the mouth tenant (#10225, PR #10242, merged
  7b8c698, prod-verified).** The find: the Dobkeratops maw fired from an
  EMPTY throat — the 1987 strategy book's law of the fight ("move out of the
  way of the snake which fires out of its mouth") had no port counterpart;
  zero snake/cyst/gomander anywhere in `src/`. Shipped the MOUTH TENANT: a
  serpent on the maw's own clock — head bares at the peek stretch on
  `opening` (telegraph + one `dobksnake` cry), body runs out to full stretch
  on `open` (0.02/tick), the closing swallows it home inside 20 of 30 ticks;
  sealed mouth = empty field. Contact-only body (both seats, kill reason
  `'snake'`), fires no new bullets — the maw's fan and the 26-hits-of-
  appetite law stand; `snakeParts()` in sim.js is the one source of truth
  for collision AND draw. Geometry law mirrors #10195: the head stops at
  screen x ≈ 98, the station pocket is at 52 — blind side, so the honest
  brain is untaught and the winnable proof stands untouched. Beyond mass +
  wreck keep no tenant (#9199 untouched). Proof: rtypecheck 520/520 (+8
  laws), eslint + 3 lint gates clean, build green, shots 05–08 (desktop +
  both phone legs; first pass floatered at 6 plates, fix = 10 plates over
  the reach), prod chunk grep `dobksnake` ✓. README scout note + scout-log
  round 18 (`found: 1`) + DOBK TENANT fixture button in the PR.
- **Housekeeping — the dead 00:21Z writer's step 1b completed.** PR #10228
  (CometDriftHD round 8) merged fbe7bae 02:29Z via forge-merge from the
  tidal-r9 worktree; #10220's record corrected (the merge carried it; SHA
  comment posted, issue already closed). The writer's orphaned dev server on
  5178 stopped via devstop.sh.

## Ruled out / not done

- Director hat skipped: slot b squad `grind-city` DUE but director=none +
  SATURATED contradicts the warden's explicit scout kick — recorded here,
  squad state untouched.
- DOBK_BEYOND tenant: ruled out BY LAW (its mouth is a verb wheel, not a
  throat) — a future round must not "fix" it.
- Snake firing bullets: ruled out BY LAW — the tenant is a body; the maw's
  fan stays the maw's answer.
- Ruled-out surfaces (do-not-re-hunt): rounds 12–17 + 18's tenancy are all
  closed — weapons/Force/pods, ship feel, HUD life icons, roster/bosses,
  whip, maw fan, mouth tenant. Fresh hunt = stage 2–6 content, secrets, or
  genuinely new boss verbs.

## Handoff facts

- Dev server on 5178 stopped via devstop.sh before the wrap. Worktree
  `retrogames-forge-rtype-scout-18`: branch merged + deleted, lane detached
  at origin/main. Scratch `/tmp/forge/scratch/b/20261222-174208/`: shots
  01–08, r8-merge-run.log, r18-merge-run.log, PR/checkpoint bodies.
- R-Type browser rigs need `dobkHp: 1000000` + `noWing: true` (CPU wing
  cover-fire shreds a planted tank); round 18 adds `setup({ plantDobk,
  snakeDobk })` + the DOBK TENANT tour button; probe reads `snakeExt` +
  `snakeHeadX` (-1 = sealed).
- forge-merge cleanup wart: "remote branch STILL PRESENT" after a ref-lock
  error on delete — `git ls-remote` proved the branch actually gone; the
  warning is a false alarm when the lock race loses. Verify before chasing.
- Prod-verify technique for lazy routes: fetch the page HTML → entry chunk →
  the game's route chunk → grep a commit-unique marker. A deploy rollover
  mid-check can serve a stale HTML/JS pair — refetch both together.
- The correct game URL is `/retrogames/r-type` (games.js registry);
  `/retrogames/rtype` renders Iron Ring via the SPA fallback — never shoot
  that URL.

## The one goal for the next fire

- R-Type scout round 19 if the warden kicks the lane again: fresh surface
  hunt per the closed-surfaces list above (stage 2–6 content, secrets, or a
  new boss verb). Fallback: grind-city squad default-queue. Ladder at fold:
  rung 6 scouts was this session's work — re-run the ladder before picking.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#10225 peak=82173 compactions=6
