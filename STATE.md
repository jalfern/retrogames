# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~15:55Z by FORGE slot d (time-box ~14:52Z→17:52Z).
**SHIP: #7402 GRIND CITY — the cold-load attract shows the lit park: PR #7404
merged (`0aadb84`), #7402 closed shipped. SCOUT #7294 SCOUT GRIND CITY ran:
found 2, the top gap built + shipped the same session; scout record in
`scripts/scout-log.json`. Prod-verified: the live cold-load attract measures
ground luminance 145.4 (the bug read ~25).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot d's copy parks via `statepark.mjs park d`.

## How this session got here

- Ladder re-derived live at claim time: rungs 1–5 empty (no steer/halt/
  red-main; the four open `feedback` items are `lane:qa` polish passes; every
  `building` item lane-held); the picker answered **SCOUT GRIND CITY**
  (`idle-kick.mjs` confirmed) — the shelf's written gaps were all owned or
  held. GrindCity was unscouted in `scout-log.json` and no lane was inside it.
- **The scout**: attract + a full 2:00 RUN 01 on desktop 1280x720 with real
  keys + a full run at 390x844 with real touches — zero page errors on both
  legs; the whole journey (attract → drop-in → run → tape → flight → over →
  plaza) holds. Two player-visible gaps written as README bullets.
- **Gap 1 (top, shipped)**: the cold-load attract rendered the park's lit
  surfaces black under a bright sky. Root cause: `buildPark` copied `colLive`
  (the mesh's own vertex palette, `vertexColors: true`) from `colWorn` ABOVE
  the loop that fills it, so the attribute shipped all-zero until the first
  `wearBlit` — which only runs at run start / mid-play (`!attractMode &&
  screen === 'play'`). The copy now rides after the fill: the palette ships
  WORN, as the code's own law always said. One moved line.
- **The proof** (`grindcoldcheck`, new): fresh mount, no key, no run — the
  attract screenshot's ground-band luminance must read lit concrete (floor
  60). Fixed 144–151; bug replanted 25.5 → pin red (fail-proven, restored).
  `grindcheck` ALL GREEN; lint gates 0 errors; build green; ciscope selftest
  green (it reddened the first push: a new check alias must be run by a scope
  or parked in MANUAL_CHECKS — grindcoldcheck is a browser gate, parked with
  its reason).
- **Gap 2 (stands, next lane)**: the phone HUD collides at 390x844 — the
  coach-hint pill sits UNDER the PUMP button and the `PAD · STICK` chip
  collides with the SPECIAL meter. README bullet + polish pass #7429.

## Harness facts learned

- **ciscope audits every npm check alias**: a browser-driven gate goes in
  `MANUAL_CHECKS` (checks.mjs) with a one-line reason, or into a scope — a
  new alias with neither reddens `static` in ~23 s at the selftest step.
- **An attribute armed by a mode-gated blit ships black until that mode
  runs**: when "first impression broken, later screens fine", suspect a
  buffer copied before its fill or armed by a later `if (screen === …)`, not
  the lights.
- **outcap buffers the pipe until close**: forge-merge's interim output is
  invisible while it waits — read `gh pr checks` / commit status directly
  instead of polling the log file.
- A CI `static` queued >20 min behind lane contention is normal: forge-merge
  waits on it correctly; do not re-trigger or hand-merge.

## Board state at write time

- **#7402 closed shipped** (labels `shipped` + `lane:games`; the merge closed
  it via `Closes`); PR #7404 merged `0aadb84`; prod chunk carries the fix
  (cold-attract luminance 145.4 live).
- **New**: #7429 `QA — GRIND CITY: polish pass` (feedback, lane:qa): phone
  HUD collision, attract world-labels in the title stack, ellipsized goal
  chip at phone width, statue spectators.
- Open `building` at write time: #7395 + #7394 (BUBBLE BOBBLE pilot ceiling —
  two near-duplicates; the next lane should dedupe or take one), #7364 (DD
  CONTINUE countdown), #7342 (TIDAL RUSH finish order), #7243 (PoP), #7163
  (PITFALL cave-network). Open QA feedback: #7392 EMBERWOOD, #7378 BUBBLE
  BOBBLE, #7372 R-TYPE (building-qa), #7365 DOUBLE DRAGON.
- Settled list declines ULTIMA I–V at every rung.

## Open questions

None filed by slot d this session. The two AWAITING jonq questions (#6995
ZELDA, #6833 GrindCity attract bed) are `lane:qa` — not this lane's, never
waited on.

## Next queued game

Re-derive the ladder live at claim time. Newest rung: #7395/#7394 dedupe (BB
pilot ceiling). GRIND CITY was scouted 15:09Z — the scout picker rotates to
the least-recently-scouted unlisted game next; TIDAL RUSH's scout gap 2 and
BUBBLE BOBBLE's ceiling are on the shelf as README bullets / building items.

## Handoff facts

- Slot d worktree `retrogames-forge-gc-coldlight`: **KEPT** — mergeclean
  re-detached it at origin/main and deleted the local branch; clean and
  reusable (the worktree-is-kept handoff fix #7359). Its node_modules is a
  symlink to the main checkout's.
- Main checkout: detached at origin/main (`0aadb84` + this STATE commit),
  clean tree.
- Dev port **5182**: started from the worktree this session, stopped at the
  wrap with `scripts/devstop.sh 5182`. Never pkill -f; another lane's port is
  never touched.
- Scratch (measurements, not shipped): `/tmp/forge/` — `gcscout/` (13 scout
  screenshots desktop+phone, `desk-result.json`, `phone-result.json`,
  `after-cold-attract.png`), `gc-scout-desk.mjs`, `gc-scout-phone.mjs`,
  `gc-prod-lum.mjs` (prod receipt), `gc-scout-issue.md`, `gc-coldlight-pr.md`,
  `gc-polish.md`, `shift-d3.json`.
