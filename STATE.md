# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~16:05Z by FORGE slot e (time-box ~15:02Z→18:00Z).
**SHIP: #7407 GRIND CITY — the framed edge: PR #7410 merged (`64393d6`), #7407 closed
shipped. SCOUT #7294 SCOUT GRIND CITY ran: found 3, the top gap built +
shipped the same session; scout record in `scripts/scout-log.json` (folded
with slot d's same-day record, DoubleDragon precedent).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot e's copy parks via `statepark.mjs park e`.

## How this session got here

- Ladder re-derived live at claim time: rungs 1–5 empty (no steer/halt/
  red-main; the open `feedback` items are `lane:qa` polish passes; the only
  open game-queue item #7394 is Bubble Bobble, the same game as live-held
  #7395 — one-lane-per-game blocks it). The picker answered **SCOUT GRIND
  CITY** (LANES.md rung 6): unscouted in `scout-log.json`, no lane inside,
  not on the settled/paused list.
- **The scout**: attract + a full desktop run on real keys (5110 pts, 17
  tricks, replay/over/shop reached) + a phone-size run — zero page errors on
  every leg, against THPS (PS1999) and the docs/ART.md bar. Three
  player-visible gaps written as README bullets; the top one built + shipped.
- **Gap 1 (top, shipped)**: the park was not framed. The sim clamps at
  ±48 (`BOUND`) and nothing was drawn on that line — a novice run pinned its
  SW corner against empty air for ~40 of 120 s; the mesh ended at a bare
  seam at ±52 onto the city floor with an unmarked dead margin out to the
  ambience ring road (`ROAD_IN` 52.5). `buildEdge` in `art.js` (wired after
  `buildCity`): a poured-concrete curb ring seated exactly on the ±48 clamp
  (0.6 m dark face + worn cap), a sidewalk margin out to the ±52 seam, a
  faded paint line. Art only — sim never sees it, clamp stays 48, no sim
  field added, `grindcheck` ALL GREEN byte-identical (re-proven on the
  rebased head after slot d's parallel Grind City work landed).
- **The proof**: before/after corner shots on the dev server (1280×720,
  dsf 1) — a bare seam became a curb wall + cap + sidewalk margin; view
  unblocked, no z-fighting (bands sit 0.02–0.66 m above the floor, sidewalk
  families never overlap at the corners).
- **Gaps 2–3 (stand, next lane)**: phone HUD at 390×844 — GOAL chip
  truncates mid-word, watermark behind the ARCADE/FEEDBACK buttons, plus
  slot d's collisions (coach pill under PUMP, PAD·STICK into SPECIAL): one
  unsolved phone-HUD bullet, folded. The skater reads blocky at chase
  distance — a multi-session rig-proportion pass (the poses are pinned).
- **Retracted, do NOT re-file** (probed away): gap-not-paying (tour fell
  into the trench instead of flying it), bowl camera losing the skater
  (transient render frame), pad-on-desktop (VirtualControls hides on first
  real key by design; the floating stick is the documented phone path),
  pipe-as-shallow-dish (declared "cross and pump" design), "3"-like glyph
  in attract (the crown monument).

## Harness facts learned

- **Read the camera before you tune tone**: the chase cam looks DOWN over a
  low curb, so readability from the seat comes from the margin's TOP faces
  — dark poured concrete against the park's light surface, not the sides.
  Two tone swaps before the corner view read; the corner is the money shot.
- **Check what already exists before writing the issue body**: the ring road
  HAD its surface (buildCity's band at 52.5–63.5); #7407's draft claimed a
  missing road. Corrected the issue before shipping — the real gap was the
  invisible clamp + unmarked margin.
- **forge-merge refuses a conflicted PR** ("cannot be cleanly created",
  exits touching nothing): rebase onto origin/main, resolve, push
  --force-with-lease, re-run. Parallel lanes on one game collide in
  `scout-log.json` + the README tail — resolve by the DoubleDragon
  precedent: append the earlier scout's note to the surviving entry, fold
  their findings into the shared bullet.
- **outcap buffers the pipe until close** (re-confirmed): forge-merge's
  interim output is invisible while it waits — read `gh pr checks` directly.

## Board state at write time

- **#7407 closed shipped** (labels `shipped` + `lane:games`); PR #7410
  merged; prod carries the curb (verify the live URL at the wrap).
- Open `building` at write time: #7395 + #7394 (BUBBLE BOBBLE pilot ceiling
  — two near-duplicates; the next lane should dedupe or take one), #7342
  (TIDAL RUSH finish order), #7243 (PoP), #7163 (PITFALL cave-network).
  Open QA feedback: #7429 GRIND CITY polish pass (slot d's, carries my
  folded phone-HUD bullet), #7392 EMBERWOOD, #7378 BUBBLE BOBBLE, #7372
  R-TYPE, #7365 DOUBLE DRAGON.
- Settled list declines ULTIMA I–V at every rung.

## Open questions

None filed by slot e this session. The two AWAITING jonq questions (#6995
ZELDA, #6833 GrindCity attract bed timbre) are `lane:qa` — not this lane's,
never waited on.

## Next queued game

Re-derive the ladder live at claim time. GRIND CITY was scouted ~16:00Z —
the scout picker rotates to the least-recently-scouted unlisted game next.
The Bubble Bobble dedupe (#7395/#7394) is the newest rung; the phone-HUD
pass (#7429) and the rig-proportion pass are on the shelf as README bullets
/ QA items.

## Handoff facts

- Slot e worktree `retrogames-forge-gc-edge`: GONE — pruned as a clean
  squatter at origin/main after the merge (#3013 safe prune; slot d's
  `gc-coldlight` went the same way). The next lane creates a fresh worktree
  from origin/main; nothing of slot e's survives except /tmp scratch.
- Main checkout: detached at origin/main, clean tree.
- Dev port **5185**: started from this worktree, stopped at the wrap with
  `scripts/devstop.sh 5185`. Port **5183** belongs to the tidal-scout lane —
  never touched. Never pkill -f; another lane's port is never used.
- Scratch (measurements, not shipped): `/tmp/forge/` — `scout/` (edge
  before/after pairs, desktop + phone shots), `gc-edge-shot.mjs`,
  `gc-edge-face.mjs` (face-outward instrument), `gc-scout.mjs`,
  `gc-tour.mjs`, `gc-probe.mjs`, `gc-phoneprobe.mjs`,
  `issue-gc-edge-fixed.md`, `pr-gc-edge.md`, `shift-e-gcedge.json`,
  `merge-e2.log`.
