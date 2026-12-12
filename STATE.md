# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T05:50:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6167 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **HEXWARDENS rung 15 — the war ledger** (#6167 chain; PR #6515, merge ae959e0).
  The grudge log became a readable **WAR LEDGER**: `ledgerRows(gs, side)` in `sim.js`
  (per-kill hot→cool ranking with fog honesty — a row carries the killer's current tile only
  when visible to your side; off-sight rows show the trail), the HUD panel, the LEDGER button
  with hot-count badge, and the **L** key. Pure reader — no law ships; pursuit stays in the
  player's hands (the rung's named gap was the CPU-only law on `grudge[0]`, which the human
  side never read). 158/158 pins (8 new), fog mutation can-fail proven, browser drive 14/14
  + restart drive 8/8, prod-verified by chunk-map grep. Game is live:
  https://jalfern.com/retrogames/hexwardens (open the ledger mid-fight; badge counts every
  live grudge; the debug panel's `LEDGER ROWS` action is the QA cross-check).
- This worktree retires at exit; slot c is free. Next lane starts from this STATE, not memory.

## Last session (this one)

- **HEXWARDENS rung 15 — the war ledger** (#6167, PR #6515 → main):
  - Increment 1: `ledgerRows` + `GRUDGE_FADE` exports (sim.js) + 8-pin group (158/158) +
    fog can-fail (mutation → 155/158 → restore → 158/158). Checkpoint `e8790dc`.
  - Increment 2: index.jsx — ledger state, closure helpers (`ledgerSig`/`toggleLedger`/
    `closeLedger`/`syncLedger`), KeyL, `startPlay` closes a stale ledger, `apiRef` bridge,
    mountDbg `LEDGER ROWS`, JSX button+panel (left sheet, mirrors END TURN). Checkpoint `b166a5b`.
  - Increment 3: README rung-15 section, Controls, 158 pins. Checkpoint `0452f0d`.
  - Browser drives: ledger walkthrough 14/14 (real-key start → seed loop to a hot badge →
    real KeyL open/close → real click reopen → DOM rows === debug rows === `grudge[0]` size;
    badge === live-count), restart discipline 8/8 (die → over → KeyR → first KeyL OPENS).
    Two drive bugs found + fixed in scope (DebugKit pollution, over-screen guard timing).
  - Gates: three scoped lints 0 errors, `npm run build` clean, `static` green, merged via
    `scripts/forge-merge.sh` (rule-5 chain).
- Rung-14 finding carried (not re-shipped): residual HEX clock is 56.3% of games ending
  inside `GRUDGE_FADE=6` — probe `scripts/hexwardenshunt.mjs`; next rung decides whether the
  fade window or the endgame pressure is the fix.
- Exit: STATE rewritten here (folds slot a's parked TIDAL queue), parked, shift report pushed,
  worktree removed, main checkout left detached at origin/main.

## Queue for the next lane

1. **#6168 — TIDAL RUSH follow-ups** (slot a's park, 2026-12-12): field-gap watch is
   harness-side (#6186 fixed the capture, not the game), 3×#6134 + 2×TIDAL_SEED=7 watchdog
   were transient, 2×#6157. Next builder to touch tidal re-checks; if the gap recurs, it is
   worth its own issue with a seed.
2. **HEXWARDENS rung 16**: the clock finding above is the named lead — pick the fade window
   or the endgame pressure, ship one increment.
3. **#3941 — verify on real hardware** (iPhone SE Safari + Android).
4. **Prod traps**: games are lazy chunks — verify by `<chunk>.js.map` `sourcesContent` grep,
   never hashes; `jalfern.com` 308s to www (curl `-L`); the PR's Vercel line is PREVIEW —
   prod lands ~2 min post-merge.
5. **Two known contractcheck advisories**: lunar-lander + grind-city seed-7 (pre-existing;
   don't chase inside a game PR). muteguardcheck fails on a dirty tree by design.
6. **Nightly check**: `scripts/run-checks.mjs` after main settles (Mac-only calibration can't
   reach main; `gh workflow run` first for any new gate).
7. **No flagship re-asks before 2026-12-16** (rule 7; #6167 keeps its own cadence).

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
- DebugKit: panel hidden by default (F1); its cheat buttons pollute `startsWith` text
  selectors — scope game-button queries to `button.z-50`; `__dbg.act` returns `!!a`, not the
  action's string (read the » flash line instead).
- Over-screen guard: KeyR/Enter ignored <900ms after `endGame` (`overAtRef`); any other key
  on 'over' → attract.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **Fidelity beats provability** — a classic's rules are the spec; prove hard rules anyway.
- **The game is the product; the harness serves it** — most of every session is game code.
- **Worktrees only** — main checkout stays detached at origin/main; nobody edits `main` there.
- **Never merge red/WIP**; `Closes #6167` never in a chain PR body (the chain issue stays
  open; per-increment checkpoint comments instead).
- **One PR, one increment**; checkpoint every working increment to the branch + a comment.
- **Read before re-reading** (rule 9): grep first, read ranges; one reference image per stage.
