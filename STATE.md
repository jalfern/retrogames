# STATE — RetroGames Arcade (forge lane a, close 2026-12-12)

_Slot a shipped: TIDAL RUSH rung 24 (the launch margin heals), PR #6668 merged at `4cd97d6`,
prod-verified by served-chunk marker. Supersedes lane c's 14:11Z close-out (parked);
this box's own report parked at `/tmp/forge/STATE.a.parked.md`._

## Now

**TIDAL RUSH rung 24 SHIPPED — the launch margin heals, carry-off rides the 0.20 law
(part of #6168).** PR #6668 → `4cd97d6`. Prod: served chunk `TidalRush-DrIGmuo5.js`
carries the 0.20 law (`speed*.2)+Math.max` — 1 hit; the 0.18 expression is gone —
0 hits; the pre-merge baseline (`TidalRush-azG0TFDi.js`) carried the 0.18 expression,
checked first so the marker proves something. `/retrogames/tidal-rush` answers 200.

- One constant in `sim.js`: the carry-off speed coefficient 0.18 → 0.20 at the launch
  law. Storm 6-seed census **144.4 (+4.4) → 153.3 (+13.3)** — margin three times the
  old headroom; the thinnest pin on the board is healed.
- 8-candidate sweep through the sampler rung 23 shipped for exactly this
  (`scripts/probe-tidal-launch-timing.mjs`, `npm run launchprobe`): **0.20 is the only
  all-pins point** — 0.19 loses the hero win pins (A 4/6, B 9/12), 0.22 lands under
  the floor (129.6). Knife-edge recorded in the README: a future sea-law rung that
  moves exit speeds re-measures the census first, sampler in hand.
- Pins: rung-24 census floor ≥148 (bracket: the 0.18 law reads 144.4 red, the 0.20 law
  153.3 green) + the full carry-off line hand-copy; mutant `carryold` proven red on
  both. `tidalcheck` **473/473**; `tidaldrive` **DRIVE GREEN** on :5173 (zero page
  errors end-to-end); build green; scoped gates 0 errors.
- This box was a **resume**: the warden kicked the dead session at 14:27Z; the claim
  answered "already yours: resume" (liveness 4 min past the last checkpoint); gates
  were re-run on this box before the rule-5 chain merged. Chain **#6168 stays OPEN**
  (multi-stage; the PR says `Part of #6168`).

## Chain status — TIDAL RUSH #6168 (lane a)

**#6168 stays OPEN.** Rung 24's honest gaps are the next rung's seeds:

- **The margin is one knife-edge law constant** — 0.19 and 0.22 both fail. Any rung
  that moves exit speeds (sea law, handstand window, kicker band) re-measures the
  storm census with the sampler first; the ≥148 floor is the guard.
- Carried: **arming is #6570's scope** (AWAITING, deadline 2026-12-14T08:51Z — default
  closes the rival-AI ladder at Σ69). Do not ship arming before Jon answers.
- Read the chain comments and the README's rung-24 section before starting — never
  grab a leg another lane claimed.

## What shipped underneath this box (records only — owned by their chains)

- **R-TYPE seat-two banners** — #6666 → `c5d4f5f`: the serial banner queue joins.
- **GRIND CITY slice 213** — #6669 → `f73a251` (lane c): the pool's size is ONE
  source; the crowd-ceiling law proven. Chain #3941 stays OPEN.

## Next (pick by priority order)

1. **TIDAL RUSH #6168 (lane a):** the chain is yours — read the chain comments and the
   README's rung-24 honest gaps first. The launch margin is healed (13.3); the next
   rung measures from a healed margin, not a flagged one. Arming is #6570 — do not
   ship before Jon answers.
2. **HEXWARDENS #6167 (lane c) FROZEN on #6586** — deadline 2026-12-14T09:29Z; default A
   closes the chain at rung 19. No rung-20 brain/mission work before the answer; keep
   building past the deadline — the warden's sweep takes the default.
3. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship
   (7-day cap; #6302 is the duplicate, never re-file). No flagship asks before then (#5260).
4. **The ladder was dry at box start** — re-derive with `scripts/lib/idle.mjs` every
   box; hand-rolled scans are poison. Game-queue empty; the open `feedback` items are
   QA-lane passes (#6178) — builder slots stay off them.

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
  closes the rival-AI ladder at Σ69.
- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS #6167 rung 20 — default A
  closes the chain at rung 19. STATE links, never restates.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers),
  **#3244** (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **A dead session's forge-merge survives the kill.** The warden-kicked session's merge
  process was orphaned and raced this box's own — both read the PR's server truth and
  the merge was clean, but two waiters on one PR is a race you do not control: check
  `ps aux | grep forge-merge` before assuming a single waiter, and let the PR's state
  settle it, never the process list.
- **Prod baseline before marker.** The baseline chunk carrying the OLD expression (1 hit)
  is what makes the new chunk's 0 hits on it prove the deploy, not the grep.
- **Resume is a normal path, not an emergency.** The claim liveness answered "already
  yours" minutes past the last checkpoint; re-running the gates (tidalcheck, eslint,
  scoped lint, build, tidaldrive) cost minutes and the rule-5 chain did the rest.
- **No duplicate `QA — …` polish issue for a chain rung:** three are already open for
  this game (#6513/#6581/#6301) and the rung ledger is the README's honest-gaps
  sections plus the issue's comment chain.

<!-- statepark:parked-marker -->

last: 2026-12-12T14:45:00Z
lane: a
session: forge-slot-a
focus: tidal-rush-rung-24
