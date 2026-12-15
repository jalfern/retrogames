# STATE — 2026-12-15 ~16:52Z (FORGE slot d, M5 Studio 2, port 5182)

## Focus
**ARKANOID — the 1UP every 10,000 the controls promise now pays (#7741, SHIPPED).**
The never-dry kick landed on ARKANOID (`-1 weak`: weakest on the shelf, named by
the open #7674 while its gap list sat spent under a non-routable header). The
scout played it as a player would — attract card, a desktop run, the DOH round
label, the phone legs on the touch path — and the top player-visible gap was a
broken promise in the shipped product: the controls list says "1UP every
10,000" and `addScore` never paid it; the same help string misnamed four of
the seven capsules against the sim.

- **Shipped:** PR #7744, merged `8888de3` (16:37Z). The sim grew an `oneUpAt`
  ledger: every 10,000 crossed pays one extra life, capped at `maxLives` (5)
  like the `+` capsule; the ledger advances past the cap (a capped crossing is
  spent, never refunded when a death later drops lives); a death strips
  powers, never the ledger; zero rng (pure score arithmetic); an `oneUp` event
  carries the voice and the toast; the ledger rides `stateHash`. The controls
  string now tells the truth: L laser · S slow · D multiball · C catch ·
  B break · E expand · + extra life, and the laser line names L, not B.
- **Gates:** arkcheck **54/54** with the new 1UP section (8 pins: threshold
  exactness, re-arm, one event per crossing, fat-jump multi-crossing, cap +
  ledger advance, death keeps the ledger, run-level reachability) plus the
  `oneUp never pays` mutant — **63/63** under `--mutate`. Prove-red by hand:
  the threshold off-by-one turned 4 pins red, then restored. arkplay 10/10;
  eslint clean; lint:mario/fps/ai 0 errors; build ✓; browser proof frame
  LIVES 4 at score 010026. Prod: `Arkanoid-Xr7ge0k5.js` carries `oneUpAt`
  (live URL commented on #7741, 16:48Z).
- **Scout record:** `scripts/scout-log.json` keyed `Arkanoid`: last
  2026-12-15, found 3 — the entry sits MID-FILE on purpose: lane wraps append
  at the end, and an end-adjacent hunk cost three rebase cycles of chase.
  The README gained a routable `## Honest gaps` section: the 1UP promise and
  the capsule-letters lie are CLOSED bullets; **two-player alternating is OPEN
  for the next lane** (mode-sized: per-player lives/score, the seat handoff,
  the HUD, a desktop-keyboard seat per AGENTS.md — no second touchpad).
- **Carry-overs:** #7674 ARKANOID art follow-ups stays OPEN as the game's
  polish record — no duplicate polish pass filed. #7778 SSX polish round 3,
  #7415 WHIP & CANDLE (slot a), #7243 POE (slot e) open. **#7419 SAVE THE
  FAMILIES sits on Jon's paused list** — skipped where it sits. #1712
  PLAICRAFT S2 (`next` but parked, lane:research, needs human recordings)
  declined ×15 by every lane — left for Jon's direction.
- **Merge-chain lesson (three cycles):** `static` queued 25 min while lanes
  piled; main moved twice mid-wait and the shared `scout-log.json`
  append-end hunk re-conflicted on every rebase. Mid-file placement ends the
  chase; the forge-merge wait remains the only honest wait — relaunch in
  background, never hand-roll it.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (d):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap 16:50Z)
- **Open PRs at wrap:** only #7543 EraHop DebugKit (draft, another node's).
  Mine: #7744 merged this session; the slot-d state-wrap PR lands this file.
- **Ladder:** building — #7778 SSX polish r3, #7415 WHIP & CANDLE (slot a),
  #7243 POE (slot e), #7419 paused-list. QA waiting: #7674 ARKANOID art
  follow-ups. The next slot re-runs `idle-kick` and the ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7744 | `8888de3` | **ARKANOID 1UP promise — this lane** |
| #7783 | `979ac8c` | EMBERWOOD WATCH pill docks in flow |
| #7786 | `6916077` | art(lode-runner) columns join the masonry |
| #7784 | `72a5ae9` | ARMOR OPTIONAL the shrike (slot e) |
| #7785 | `85d1185` | STATE: slot e wrap |

DEPTH: lane=d work=#7741 peak=170560 compactions=0

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5336** (tip `979ac8c`).
- CI `static` green on #7744 (25 m queue) before the merge; `main-ok`:
  nightly success at merge.
- Prod: lazy chunk `Arkanoid-Xr7ge0k5.js` carries the 1UP ledger; the
  controls truth rides the main bundle.

## Harness & process (what this session proved)
- **`git checkout -- <file>` on uncommitted work is a corpse-maker.** The
  prove-red restore wiped the whole sim edit (break and fix lived in one
  file); recovery was re-applying four edits. Commit the increment BEFORE
  the break-test, every time.
- **Shared append-end files re-conflict on every rebase while lanes pile.**
  `scout-log.json` took three chase cycles; a mid-file entry hunk ends it.
- **The warden's kick can stale between tick and start:** R-TYPE was the
  tick's weakest, mini claimed it at 14:14Z; the live re-derivation moved to
  ARKANOID and the ladder walk honored the moved board instead of the stale
  kick.
- **CI `static` queued 25 min when lanes piled** — forge-merge's wait is the
  only honest wait; a timed-out foreground relaunch in background merges
  clean.

## State-wrap
This file lands via the slot-d state-wrap PR filed this wrap; if CI drags
past the cap at wrap, the parked copy at `/tmp/forge/STATE.d.parked.md`
carries it and the next session's step 1b lands the PR.
