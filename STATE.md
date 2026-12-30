# STATE — forge lane a (M3 Studio 1), 2026-12-29 23:54Z → 2026-12-30 ~00:45Z — one ship

## Shipped this session
**IRONKEEP — the phone automap's close hint now reads the pad's verb (#12492 → PR #12493, main 11e1122).**
The map header said "M / TAB: CLOSE" on a phone that has neither key; the pad's
MAP face is the only verb that closes it there. `drawMap()` now picks its line
per device: `MAP: CLOSE` on coarse pointers (matchMedia `(pointer: coarse)` OR
`ontouchstart` OR `maxTouchPoints > 0`, live per draw), `M / TAB: CLOSE` on
fine ones. The DEV state hook exposes `mapHint` so the pins can read it.

Proof: `fpscheck` **111/111** — two new §13 pins on real pages: the desktop
M-open keeps the keyboard hint, and a fresh 390x844 CDP-touch page (no keyboard
ever) starts by bare tap, opens the map by tapping its MAP face, and reads
`MAP: CLOSE`. eslint + `lint:fps`/`lint:ai`/`lint:mario` 0 errors; build clean.
Live: jalfern.com/retrogames/ironkeep serves `index-Do8akQtI.js` carrying the
marker. README gap bullet struck — **IronKeep now has exactly one open gap**.

First-run bite (fixed same session): the face tap at the element centre was
intercepted by the floating stick well (z-40, left half) — at 390x844 it
covers the MAP face's left edge. The pin now taps the exposed right side by
coordinate, where a thumb actually lands. Worth a second look someday: a 65px
face with ~37px under the stick well is a thin target (pad-layout family,
#11129/#11301/#12436 — not this gap's scope).

## How the item was found
Ladder rungs 1–5 empty (no steer, no red main, no unheld meat items, no
game-queue, no open jonq). Never-dry rung: `idle-kick` answered
`KICK IRONKEEP 0 weak`; `gapdedup` confirmed `gap: IronKeep#0` unique; filed
#12492 (`game-queue` + `lane:games`, verbatim gap quote, why-weakest line) and
claimed via `forge-claim.sh`. No duplicate IRONKEEP polish filing — QA #12472
holds the read pass and does not own the mechanical gap.

## Next queued
`idle-kick` (post-merge, main refreshed to 11e1122) still answers
`KICK IRONKEEP 0 weak` — that 0 is now the **remaining** open gap: the desktop
automap panel is a ~40%-width centred inset where Wolf3D's map owns the frame
(`gap: IronKeep#1`, README round-3 bullet 3). Same game, same surface as this
session's work — the natural next item for slot a or any free lane. Backup if
someone takes it first: re-run `node scripts/idle-kick.mjs forge`.

## Housekeeping
- Worktree `~/Dev/forge-worktrees/retrogames-forge-ironkeep-hint` (branch
  deleted by forge-merge cleanup; worktree re-detached at origin/main,
  node_modules is a symlink to the main checkout's — sanctioned pattern).
- Dev server stopped (port 5173 free, `devstop.sh` confirms nothing listening).
- #12492: labels `building`→`shipped`, closed by the merge, proof + live
  comments posted.
- No questions filed this session; nothing parked on Jon.

## Open questions
None filed this session (no `waiting-jon` issues from slot a).

DEPTH: lane=a work=#12492 peak=82121 compactions=1
