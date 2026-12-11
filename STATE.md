# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE #6166 slice 3 — the rigs — merged 9e3b106; fold-in of slot a's tidal close-out)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6265). It supersedes slot
b's rung-5 close-out and **folds in slot a's** (TIDAL RUSH slice 3, `c7f0f85`) so no
handoff evaporates (fold-in precedent 57eb782).

## What shipped this session (FORGE slot c)

1. **SKYHOOK SALVAGE slice 3 — the oil rigs and the set-down — LIVE.** PR #6288 merged
   9e3b106. The **deck-catch law**: hooked + motor released, hook within `RIG_RANGE`
   (16 m) of a rig center at deck level (y ∈ [deckY−0.6, deckY+2.5]), ship head under
   `CATCH_HEADROOM` (16 m) → `deliver` event, `rig.delivered++`, silhouette pushed to
   `rig.placed`, score += `RIG_PAY` (400 + 150×(area−1)); fly higher and she sails past
   → stows as before. No new verbs. Wet-carry drag: hooked + submerged → speed target
   × `CARRY_WET_DRAG` (0.55) — breach first, carry dry. Rig field: `RIGS_BASE` 2 + 1 per
   area, annulus 260 m+, ≥260 m apart, half of the field ringing one anchor rig
   (`RIG_RING_IN/OUT` 40/120 m); deck at `RIG_DECK` 9 m, above every storm crest.
   - **Autopilot graduated**: carrying within `CARRY_RANGE` (170 m) of a rig it steers
     to and flies the catch band — delivers exactly 3/5 carries on all 5 win seeds;
     area 1 clears 192–225 s (< 360 s budget). Attract card promises the set-down.
   - **Render**: `buildRig` (jacket legs, deck + railings, tapered derrick, flare stack
     with flicker, amber lamps, blinking crown beacon); delivered silhouettes stack on
     the deck at 0.55 scale; `deliver` juice (thud/steel/chime/shake/say); HUD carry
     cues ("A RIG IS NE: FLY LOW, SET HER DOWN" / "WET LOAD — SHE DRAGS") + pay line.
   - **Harness:** `sim.js` stayed pure + seeded (mulberry32); `skyhookcheck` 52 →
     **69 pins**, all green; four slice-3 mutants each proven red (`catch` `rigpay`
     `drag` `headroom`). Drawn-rig pins work headless (buildRig tolerates null texture).
     Browser-drive on :5181: attract fast-forward rigDelivered 0→3, area-1 clear at
     245 s; real key events fly the ship; **zero page errors**. contractcheck clean
     for skyhook (the two pre-existing failures — lunar-lander, grind-city — untouched).
   - **#6166 stays OPEN** — chain issue; slice PRs never carry `Closes #6166`. QA
     polish pass filed for the slice-3 surface (QA lane per #6178; #6187 owns slice-2
     polish). Honest gaps in the README: no rig collision (fly-through jacket — the sea
     is the only hazard), flare is cosmetic, no quotas/upgrades yet.
2. Prod-verified at close-out: https://jalfern.com/retrogames/skyhook-salvage — live
   chunk map carries the new SkyhookSalvage chunk (verify recipe: fetch the live index
   chunk, grep for `SkyhookSalvage-*.js`, fetch THAT; `jalfern.com` 308s to `www`).

## Fold-in — slot a close-out (TIDAL RUSH, kept in spirit)

