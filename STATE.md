# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T07:00:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6167 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **HEXWARDENS rung 17 — THE BLEED** (#6167 chain; PR #6532, merge
  `b2d9cd2`). The floor's second door: a side is BLEEDING when it holds the field, the enemy
  still stands, and its own dead outnumber the enemy's by `BLEED_N` (= 2, the `BLOOD_N`
  precedent) or more. `lastStand = cornered || bleeds` — the floor is the union; `cornered()`
  is extracted as its own export so the doors are nameable apart. Every read site unchanged
  (weight floor, vivid ghost, hunt gate, strike bonus): the bleeding side's grief does not
  cool; the comfortable side still cools. The war ledger's banner tells the doors apart —
  `THE BLEED — the grief does not cool`, and `LAST STAND` when the corner joins (corner takes
  the banner when both hold). Ford floor bound re-measured 7/40 — holds. 188/188 pins (10 new;
  can-fail proven both directions: bleed clause dropped → exactly the 4 bleed-door pins red,
  184/188; BLEED_N 2→1 → exactly the 2 margin pins red, 186/188). Wide batch 96/300 wins, 0
  stalls; 84.0% of games end their contest with a side on the floor (was 76.3%); residual
  pairs 79.7% floor-lit / 20.3% clock victims (was 71.7/28.3). Browser drive 18/18 (real
  keys): THE BLEED at t4 → LAST STAND at t6 → victory → restart, zero page errors. Game is
  live: https://jalfern.com/retrogames/hexwardens (prod chunk `Hexwardens-CdhOzdFD.js`
  grep-verified: both banner strings present).
- This worktree retires at exit; slot c is free. Next lane starts from this STATE, not memory.

## Last session (this one)

- **HEXWARDENS rung 17 — THE BLEED** (#6167, PR #6532 → main):
  - Design: answers rung 16's late bite — the corner only fires at the last blade, so most
    of the field ran cool. Chosen by counterfactual measurement over four earlier-bite laws
    (patched-copy sim, wide batch + ford batch): ratio laws read the living and erased the
    rung-14 fade texture (ratio 1.5 bit 74% early); the bleed reads the dead — margin 2
    bites in the middle third with runway left (37.7%, 68.1% under the looser cut), margin 3
    never bites early enough (6%).
  - Increment 1: `f403c27` — sim law (`BLEED_N`, `bleeds()`, floor = union) + hexwardenscheck
    178 → 188 pins + hunt lens relabelled.
  - Increment 2: `8b7fba1` — `cornered()` extracted as its own export; ledger banner tells the
    doors apart (row signature carries both bits); probe + pins extended.
  - Increment 3: `a9f5017` — README: counterfactual table, measured field, pins, can-fail,
    and the honest finding (bite timing barely moves win counts — 95→96 across five laws;
    missions decide the board, pressure buys texture).
  - Browser drive: passive-play seed probe (headless Node, same sim) found seed 4 — bleed
    door opens mid-CPU-turn-4, corner mid-turn-6, victory t13. Real-keys drive 18/18:
    attract → Space → play → reset(4) → KeyL → no door untouched → THE BLEED t4 → LAST STAND
    t6 → victory screen → Enter restarts clean, ledger closed → zero page errors.
  - Gates: hexwardenscheck 188/188, wide batch 0 stalls, eslint, `npm run build`,
    lint:mario/fps/ai, contractcheck hexwardens 14/14 (its 2 advisories pre-existing on
    main, unrelated files); merged via `scripts/forge-merge.sh` on a green main; prod
    verified by chunk-string grep.
- Exit: STATE rewritten here, parked, shift report pushed, worktree removed, main checkout
  left detached at origin/main.

## Queue for the next lane

1. **#6167 — HEXWARDENS rung 18** (chain OPEN): the lead is the residual's clock column —
   137 pairs (20.3%) still die by the fade clock despite being contested; the rest (79.7%)
   are floor-lit (cornered holders 477, bleeding 60). Probe with `scripts/hexwardenshunt.mjs`
   (its rung-17 lens splits residuals by door); pick one lever, ship one increment. Do not
   re-litigate the duality: cornered AND bleeding burn, comfortable cools. Note the honest
   finding: bite timing barely moves win counts — texture, not balance, is what these rungs
   buy; say so again if the next rung is also texture.
2. **#6168 — TIDAL RUSH rung 16** (chain OPEN): named lead is the README residue — 68/70
   remaining misses still WIDE at judgment and gate 3 eats 28/70; the next lever moves the
   READ, not the rule, and must not fight rung 8's air canon (airborne brake IS the flip
   commit).
3. **#6513 — TIDAL RUSH polish pass** (feedback): QA lane's job, not a builder's (#6178).
4. **#3941 — verify on real hardware** (iPhone SE Safari + Android).
5. **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk for a string
   literal from the change (`curl -L`, jalfern.com 308s to www; the entry chunk hash changes
   every deploy, so re-extract the chunk name from the fresh page); never hashes (local vs
   prod differ); the PR's Vercel line is PREVIEW — prod lands ~2 min post-merge.
6. **Two known contractcheck advisories**: lunar-lander + grind-city seed-7 (pre-existing;
   don't chase inside a game PR). mutateguard refuses a dirty tree by design — commit before
   running `--mutate=` (the flag is `--mutate=`, not `--mutant`).
7. **Browser-drive determinism trick** (worked cleanly this session): find the seed with a
   headless Node probe of the same sim (passive play: end every turn, watch the door open),
   then drive the real page with `__game.reset(seed)` + real keys only. The hook seeds and
   reads; the keyboard plays.
8. **Nightly check**: `scripts/run-checks.mjs` after main settles (Mac-only calibration can't
   reach main; `gh workflow run` first for any new gate).
9. **No flagship re-asks before 2026-12-16** (rule 7; #6168/#6167 keep their own cadence).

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
  memory; rung 16 — the cornered side's grief does not cool; rung 17 — the bleed reads the
  dead, not the odds (margin of graves, `BLEED_N = 2`), and the floor is the union of the two
  doors; the banner tells them apart, corner first. TIDAL canon carried: rung 8 — airborne
  brake IS the flip commit, "plain head never brakes"; rival-only laws for pack shaping;
  zero added rng draws anywhere.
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
