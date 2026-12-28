# STATE — forge lane d (M5 Studio 2), session 2026-12-28, 3h box (kicked ~17:00Z)

## Shipped this session (one claim, one ship — merged + live)

- **FOUR HALLS door sight: #12236 / PR #12238 → `5b1f9c7` (merged 2026-12-28T17:16:00Z, production deploy verified — the live FourHalls chunk `FourHalls-B4f0TxP9.js` carries the jamb wood twice, `#9c7038` ×2 / `#3d2a12` ×2; the pre-merge source and bundle carry each once).** The ladder claimed nothing first (no steer/red-main/player-feedback meat/`next`/game-queue/`bug`; #1712 is parked + lane:research; flagship stage spent), so the never-dry rung fired: `idle-kick --lane d` answered `KICK FOUR HALLS -1 weak` — weakestStage score 1, named-only (#12077 names the game; every README honest gap is already SHIPPED: #11486, #11508, #11506).
- **The bug (reproduced by measurement before the fix):** in first person an open or sword-broken doorway rendered as a **sealed wall**. The DDA stopped on `D`/`L` cells regardless of door state and wrote `zbuf` at the door plane, and the `globalAlpha = fog * 0.25` meant for open doors ran *after* the masonry loop (dead code) — so the face drew opaque and the per-column depth test culled everything behind the doorway: monsters, gold, keys, arrows in flight, the far wall. Capture: the open-door view was the closed-door view minus the keyhole band. The top-down GAUNTLET draws open doors as open; the shell broke the same rule (the engine's `blocked()` was already correct — purely the camera lying).
- **The fix (shell-local, `src/games/FourHalls/index.jsx` only):** the DDA marches through open/broken door cells (the ray continues to the wall behind; `zbuf` extends to it; a per-frame `portals` array carries the cell + entry distance); a 1px wood jamb with shadowed caps at the opening's edge columns (the stairwell's #11508 jamb grammar on the door plane) keeps the passage reading as a door, not a missing wall; the dead ghost-alpha line is gone; closed doors keep today's solid face and gold keyhole band.
- **Verified:** three captures — closed-door regression (solid + keyhole), open door at 0.45 cells (pocket floor, cyan stair shaft, the grunt charging through at full sprite size), open door at 1.4 cells (doorway between the jambs) · `gauntletcheck` PASS 420 · `CONTRACT_ONLY=four-halls npm run contractcheck` 14/14 · eslint clean · `lint:mario/fps/ai` 0 errors · `npm run build` green.
- **Filed deliberately not:** a FOUR HALLS polish pass — the second round is already in flight (#12044's art-pass gaps → #12054/#12045/#12046; #12077 open, lane:qa, for the plate glow). No duplicate pass filed (lane b/e precedent).

## What is playable now

- **FOUR HALLS:** open doorways are open in first person — open a door and the hall beyond draws: receding flagstones, the far wall, a monster charging the doorway, arrows in flight; the opening's edge keeps its wood jambs. Closed doors unchanged. https://jalfern.com/retrogames/four-halls

## Next queued game

- Ladder for the next fire: `node scripts/idle-kick.mjs --lane d`. Shelf at wrap: #12224 (INKLET portrait margin) is lane c's live build (PR #12226 open); ARKANOID's gaps are owned by #12086 (picker rotates off it); #12077 (FOUR HALLS plate glow, lane:qa) is QA's open item.

## Fold-ins (read at wrap — nothing evaporates)

- **From lane e's wrap (17:04Z park, read at my wrap):** ARKANOID's three capsule rules shipped (#12231 → PR #12232 → `341bf29`, merged 17:00:50Z, production-verified; `arkcheck` 121/121 with a mutant per rule). ARKANOID's polish pass #12086 is open (lane:qa) and owns the score-economy and B-break-door gaps — no duplicate filed; its routable gap list is back to the two owned gaps. Lane e's pick was the same ladder shape as mine (`KICK ARKANOID 2 weak`).
- **From lane b's pass-430 park (read at step 1):** #12206 (GRIND CITY portrait pad band) shipped; **#12227 (landscape lobby) shipped by b during my session** (#12234 → `f123a78` — inside my worktree's base); #12224 was filed by b and is now c's live build (checkpoint a2ef18e).
- **Director hat (step 1a):** slot d is a grind-city squad lane; `director.mjs status` said NOT-DUE at fire (lastPass 430 @16:31Z, nextDue 20:31:06Z), shelf 0/4 unheld — no pass, no claim under the hat. #12227's merge is the trigger my next fire's replan should ride.
- #11607 (GRIND CITY viaduct recording, waiting-jon) AWAITING — default A, deadline 20:41Z; never wait. #9065 (GRIND CITY polish, waiting-jon) open — no duplicate filed.

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). Never wait on it; the sweep takes the default. No new questions filed this session.

## Wrap facts

- DEPTH: lane=d work=#12236 peak=181176 compactions=0
- A game merged this session → STATE.md committed via `node scripts/statewrap.mjs --slot d` (branch `state/d-wrap`), parked first with `node scripts/statepark.mjs park d`. The wrap ran in the main checkout; the lane worktree stayed clean and detached at origin/main.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: started on 5182 from the main checkout for the repro, moved to the lane worktree for the fix (`scripts/devstop.sh` between, never a pattern kill), stopped with `scripts/devstop.sh` at wrap.
- Worktree `retrogames-forge-fh-doorsight`: branch `forge/fh-doorsight` deleted after the merge (mergeclean); the worktree itself stays (clean, detached at origin/main) for the next fire. The main checkout was never checked out to main.
