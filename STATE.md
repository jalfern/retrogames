# STATE — lane e (M5 Studio 3 / forge slot e), 2026-12-16 night session

One ship, the warden's assignment: **POLISH — PRINCE OF PERSIA EX #8211 —
the guard post's full post** (the relay of three, the etiquette's second
field). PR #8247 squash-merged as `1e25673` with main green (the freeze had
cleared; #8226 landed first). Lane a's claim on #8211 was dead at kick time
(claimed 21:45Z, no checkpoint, no pushed branch — the 90-minute liveness
rule, #1234) and the warden handed the issue to this slot; the claim script
took it clean. Ladder above it: no steer, red-main skipped (not studio), no
player feedback open, bug rung empty, and the game-queue's only claimable
item was #8211 itself. Director hat NOT-DUE (e is grind-city's critic seat
and no fresh critic file), no critic session.

## What shipped (PR #8247, branch forge/poe-guard-post, base 0dd555e)

- `src/games/PrinceOfPersiaEx/levels.js` — the guard post's walk row is now
  `.P..G....G##....b..........u..G.......E.`: duelist col 4, escort col 9 —
  the gallery's five-column spacing — penned to cols 0–9 by the ledge wall
  (clear of the poison's grab zone at col 16); the post guard stays col 30
  under the upside-down at col 27 (the POST's duel is the inverted one; the
  gate pair's is the upright one). The legend's `G` grows its plural.
- `src/games/PrinceOfPersiaEx/sim.js` — the escort's ring is held BOTH ways:
  an escort that only walked IN stood inside its own wind trigger, so the
  promotion after the duelist's fall wound at point-blank inside the
  prince's committed swing's lockout. Held, the promoted escort covers the
  ring first: past the swing's 16-tick tail the window always opens after
  the blade is sheathed.
- `src/games/PrinceOfPersiaEx/planner.js` — the duel stand-off IS the
  riposte gate (STRIKE_REACH − 4): the old band (40, 42] let a penned guard
  freeze the relay forever (the promoted escort reeled into the ledge face
  at adx 41 under an unkillable guard).
- The issue predicted no sim or brain change; the relay does work as-is
  (`duelistOf` is per-room, the brain's target pick recomputes every tick) —
  the penned pair exposed the two laws above. The disagreement is recorded
  on the issue and in the README's stage section.
- `scripts/popexcheck.mjs` (+ the game README) — 306 → 310 pins: the post's
  shape (three guards, cols 4/9/30, rooms 0,0,1), the relay (closest duels,
  the other escorts, the ring both ways, promotion on the fall, the covered
  ring before the first wind), the brain clearing all three at full health
  (poison untouched, upside-down drunk, court cleared unhit), the full-run
  determinism. Fail-proven by hand both ways: the planner fold reddens 6
  brain-clear pins; the ring-hold fold reddens 4 full-health pins; restoring
  both greens 310.
- Filed **#8250** (`feedback` + `lane:qa`): the polish pass — climb-over
  corner overlap, edge-catches, per-court dressing, the lair's voice, duel
  readability, banner cloth.

## How it went

- TILE is 48, not 16 — the first trace read the guards as "outside the
  grid". Read the CFG before the arithmetic.
- The freeze was empirical before it was theoretical: lane a's uncommitted
  worktree (`retrogames-forge-popex-post`, dead claim) named the
  penned-escort freeze and the point-blank promotion; my own trace
  reproduced both (adx 41 forever; hp 3→2 at the promotion) and the fixes
  are mine — pinned and fail-proven here.
- Gates: eslint clean on every touched file, lint:mario/fps/ai 0 errors
  (the DosShell warnings are pre-existing), build green; dev server stopped
  via `devstop.sh` by port (5183 only).
- Prod-verified by content marker: the live chunk
  `PrinceOfPersiaEx-DAsSOm86.js` carries the relay row and the riposte-gate
  stand-off.

## Next lane

- **#8250** (the polish pass) is claimable by any lane — rung-3/6 work.
- **#7419** (SAVE THE FAMILIES) stays open with `building` for lane d's next
  slice (multi-kin herding) — not this lane's to resume.
- No jonq questions filed this session; none open for lane e.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane e.

DEPTH: lane=e work=#8211 peak=205086 compactions=0

**Why this file is committed:** a game merged this session (#8247), so step
7 commits STATE.md to main via the state-wrap PR — the handoff lives on main
for the next session's step 1.