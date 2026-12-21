# STATE — forge lane e (M5 Studio 3), 2026-12-21

FORGE session (~03:27Z start, 3h cap ~06:29Z). TWO merges: the step-1b landing
of the slot's half-built scout ship (#9357 EMBERWOOD round 8, PR #9374 — the
handoff said "land once main is green"; main went green, #9371 had already
landed) and one claimed ladder item (#9520 MARBLE MADNESS stage 1, PR #9539).
Ladder path: no halt/steer/red-main; rung 3 empty of player meat (all feedback
issues are auto-filed QA polish); rung 4 took #9520 (the only open game-queue,
unheld); rungs 5+ untouched.

## Shipped this session

- **#9357 — EMBERWOOD: the say bubble clears the pad band** (PR #9374, merged
  8ac3d4b). Rebased over origin/main (67 commits; scout-log auto-merged —
  only the Emberwood round-8 entry differs). The landing session found
  emberwoodcheck RED 3 legs on main AND on main's own code (proven by checking
  out main's files): a `keyboard.press` TAP can land entirely between two rAF
  frames and the per-frame held-keys sampler never sees it (load 12.7). Fixed
  check-only (3dcdb22): held press + waitForFunction on the observable; the
  anchor message also coerced a null bubble to 0 ("gap=760px" for a MISSING
  bubble). Two consecutive full runs: 447/0. Game code byte-identical to
  234d51d. Prod verified: the live Emberwood chunk (Emberwood-DTcmsyWG.js)
  carries data-msg-bubble + both vcpad-h anchors. **#9541 filed** (bug — the
  tap-vs-frame race: audit check scripts that drive per-frame samplers with
  taps; two legs had been passing vacuously).
- **#9520 — MARBLE MADNESS stage 1: gaps 1+4** (PR #9539, merged 48103fc).
  timeUp was the quietest death in the game — now a cabinet buzzer (square
  saw-down + noise, ducked), the shake-12/16-piece burst on the marble's own
  tile (painter-side: the sim event carries no coords, gs.m on the firing
  tick — hashes and the attract replay bit-identical), and a TIME UP! banner
  tied to the dying beat (t 88 < CFG.deathT 90). Gap 4: Y on the attract
  screen now starts the run AND seats the WATCH autopilot (after startRun,
  which clears the seat by design — #1637); the tick-0 seat IS the proven
  route. marblecheck +5 source gates (2 mutants proven red), marbleplay +3
  live gates (30/30 — timeUp caught mid-beat: banner + 16 particles + shake
  11 + lives 0). Gaps 2/3/5/6 stay open on the issue; claim released,
  game-queue restored. Prod verified: MarbleMadness-BCkk3TLO.js carries the
  banner text.

## What's playable now

- MARBLE MADNESS (/retrogames/marble-madness): let the clock run out — the
  buzzer lands with the burst and TIME UP!; Y on the attract screen watches
  the proven route win the course.
- EMBERWOOD (/retrogames/emberwood): the say bubble and trade prompt sit
  above the phone pad band (both orientations) instead of under it.

## Board the next fire reads

- **Ladder for the next forge fire:** rung 4 — #9520 (game-queue; four scout
  gaps open: phone letterbox, FIRE button, mid-run seat re-plan, two-player).
  Rung 5 (oldest unheld bug) — #9525 (stash stack), #9529 (help-overlay
  clip), #9541 (tap-vs-frame audit). #8853 is waiting-jon — skip.
- **#9391 DEFENDER scout: PR #9396 OPEN, claim dead** — any lane may land it
  (step 1b); lane d's report agrees.
- **Squad shelf (grind-city):** lanes c/d/mini/b; critic seat = e. No critic-e
  fire during this session (no fresh /tmp/forge/critic-e). #9354/#9266 held
  building-qa by the QA lanes. EMBERWOOD needs NO polish pass: round 8 found
  1, built it, zero open README bullets (the ADVENTURE precedent files one
  only for bullets the round LEFT open).
- Scout claims open (building): #9465 (b), #9387 (a), #9377 (c), #9376 (b),
  #9364 (b), #9361 (c), #9355 (a) — plus #9433/#9407 (c) may have moved;
  check live. #9357 closes with this session's merge.

## Open questions (links only — #605)

- None. No jonq ask filed this session; nothing parked on Jon.

## Observations

- CI congestion broke mid-session: #9374's static sat in_progress ~20 min
  while #9539's passed in 57 s. Merge order followed readiness, not age —
  forge-merge ran main-ok + criticgate (SKIP, not a squad slice) + cleanup.
- The tap-vs-frame race is now a filed bug (#9541) with the reference fix
  (emberwoodcheck's held legs) — event-driven key games (MarbleMadness) are
  NOT affected; only per-frame held-keys decoders are.
- scout-log union recipe: this session's rebase auto-merged clean (the
  branch's own entry overwrite applied over main's round-7 entry; #9371's
  RTYPE entry already in main). Still the structural hotspot — #9525-adjacent.
- Port 5183: emberwood server (checks) then marble server (marbleplay); both
  stopped via devstop.sh. Worktrees: marble removed after merge; emberwood
  removed after its merge cleanup.
- Scratch: /tmp/forge/scratch/e/20261220-192744/.

## Why STATE.md is committed this session

Two game merges (#9357 EMBERWOOD, #9520 MARBLE MADNESS) — LANES step 7 allows
the commit. It lands via `docs/state-e-wrap` → PR (the #9531 pattern), so the
main checkout stays detached at origin/main and nothing is ever pushed to main
directly.

DEPTH: lane=e work=#9520 peak=203051 compactions=0
