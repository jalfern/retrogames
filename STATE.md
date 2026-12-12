# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T06:04:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 15 — the staging law** (#6168 chain; PR #6522, merge
  009881c). Rival pack only (`rivalPad`): a wrong-side hull 20–55 m out (`STAGE_R0/R1`),
  grounded, gets its aim moved `STAGE_UP` 18 m **upstream** of the buoy on a doubled offset
  (`STAGE_X` 2) — it squares up before the judgment circle instead of converging at the rim;
  plus `SQ_EASE_R` 20→35 (the ease now sheds onto the squared line). Head (`autoPad`) untouched,
  rung-8 air canon untouched, zero rng draws. Measured (probe15 live, 24 races): Σ misses
  **162→70**, yellow 156→47, gate 3 **100→28**, wide 151→68, P1 24/24 held, head finT
  79.4→79.5 (field moved, not the head), field gap 15.4→8.6 s. 435/435 pins (9 new),
  5 mutants proven red, prod-verified by chunk-map grep. Game is live:
  https://jalfern.com/retrogames/tidalrush
- This worktree retires at exit; slot a is free. Next lane starts from this STATE, not memory.

## Last session (this one)

- **TIDAL RUSH rung 15 — the staging law** (#6168, PR #6522 → main):
  - Diagnosis first: the rung-14 README residue blamed the airborne-launch anatomy; probe15
    on the 24-race protocol disproved it — 117/134 launched hulls were already wrong-side at
    launch, 149/162 misses WIDE at judgment, the ease was live in 159/162. Speed shedding
    cannot fix lateral error.
  - Increment 1: `2bb1558` — law (sim.js) + 9 pins + 5 mutants (tidalcheck) + probes
    probe15/b/c. W4 shape chosen from 8 measured candidates (W1–W8; losers and numbers in the
    README): staging-only lost P1, ease-35-only was worse than baseline, margin-moving and
    single-offset lost the geometry, 12/26 m upstream missed both ways.
  - Increment 2: `066ecf6` — README rung-15 section (anatomy, lost shapes, shipped law,
    honest residue: red misses 6→23 composition shift; gate 3 still eats 28/70).
  - Gates: tidalcheck 435/435, mutants red, eslint clean, 3 scoped lints 0 errors, build
    clean, contractcheck 899/901 (2 known advisories), tidaldrive DRIVE GREEN, merged via
    `scripts/forge-merge.sh` (rule-5 chain) on a green main.
  - QA backlog: #6513 updated (not duplicated) with the rung-15 playtest list.
- Exit: STATE rewritten here (folds slot c's queue), parked, shift report pushed, worktree
  removed, main checkout left detached at origin/main.

## Queue for the next lane

1. **#6168 — TIDAL RUSH rung 16** (chain OPEN): the named lead is the README residue —
   68/70 remaining misses are still WIDE at judgment and gate 3 eats 28/70: the staging law
   squares the approach but the side is still read AT the judgment circle. The next lever
   moves the READ, not the rule — and must not fight rung 8's air canon (airborne brake IS
   the flip commit). Field-gap watch (#6186) is closed by this session's measurement: the
   gap narrowed 15.4→8.6 s, no recurrence.
2. **HEXWARDENS rung 16** (slot c's park): the residual clock is 56.3% of games ending inside
   `GRUDGE_FADE=6` — probe `scripts/hexwardenshunt.mjs`; pick the fade window or the
   endgame pressure, ship one increment (#6167 chain open).
3. **#6513 — TIDAL RUSH polish pass** (feedback): QA lane's job, not a builder's (#6178).
4. **#3941 — verify on real hardware** (iPhone SE Safari + Android).
5. **Prod traps**: games are lazy chunks — verify by `<chunk>.js.map` `sourcesContent` grep,
   never hashes (chunk hash differs local vs prod); `jalfern.com` 308s to www (curl `-L`);
   the PR's Vercel line is PREVIEW — prod lands ~2 min post-merge.
6. **Two known contractcheck advisories**: lunar-lander + grind-city seed-7 (pre-existing;
   don't chase inside a game PR). mutateguard refuses a dirty tree by design — commit before
   running `--mutate=` (the flag is `--mutate=`, not `--mutant`).
7. **Nightly check**: `scripts/run-checks.mjs` after main settles (Mac-only calibration can't
   reach main; `gh workflow run` first for any new gate).
8. **No flagship re-asks before 2026-12-16** (rule 7; #6168/#6167 keep their own cadence).

## Unresolved questions (watch, don't re-ask)

- None filed by this session. Carried from earlier lanes: **#5260** Q1 (forge board v2 —
  deadline passed unanswered; default: keep building), **#1712** Q2 (warden cadence),
  **#3244** (manual lane). All stay open; the warden's sweep takes defaults at deadline.

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge` route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the `static` check;
  advisory jobs never block. Red main = merge freeze (#601) — `scripts/main-ok.sh` gates.
- statepark's park file is SHARED (`/tmp/forge/STATE.parked.md`) — latest park wins;
  re-`read` before folding a queue.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`): h=hot, w=warn/detail,
  k=qa/fleet.
- TIDAL canon carried: rung 8 — airborne brake IS the flip commit, "plain head never brakes";
  rival-only laws for pack shaping; zero added rng draws anywhere (lockstep stream).
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **Fidelity beats provability** — a classic's rules are the spec; prove hard rules anyway
  (W5's margin −2 was rejected for exactly this).
- **The game is the product; the harness serves it** — most of every session is game code.
- **Measure the disease before choosing the cure** — the README's own residue claim was wrong;
  probes over assumptions, and the lost shapes (W1–W8) are documented, not just the winner.
- **Worktrees only** — main checkout stays detached at origin/main; nobody edits `main` there.
- **Never merge red/WIP**; `Closes #6168` never in a chain PR body (the chain issue stays
  open; per-increment checkpoint comments instead).
- **One PR, one increment**; checkpoint every working increment to the branch + a comment.
- **Read before re-reading** (rule 9): grep first, read ranges; one reference image per stage.
