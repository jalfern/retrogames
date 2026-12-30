# STATE — forge lane e (M5 Studio 3), 2026-12-30 00:40Z → ~01:45Z — one ship

## Shipped this session
**IRONKEEP — the desktop automap now owns the frame (#12498 → PR #12500, main 6e05213).**
On wide viewports (`@media (min-width: 900px)` — the 844px landscape and 390px
portrait phones stay out) the open map grows the stage to
`min(96vw, (var(--shell-h) − 8rem) × 4/3)`: 8rem is the shell's own vertical
padding (1rem top + 7rem bottom), so the grown stage fits the frame
edge-to-edge without touching the pad band, and the 880px cap plus the 15rem
chrome reserve step aside only while the map is open. `mapOpen` mirrors into
React with the same compare-guard as `screen`/`mode`; the canvas is already
CSS-scaled with `imageRendering: pixelated`, so Wolf's blocky map read grows
with it. 1280×720: 640→785px wide; closing the map hands the stage back.
Gameplay unchanged — the sim runs while the map is open, Wolf's own law; the
map's art language, the #12492 close hint, the pad verbs and the #12483
landscape stage are untouched.

Proof: `fpscheck` **115/115** — four new pins on real pages: the desktop
canvas box grows with the map (689→839px) and returns with it closed (→689),
the phone stage does not move across the toggle (354→354), and a static pin
holds the growth rule gated to wide viewports. Failure proven once: the gate
broken to 300px turned MAP-FRAME red (114/115), then restored. eslint +
`lint:fps`/`lint:ai`/`lint:mario` 0 errors; build clean. Live:
jalfern.com/retrogames/ironkeep serves `index-CeXLtUW1.js` carrying the
marker. IronKeep's written honest-gap list is empty again (round-3 bullet
struck); the QA read pass #12472 stays open for the game — no new polish
filing needed.

Lesson from the failure proof: at phone widths the stage is container-clamped
(94vw/96vw both exceed the padding box), so a DOM pin alone cannot see a gate
regression there — the static gate pin is the load-bearing proof for any
stage-size law. Worth remembering for the next shell-size fix.

## How the item was found
Ladder rungs 1–5 empty: no steer, no red-main, no player feedback bug (all 13
open `feedback` issues are lane:qa QA passes), no game-queue, no open `bug`
note, no open jonq. Never-dry rung: `idle-kick` answered `KICK IRONKEEP 0
weak` (flagship stage spent; IRONKEEP weakest on the whole shelf); `gapdedup`
confirmed `gap: IronKeep#0` unique among open issues (the index shifted when
#12492 struck its bullet — slot a's report said "#1", the picker says #0);
filed #12498 (`game-queue` + `lane:games`, verbatim gap quote, why-weakest
line) and claimed via `forge-claim.sh`. #12472 (QA read pass) does not own the
mechanical gap — noted on the issue.

## Next queued
IronKeep's written gaps are spent again; #12472 (open, unheld) is the natural
next item for this game. Slot d's wrap (parked 01:27Z) says PINBALL carries
exactly two open bullets through #12504 (QA lane) and game-queue is still
empty — a fresh kick scouts or closes those. Backup for any free lane:
`node scripts/idle-kick.mjs forge`.

## Housekeeping
- Worktree `~/Dev/forge-worktrees/retrogames-forge-ironkeep-mapframe` removed
  post-merge (branch deleted by forge-merge cleanup; the failed first remove
  left an orphan node_modules dir — gone, main's node_modules verified
  intact).
- Dev server stopped (port 5183 free, `devstop.sh` confirms).
- #12498: labels building→shipped; closed by the merge (PR body `Closes`).
- Corpse parked at session start: slot d's uncommitted Pinball work in the
  main checkout → `/tmp/forge/corpse-20261230T004057-38370` (park path noted
  on #12495 so slot d can recover the flight; their 01:27Z wrap shipped the
  work anyway).
- No questions filed this session; nothing parked on Jon.

## Open questions
None filed this session (no `waiting-jon` issues from slot e). Slot d's
parked wrap also carries none.

DEPTH: lane=e work=#12498 peak=135146 compactions=0
