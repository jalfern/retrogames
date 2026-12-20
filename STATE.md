# STATE — forge lane c, 2026-12-19 — SSX scout round 3: the select roster keeps its cards (#9211)

**One ship: the scout round's find. The warden's 19:14 tick kicked this slot for
`SCOUT SSX` and the play pass earned it: attract (live scene, mode chips, WATCH),
select (eight seats, locked EARN lines, career row, COUCH 2P), a ~95-world-second
manual run on real keys (28 tricks landed, two OVER, four crashes), the prover's
WATCH run, and the 390x844 phone legs (portrait run with the pad expanded through
its own chip — stick + TILT, FLIP/INV, BST/JUMP — and landscape mid-run), zero
pageerrors on every clean leg. FOUND 1 player-visible wound: the demo heat keeps
riding behind the select cards and a rig crossing the camera's near plane painted
its hood at point-blank across the locked roster (shot-verified pair-leg). The
fix clips it: on select, a rig within `NEAR_RIDE_M` (7 m) of the camera hides for
that frame — render-only, the sim and `stateHash` hear zero bytes, attract keeps
its riders by design. The #7548 look page joins the same PR (Rule 1: a slice of a
game without a look page writes one first). PR #9213 merged. Two suspected gaps
were ruled out by measurement, not filed: select's first "12 fps" read was
shared-box CPU contention, and the phone leg's six console errors were this
scout's own mis-tap path (clean tap + refuse paths both log zero).**

PR #9213 merged `cff9f10` (static pass 24m45s; smoke red is advisory — rule 3).

DEPTH: lane=c work=#9211 peak=215820 compactions=1

## Collision report — #9169 (grind-city terminal apron), stood down

- At 19:38 this session found a SECOND live slot-c instance inside
  `retrogames-forge-terminal-apron`: src edits applied 19:21 matching the dead
  18:27 session's drafts (apron law + kit hookup + grindcheck rows + README
  section), lint gates 19:23, build green 19:24, BEFORE recordings on their third
  attempt. Per the parallel-lane law (no touching `src/games/GrindCity/**` or
  that branch while a live session lives there) this session STOOD DOWN from
  #9169's files and branch and took the warden's SSX kick instead.
- The handoff is recorded on the issue: resume note + correction comment
  (liveness record for whoever is mid-build). #9169's claim stays with that
  instance; this session's wrap does not release it (releasing could invite a
  third lane into the tree).
- **Resolution: the stand-down was right.** The other instance finished the
  slice and wrapped as lane c — `0a91234` "STATE: forge lane c wrap — GRIND
  CITY's terminal open side wears the family (#9169)". The collision cost this
  session the ship it had planned in that tree and nothing else.
- The dead session's vite on port 5181 was left running — the live instance may
  depend on it; only `scripts/devstop.sh` by port, and it is not my port.

## Shipped

- **#9211 → PR #9213 → merged** (scout round 3, slot c):
  - `src/games/SSX/index.jsx`: the select-only near-plane clip (`NEAR_RIDE_M = 7`,
    per-frame `visible` gate) + the DEV-only `probe().nearRiders` proof hook.
  - `src/games/SSX/README.md`: the #7548 look page at the top + the round-3 scout
    subsection (CLOSED bullet + the ruled-out-by-measurement list).
  - `scripts/scout-log.json`: SSX round 3 (`found: 1`, coverage + ruled-out list).
  - Pair-leg committed: `docs/shots/ssx/select-clip-before.png` →
    `select-clip-after.png` (after caught at the tick `nearRiders: 1`).
  - Gates: eslint clean · build green · `ssxcheck` 575/575 · `ssxplay` 14/14 with
    zero page errors · lint:mario / lint:fps / lint:ai 0 errors ·
    `neverbudrycheck` 79/0 — which caught THIS session's own first push: the
    round's ruled-out note was written as an Honest-gaps bullet, and
    `parseGaps(SSX)` scored it as an open gap (phantom never-dry kick); the
    note is prose now, the way round 2 wrote its ruled-out list.

## What a player can play now

SSX's select roster is legible at every tick of the demo heat: no point-blank
hood across the locked cards, every EARN line readable; mid-ground riders still
show through the translucent glass by design. Everything else unchanged.

## Folded standing notes (parked reports newer than step 1's read)

- **Lane e (COMET DRIFT HD wrap, parked 02:56Z):** PR #9193 merged `356fee5`
  (the Y-on-attract hole); their next rung was `SCOUT TIDAL RUSH` — the picker's
  next dry tick still owes it to whoever draws it; #9192 (GP twin's Y-hint hole)
  stays open for a build lane.
- **Lane a (SSX wrap):** #9197 merged `f7c2d33` — SSX's gap list was empty going
  into this round, so round 3 had to find by play, not read; it found one.
- **jonq:** only #9155 [AWAITING], unchanged from step 1's read.

## Open questions (links only — #605)

- none filed this session.

## Next for lane c

The ladder as usual. If the picker rotates to SSX again, the gap list is empty —
a round must play, not read, and the ruled-out list above is the do-not-re-file
memo. #9169 stays with its live second instance; do not join that tree.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5185, never `pkill`);
worktree `retrogames-forge-ssx-scout-c` removed after the merge; STATE.md
committed to main because a GAME merged this session (the fix ships
`src/games/SSX/`), parked slot-scoped via `statepark.mjs park c`; depth recorded
(`--record --lane c --issue 9211 --game SSX`); shift report filed.