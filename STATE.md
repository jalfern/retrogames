# STATE — Slot A — 2026-12-07 (Slice 138 shipped live — Grind City's ride looks its speed)

**Merged this session:** PR #5312 squash-merged to main at `a039263`, Vercel
`success` on the merge commit, prod verified (the served GrindCity chunk carries the
slice-138 gauge — see below). TARGET was #3941 (GRIND CITY flagship, slot-a-held);
claim resolved to slot a at open (last `FORGE (a)` comment >90 min stale), resumed it.
#3941 stays OPEN (multi-stage flagship — Part of #3941).

## What shipped — slice 138: THE RIDE LOOKS ITS SPEED (#3941)

Brief inherited: the flagship is at SSX-level; #3406 "need more inherent momentum,
i kinda stall out." Slice 137 sold speed on the RAIL (sparks + clang scale at the
bite); a flat bombing run still looked like a crawl. This closes it, honest.

1. **One gauge, two tells** — `rideJuice(speed)` (camrig): clamp/monotonic, saturates
   at `RIDE_FAST` 8.5 (< `MAXV` 11.5 so the whole span varies). Chase + attract cams
   read it: `camPose` dollies back (`+RIDE_BACK`·rj 1.6 m) and leads out
   (`+RIDE_LEAD`·rj 0.8 m); the render widens the lens (`+FOV_RIDE`·rj, 9°). The
   skater keeps size, the plaza streams past. `action`/`replay` keep fixed framing.
2. **Honest by construction** — a gauge, not a gift: the manual rung (#5233 domain,
   slice 135) stays the only exit kick. Zero sim change — RUN_V stays 11, replays
   byte-identical, sim.js never mentions rideJuice/RIDE_*/FOV_RIDE. Every grindcheck
   pin UNMOVED (v0 19530/1035, v2 20250/1231, v11 20512/1137).
3. **Harness** — `grindcamcheck` +6 laws (gauge honesty/purity, cruise dolly drives,
   mode gate, lens wires to the same gauge, honest-by-construction) + 4 mutants
   (`ridejuiceflat`/`ridebackflat`/`rideleadflat`/`ridebackaction`), each dies one law.
   `grindcamlens` browser leg 7/7: chase lens 76.8° crawl → 81.0° bomb, positive
   slope ≈0.9 °/(m/s), ceiling respected, action/replay fixed, zero page errors.
4. **Gate** — grindcheck ALL GREEN; grindcamcheck ALL GREEN, 16/16 mutants; lint
   mario/fps/ai rc 0; build green; main-ok green at open and merge.

## Harness lesson worth keeping (the cruise back-off ate the L4 rail-push bite)

The speed dolly lifts the *bombing* cam over the rail lip, so clean-ground rail
pinches stopped happening at cruise speed — two existing non-vacuity witnesses lost
their bite and `railpush` briefly SURVIVED. Fix pattern: re-key the witnesses to the
**crawl cruise** (`rideJuice≈0`, where the push-out actually lives) rather than
loosen the keep-off — the witness rail-block now bites over a crawl probe, the ride
sweep drives each rail at a bomb AND a crawl, and a new law holds the crawl cruise
`CAM_RAIL_R` off every rail (`deckedge @t95` 0.25 m). When a fidelity change moves a
pose, hunt which witnesses went vacuous and re-ground them at the regime the code
still exercises — never widen the tolerance.

## Board / next slot-a session starts here

1. `scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs` is
   the honest first read; `node scripts/statepark.mjs read` before picking. Claim
   TARGET if the warden names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173,
   `scripts/devstop.sh` to stop.
2. GrindCity #3941 remains slot-a-held — continue slicing. Natural next: the
   slice-137/138 honest gaps are TASTE (distinct timbres per rail, top-end spark
   colour, edge motion-blur) → not lane picks; prefer a physics/feel slice, or a
   flagship polish stage from another flagship's README honest gaps.
3. #5233 (rung kick magnitude) still AWAITING (deadline 12-09); the rung/rail/ride
   tells are all parametric so whatever magnitude Jon settles rides every voice.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktrees this session: `~/Dev/retrogames-forge-grind-city-lens` (merge-cleaned,
  remote branch gone); `/tmp/retro-pre138` was a throwaway prod-fingerprint build,
  already removed. Remove the lane worktree dir + its node_modules symlink whenever
  convenient.
- Main checkout detached at `origin/main`; STATE.md ships via this docs(state) PR (a
  title merged this session, so the commit is allowed).

Live board: https://jalfern.com/retrogames/forge
