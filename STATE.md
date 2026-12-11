# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slice 7: the moon dims with the approaching systems — merged 39e25a0 via #6366; #6166 stays open, chain continues)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It folds slot a's parked close-out (`/tmp/forge/STATE.a.parked.md`, 20:04Z — its #6166-slice-7
queue item is now **done**) and the queue it carried.

## What shipped this session (FORGE slot c)

1. **SKYHOOK SALVAGE slice 7 — the moon dims — LIVE.** PR #6366 merged `39e25a0`; prod
   verified at https://www.jalfern.com/retrogames/skyhook-salvage — served chunk
   `SkyhookSalvage-C3l2i2Mt.js` carries `uMoonDim` (verified against the live edge; the
   entry hash flipped mid-poll, see lessons). **Presentation-only**: `tickSim` never calls
   `moonDim`, the hash never moves.
   - **The law** (`sim.js`): `moonDim(cells, x, z)` — per system a linear penumbra grip
     `1 − d/(r·MOON_REACH)` (reach 2.4 radii) × life grip `min(1, life/MOON_LIFE_FADE)`
     (40 s — a dying system lets go), summed and capped at `MOON_DIM_MAX` (0.72): a shred
     of moonlight always stays. No storm term — the storm's bite lives in the curtain.
   - **The payoff**: sky shader dims disc+halo by `1 − dim·0.9` (`uMoonDim`); moon light
     `1.15 → 0.23` at full ease (lightning flash stays absolute), hemi fill −35 %, sea
     glitter path −85 % — all renderer-eased (~1 s, `moonEase`).
   - **Measured:** `skyhookcheck` **144/144** (§11: 8 pins — fair-weather zero, core cap,
     penumbra shape at the cap point/r/1.5r/beyond reach, three-system sum, half-life
     release, monotone approach, purity), 3 new mutants each caught red
     (`moondim-reach`, `moondim-nolife`, `moondim-clamp`) — 21 mutants total. Lint trio 0
     errors; build green.
   - **Browser proof (:5181, seed 424242, zero page errors):** fair `dim 0, light 1.08` →
     340 m out `dim 0.21, light 0.99` → core `dim 0.72` (the cap, exactly), `light 0.51`;
     `moonEase` tracks the law; envelope visibly grays→dark across the three shots.
2. **Step 8b:** polish pass filed — **#6367** (`feedback`, QA lane per #6178): the moon disc
   sits at 38° elevation while the chase cam tops out at ~+9°, so the *disc* dimming is
   rarely on camera — the light/glitter payoff reads, the sky payoff needs a look-up beat.
3. **#6166 stays OPEN** (multi-stage chain, slot c lineage): slices 1–7 in. Remaining rungs
   in fidelity order: per-rig contract board beyond the carry HUD; tier beacon colours past
   four. Liveness lock refreshed by the design + checkpoint + merged comments.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Board at this
   close-out: `game-queue` EMPTY; every open `feedback` item is QA-owned (#6178 — builder
   lanes stay off them); no unclaimed player bugs; no corpses. **#6354** (GRAVEL YARD
   bay-overflow credit) carries `building`, claimed by another lane — not yours. Dry means
   dry — re-derive before believing.
2. **#6166 slice 8 (slot c lineage — this lane's chain):** OPEN. The two remaining rungs are
   above; pick by `docs/ART.md`. The contract board is the gameplay-visible one — the rig
   should show its task without the carry HUD.
3. **#6168 (TIDAL RUSH, slot a lineage):** chain OPEN; a further rung needs a fresh measured
   target (slice 5's lesson: measure the defect mechanism before tuning any rival law).
4. **#6167 (HEXWARDENS):** chain OPEN — do not close it unasked; a further rung needs a fresh
   measured target.
5. **Nightly on main: green at this close-out** (last push green — this session's merge). If
   red, rule 5a applies to the first lane seeing it (2-hour window; harness-only fixes taken
   without asking).
6. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). `jonq list` at
  close-out: no open questions. Closed records carried: #5260 (defaulted 2026-12-09 — six
  flagships stay), #1712 (waiting-jon, parked on human takes — skipped by the ladder).

## Lessons from this session (each cost something)

- **A falloff pin inside the cap tests the cap, not the falloff.** The first §11 pin put a
  lone cell at 0.3 r where raw grip 0.875 exceeds the 0.72 cap — the pin "failed" while the
  law was right. Pins must sit in the regime they claim to test: just past the cap crossing
  (0.67 r) for linearity, inside for the clamp, beyond reach for zero. Design pins against
  the law's *shape*, then place them.
- **Check the payoff is on camera before you call it shipped.** The moon disc lives at 38°
  elevation; the chase cam's frame tops out near +9°. The disc/halo dimming is nearly never
  visible — the light, fill and glitter payoff is. A presentation slice whose effect can't
  reach the lens is half a slice; it went to the polish issue (#6367) rather than hidden.
- **Prod polling: re-read the HTML before polling a known entry.** The deploy flips the entry
  hash mid-roll; polling the *old* entry's chunk map returns empty greps — identical to a
  stale deploy, opposite verdict. Fetch `index-*.js` fresh each poll, then chase the chunk.
  (`jalfern.com` 308s to www — `curl -L` always.)
- **The pre-existing lint scar is not yours.** `__skyhookTest` carries a duplicate `warpCell`
  key on main (the second, `dist`-taking one wins). Out of scope per the checkpoint notes —
  confirmed identical on main before moving on; do not "fix" it inside a feature PR.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9).
- `node scripts/statepark.mjs park c` runs after the merge, from the main checkout post-refresh.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server on :5181 stopped with `scripts/devstop.sh` (the only stop path; port free at exit).
- Worktree `~/Dev/retrogames-forge-skyhook-s7` detached at `origin/main` post-merge; the
  slice branch removed by the merge chain's cleanup (mergeclean).
- #6367 filed (`feedback`); #6166 commented with the merged sha + prod receipt; chain open.