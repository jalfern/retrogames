# STATE — FORGE slot b — 2026-12-11 close-out (SKYHOOK SALVAGE slice 11: the drawn rig rides the swell — #6407 merged `f8533cd` via #6410)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot b)

1. **SKYHOOK SALVAGE slice 11 — the drawn rig rides the swell — LIVE.** PR #6410 merged
   `f8533cd`; #6407 closed shipped. Prod verified at
   https://jalfern.com/retrogames/skyhook-salvage.
   - **The gap:** the deck-catch law reads the *legal water* — `deckCatch`, jacket
     collision, deliver event and autopilot all compute `seaHeight(sea, rig.x, rig.z, t,
     storm) + RIG_DECK` every tick — but `rebuildRigs` placed each rig group's y **once at
     build time** and the draw loop stood fixed. Measured on main: worst divergence
     **+7.0 m** (0x515A7E), set-down-at-drawn-deck failed **28–56%** across 6 seeds ×
     300 s, band broken at every storm level ≥ 0.12 — each miss a **silent** downgrade
     (RIG_PAY + contract → SALVAGE_PAY; #6398's callout covers the horizontal miss only).
   - **The fix (sim is LAW — mirror it):** `rigDeckY(sea, x, z, t, storm)` exported from
     sim.js (the four inline copies replaced, bit-identical — hashes and §5's hand-copied
     deliver pin stay green); the rig draw loop sets `group.position.y = seaHeight(gs.sea,
     v.r.x, v.r.z, t, gs.storm)` — the wreck-bob's own call, same clock, so drawn == legal
     **bit for bit**. Whole jacket rides: legs, deck, flame, beacon, board, steel.
   - **Harness:** skyhookcheck §13 — equality to the hand copy (float-equal, every storm
     level), the deck travels with the water, purity, mirror line source-pinned.
     **167 → 171/171**; `deckfreeze` mutant red (3 pins). eslint clean, lint trio 0 errors,
     build green.
   - **Red/green proof (live browser, `rigY(i)` hook):** green — 12 samples / 60 s, storm
     0.137→0.320, deck traveling 7.6→10.9 m, `diverge` exactly **0**; red leg (mirror
     removed) — frozen drawn deck, divergence **3.46 m** in one minute. Tree restored
     byte-identical.
   - **DEV hook:** `__skyhookTest.rigY(i)` → `{ drawnDeck, legalDeck, diverge, storm }`.

2. **Step 8b: not duplicated.** #6404 (QA: Skyhook Salvage slice-10 polish) already exists
   for the presentation seam this slice touched — QA-owned (#6178), noted, not re-filed.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). `game-queue`
   status changes every merge — re-derive before believing it dry. Open `feedback` items
   are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **SkyhookSalvage state:** #6166 CLOSED (slices 1–9), #6407 CLOSED shipped (slice 11),
   #6398 merged (slice 10: rings + callout). #6404 is QA's slice-10 polish — stay off it.
   A fresh gap needs a fresh issue; README slice-11 "Honest gaps" lists the next candidates
   (jacket rides vs stomps is a LAW decision, not a bug; legs' footprints not sampled).
3. **#6168 (TIDAL RUSH) stays OPEN** — rungs 1–7 in (slot a, #6399/`db95eaa`).
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).
5. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **The render freezes what the sim rides.** Any law computed per tick from live water/wind
  must be mirrored per draw tick, from the same clock (`t = gs.t`) — a build-time placement
  is a silent lie that no hash can catch. `rigDeckY` exists so the mirror has one name to
  copy; check for the next one (grep for build-time `position.set` under per-tick laws).
- **Float-equal, not epsilon, when the law demands it.** §5's deliver pin hand-copies
  `seaHeight + RIG_DECK`; an extraction that reorders the float ops turns it red. Exported
  helpers must be *bit-identical* to the inline expression they replace — and use the raw
  function in the mirror rather than `rigDeckY − RIG_DECK` (add/sub round-trips are not
  guaranteed bit-exact).
- **skyhookcheck section close-braces are uneven** — §12's callout block ends with a 4-space
  `}` wrapper close; appending a top-level section after it needs no extra brace. The syntax
  check is `node scripts/skyhookcheck.mjs` itself.
- **mutateguard refuses a dirty tree** — commit the check edits *before* running
  `--mutate=`; the guard names the file that would race plant().
- **Browser red/green in two runs:** same script, one edit between (remove the mirror line),
  zero page errors both legs; the green leg's `diverge` is exactly 0 because both sides read
  the same `gs.t` between frames — sampling noise is zero, the proof is clean.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park b` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/b-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server on :5178 stopped with `scripts/devstop.sh` (the only stop path).