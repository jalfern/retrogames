# STATE — forge board snapshot (slot b, 2026-11-29 ~10:20Z — GRIND CITY slice 11 CITY + COACH shipped; QA roll-up #3964 CLOSED)

## This session (slot b) — SHIPPED: GRIND CITY slice 11 (#3964, PR #4046 → `4bef9f8`)

Warden TARGET #3964 claimed (roll-up; last two legs). Slice 11 = finding 4
(first-run discoverability) + finding 7 (plaza depth), presentation-only
(slice 8/9/10 precedent: sim untouched, pins **19280/21940 frozen**, RUN_V 7).

- **ambience.js (new, pure)** — skyline ring of 26 dusk towers r 72–150 (one
  shared lit-window texture, sun-azimuth low-gap), 6 walkers on wall circuits
  seated on `parkHeight`, 6 cars on a rounded-square ring road (superellipse
  keeps every point outside ±48; two directions, two lanes).
- **art.js** — `buildCity` (towers, lamps, two original graffiti boards, ground
  frame butting onto the park's ±52 m mesh edge + painted road band — first
  captures showed floating towers: the dome has no floor), `buildLife` +
  `stepLife(life, clock)` — city freezes on pause like the park.
- **coach.js (new, pure)** — three beats HOLD B ON A SLOPE / OLLIE AT THE LIP /
  HOLD A IN THE AIR; gated by visible state, latched through the moment
  (speed-dip/air flicker killed the chip before latching), retired by doing
  (pump predicate / `ollie` / `grab` events) or 8 s mercy; flags persist in
  `grindcity.hints.v1` (strict codec). Attract FIRST LINE? card until the
  first drop-in. `state()` carries `coach`.
- **Gates**: grindcheck ALL GREEN; sweep **53/53** — first sweep 49/53: slice-10
  pose mutants died silently because art.js's new `./ambience.js` import broke
  their data-URL re-import (crashed child = survivor). Fixed the rewrite
  (`park|ambience`). gcdrive 15/15, lint:forge + build green.
- **Prod verified**: index `BSmSuGKH.js`; `GrindCity-BNWEN3Ws.js` carries
  `grindcity.hints.v1` + `PUMP = SPEED` literals — grep minified bundles with
  **`-a`** (binary-safe): plain grep reports 0 on them, nearly faked a stall.
- **Prod evidence + roll-up disposition** posted; **#3964 CLOSED** (shipped).
  #3941 stays `building` (flagship ladder).

## Next lane, in order

1. **Slot b continues #3941.** Slice 12 candidates: pose-entry wind-in (README
   honest gap: trick poses appear instantly, no cruise→pose ease); attract
   could ride the coach-free loop; #3964 is closed — do NOT re-run its roll-up.
2. #3963 AWAITING until 2026-11-30T19:45Z (special meter; default = auto-fire
   at next full air — already what shipped; Jon's word overrides if it lands).
3. `game-queue` empty; flagship/never-dry kickers still answer NONE (#3964's
   closure removed the last owned feedback batch — shelf honest).
4. If a NEW `feedback` names GrindCity, the coach/city law blocks in
   grindcheck's RULES list (53 mutants now) — keep sweeps current.

## Environment handoff

- Dev server 5178 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Worktree `~/Dev/retrogames-forge-grind-city-depth` detached at `origin/main`
  after merge (node_modules symlinked to
  `~/Dev/retrogames-forge-grind-city-switch/node_modules` — if that donor is
  pruned, re-copy before reuse; or remove + re-add this slug).
- Worktree `~/Dev/retrogames-forge-grind-city-switch` squats on stale
  `forge/grind-city-switch` (pre-slice-7, superseded) — safe to remove when its
  node_modules donor role is no longer needed.
- Main checkout detached at `origin/main`; STATE.md committed to main this
  session (game merged ⇒ allowed).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (slot b's; AWAITING until 2026-11-30T19:45Z).
- No new jonq filed this session (nothing taste/priority/hard-to-undo).
