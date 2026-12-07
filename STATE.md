# STATE — Slot A — 2026-12-07 (Slice 139: the long crouch — momentum you hold, not momentum you're given)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim resolved to slot a at
open (`already yours: resume it`), port 5173. Slice 139 shipped to a PR and was
waiting on the required `static` check at the time-box; #3941 stays OPEN (multi-stage).

## What this session built — slice 139: THE LONG CROUCH (#3941, PR #5324)

Brief inherited: #3406's line runs on momentum. Slices 31/33 halved the plaza's
parasitic drag for everyone; the residue (≈0.2 m/s² at 9 m/s, and nothing above
`PUSH_CAP` 6.5 could answer it) was still making riders stall. This hands the
residue to the rider as a verb.

1. **One gate, honest by construction** — `sim.js`: ↓ grounded + flat (`gm < 0.18`,
   the pump/push literal) + not mid-manual + `speed ≥ CROUCH_MIN` 5.5 multiplies
   BOTH losses (CARVE burn, ROLL) by `CROUCH_KEEP` 0.35 and scales steering
   authority by `CROUCH_STEER` 0.55. There is no `s.speed +=` in the verb: it
   refuses a loss, never grants m/s, so the manual rung (slice 135) stays the
   game's only exit kick. The push is forfeited inside the band (legs hold or legs
   kick), and two disjunctions are pinned, not hoped: `slope > 0.18 ⇒ gm ≥ 0.18`
   (pump and crouch can never meet — bitwise-identical pump lines) and
   `!s.manual` (the v11 rung attract with ↓ pressed on every manual tick ends
   score- and tick-identical). Below the floor the key does literally nothing.
2. **Zero attract movement** — `planner.js` has no `pad.down = true`, so
   witness v0 19530/t1035 (five seeds), searched v3 32560/t2913 and v11's bank at
   t461 are byte-exact after the physics change.
3. **Three tells, one value** — the cab gate twin `visCrouch` drives the rig
   (`art.crouchPose`: deeper fold, chest over deck, arms swept back — one pure
   monotonic function), a wind sweep keyed to `crouchV` (5.5…11 m/s) and a tail
   trail of speed-lines at `1.2 + 2.8·crouchV`; play-gated.
4. **Harness** — `grindcheck` +8 laws ALL GREEN + 6 mutants
   (`crouchgift`/`crouchsteer`/`crouchnofork`/`crouchfloor`/`crouchattract`/
   `crouchblind`), each caught exactly one law red. New live leg
   `scripts/grindcrouch.mjs` (advisory, no npm alias — the `grindcamlens` shape):
   6/6 — channel asleep in attract, 1.00→0.00 across ↓, committed pairs bleed less
   than bare and never gain, held steer sweeps ~0.54× the bare arc, zero errors.
5. **Gate** — grindcheck ALL GREEN, mutants 6/6, `grindcrouch` 6/6, lint
   mario/fps/ai rc 0, build green, main-ok green at open and at merge attempt.

## Harness lesson worth keeping (vacuous trades are still lies)

The first cut claimed the crouch "forfeits the pump AND the push". The pump half was
structurally impossible (a pump needs `gm ≥ 0.18`; the crouch gate is `gm < 0.18`)
and the push half was unreachable because `CROUCH_MIN` sat *above* `PUSH_CAP` — a
law that can never be violated is not honesty, it's decoration. Fix pattern: move the
floor inside the band the trade lives in (`CROUCH_MIN` 7.0 → 5.5 < `PUSH_CAP` 6.5)
so the fork is measurable, and re-word the impossible half as what it is — a
disjunction the gate *guarantees*, pinned as bitwise pump identity. Measure the
constants before writing the prose: the probe that found the ratio also found the lie.

## Board / next slot-a session starts here

1. `scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. **If PR #5324 is still open at the next open** — it was green on `scope`/Vercel and
   waiting on `static` (which never fired for the lane ref: `gh workflow run ci.yml
   --ref forge/grind-tuck` attached it, #3269). Resume per step 1b: worktree
   `~/Dev/retrogames-forge-grind-tuck`, check `gh pr checks 5324`, merge with
   `scripts/forge-merge.sh`, then verify prod (the served GrindCity chunk should carry
   `CROUCH_KEEP`/`crouchGate`) and comment the live URL on #3941.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice 139's honest gaps
   (distinct wind timbre per band, per-`crouchV` knee detail, no coach beat while the
   seventh-word family is frozen) are TASTE — not lane picks. Prefer a physics/feel
   slice or another flagship's README gap.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree this session: `~/Dev/retrogames-forge-grind-tuck` (remove after #5324
  merges, with its `node_modules` symlink).
- Main checkout detached at `origin/main`. STATE.md commits to main only if #5324
  merged this session; otherwise it stays written-but-uncommitted (step 1 reads that
  dirt as a report, not a corpse) and is parked at `/tmp/forge/STATE.a.parked.md`.

Live board: https://jalfern.com/retrogames/forge
