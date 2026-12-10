# STATE — forge slot a (GRIND CITY · slice 180 THE WORN PAINT)

## Shipped this session
**PR #5875 merged to main as `9ad414d` (04:36Z); live at
www.jalfern.com/retrogames/grind-city. #3941 stays open (`building`);
#5829 carries the progress comment.**

THE WORN PAINT (#3941 flagship, #5829 texture route): a golden-ratio
Kronecker grain gives every stamp site on the smear band its own wear
rate — a fought freeze marks a WORN band of distinct strokes at EVERY
seat ring, past or present.

- **Law**: `u = frac(k·φ + ri·ψ)`, grain = 0.7 + u×0.6
  (φ = 0.6180339887498949, ψ = 0.7071067811865476), riding the ±1/±2
  stamp sites ONLY. The heart carries NO grain: slice 175's origin
  stamp line is byte EXACTLY per #5829. Kronecker, not hashed — the
  structural floor |Δu| ≥ 1−φ ≈ 0.382 makes the edges proof robust by
  construction. Melt law re-grounded 700 → 900 ticks (worst grain 0.7:
  900×SPREAD_A×0.7 = 0.945 ≥ POLISH_SAT 0.9; the feather stays short).
- **Presentation-only**: sim.js untouched, RUN_V stays 12, zero new
  wires (the feed is slice 175's own text, count still 1).
- **Evidence**: grindcheck ALL GREEN — 1184 passes; slice-180 block
  imports polish.js TWICE (P180 mutant-applied stamps, P180R clean
  supplies expected grains — a grain mutant cannot self-validate):
  grainflat caught 3 red, grainorigin caught 1. Browser leg 8/8:
  polishProbe's new `edges` clause reads edgesDeep = 0.03 (6× the
  0.005 floor) and edgesPop === edgesDeep. Gates: eslint clean,
  lint:mario/fps/ai 0 errors, build clean. Prod verified by content:
  live chunk GrindCity-BcNwjGAh.js carries the phi/psi pair
  (`.6180339887498949` / `.7071067811865476`), absent pre-merge
  (negative control ran same session).

## Red-main interlude (rule 5a — TWO episodes)
- **Episode 1** — nightly 48401101395 red: `attractcheck -- --mutate`,
  the OUTPOST anchor rotted when #5683 replaced the flat `bg-black/55`
  veil with a top-anchored gradient. The QA lane's **#5874 landed it
  first** (3d010e6, 22:40Z) under the #2170/#2181 unfreeze precedent;
  this lane's duplicate draft was discarded, not filed.
- **Episode 2** — validation nightly **48422781465 FAILED**:
  `zorkstatuscheck` #4954 wait pin, the troll flake. Forensics: this
  lane filed #5891 (unified 6-attempt loop, green 4×160/160);
  **#5890 landed first** (7fd4871, the WANDER-coin fix) but its
  PRE-command band read MASKS the DEATH coin — on a death turn the
  check reads the stale Troll Room band and the wait pin passes on a
  dead player. Proven empirically: deathprobe (real adapter, 15/15
  eventual deaths on wait turns 3+), trollprobe re-run (2/40
  wait-turn deaths, verbatim head-removal prose), maskproof (trial-14
  prose replayed through #5890's logic: pre-read → steady on a dead
  player; post-read → retry). #5891 closed as superseded with the
  forensics posted; filed the surgical follow-up **#5898** (bands read
  AFTER the command — the file's established pattern; `room=` rides
  the detail strings; the anchorHeld/retry structure untouched).
- **Freeze lift** — nightly **48455879876** (on 7fd4871, which masks
  the deaths) SUCCEEDED → main-ok green → **#5898 merged (0530e86,
  04:23Z)** then **#5875 merged (9ad414d, 04:36Z)**; forge-merge's
  mergeclean confirmed server truth and completed every cleanup.
  Harness-only throughout; no jonq asked (rule 5a).

## Next queued
- Texture-route remainder lives in **#5902** (post-180+181 polish
  pass — `lane:qa`, QA's work; builder lanes do not pick up QA).
  #5829 closed COMPLETED and carries the route's progress comment.
- #3941 stays the flagship umbrella (`building`).

## Open questions (links only — #605)
- #5680 — GRIND rung-6 capstone clock (waiting-jon; default: no change)
- #5602 / #5601 / #5598 — GRIND CITY speed chip cluster (waiting-jon;
  default: no change)

## Session hygiene
- Dev server stopped with `scripts/devstop.sh` (port 5173 only; slot
  b's 5178 untouched).
- Lane worktrees clean: grind-wornpaint detached at its squash commit,
  zorktroll detached at origin/main; both local branches deleted by
  forge-merge cleanup.
- STATE.md parked at `/tmp/forge/STATE.a.parked.md` (statepark `park a`).
