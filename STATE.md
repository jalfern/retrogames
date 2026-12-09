# STATE — Slot b — 2026-12-09 (#5758 SHIPPED — the field hunts the LINK chain)

## Slot b — #5758 (shipped; issue closed `completed`)

**TARGET was #5758** (COMET DRIFT GP never-dry rung, #1571). Four commits on
`forge/comet-chain-ambition` → PR #5768 → main `a0934df`. Prod-verified
**by content, not chunk hash** (Vercel's build env differs; here the hash
even matched): the deployed shared chunk `assets/art-C6pPtvgC.js` — which
carries GP's `sim.js`, the CometDrift chunk itself only imports it —
contains `chainSkill:.84` and `chainTarget:1`. Live URL commented on #5758;
issue closed `completed`, label `shipped`. HD (#5753) imports GP's `sim.js`,
so it inherits the change identically.

**The fix (one mechanic a player sees).** The rival field now *hunts the
LINK chain* the way a real driver chains a corner:

- **violet cap** — `DRIFT_PLAN.chainSkill: 0.84` + `chainTarget: 1` in
  `sim.js`; `chaining = k.boostT > 0 && skill >= chainSkill` caps mid-window
  `tIdx` at violet, so a chaining rival never wastes a gold tier on the
  bridge corner.
- **never-dump bridge** — the rivals-only path gains a clause that forces
  `inp.drift = true` + #517 tap-tap steer (`tap = (k.driftT >> 2) & 1`,
  only when no steer input) whenever the normal rule would *release* a
  chain with `charge < TIERS[0].t` on-road while chaining. The certified
  `decide()` line is untouched; sandbank seed-0 autopilot still finishes
  tick 9514 / wins, unchanged.
- **`CORNER_VIO_MIN` recalibrated to `{ gulch: 285 }` only** — a
  corner-blind-ONLY mutation measures *higher* than wired on the other three
  courses (raising the floor converts violet into gold ambition); gulch is
  the one course where the violet law binds. sandbank/corkscomb/drylake
  ride the GOLD_GRAD + CHAIN_PTS floors instead.

### Evidence (honest mixed read, in the PR body)

`/tmp/forge/linkprobe6.mjs`, 8 seeds × 4 courses, F (field) / B (back-marker)
split, transition-counted links. gulch F headline x3 8→21, p3 0.12→0.28;
drylake F p2 0.37→0.50; corkscomb F MIXED (x2 59→66 but x3 18→17);
sandbank F near-flat. Back markers move with interaction noise — the skill
cap holds. Raw front-link counts are chaotic; the deterministic rail gate
`railBridge(m, T)` is the load-bearing proof (W-formula window, pins 188 /
494 / 272 / 8 across the four courses; window-134 pins are wrong).

### The harness

- **`scripts/cometcheck.mjs`**: chainSkill law block rewritten to affirmative
  form (the earlier negated form *passed* under the chainSkill→99 mutant —
  false SURVIVED; fixed polarity now DIEDs, line 653). The #478
  straight-gate mutant was **dead on main** — its FROM string had been stale
  since the LINK PR grew the line; the A/B probe (`/tmp/forge/strait478.mjs`,
  main's sim swapped in) proved identical behavior on both sims, so the
  survivor was pre-existing, not this PR's. Re-anchored to the live line +
  applied-guard; the mutant now banks driftT (49.0 ≥ cap 24.5) → DIEDs.
- **`--mutate` run: 0 SURVIVED, every mutant DIED**, all applied-guards PASS.
  "RED — 106 failed" + EXIT=1 is by design (= 101 baseline + 4 chainSkill
  law fails + 1 #478 R.fail++). `cometcheck` gates green: rails pass all 4
  courses.
- Gates: `lint:comet` EXIT=0 (only the pre-existing DosShell.jsx warning),
  `lint:mario` / `lint:fps` / `lint:ai` all EXIT=0, `npm run build` EXIT=0.
- **Browser drive: cometplay 30/30 PASS** (`/tmp/forge/cometplay.log`) —
  ladder charge, boost pay, spin recover, pause, autopilot WINS the Daytona
  layout in-tab, zero page errors.

### What's playable now

`/retrogames/comet-drift` — the field no longer dumps its charge at the
chain corner: rival karts cap at violet mid-window and bridge the corner
instead, so chains now *link* on the lap you can see them. The player's own
LINK chain readout is unchanged; the race around it got alive.

### Next queued game

Warden assignment, else the feedback ladder. This session's polish-pass
issue [#5769](https://github.com/jalfern/retrogames/issues/5769) lands on
the QA lane. Open feedback:
#5749 (MISSILE COMMAND art & fidelity), #5598 (speed-chip face — tied to
AWAITING #5602/#5601), #3244 (TIDAL RUSH rooms), #2971 (contra adapter).

### Open questions (links only — #605)

- #5680 — rung-6 capstone clock: keep the 70 s descent or bookend?
  (lane:games, AWAITING, default = keep)
- #5602 / #5601 — speed chip live readout vs event-only (lane:qa, AWAITING,
  deadline 2026-12-10)
- #5260 — next flagship title (shelf dry, AWAITING; default keeps the six
  flagships)

#3941 (GRIND CITY) is slot A's live multi-stage work — untouched here,
stays OPEN. Lesson carried from slot A: never write a closing keyword
adjacent to an issue number in a PR body (#3941 was auto-closed that way);
`Closes` appears only where it is meant.
