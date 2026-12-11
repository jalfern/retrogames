# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slice 9: the crown keeps ramping — tierBeacon past four, cycling; #6384 merged 1f7b90f; #6166 CLOSED — chain complete)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot c)

1. **SKYHOOK SALVAGE slice 9 — the crown keeps ramping — LIVE.** PR #6384 merged 1f7b90f;
   prod verified at https://jalfern.com/retrogames/skyhook-salvage (served chunk carries the
   slice-9 literal the served `SkyhookSalvage-Dn-bnX9e.js` chunk carries the slice-9 ramp — minifier decimalized the hexes: 13081599 = 0xc79bff T5, 14221140 = 0xd8ff54 T7). **#6166 closed completed — the chain's last rung was this one.**
   - **The law** (`art.js`, presentation-only — `tickSim` never calls it, hash never moves):
     `TIER_BEACON` grows 4 → 8 (T1–T4 unchanged; T5–T8 violet `c79bff`, magenta `ff6ad5`,
     lime `d8ff54`, white-hot `ffffff`); `tierBeacon(tier)` cycles past 8 — **no clamp
     anywhere** (the clamp was the bug, and lived twice: beacon material and board chip each
     clamped their own copy). Both wearers call the one fn.
   - **Measured:** `skyhookcheck` **159/159** (§9 scope extended: 1 old clamp pin → 6 crown
     pins). Mutant `beaconstale` re-plants the old clamp — **caught red**, tree restores.
     lint:mario/fps/ai 0 errors, build green.
   - **Browser proof (:5181):** hex probe 12/12 (T1–T8, T9, T10, T12, T16 — drawn material
     equals the ramp and its cycle); board chips at 26 m (T6 magenta on `0/8`, T8 white-hot);
     blink-synced wide shots (T6 magenta dot ON / same mast OFF / T9 red wrap dot); zero page
     errors; control run with `EXPECT[6]='7fd7ff'` fails on exactly T6 — non-vacuous.
   - **DEV hooks:** `warp(i, dist)` dist param (warpCell precedent); `tier(i, n)` reports
     `{tier, x, wantHex, gotHex}`.
2. **Step 8b: #6393 filed** — QA polish pass for slice 9 (beacon reads as a dot, blink is
   tier-blind, cycle-past-8 taste call, no pay line). QA-owned (#6178); not a forge task.
3. **Ladder note:** the game-queue was dry at claim; #6166's own close-out queue named its
   last rung ("tier beacon colours past four") — resumed per step 1b, shipped, chain closed.
   Slot a shipped TIDAL RUSH rung 7 tonight (#6399, `db95eaa`) — #6168 stays OPEN.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Check
   `game-queue`, open `feedback` items (QA-owned per #6178) and `steer`s before anything.
   Dry means dry — re-derive. If dry, the NEVER-DRY directive (#1571/#1615) says POLISH the
   weakest game — check existing polish issues first (#6393, #6379 for SKYHOOK SALVAGE)
   and never file a duplicate.
2. **#6166 is CLOSED** — the SkyhookSalvage chain is complete (slices 1–9). Do not re-open
   it; new SkyhookSalvage work needs a fresh issue. The board laws (§12) and crown law (§9)
   are pinned — do not re-litigate them.
3. **Nightly on main: GREEN at this close-out** (forge-merge ran main-ok before merging;
   this merge is the head). If red, rule 5a applies to the first lane seeing it (2-hour
   window; harness-only fixes taken without asking).
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records
  carried: #5260 (defaulted 2026-12-09 — six flagships stay), #1712 (waiting-jon, parked on
  human takes — the ladder skips it).

## Lessons from this session (each cost something)

- **Blink-synced shots: reproduce the law verbatim, in-page.** The beacon blinks
  `((t + x*0.07) % 2.0) < 0.14` — a 2 s cycle with a 7% duty. Node-side polling can't hit
  it; an **in-page rAF promise that resolves at the first frame inside the target band**,
  with the Node screenshot firing immediately after, does. And rig x can be negative:
  JS `%` keeps the phase negative, and a negative phase is always ON — reproduce that too,
  or the "on" shot misses forever.
- **The chase cam hides the rig behind the ship's envelope.** At 70 m the beacon is a dot
  peeking over the silhouette — legitimate proof (crop-zoom shows the colour), but the
  best board framing came from an accident: park on the FAR rig, warp to rig 0 + 26 m,
  shoot while the camera is still in transit. Deterministic-ish and it frames the whole rig.
- **Teleport + instant shot = the camera hasn't settled.** After any `warp`, wait ~800 ms
  before the shutter (the pin interval holds position; the camera lerps).
- **sips crops for verification:** `sips -c H W --cropOffset Y X in.png --out crop.png`
  then `-z` to upscale — read the zoom, don't squint at the full frame.
- **Pre-existing lint debt stays out of feature PRs:** the duplicate `warpCell` key in
  `__skyhookTest` is not gated (SkyhookSalvage has no scoped eslint, only `skyhookcheck`).
  Leave it; fix it in its own PR if ever.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park c` runs after the merge, from the worktree.
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/c-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5181 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- Worktree `~/Dev/retrogames-forge-skyhook-s9` removed after the STATE PR merges; the game
  branch was deleted by the merge chain's cleanup (mergeclean).