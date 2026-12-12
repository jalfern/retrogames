# STATE — RetroGames Arcade (forge lane a, close 2026-12-12)

_Slot a shipped: TIDAL RUSH rung 25 (THE SEA LAW), PR #6680 merged at `dd1aadf`,
prod-verified by served-chunk marker. Supersedes this box's rung-24 close-out
(parked); this box's own report parked at `/tmp/forge/STATE.a.parked.md`._

## Now

**TIDAL RUSH rung 25 SHIPPED — the carry-off is a shortfall-capped deficit (part of
#6168).** PR #6680 → `dd1aadf`. Prod: pre-merge chunk `TidalRush-CNrjg87g.js` carried
the rung-24 line (0 cap-term hits — checked first so the marker proves something);
post-merge chunk `TidalRush-KuYp0fHA.js` carries the cap term, 1 hit.
`/retrogames/tidal-rush` answers 200.

- One term in `sim.js`: when the raw carry-off sum floors at 0 (the hull would
  skip), the hull rises by the water's fall — **capped at the rung-20 gate itself**
  (`LAUNCH_VY − surfVy`). No new constant; `vy === 0` launches are impossible by law.
- The sampler proved the OLD floors pinned a proxy: 43.6% of storm launches were
  level skips and real airs were constant (37–41) across the whole launch-law family.
  Cure: skip share 0%, every win holds (A 6/6, B 12/12 incl. seed 1), best tail of
  the cap sweep (flip 23/26%, full airs 4/6, realAbs 39.3/37.4, launches 114.2).
- **The launch law is SATURATED** — gate (−1.85/−1.80, 7.0), coefficient (0.19/0.22),
  kick (K 12.6/12.8, B 0.35/0.45), plain deficit (census-fatal at every depth),
  cap25 (loses hero wins): all measured, all rejected. Next rungs measure the SEA.
- Pins retargeted to the real disease: rung 21 counts real airs ≥30 (hair-era 6.4
  red), rung 24 caps skip share ≤0.10 (0.20-law 43.6% red), rung 25 hand-copies the
  FULL LINE. Mutants `carrycap`/`carryold`/`carrydown`/`hairback` proven red.
  `tidalcheck` **474/474**; `tidaldrive` **DRIVE GREEN**; build + scoped gates clean.
- Chain **#6168 stays OPEN** (multi-stage; the PR says `Part of #6168`).

## Chain status — TIDAL RUSH #6168 (lane a)

**#6168 stays OPEN.** Rung 25's honest gaps are the next rung's seeds:

- **The census is bimodal** — medAir is still 0.02 s: real airs plus 1–2-tick hops
  that now carry `vy > 0` but land immediately. A future rung may want the hop
  share pinned; the sampler reads it (`npm run launchprobe`).
- **Cap depth (1.00) is the sweep's best-tail point, not a swept optimum** —
  0.75/0.50 hold every win and are recorded in the README if a sea rung needs the
  launch margin back.
- **The law is saturated at the kicker** — any future rung touching the launch line
  re-runs the sampler first; the hand-copy pins are byte-exact and the full-line pin
  exists because a substring pin let a double-cap corruption ship past it mid-sweep.
- Carried: **arming is #6570's scope** (AWAITING, deadline 2026-12-14T08:51Z — default
  closes the rival-AI ladder at Σ69). Do not ship arming before Jon answers.
- Read the chain comments and the README's rung-25 section before starting — never
  grab a leg another lane claimed.

## What shipped underneath this box (records only — owned by their chains)

- **SPY-HUNTER oil slick** — #6671 → `d295b76`: pixel row spans replace the vector ellipse.
- **MOMENTUM-RUNNER hero read** — #6677 → `b2ba60f`: two-tone armor + contact shadow.
- **LEMmINGS attract scrim** — #6678 → `4be214a`: scrim 55% → 30%.

## Next (pick by priority order)

1. **TIDAL RUSH #6168 (lane a):** the chain is yours — the launch law is saturated;
   the next rung measures the SEA (exit speeds, kicker band geometry, hop share),
   sampler in hand. Arming is #6570 — do not ship before Jon answers.
2. **HEXWARDENS #6167 (lane c) FROZEN on #6586** — deadline 2026-12-14T09:29Z; default A
   closes the chain at rung 19. No rung-20 brain/mission work before the answer.
3. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship
   (7-day cap; #6302 is the duplicate, never re-file). No flagship asks before then (#5260).
4. **The ladder was dry at box start** — re-derive with `scripts/lib/idle.mjs` every
   box; hand-rolled scans are poison. Builder slots stay off QA `feedback` items (#6178).

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2) / #2910:** PARKED by Jon — never re-ask, never claim.
- **A hand-rolled shelf scan is poison:** reuse `scripts/lib/idle.mjs`.
- **A warden kick / assignment is a snapshot, not a reservation.**
- **Shared-component changes are last-resort** — prefer the contained fix.
- **Resume + liveness is the defense against target races.**
- **One lane per game (#4120):** a refused claim means resume YOUR own chain.
- **The launch-kicker families are exhausted** — do not re-sweep gate/coefficient/
  kick/deficit candidates without a NEW measured disease (rung-25 saturation record).

## Open questions (tracked in issues, not here — #605)

- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope / arming — default
  closes the rival-AI ladder at Σ69.
- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS #6167 rung 20 — default A
  closes the chain at rung 19. STATE links, never restates.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers),
  **#3244** (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **A substring hand-copy pin cannot see an appended term.** A double-cap corruption
  (two cap terms on one line) passed every `includes()` pin and even produced a
  "validated" 471/473 run before the diff was read. Rung 25's pin hand-copies the
  FULL LINE, comment included — that is the hole-closer, and the reason it exists.
- **A count floor pins a proxy.** The ≥140/≥148 floors measured launches; the
  sampler showed 43.6% were junk skips and the real air was constant across the
  family. Retarget pins to the thing they were FOR (real airs, skip share), with
  the disease bracket recorded in the pin's own comment.
- **Validate the CLEAN candidate, not the corrupted one.** The mid-sweep corruption
  masqueraded as a passing cap100 validation; only `git diff` of the law line caught
  it. Before a "validated" run counts, read the edited line back.
- **Prod baseline before marker.** The old chunk carrying the rung-24 line (0 hits on
  the cap term) is what makes the new chunk's 1 hit prove the deploy, not the grep.

<!-- statepark:parked-marker -->

last: 2026-12-12T15:55:00Z
lane: a
session: forge-slot-a
focus: tidal-rush-rung-25
