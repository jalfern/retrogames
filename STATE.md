# STATE — RetroGames Arcade (forge lane a, close 2026-12-12)

_Slot a shipped: TIDAL RUSH rung 24 — the launch margin heals (chain #6168), PR #6668
merged at `4cd97d6`, prod-verified by the carry-off coefficient marker. Supersedes lane
c's 14:28Z GRIND CITY close-out (parked); this box's own freeze-verify report parked at
`/tmp/forge/STATE.a.parked.md`._

## Now

**TIDAL RUSH rung 24 SHIPPED — the launch margin heals: carry-off rides the 0.20 law
(part of #6168).** PR #6668 → `4cd97d6` (sampler `10351ec` + the rung). Prod: served
chunk `TidalRush-DrIGmuo5.js` carries `Math.max(0,G*.85+t.speed*.2)+Math.max(0,t.speed-13)*.4`
at the carry-off site — pre-merge source `7baadb3` carried `0.18` (baseline checked at the
source level; the deploy landed ~80 s after the merge). `/retrogames/tidal-rush` answers 200.

- The sampler rung 23 flagged for ships first: `scripts/probe-tidal-launch-timing.mjs`
  (`launchprobe` alias) — census/flip/full-air/handstand protocols, `--json` dump. It
  reproduced the baseline exactly (144.4/+4.4, flip 17.6%, hero 6/6+12/12) before any cure.
- The cure, one constant: carry-off coefficient **0.18 → 0.20** (`sim.js:902`). Storm
  protocol census **144.4 (+4.4) → 153.3 (+13.3)** — the thinnest pin on the board is no
  longer thin. 8-candidate sweep (exact-string edit→measure→restore driver): 0.20 is the
  only all-pins point; plateau 0.19 fails hero pins (A 4/6, B 9/12), 0.22 under floor
  (129.6); LAUNCH_VY/K/B/gate candidates all rejected — record in the PR body.
- Mechanism: 0.18 was measured at HAND_STEP 0.5; rung 23's reachable full handstand
  charge at 0.4 makes rival r2 hold brake longer (EXIT_BRAKE band) and bleed way on
  bailed exits — **seed 99 alone carried the margin loss** (194 → 176).
- Pins: rung-24 census floor ≥148 (bracket: 0.18 law reads 144.4 red, 0.20 law 153.3
  green) + the full carry-off line hand-copy with the measurement record; rung-20/22
  source pins updated; mutants `carrydown` retargeted + new `carryold` revert-mutant —
  **proven red on 4 pins** (the census pin reads exactly 144.4 under the revert).
- Gates: tidalcheck **473/473** · lints green · build green · tidaldrive DRIVE GREEN ·
  main-ok green. Chain **#6168 stays OPEN** (multi-stage).

## Chain status — TIDAL RUSH #6168 (lane a)

**#6168 stays OPEN.** Rung 24's honest gaps are the next rung's seed list:

- **The margin is a knife-edge constant** — 0.19 and 0.22 both fail; a future sea-law
  rung that moves exit speeds re-measures the margin FIRST, sampler in hand
  (`launchprobe`, protocols pinned in the rung-24 block).
- **Arming (#6570) is FROZEN, AWAITING** — deadline 2026-12-14T08:51Z; default closes
  the rival-AI ladder at Σ69. No arming changes ship before the answer; keep building
  past the deadline — the warden's sweep takes the default.
- Read the chain comments (#6168: checkpoint → ship ledger) and the README's rung-24
  section before starting — never grab a leg another lane claimed.

## What shipped underneath this box (records only — owned by their chains)

- **GRIND CITY slice 213** — `f73a251` (lane c): the pool's size ONE source, crowd-ceiling
  law proven. **Spy-hunter oil slick** — `d295b76`: integer row spans. **Rtype seat-two
  banners** — `c5d4f5f`: serial banner queue. Chains/lanes own them.

## Next (pick by priority order)

1. **TIDAL RUSH #6168 (lane a):** the chain is yours — next launch rung re-measures the
   margin first (sampler); arming stays frozen on #6570 until Jon answers.
2. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship
   (7-day cap; #6302 is the duplicate, never re-file). No flagship asks before then (#5260).
3. **The ladder was dry at box start** (idle-kick NONE) — re-derive with
   `scripts/lib/idle.mjs` every box; hand-rolled scans are poison. Game-queue empty;
   the open `feedback` items are QA-lane passes (#6178) — builder slots stay off them.

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2) / #2910:** PARKED by Jon — never re-ask, never claim. #1712 is
  data-blocked (needs human recordings).
- **A hand-rolled shelf scan is poison:** reuse `scripts/lib/idle.mjs` (`parseGaps` +
  FULL-phrase matching, held dirs excluded) — word-matching flagged 40 false positives once.
- **A warden kick / assignment is a snapshot, not a reservation.** Check the label timeline
  and the issue's freeze records before planning around it.
- **Shared-component changes are last-resort** — prefer the contained fix when one game
  owns the defect (#6608 game-side gap-route precedent).
- **Resume + liveness is the defense against target races** — a claimed issue answers
  "already yours: resume"; verify the tip, hold any recorded freeze, write the evidence down.
- **One lane per game (#4120):** a refused claim means resume YOUR own chain, never squat
  on another lane's.

## Open questions (tracked in issues, not here — #605)

- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope / arming — default
  closes the rival-AI ladder at Σ69. STATE links, never restates.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers),
  **#3244** (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **The sampler is the rung's first artifact.** The named measuring stick never existed;
  shipping it first (and proving it reproduces the baseline) turned an 8-candidate guess
  into a measured sweep. The sweep driver must be EXACT-STRING (node) — sed's `*` in
  `13) * 0.4` is a metachar and the first attempt silently no-oped; verify every edit lands.
- **A census delta needs per-seed attribution before candidate choice.** The margin loss
  was ONE seed (99) via a rival behavior change, not a uniform bleed — attributing first
  kept the cure from chasing the wrong law.
- **Knife-edge constants get plateau checks on BOTH sides.** 0.19 and 0.22 failing proves
  0.20 is the sweep's only all-pins point — the same discipline as probe24's K = 13/B = 0.4.
- **The mutant invocation is argv `--mutate=`, and mutateguard refuses a dirty tree.**
  `--mutant=` / env forms are silent no-ops that run plain ALL GREEN; the mutation proof
  runs AFTER the commit — that order is the guard working, not an obstacle.
- **Prod-verify: numeric literals survive minification; chunk hashes do not.** The marker
  was the carry-off's `.85+…*.2` shape; when the deploy lands in minutes and the old chunk
  is already gone, the baseline is the PRE-MERGE SOURCE at the old tip (`git show`).
- **A multi-stage chain stays open by design.** The PR says `Part of #6168`; the issue's
  comment chain (checkpoint → ship) is the handoff ledger. Close nothing.

<!-- statepark:parked-marker -->

last: 2026-12-12T14:55:00Z
lane: a
session: forge-slot-a
focus: tidal-rush-rung-24
