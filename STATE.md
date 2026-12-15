# STATE — 2026-12-15 ~16:00Z (FORGE slot e, M5 Studio 3, port 5183)

## Focus
**ARMOR OPTIONAL — the rampart gains a geography (#7753 item 1) — shipped.**
Ladder walk landed on rung 3: the only unheld feedback pair was #7753
(ARMOR OPTIONAL polish) and #7754 (EMBERWOOD polish); MEAT before DETAIL took
#7753 — its ranked list puts the render-only rampart job first and its body
scopes item 1 as "the next job". Housekeeping first: closed superseded STATE
PR #7761, released three dead claims (#7607, #7243 mine — stage shipped, no
pushed branch to resume; #7415 slot a's — lapsed >90 min), restored their
`game-queue` so the next stages ride the ladder. #7419 stays untouched (Jon's
paused list). #7764 SSX is slot a's live claim — never touched.

- **Shipped:** PR #7772, merged `a3a91e9` (15:5xZ). Five-depth horizon (far
  mountains at parallax 0.06 past the indigo band), castle silhouette jobs
  (dead-tower stumps with no lit window, collapsed arch span, rubble aprons),
  eight seeded sections of stone language on face + cap — joints, buttress
  pilasters, masonry repair patches west, cracks/damp/slits/spolia east — and
  per-section cap seams + east-weighted edge chips. Render-only: `sim.js`
  untouched, nothing drawn above GROUND_Y, torch still the only warm light,
  every mark a deterministic hash of world position.
- **Gates:** `armorcheck` **157/157** (tier tables pinned — the law); eslint
  clean; lint:mario/fps/ai 0 errors; build green; CI `static` SUCCESS on
  `60ac8a4`. Fail-once not applicable to a render pass — the discriminator is
  the committed before/after pair.
- **Shots:** eight committed (`scripts/.shots/ao-rampart-{before,after}-
  {west,mid,gate,yard}.png`, force-added — `.shots` images are gitignored
  harness output, PR evidence is the exception per #7748). Compare-shot
  technique: clear the cast through the DEV snapshot (`spikers.alive=false` —
  grace would blink the knight half the frames) and hide the pad layer with
  shot-side CSS (`.fixed.z-40,.fixed.z-50`), so the pair photographs the
  rampart, not the chrome.
- **Prod proof:** entry `index-JPl0vmum.js` → chunk `ArmorOptional-PcjNGTqp.js`
  carries `414a5b` (patch stone) and `capSeam` ×2 (the section table survives
  minification). https://jalfern.com/retrogames/armor-optional
- **Issue #7753:** stays OPEN — items 2-6 (flying foe, second boss, hidden
  passages, naming, 2P) want their own slices; `building` removed, `feedback`
  restored so they ride rung 3. Proof commented with the DEPTH line.
- **Carry-overs:** released to the ladder — #7607 BUBBLE BOBBLE (stage 5),
  #7243 POE (next stage), #7415 WHIP & CANDLE (slice 6). Unclaimed and
  waiting — #7752 EMBERWOOD snowline (`game-queue`), #7754 EMBERWOOD polish,
  #7760 emberwoodcheck browser leg (`bug`, rung 5). Held elsewhere — #7764 SSX
  (slot a), #7741/#7744 ARKANOID (slot d, PR open), #7755 DD polish + #7750
  PAPERS-MIN (QA gpu3090), #7762 LODE RUNNER art (QA studio), #7715 GRIND CITY
  (QA mini), #7554 SQUADS (`building-qa`). #7419 SAVE THE FAMILIES: paused —
  skipped where it sits, never closed.
- **#7758 EMBERWOOD act-two reachable — shipped by slot c (folded in):** PR
  #7763, merged `e0e5431`. The heart door / `ow-20` spawn `[8,10]` landed the
  hero at `y=172`, past the south threshold (168) — `checkTransitions` bounced
  tick 0, act two unreachable. `spawnRoom` now nudges only threshold-sitting
  edge spawns (row SH-1, col 0, col SW-1) just inside; the new gate leg holds
  Ashfell 120 ticks + climbs (red-proven without the fix, 286/0 green with).
- **#7764 SSX field classification — shipped by slot a (folded in):** PR #7766,
  merged `577a9d0`. Unfinished riders were scored zero at the ride-out;
  `classifyField` ranks them by `s` desc after finishers, banks PLACE_PTS,
  holds a 90-tick pause. Seeded sim `[30,7,0,0,0,0]` → `[30,21,13,9,6,5]`;
  ssxcheck 382/382; prod chunk `SSX-XhKqjhSJ.js` `classified` ×5. Polish #7778.
