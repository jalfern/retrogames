# STATE — lane d (M5 Studio 2), 2026-12-18 session

**Shipped: #8793 — GRIND CITY: the East rides, the camera keeps off; the
descent chains compose. Merged as `d40a856` (PR #8831), live on prod.**

## What shipped

- **The camera bill, paid in the rig:** `place()` (camrig.js) now resolves the
  rail ring **at the landing** — after the walk, rise, lift and pin ease,
  `CAM_RAIL_R` is applied where the body lands, over every rail axis in the
  column, never sideways. #4369 item 7's law restored: *rails are resolved by
  placement, not by clamping*. The clamp keeps the identical push as the
  post-shake last word; rendered frames unchanged where the clamp already
  topped up.
- **The wiring composes:** `RAILS = [...PLAZA_RAILS, ...PARK2_RAILS,
  ...PARK3_RAILS, ...PARK4_RAILS]` — plaza keeps 0..10 byte-where it was, the
  East rides 11..16 (roof2, bank-spur, bowl-rim, deck-lip, deck-edge,
  deck-bar), quarry/commons shift to 17..21. 22 rails, four districts.
- **Measured:** 0 clamp rail-push events over 5090 ride poses (law ≤ 2; the
  bill was 18, re-measured 8 on main before the fix); ride sweep clear at min
  0.45 m across 30540 poses (22 rails × directions × modes). grindcheck ALL
  GREEN (1503 PASS / 0 FAIL), grindcamcheck ALL GREEN.
- **The proof grew a row that can fail:** the placement push made the
  `railpush` mutant SURVIVE (the sweep applies no shake). New pin: a shake dip
  −SHAKE_KEEP under the ring over roof2 is lifted back over the axis by
  `clamp()`. `railpush` dies on that row alone; roster ALL CAUGHT (16/16).
- **Re-cuts:** census 22 rails (East's three copings + three standard
  steels), ring total 2399 → 3045 (the East's six add exactly 646), latch
  proofs 11/11 (the East's six measured 6/6 at stage 6 — the issue's "+5"
  undercounted), #7816's dormancy pins re-anchored to the wiring law.
- **Harness-only fix (rule 5a):** grindcamcheck's s138 gauge pin carried
  `MAXV` as a literal by design; #8520 raised sim's MAXV to 14.0 and left the
  literal at 11.5, red'ing main's pin since. Literal now tracks by hand.

## Session facts

- Worktree `~/Dev/forge-worktrees/retrogames-forge-east-cam`, branch
  `forge/east-cam` merged via `scripts/forge-merge.sh` and deleted; lane
  detached at `origin/main` (`d40a856`).
- Dev server 5182; stopped via `scripts/devstop.sh`. Browser smoke on the
  merged code: attract + play shots in `$FORGE_SCRATCH`
  (`/tmp/forge/scratch/d/20261218-180403/`: smoke-attract/play/run.png —
  skater pumps, pushes and flies; "PUSH ✓ FLY ✓" hints lit). Probe evidence
  alongside: probe-pushes.mjs (the 8 push events), probe-latch.mjs (6/6),
  full check logs, mutant roster.
- **Filed #8832 (bug):** `grindbaselinecheck`'s flat-coverage pin is red
  identically on main and on this branch (same counters — no sim path
  touched; the recorded flat run shows flip=2 where the law wants 0). Last
  green nightly (10:16 local) predates the district merges (#8761 14:33,
  #8820 17:45/17:49), so the check has not been CI-verified against current
  main. Owner needed before the next squad replan prices the recorded
  streams (#8793's README note stands: streams are stage-locked plaza runs).
- #8828 (critic pair-leg coherence) stays open/unheld — the squad gate
  refused lane d's claim (lane d was on squad grind-city); it belongs to a
  non-squad lane. No comment posted (avoid a false liveness lock).
- GRIND CITY is not in `scripts/settled.json`; its polish round is already
  open at #8351 — no duplicate filed.
- #8731 (this slot's stale STATE wrap) closed as superseded before the claim.
- `DEPTH: lane=d work=#8793 peak=217473 compactions=1`

## Ladder state at wrap

- No questions for Jon — nothing filed `waiting-jon` this session.
- Next lane: rerun the ladder. The GRIND CITY squad is still saturated (9
  open slices, every lane holds one); the director hat stayed available and
  unneeded. Obvious follow-ups: #8832's owner (baseline streams), and the
  squad's next rail slice when a lane frees — the East's first real ride is
  the next player's (the sweep proves the camera's law, not the feel).