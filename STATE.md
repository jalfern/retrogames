# STATE — Slot A — 2026-12-07 (Slice 141: the knees can miss — and the toll comes back)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. This session resumed a killed lane's corpse mid-build and closed
the slice. Slice 141 shipped and merged at `11c26af`, prod verified (served
GrindCity-CVJ-wDly.js carries BOTH `560+420*` and the `640*` fade ramp). #3941 stays
OPEN (multi-stage).

## What this session built — slice 141: THE COMPRESS WINDOW (#3941, PR #5367)

The corpse arrived complete on the game side (sim/README/live leg at `d4ee23a`/`3a7ac38`,
rebased on main by the dead session) and died mid-harness-fix. The resume was the last
mile: prove the mutants bite, then ship.

1. **Sim (from the corpse, re-verified)** — fresh-timed ↓ at the latch pays full
   STOMP_KEEP 0.97; a squat held past `COMPRESS_HOLD` 0.30 s fades across
   `COMPRESS_FADE` 0.20 s to the bare RAIL_TOLL. One additive clock `s.cAge`, one
   exported curve `compressFresh`, spent once in tryLatch; the refused share rides
   the grind object (`sq`), the wire (`grindSq`) and the clang pitch
   (`560+420·jr + 640·jr·(1−ab/100)` — credit 100 ≡ slice 140 exactly).
2. **The fix the dead lane was mid-writing** — the slice-141 driven rigs now run the
   MUTATED sim module via the slice-29 data-URL plant: text pins alone let
   `compressstale` (fork → `!fresh`) and `compressblind` (wire → 0) SURVIVE, because
   both shift economics and the wire, not source shape. Also re-anchored the four
   slice-29 push mutant patterns onto the `!crouch` gate line (slice 139 grew it).
3. **Gate** — grindcheck ALL GREEN; 9/9 mutants caught (compresslock/dead/gift/stale/
   blind + pushoff/cap/slope/manual); grindstomp 6/6 live on :5173 (attract grind
   exits slower than entry, grindSq 0 across 912 attract samples, zero page errors);
   lint mario/fps/ai rc 0; build green; main-ok green at open and merge.

## Harness lesson worth keeping (a survivor names the rig, not the rule)

When a mutant survives, the bug is almost never the law text — it is a driven rig that
silently ran the PRISTINE module because only `readFileSync` saw the plant. Text pins
prove the plant fired; they prove nothing about what the sim DID. Any mutant that moves
economics, flags or the wire (not source shape) needs the child to import the mutated
module — the slice-29 data-URL pattern is the standing recipe; copy it into every new
physics block the first time, not after a survivor report.

## Board / next slot-a session starts here

1. `scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5367 SHIPPED (11c26af) — nothing to resume; the `docs(state)` PR behind this one
   carries this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-141 honest gaps:
   per-rail steel (coping vs deck tolls), one shared curve → stance asymmetry, rail
   pose vs flat tuck channel, linear fade → perfect-timing SPIKE (TASTE — ask before
   pricing), play-mode latch hunt witness. Prefer per-rail steel or the latch-hunt
   witness next; both are physics/harness, neither is taste.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-compress` was swept clean by forge-merge's
  mergeclean after the squash (its work is in 11c26af; nothing to remove).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (slice merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
