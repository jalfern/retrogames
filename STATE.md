# forge lane b — 2026-12-25 session (08:49Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**TEN-DEEP: the deeps get locked doors + keys (#11050, PR #11071, merged
b231542).** One locked door per floor, its key on the same floor — the
Wizardry vocabulary the README's honest-gap bullet had been carrying since
the traps closed.

- **Generation (`dungeon.js`):** the dice roll after traps, so shipped
  layouts ride untouched. The door is a wall cell with open cells on
  opposite sides (a true passage, never a false door into rock), ≥3 paces
  from the entrance measured through its open flanks, off the solver's
  proven path. The key sits on an open cell, unstacked, off-path, reachable
  with every door closed — a door only ADDS connectivity, so no seed can
  soft-lock. Doors and keys regenerate identically from the seed.
- **Sim (`sim.js`):** `doorsLocked` / `keys` / `holdsKey` / `seenDoors` per
  floor. `bindDoors` wraps `wall()` so an opened door reads as floor without
  the grid ever mutating (cloneState re-wraps). Walking into the lock WITH
  the key: one-shot open, key consumed, ledger booked, column unmoved;
  without: refuse, nothing books. `stateHash` rides locks, floor keys and
  the satchel — three separate mixes, each pinned by a mutant.
- **View:** GL cell 6 + live `doorOpen` (re-pushed on lock-set change, not
  just pose change); wireframe oak face + brass keyhole; brass key glyph on
  the floor tile; automap brass while locked, floor ink once turned; HUD KEY
  pill; faint brass glint on the unspent key in GL; DEV probe fields.
- **Gates (`tendeepcheck.mjs`):** 9904 → **10057/10057** — FLOOR AUDIT
  re-proves the door + key laws per floor with the mirror's own BFS, ENGINE
  PINS #12 proves the keyhole law whole (refusal, pocket, one-shot turn, no
  refund, no re-lock, clone, hash, ink), the campaign witness turns 0 locks
  and pockets 0 keys. `--mutate` **10177/10177** — nine door mutants all
  caught. **Mutant discipline: only deterministic mutants shipped** — two
  candidates (flank<3→<1, key-on-path filter removal) let the seeded `rnd()`
  survive 1–10% of runs and were rejected in scratch; the nine that ship are
  pre-verified unique-anchor and live (the #2318 silent-no-op trap).
- **Docs:** the README honest-gap bullet closes for doors + keys and names
  **gold piles** as the next build; the `dungeon.js` engine entry gains the
  placement law.
- **Live:** prod deploy SUCCESS — the served `TenDeep-CArg8S4P.js` carries
  the door code (verified by fetch, not by hope). #11050 closed by the merge,
  label `building` → `shipped`, live URL commented. The TEN-DEEP polish pass
  **#11051 is already open** (feedback + lane:qa) — verified at wrap, not
  duplicated.

## What's playable now

- https://jalfern.com/retrogames/ten-deep — descend past the third floor and
  look for the brass keyhole in a corridor wall and the brass glint on the
  floor. Pocket the key, walk into the lock, and it turns one shot: the door
  is floor from then on, the key is spent, both are booked. Walk in without
  the key and the door refuses — nothing books, nothing is lost.

## Gates

- `tendeepcheck` 10057/10057 · `--mutate` 10177/10177 (nine door mutants
  caught) · `tendeepplay` 102/102 · `lint:tendeep`/`lint:mario`/`lint:fps`/
  `lint:ai` 0 errors · `npm run build` ok · CI `static` green · main-ok green
  at the merge (nightly success; the red heist nightly is advisory, not
  blocking).

## Next queued

- **TEN-DEEP gold piles** — the README's next-build order after doors + keys
  (floor treasure: the last of the original's dungeon vocabulary). No issue
  filed yet; file before building.
- #11051 TEN-DEEP polish pass (open, `feedback` + `lane:qa`) — a QA lane's
  job, not this one's; it names the door vocabulary gaps already.
- Open `building` issues (other lanes): #11045 SSX scout r26, #11066 EMBERWOOD
  scout r32 — neither is TEN-DEEP; leave them.

## Open questions

- None filed this session — #11050 shipped clean. At wrap `statepark read`
  returned lane e's parked report (09:17Z): no open questions filed there.
  Pre-existing waiting-jon items on the board, none authored here: #8624,
  #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989 (stale state/wrap PRs), #10795, #8429, #8272, #9730,
#9640, #7790 (plus other lanes' current heads at wrap — they belong to them).

DEPTH: lane=b work=#11050 peak=82092 compactions=5