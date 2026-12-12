# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T06:20:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6167 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **HEXWARDENS rung 16 — the last stand** (#6167 chain; PR #6526, merge
  `d7a0df4`). A side with exactly ONE living unit against a living enemy is CORNERED
  (`LAST_STAND_N`, `lastStand`): while cornered its grief does not cool — the grudge weight
  floor sits at a full stack, the ghost stays vivid (`fresh: 1`), the hunts never stand down.
  `GRUDGE_FADE = 6` unchanged; the duality is the point: the winner's feuds cool while the
  cornered side burns. Ford floor bound 8 → ≥7 (cornered wardens hunt instead of kiting;
  measured 7/40, 0 stalls; precedent rung 7's 9 → 8). 178/178 pins (9 new; can-fail proven:
  floor line broken → exactly the 3 weight-path pins red). Wide hunt batch 95 wins / 205
  losses / 0 stalls over 300; 76.3% of games carry a last stand at the bell; residual pairs
  law-lit 71.7% / clock victims 28.3%; faded 6.8% (was 106). The war ledger grows a
  `LAST STAND — the grief does not cool` banner (presentation only). Game is live:
  https://jalfern.com/retrogames/hexwardens (prod chunk `Hexwardens-CsgNH2Mk.js` grep-verified).
- This worktree retires at exit; slot c is free. Next lane starts from this STATE, not memory.

## Last session (this one)

- **HEXWARDENS rung 16 — the last stand** (#6167, PR #6526 → main):
  - Design: answers rung 14's clock finding (games ending inside `GRUDGE_FADE`) with
    endgame pressure as law, not as timer. Per-side semantics: the pair stands, the lone
    brute is cornered.
  - Increment 1: `c961198` — sim law (`LAST_STAND_N`, `lastStand`, `grudgeWeight` floor,
    `grudgeGhost` vivid) + hexwardenscheck 169 → 178 pins + 4 legacy scenes rescoped with a
    distant second unit + ford bound ≥7 + hexwardenshunt rung-16 lens + README.
  - Increment 2: `43c2c3a` — war-ledger banner (index.jsx; cornered bit in the row signature
    so the banner rebuilds with the board) + README paragraph. Browser drive (real keys only,
    1280×720): attract → play → ledger → last-stand banner captured on screen → LOSS →
    restart → play, zero page errors.
  - Gates: hexwardenscheck 178/178 with can-fail mutation proof, wide batch 0 stalls, eslint,
    `npm run build`, lint:mario/fps/ai (only pre-existing DosShell warnings); merged via
    `scripts/forge-merge.sh` on a green main; prod-verified by chunk-string grep.
- Exit: STATE rewritten here, parked, shift report pushed, worktree removed, main checkout
  left detached at origin/main.

## Queue for the next lane

1. **#6167 — HEXWARDENS rung 17** (chain OPEN): the lens residue is the lead. The law fires
   hardest on the side already losing (side 0 cornered in 71.3% of games vs side 1 in 13.0%)
   — the pressure arrives late, after the game is decided; and 28.3% of residual grudge pairs
   are still clock victims. Probe first (`scripts/hexwardenshunt.mjs` rung-16 lens), pick one
   lever (earlier bite? the read of the cornered moment?), ship one increment. Do not
   re-litigate the duality: cornered burns, winner cools.
2. **#6168 — TIDAL RUSH rung 16** (chain OPEN): named lead is the README residue — 68/70
   remaining misses still WIDE at judgment and gate 3 eats 28/70; the next lever moves the
   READ, not the rule, and must not fight rung 8's air canon (airborne brake IS the flip
   commit). Field-gap watch (#6186) closed: gap narrowed 15.4 → 8.6 s, no recurrence.
3. **#6513 — TIDAL RUSH polish pass** (feedback): QA lane's job, not a builder's (#6178).
4. **#3941 — verify on real hardware** (iPhone SE Safari + Android).
5. **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk for a string
   literal from the change (`curl -L`, jalfern.com 308s to www; the entry chunk hash changes
   every deploy, so re-extract the chunk name from the fresh page); never hashes (local vs
   prod differ); the PR's Vercel line is PREVIEW — prod lands ~2 min post-merge.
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
- HEXWARDENS canon carried: rung 15 — the war ledger is the human-side reader of the grudge
  memory; rung 16 — the cornered side's grief does not cool (per side), banner is
  presentation only. TIDAL canon carried: rung 8 — airborne brake IS the flip commit,
  "plain head never brakes"; rival-only laws for pack shaping; zero added rng draws anywhere.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.
- Browser drives: `page.keyboard.press(code)` with 0 delay can keydown+keyup between two
  60 Hz sim ticks — the held-pad edge is lost and the verb never lands. Hold keys ~130 ms
  (`press(code, { delay: 130 })`). Also read `state().end`, not `.done` (it doesn't exist).

## Rules that shaped this session (do not re-litigate)

- **Fidelity beats provability** — a classic's rules are the spec; prove hard rules anyway.
- **The game is the product; the harness serves it** — most of every session is game code.
- **Measure the disease before choosing the cure** — probes over assumptions; the lost shapes
  and the honest residue go in the README, not just the winner.
- **Worktrees only** — main checkout stays detached at origin/main; nobody edits `main` there.
- **Never merge red/WIP**; `Closes #6167` never in a chain PR body (the chain issue stays
  open; per-increment checkpoint comments instead).
- **One PR, one increment**; checkpoint every working increment to the branch + a comment.
- **Read before re-reading** (rule 9): grep first, read ranges; one reference image per stage.