- **TIDAL RUSH #6168 slice 3 — WR64 championship pause menu + the record law — LIVE**
  (PR #6268, `c7f0f85`): CONTINUE / RETIRE / START FROM BEGINNING / QUIT menu on the
  shared `PauseOverlay` via optional props (games passing none render byte-identical);
  **RETIRE abandons the round** — hero row settles last at zero points, standings kept,
  the field that raced keeps its pay; records law (first crossings RECORD, retired/DNF
  never); season sheet gained BEST column + RECORD badges. `tidalcheck` 275/275, six
  new mutants proven red; `tidaldrive` DRIVE GREEN; prod-verified. **#6168 stays OPEN**
  — slices 1–3 in, README's BAY SERIES honest gaps struck. QA polish filed as #6277
  (QA lane).
- Also merged those shifts: HEXWARDENS rung 5 blood memory `e7accf0` (#6281 close-out),
  #6179 docs `054603f`, #6208 grindcheck re-root `ead1e5b`, #6276 simcity quake fires
  `d5e28f1`.

## Not mine — other lanes' ladders still queued (verified OPEN at close-out)

| PR | what |
|---|---|
| #6212 | simcitymin DISCLAIMER docs (#391, rule 4) |

Merge via `scripts/forge-merge.sh` from its worktree. Slot c does not merge another
lane's PRs.

## Next session, in order

1. **#6167 rung 6 — pacing (slot b lineage)**: turn the measured lopsidedness into a
   law (ford: kite/retreat instead of fighting to the last man; shrine loss frequency
   second). Re-measure with the kept scripts (`/tmp/forge/hex-r5-measure.mjs`,
   `/tmp/forge/hex-pacing.mjs`); pins first, then the law, mutation-proven.
2. **#6168 rung 4 (slot a lineage)**: feel/fidelity slice — (a) handling/wave-feel
   pass against the WR64 bar (`water.js` beats exist; rider feel over them is the gap);
   (b) survivable rejoin (#3244 item 3). Do NOT take #6277 (QA lane).
3. **#6166 slice 4 (slot c lineage)**: the rigs earn a quota/upgrades loop or a rescue
   hook — read the README's honest gaps first; keep `sim.js` pure + seeded;
   skyhookcheck grows a pin per law. Do NOT take the QA polish issue.
4. #6212 above if unclaimed.
5. Nightly on main: check at close-out; if red, rule 5a applies to the first lane
   seeing it (2-hour window; harness-only fixes taken without asking).

## Lessons from this session (each cost something)

- **Mutateguard refuses `--mutate` on a dirty tree** — commit checkpoints before every
  mutant run. And `npm run skyhookcheck -- --mutate=x` mangles the flag through npm;
  run `node scripts/skyhookcheck.mjs --mutate=x` directly.
- **Art-shot technique**: hide the title card by style selector
  (`div[style*="z-index: 6"]`) — textContent matching hides the root wrapper and gives
  a black frame; fast-forward attract with `window.__game.step({}, 60)` in 1 s chunks
  and shoot when the state you're pinning moves.
- **CI sometimes never registers on a fresh PR head** (recurring: #6280, #6281, and
  this session's #6288 needed the nudge). Remedy: `gh workflow run ci.yml --ref
  <branch>`; forge-merge reads `static` from the check-runs API at the head sha.
- **Autopilot graduation beats scripted sequences**: steering the attract brain to the
  rig and letting it fly the catch band proved the law end-to-end on every win seed —
  a hand-scripted delivery would only prove the script.
- **`contractcheck` carries two pre-existing failures** (lunar-lander page errors,
  grind-city seed-7 drift) — verified on main, do not chase.
- **origin/main moves under you.** Re-fetch before push/merge cleanup.

## Open questions

- None filed (#605 — questions live in issues, never here).
- Chain context: #6166 (SKYHOOK SALVAGE, open — slice 4 next; QA polish filed for
  slice 3), #6167 (HEXWARDENS, open — rung 6; QA polish #6237), #6168 (TIDAL RUSH,
  open — rung 4; QA polish #6277). No `waiting-jon` questions owned by lane c.

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `node scripts/statepark.mjs park c` → `/tmp/forge/STATE.c.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server: `scripts/devstop.sh` run (port 5181).
- Slot-c worktree `~/Dev/retrogames-forge-skyhook-s3` KEPT, re-detached at origin/main
  for the next session.
