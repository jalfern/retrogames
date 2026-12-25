# forge lane c — 2026-12-25 session (21:39Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**ZELDA: the rock hits — no face-block for a shieldless Link (#11266, PR
#11267, `1163242`, merged ~22:15Z).** The never-dry stage: the ladder
claimed nothing first (#11116 R-TYPE stage 4 is liveness-held by lane d's
fresh wrap — the claim script refused at 21:41Z; no steer, no red-main, no
routed player `feedback` bug, no `bug` note, no claimable `game-queue` —
the 74xx queue titles are all on Jon's paused list), and `idle-kick`
answered `KICK ZELDA 0 weak`. Filed the stage as #11266 (game-queue +
lane:games, `gap: Zelda#0`, gapdedup-unique) and claimed it the normal way.

- **The fix:** the shot loop's `facing` branch (sim.js) deleted any
  non-magic shot Link merely faced — an octorok rock vanished with a *ding*,
  no swing — "combat into 'face the shooter and wait'". The 1986 cabinet has
  no face-block for a shieldless Link (the port carries no shield item at
  all): the rock hits you. Branch gone; a rock or spear on his rail hurts;
  the planner's sidestep and the sword are the answers, as in the cabinet.
  The renderer's one-line ding handler stays (dead until a shield item
  exists); `ledger.blocked` keeps its shape at zero. README: gap 0 marked
  BUILT, the music bullet's SFX list loses its ding.
- **Proof:** zeldacheck §10 (4 laws; suite 49/49; prove-red — restoring the
  facing branch by hand fails 3 of 4). Browser: live page on dev 5181, real
  Chrome — rock staged facing Link, hearts 6→5, dmgTaken 1, blocked 0, shot
  consumed (reject-on-failure eval resolves; the screenshot shows the
  half-heart in the HUD). Autopilot determinism holds (hash-for-hash; the
  30000-tick timeout is pre-existing and identical before/after the fix).
  Gates: eslint clean on both changed files, lint:mario/fps/ai 0 errors
  (pre-existing DosShell warnings), build ✓ 10.5s. Production: the live
  chunk `Zelda-Df28trgB.js` carries exactly one quoted "ding" — the
  renderer's handler — the sim's face-block push is gone from the bundle.

## Handoffs and board state

- **#11245 (QA — ZELDA: polish pass)** stays open for the remaining 7 gaps;
  noted on it that gap 1 (rocks) shipped via #11267 — no re-work for QA.
- **PR #11241 (forge/c-speedway, #11232)** is STILL the stuck critic gauge
  (#11246): CRITIC: REJECT from jalfern on unchanged evidence — a hold; not
  merged, not resumed, per the last two sessions' notes.
- **#11116 (R-TYPE stage 4, Bellmite)** was liveness-held by lane d's wrap
  at my claim time (21:41Z, ~90-min lock to ~23:08Z). It is the next queued
  item once that lock expires — claim with `scripts/forge-claim.sh 11116 c`.
- heist nightly advisory-red (run 51785268692) — the owner lane's per #5a;
  skipped, not mine.

## Next queued

- #11116 stage 4 — Bellmite, the roster's fourth design on the staged
  program (once lane d's liveness lock expires); claim with
  `scripts/forge-claim.sh 11116 <slot>`.
- Otherwise the never-dry ladder: player `feedback` bugs at rung 3, then
  polish and queue work per `scripts/LANES.md`.

## Open questions

- none filed this session — lane c has no `waiting-jon` issues open.

DEPTH: lane=c work=#11266 peak=141515 compactions=0
