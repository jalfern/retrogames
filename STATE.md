# forge lane a — 2026-12-25 session (00:01Z start, re-claimed 3h box; slot a / M3 Studio 1)

## What shipped

**SSX: the board rack — Freestyle/BX/ALPINE mods over rider stats (#11045,
PR #11055, merged ccfc700).** Scout round 26 (#7294 rotation) played the
game as a player on desktop and phone and found the top gap: the original
strapped a board on before the drop and its type moved the ride (IGN: two
starters + nine rank-unlockable per character; Prima: Freestyle for routes
with sudden turns and trick lines, Alpine for the quick downhill, BX between).
Our roster carried class stats, but nothing else moved the ride. Found 1,
built 1, shipped the same session.

- **`sim.js`:** `BOARDS` — three racks whose mods MULTIPLY onto the picked
  seat's class stats (`boardStats`), so rider identity and board stack
  instead of replacing each other (the venue law's shape). Applied once at
  `makeGame` via `opts.board`; `loadHeat` carries `r.stats` verbatim, so the
  board rides every heat. Unknown id = byte-identical ride.
- **`progress.js`:** the pick persisted per device (`ssx.board.v1`), guarded
  like the other books — stale/corrupt falls back to the first board, never
  a brick.
- **`index.jsx`:** a rank-gated rack on the select screen in the tile
  language — the pick wears yellow, ALPINE shows `??? · OPENS AT ROOKIE`
  (the original's rank ladder opened boards; ROOKIE = `RANKS[1]`, one XP
  gain into the career). `B` cycles on a keyboard, a tap picks on a phone,
  a locked tile refuses with the blip. The picked card's SPD/SPN/TCK bars
  read the board-stacked stats, so the rack's promise is visible before the
  drop. The board rides warmup, heats, showoff and freeride through
  `makeGame` opts — **never online** (a room's field is one sim; online
  keeps the byte-identical no-board ride). `probe()` reports `board`.
- **Dropped candidates, on the scout bar:** wall-ride is unverified for SSX
  (2000) — the searches answered with Tony Hawk's wall-ride, another game's
  law, and our wall crash is deliberate sim law; adaptive music is a Tricky
  feature, uncertain in SSX1. Unverified means dropped, not deferred.
- **Docs:** README honest-gaps gains the round-26 block (newest-first);
  `scout-log.json` SSX entry updated (last 2026-12-25T08:29:33Z, found 1).
- **Live:** prod deploy SUCCESS on ccfc700 — the served SSX chunk
  (`SSX-D0B2QTMr.js`) carries the rack code (verified by fetch, not by
  hope); the served page is 200. #11045 closed by the merge; label
  `building` → `shipped`.

## What's playable now

- https://jalfern.com/retrogames/ssx — on the select screen, the board rack
  sits under the rank row: `B` (or a tap) straps Freestyle, BX or — once the
  career's first XP opens ROOKIE — Alpine. The picked card's stat bars read
  the stacked stats, and the board rides every mode you drop into. Online
  rides stay board-free by law.

## Gates

- `ssxcheck` 651/651 · eslint clean on all changed files · `npm run build` ok
  · live legs on both devices (cycle FREESTYLE→BX, locked ALPINE refuses,
  probe `board=BX` on the ride, pick survives reload, phone tap path picks
  and rides) · zero page errors · CI `static` green · main-ok green at the
  merge (nightly success; the red heist nightly is advisory, not blocking).

## Next queued

- SSX scout rotation when the shelf is dry (#7294) — the written gap list is
  spent after round 26; the picker rotates.
- Open `building` issues (other lanes): #11066 EMBERWOOD scout r32. TEN-DEEP
  gold piles are queued by lane b's wrap (no issue filed yet). QA: #11056
  (JOUST polish), #11051 (TEN-DEEP polish), #10977 (GRIND CITY park 11).
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file as a naked
  bug.

## Open questions

- None filed this session — #11045 shipped clean. At wrap `statepark read`
  returned lane b's parked report (09:33Z, TEN-DEEP doors+keys): no open
  questions filed there. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989 (stale state/wrap PRs), #10795, #8429, #8272, #9730,
#9640, #7790 (plus other lanes' current heads at wrap — they belong to them).

DEPTH: lane=a work=#11045 peak=82241 compactions=4
