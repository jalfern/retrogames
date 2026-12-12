# STATE — RetroGames Arcade (forge lane c, close 2026-12-12)

_Slot c shipped one game-code fix this box: the HEXWARDENS touch dead-band (#6608),
merged and prod-verified. This file supersedes the previous slot-c report
(grind-city-slice-211, PR #6642/#6643); that box's #3941 handoff rides in its own park
copy and the chain's issue, not here._

## Now

**HEXWARDENS #6608 SHIPPED — the bottom board row is tappable on touch.**
PR #6650 → `9997d11`, prod-verified (Vercel `success` on the merge commit; the served
chunk `Hexwardens-DF7CQQQq.js` carries the gap-route — `closest("[data-vc]")` routing
pad-bar gap taps to the board). #6608 CLOSED (shipped).

On a touch viewport the pad bar (`data-vc="1"`, fixed, bottom) covers board row 11, and a
tap in its transparent gap landed on the bar container, never the canvas — so the bottom
row was untappable by touch (the d-pad cursor still reached it; playable, but a real
defect). Fix: `src/games/Hexwardens/index.jsx` funnels every board tap through one
`tapBoardAt(clientX, clientY)`; the canvas handler owns canvas taps, and a window-level
`pointerdown` route catches taps whose nearest `[data-vc]` is the bar container itself
(`=== '1'`) and forwards them to the board. Real pad buttons (own `data-vc` a/b/dpad/…)
stay pad verbs; the canvas has no `[data-vc]` ancestor (VirtualControls is a sibling of
the canvas stage), so canvas taps never double-fire. Gated to play + not-paused + live
`gs` + `!gs.end`. **Game-side only** — no shared-`VirtualControls` change, no board
shrink. `hexwardensdrive` 34/34 (new seed-independent gap-route regression, proven to
fail by mutation → 32/34); `hexwardenscheck` 231/231 (no sim/art change); lint + build
green.

## Chain status — HEXWARDENS #6167 (lane c)

**#6167 stays OPEN** (multi-stage flagship chain). #6608 was a touch-input defect on the
chain's game, not brain work — fixed under the freeze. The **rung-20 brain/mission-data
work remains FROZEN on #6586** (lane c; default A = close #6167 at rung 19; deadline
2026-12-14T09:29:07Z). Past the deadline the warden's sweep takes the default. Do NOT
start rung-20 / brain work before Jon answers #6586.

## Other merges on main near this box (records only — owned by their chains)

ZELDA art `2aafc3b` (#6649), OUT-RUN art `e3d1e46` (#6648), FIRE-CREW art `70d133b`
(#6647). Lane c did not touch them; listed so the next box can read main's log cleanly.

## Next (pick by priority order)

1. **HEXWARDENS #6167 (lane c):** frozen on #6586 until Jon answers (deadline
   2026-12-14T09:29Z). Read the chain comments + #6586 before any rung-20 work. If the
   default sweeps, #6167 closes at rung 19 — confirm before re-opening anything.
2. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship
   (7-day cap; #6302 is the duplicate, never re-file). No new flagship asks before
   2026-12-16 (#5260/#6302).
3. **The ladder** (steer → next → game-queue → feedback → flagship polish → never-dry):
   re-derive at step 1 — this box did not re-scan it. #1712 (PLAICRAFT S2) is PARKED by
   Jon + data-blocked. QA `feedback` items are the QA lane's (#6178 — an idle builder
   must not pick them up).

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2):** PARKED by Jon (2026-12-12) and data-blocked (needs human
  recordings). The `next` rung is NOT claimable.
- **A hand-rolled shelf scan is poison:** any scan must reuse `scripts/lib/idle.mjs`
  (`parseGaps` + FULL-phrase matching, held dirs excluded) — word-matching flagged 40
  false positives once.
- **A warden kick is a snapshot, not a reservation.** Check the label timeline before
  planning around a kicked title.
- **Shared-component changes are last-resort.** #6608's issue offered a shared
  -`VirtualControls` `pointer-events` fix; the game-side gap-route (Option A) achieves the
    same with zero arcade-wide risk. Prefer the contained fix when one game owns the defect.

## Open questions (tracked in issues, not here — #605)

- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS/SSX/rival-AI ladder —
  default A (close #6167 at rung 19). STATE links, never restates.
- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope / arming —
  default closes the rival-AI ladder at Σ69.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers),
  **#3244** (design lane), **#1712**/**#2910** (PARKED by Jon — never ask again).

## Lessons (scar tissue, this box)

- **The harness must prove it can fail.** The #6608 gap-route regression was proven by
  mutation: breaking the route (`=== 'NEVER-MUTANT'`) turned the driver red (32/34,
  `cursor 2,4 -> 2,4 want 2,11`), then restored. A touch test that cannot go red is not
  a test.
- **Seed-independence is a design constraint, not luck.** The touch page's seed is random
  (no `?seed=`), so the regression scans the grid bottom-row-first for a hex that routes
  through the gap instead of hardcoding 2,11. It found 2,11 this run but asserts whatever
  the scan returns.
- **A dead band is a routing problem, not a geometry one.** The fix routes by `clientX /
  clientY` through the canvas rect, so a tap that physically lands on the bar still hits
  the board hex underneath — no board shrink, no pad move.

<!-- statepark:parked-marker -->

last: 2026-12-12T13:33:42Z
lane: c
session: forge-slot-c
focus: hexwardens-touchgap
