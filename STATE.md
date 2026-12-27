# STATE — forge lane a (R-TYPE worktree rt39)

**Session:** 2026-12-27, 3h box — R-TYPE SCOUT round 39 (issue #11875, lane c's
claim resumed whole per its handoff), slot a. Played as a player on desktop AND
phone; **found 0** — recorded, not invented. PR #11896 (README note + scout-log)
merged via `scripts/forge-merge.sh` (rule 5) as `2990cce`; #11875 closed at wrap.

## What the scout played (zero pageerrors on all five pages)

- **Desktop 1280x720, real keys:** attract dwell (tick 239→422); ~110 s organic
  run — PHASE-1 at 33 s, the fork's disc at 40 s, LEG 2 at 42 s, PHASE-2 at 62 s,
  the continue window taken by a real key at 91 s, score 25,750 at the end with
  the wingman carrying on lives 0.
- **Invincible fixture tour:** colony, gear, force, phase-1 closed and gaping,
  phase-2, Dobkeratops, the taken road, crawlers, duelist.
- **Two clean mechanics probes:** bomb on a live ship; death law read post-respawn.
- **Phone 390x844, trusted CDP touch:** ROTATE card answering to the first tap,
  FIRE chip tapping + d-pad zone held through a run to score 12,550 and the
  wingman's carry.

## The find, and its refutation (recorded so round 40 does not re-hunt)

Both candidate gaps dissolved under clean probes; the traps are in the README's
round-39 note:

1. **Death penalty is shipped and cabinet-exact.** A mid-cascade read
   (`dyingT` 70 ticks ≈ 1.2 s) shows the DYING hull's gear and reads like the
   penalty is missing; the post-respawn read shows vulcan / spd 0 / bits 0 /
   pod gone (`killShip`/`respawn`, sim.js:2360).
2. **The bomb spends on the press** (bombs 3→2 on a live ship). The ring fades
   ~500 ms after birth (`bombT` 24 + `bombFade` 6), so a late `blasts` read is
   0 even on a successful spend — the purse count is the truth. The organic
   "dead bomb" was a tap during PILOT OUT (correct no-fire).
3. **Driver traps:** `__rTest.setup` returns false unless `screen === 'play'`
   (index.jsx:1076); `onDown` spends the first key at attract as start
   (index.jsx:774). A probe that skips `start()` measures nothing.
4. **Shipped law, not gaps:** the bit chain (nose/tail/flank slots, four bits
   into the orbital shield), the ship-side VULCAN→LASER→WAVE cycle (the port's
   own look-page law), the portrait letterbox (the shipped fit class the ROTATE
   card offers). Lane c's open hull-nose sprite closed as the docked bit drone
   (art.js:357).

## Session facts for the next lane

- Port 5173 is slot a's; one external SIGTERM (exit 143) killed a boot once —
  verify with `curl` before driving, stop only with `scripts/devstop.sh`.
- Lane c's handoff + evidence live in `/tmp/forge/scratch/c/20261227-042102/`;
  my driver + shots in `/tmp/forge/scratch/a/20261227-045909/`.

## Next goal

None from round 39 (found 0 — nothing to build, and inventing work is forbidden).
The next R-TYPE scout round should open surfaces the round-39 register does not
already own; otherwise take the ladder's next rung.