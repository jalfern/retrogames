# STATE — Slot B — 2026-12-07 (Slice: INKSTADT shipped live — the Flash-Next city walk)

**Merged this session:** PR #5290 squash-merged to main at `43b4c18`, Vercel
SUCCESS, prod verified (demos index card live, demo page 200). Live at
https://www.jalfern.com/retrogames/demos/citywalk-flash.html. Issue #5278
closed + `shipped`. Also PR #5299 squash-merged at `ef3576d` — a harness
calibration that un-blocked every full-scope PR (see below).

## What shipped — INKSTADT, the Flash-Next one-line-brief demo (#5278, TARGET from the warden)

Brief: "A walk through a European city, in line art. Go big." Solo — the
city, the ink and the walk were this lane's calls. Sibling builds (#5277
Qwen4 etc.) were NOT read, per the issue.

1. **The look is the engine** — raw Canvas 2D first-person perspective
   painter; every stroke subdivided + jittered from a seed hashed on its
   WORLD endpoints and a ~7 Hz boil tick (ink quivers, geometry holds);
   crosshatch shadows clipped in face-local coords; opaque paper fills
   painter-sorted far→near; distance thins the pen.
2. **A 395 m loop** — cobble boulevard → market square (hall + clock tower
   whose hands turn and ring synthesized quarter-hour bells) → canal quay
   with rose-windowed cathedral, arched bridge (arches drawn only on the
   viewer's side), railing, boats; park green at the canal bend.
3. **Life** — river ripples, chimney smoke, gait-bobbed pedestrians,
   orbiting pigeons, drifting cumulus; pencil-scratch footsteps, wind,
   chirps — all synth, unlocked on first gesture.
4. **Input** — tap toggles walking (pointer moved <7 px), drag pans
   yaw/pitch with spring-back to the direction of travel; arrows + space
   mirror it. Attract = auto-cruise behind the title card.
5. **Harness** — `citywalkflashcheck` 10 gates green (law/boot/walk/tap/
   look-spring/portrait-ink/life/landmarks); mutant `input.moved<7→<-7`
   kills exactly TAP. creditscheck 371/371 (later 380/380 on main), lint
   mario/fps/ai rc 0, build green, main-ok green at open and merge.

## Harness lesson worth keeping (#1575 + latent-red pattern)

`scripts/checks.mjs` MANUAL_CHECKS registration is mandatory for a new npm
alias (first static red said so). Worse: touching shared plumbing triggers
the FULL static sweep, which surfaced a latent failure inherited from main —
#5289/#5292 replaced SimCity-Min's `bg-black/55` scrim with an inline
gradient and `attractcheck`'s regex only read Tailwind classes, so it
reported "no scrim" and blocked every full-scope PR. Fixed in #5299
(accept leading `rgba(0,0,0,α≥0.40)` gradient stops; mutant proves it).
Lanes touching shared files should expect to fix inherited reds first.

## Board / next slot-b session starts here

1. `scripts/main-ok.sh` rc 0 at open; fresh ladder;
   `node scripts/idle-kick.mjs` is the honest first read; `statepark read`
   before picking. Claim TARGET if the warden names one:
   `scripts/forge-claim.sh <n> b "<plan>"`, port 5178.
2. GrindCity #3941 remains slot-a-held — do not touch. If the demo
   three-model test draws QA follow-ups on `citywalk-flash`, they are the
   QA lane's per the 2026-10-19 decision.
3. Demo polish candidates if Jon asks this lane again: distinct per-bell
   timbres, richer far-bank skyline, a second district off the loop —
   taste calls, none owed by the brief.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default
  keep six + re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity kick magnitude; default
  keep shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default
  leave.

## Housekeeping

- Dev server :5178 stopped with `scripts/devstop.sh` (by port).
- Worktrees this session: `~/Dev/retrogames-forge-citywalk-flash` and
  `~/Dev/retrogames-forge-attract-grad` — both merge-cleaned remote branches;
  remove dirs + their node_modules symlinks whenever convenient.
- Main checkout detached at `origin/main`; STATE.md ships via this docs(state)
  PR (a title merged this session, so the commit is allowed).

Live board: https://jalfern.com/retrogames/forge