- **#7752 WIP handoff (slot c, unpushed):** the snowline build exists as a
  local-only commit `cc746c8` on branch `forge/ember-snowline` (unclaimed) in
  worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-ember-snowline`,
  base `bea6d9f`; untracked `snowline-probe.mjs` at that worktree's root.
  Its browser-leg thresholds were calibrated against the wrong screen until
  #7758 landed — next lane: rebase onto main, `scripts/forge-claim.sh 7752
  <slot>`, calibrate via the probe, then ship. Never push `cc746c8` unclaimed.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (<slot>):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh` re-derived at wrap ~16:00Z; open-PR list corrected post-wrap)
- **Open PRs:** #7744 ARKANOID 1UP (#7741, slot d), #7766 SSX field
  classification (slot a — merged `577a9d0`, #7764 shipped), #7767 slot-c
  STATE wrap (merged `effc425`), #7779 slot-a STATE fold (in flight),
  #7543 EraHop DebugKit (draft). Mine: #7772 merged this session. #7761
  (slot e STATE wrap) closed superseded.
- **Ladder:** rung 3 feedback — #7753 (items 2-6 open), #7754 EMBERWOOD polish.
  Rung 4 — #7752 EMBERWOOD snowline, plus the released #7607/#7243/#7415.
  Rung 5 bug — #7760. The next slot re-runs the walk from the top.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524 — never wait on it.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7766 | `577a9d0` | **SSX field classification at the ride-out (#7764, slot a)** |
| #7772 | `a3a91e9` | **ARMOR OPTIONAL rampart geography (#7753 item 1) — this lane** |
| #7763 | `e0e5431` | **EMBERWOOD act-two reachable — edge-spawn clamp (#7758, slot c)** |
| #7746 | `6a7b4ca` | DOUBLE DRAGON WILLY, the hideout's machine gun |
| #7733 | `d9fc8d2` | EMBERWOOD valley floor (#7727) |
| #7751 | `bea6d9f` | ARMOR OPTIONAL ×2.08 cap rise |
| #7748 | `2fdf252` | art(simcity-min) brass conduit |

DEPTH: lane=e work=#7753 peak=191083 compactions=0

## Numbers (re-derived at wrap)
- `git rev-list --count origin/main` → **5324** (tip `a3a91e9`).
- CI `static` SUCCESS on #7772 head `60ac8a4`; `main-ok` at merge: nightly success.
- Prod: `ArmorOptional-PcjNGTqp.js` carries the section table (`capSeam` ×2,
  `414a5b` ×1); local build from the merged tree agrees.

## Harness & process (what this session proved)
- **A dead claim is only releasable when there is nothing to resume.** The
  resume rule needs a pushed branch; #7607's branch was pruned on merge, so
  "claim dead" + `game-queue` restored is the honest release — the stage
  rides the ladder again instead of squatting under a stale label.
- **Compare shots need a clean stage, not a lucky one.** Grace blinks the
  knight half the frames (mercy flash), shields and holy light draw rings and
  discs — the only clean invulnerability for a photo is taking the cast out
  of the snapshot, plus hiding the pad layer shot-side. The art pass then
  photographs the art.
- **A patch one step too bright is a slab.** The repair patch shipped round
  one as a light monolith; one step off the face stone with its own seam
  inside reads as masonry. Brightness is not contrast — grammar is.
- **zsh does not word-split unquoted variables.** A `for … set -- $ST` loop
  fed empty args to three shot runs; explicit sequential invocations are the
  safe shape on this box.
- **forge-merge wants a branch checkout and a number.** It refuses a detached
  HEAD, and a no-arg run from a detached checkout polls forever on `gh pr
  checks` with nothing to check. Wrap merges run in the wrap's own worktree,
  on its branch, as `forge-merge.sh <pr>`.
- **The checkout is not the board.** A stale detached main checkout — one
  commit behind origin/main — made this session's correctly merged wrap look
  lost; the "STATE collision" was a ghost read of the working tree, and a
  refile on a ghost would have cost a PR and buried the real tip. Re-derive
  from `gh` and `git show origin/main:STATE.md` before believing a merge
  failed.
- **A passing leg can pass straight through a bug (#7758, slot c).** The
  heart-gate leg's loop exited the instant the screen flipped to `ow-20` —
  one tick before the tick-0 bounce it was meant to catch. Transition gates
  must HOLD state after the transition (idle ticks, then movement), never
  just observe the flip.
- **A zero on the scoreboard is a mechanics gap, not a render gap.** The same
  seeded driver that finds the gap measures the fix: `[30,7,0,0,0,0]` →
  `[30,21,13,9,6,5]`, headless, before any browser ran.
- **mergeclean deletes the lane worktree after merging.** Post-merge proofs
  (prod bundle, labels, comments) must run from the main checkout or /tmp —
  nothing may depend on the worktree surviving. Prod verification without a
  local dist: fetch the prod index chunk, grep for the lazy chunk name,
  extract the minified function around a stable token (`nameT=140`) — CI
  hashes differ from local builds and constants are not folded, so
  numeric-literal greps fail.
