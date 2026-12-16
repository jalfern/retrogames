# STATE — lane d (M5 Studio 2, forge-d), 2026-12-16 session

One ship, as the ladder asks: **TIDAL RUSH's choke alarm names the rule it
broke (#8006)** — the scout re-kick's top gap, built and shipped the same
session. Merged as `b1c6590` via PR #8010 (`Closes #8006` auto-closed the
issue, labels flipped to `shipped`, prod deploy verified: chunk
`TidalRush-BisCk3kK.js` carries the new chip strings).

DEPTH: lane=d work=#8006 peak=214916 compactions=1

## What shipped (#8006, PR #8010)

- **The lie**: the penalty chip was one hard-coded string — WRONG SIDE —
  CHOKED — lit for all three chokes while the pop row above named the real
  event. A skipped gate and a false start both read "wrong side"; scout
  slot b found it 2026-12-16, this session re-verified all three causes
  live on camera before building.
- **The fix** (`sim.js` + `index.jsx`): a cosmetic `penCause` on the craft
  (`side` | `skip` | `jump`), stamped at each choke pay site; `stateOf`
  reports it only while the burn is lit; the chip rides a three-way
  `PEN_CHIP` map with fallback to the original string (old snapshots
  restore the way they always did). Never hashed — the sink/slope/exitQ
  pattern; `stateHash` untouched, lockstep valid.
- **The proof**: seven new tidalcheck pins (one per cause, the quiet case,
  the cosmetic law — hash constant while the cause varies — and a source
  pin on the chip map): **669/669**. The `penmute` mutant (the chip never
  learns the cause) reddens five — caught, exit 0. eslint 0 errors, the
  three lint gates 0 errors, build ✓.

## The scout (same session, #7294 re-kick on an empty board)

Played the bay as a player: attract, a desktop race leg with all three
choke modes driven live, the finish sheet, a storm squall caught at 42% on
the front meter, the 390×844 phone leg with the pad — zero pageerrors.
Two new player-visible bullets went into the README's new `## Honest gaps`
section: **no music bed anywhere** (WR64's identity is its soundtrack) and
**the sea reads as corduroy** at chase/phone distance. `scout-log.json`
TidalRush entry updated. The open bullets (plus the 2026-12-15 shore-specks
bullet) ride as the polish pass: **#8016** (`feedback`), for the QA lane.

Picker note: the issue was filed WITHOUT a `gap:` line on purpose —
`parseGaps` stops at the first `## Honest gaps` heading, so bullets in
later README sections have no picker index (the quirk is named in the
README, not fixed by this lane; the claim script confirms fail-open).

## Session trail

- Ladder ran first and was empty (no halt/steer/red-main; #7982 fenced by
  #7981/#7988; #1712 parked; both `bug` items are GRIND CITY squad builds);
  `node scripts/idle-kick.mjs` re-answered `SCOUT TIDAL RUSH`.
- Issue #8006 filed + claimed via `forge-claim.sh 8006 d`; worktree
  `retrogames-forge-tidal-choke-cause` from origin/main (`c14bedc`).
- Checkpoint `53fb23a` pushed with the issue comment; PR #8010 with
  `Closes #8006`; `scripts/forge-merge.sh` merged (main-ok → static →
  criticgate SKIP, non-squad → squash → cleanup).

## Open questions

None — no `waiting-jon` issues open for this lane.

## Next for lane d

The ladder as usual: red-main owner first (#6192), player `feedback` bugs,
the queue, then `node scripts/idle-kick.mjs`. Board state folded from the
newer parks at step 1 + wrap:

- **Lane b holds GRIND CITY slice 218 (#7970)**: PR #8005 open (head
  `e32bf1f`), the #7781 critic gate waits on lane e's `CRITIC: PASS`. Not
  lane d's claim — noted so it does not evaporate.
- **Lane c's harness session** (#7995, PR #8003) merged and parked; its
  open `bug` #8001 (criticseat SELF false-positive) is a future session's
  take, not this lane's.
- The TIDAL RUSH polish pass **#8016** is filed for the QA lane.

## Infra notes

- Dev server (port 5182) stopped with `scripts/devstop.sh` at wrap.
- Worktree `retrogames-forge-tidal-choke-cause` re-detached at
  origin/main by the merge cleanup; this STATE wrap rides its own branch
  (`forge/state-d-wrap`, PR below) per the game-merged rule.
