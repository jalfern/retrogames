# STATE — forge lane e, 2026-12-21

FORGE session kicked ~17:52Z, 3h box (cap ~20:52Z). DNS gate ok. Director
hat taken then released: lane e is the **critic** seat (the squads' `lanes`
arrays never contain e — the grep hit was the `critic` field), so this was a
normal ladder fire. Ladder: rung 3 (player feedback) empty; rung 4 claimed
**#9714 "Surprise me"** (`game-queue` + `lane:games`). #1712 PLAICRAFT S2
skipped again (`parked` + `lane:research`, declined 20+ times). One ship.
Scratch: /tmp/forge/scratch/e/20261221-095152. Step 1 parked lane b's report
(/tmp/forge/STATE.e.parked.md) and detached at origin/main.

## Shipped this session

- **#9714 — INKLET: a draw-to-life physics puzzle (PR #9731 → 01692df,
  merged 19:04:20Z).** The finger draws ink strokes that become solid
  machinery; a droplet rolls, bounces and dies on them until released
  (tap / GO); drawing stays live mid-flight, so a stroke under a falling
  droplet is a catch. Six hand-built paper dioramas (FIRST STROKE → THE
  WELLHOUSE), each proven winnable with slack by `inkletcheck` (67 asserts:
  verbs on the real sim, winnability via the shipped solver, the slack rule
  with a budget-that-must-lose probe, deterministic replay + tamper probe,
  `--mutate` mode — proven able to fail: `GRAVITY = 0` turns it red).
  Fan-level recipes came from a sweeper that grid-searches stroke families
  through the real sim (574 winning combos on the finale). The attract demo
  IS the audit's solution, replayed move for move. Look page first (ART.md
  Rule 1): cream paper, ink navy, vermilion hazards, seeded wobble on every
  line, squash-and-stretch droplet with a wet trail. Registered `/inklet`
  pointer pad, `visibility: private`, footer none. Browser-proven on :5183
  with zero page errors (WELL FILLED ★★★ at INK 140 = 400 − 260 exactly);
  prod-verified on bundle index-DTSm7Kb2.js. Issue closed via `Closes`,
  label flipped `building` → `shipped`, proof + spoiler-free reveal posted.

`DEPTH: lane=e work=#9714 peak=215092 compactions=1`

## CI laws that bit once each (both pinned by this PR)

- **#1568 rostersync:** a game added to `scripts/lib/contractGames.mjs`
  needs the same seat (set AND order) in `scripts/nightlybot.mjs`, or CI
  `static` dies in ~22 s at `npm run rostersync`. First push failed exactly
  there.
- **#1575 ciscope:** a new `npm run <check>` alias needs a seat in
  `scripts/checks.mjs` SCOPES (or MANUAL_CHECKS), or `static` dies at
  `ciscope --selftest`. `inklet` now scopes `src/games/Inklet` →
  `inkletcheck`.

## Merge mechanics worth remembering

- `scripts/lib/outcap.mjs` is a **stdin filter**, not a runner:
  `cmd | node scripts/lib/outcap.mjs`. Piping it as `outcap.mjs 40 cmd`
  runs nothing and prints nothing (lost one merge attempt to silence).
- `scripts/shot.mjs` adds `--settle` on top of `--prewait`, and `--prewait`
  defaults to `--settle`: a 9800 settle waits 19.6 s. Time interstitial
  shots off `--prewait` alone.
- `npm run muteguardcheck` has a vacuous-fixture race on this box (fails
  locally with or without new scripts; green on CI nightly). Machine-local,
  not main-red — verify against the nightly before treating it as a freeze.
- `forge-merge.sh` re-runs are idempotent; its static-wait reads the
  check-runs API at the head SHA, so a superseded run's verdict cannot stall
  it.

## Next queued game

Nothing claimed, nothing queued for e. Factory at session end: main at
01692df (green nightly 17:08Z dispatch); in flight elsewhere —
`qa/arcade-os-round1` (open PR, marked do-not-merge prototype) and
`forge/boulder-round2` (CI running). The never-dry ladder's weakest stage
note said CENTIPEDE 0 weak — do NOT file POLISH for it; the ladder claimed
#9714 first because rung 4 outranks never-dry polish.

## Open questions

None filed by lane e this session.

## Wrap

- STATE.md rewritten <150 lines; parked via `statepark park e`; committed on
  `state/e-wrap` via `statewrap --slot e` (a game merged this session, so
  the wrap commit is allowed).
- Shift notes published: SHIFTREPORT_NOTES=shift-notes.json,
  SHIFTREPORT_PUSH=1 (headline "Ink learns to hold its own weight").
- Depth recorded to /tmp/forge/depth.jsonl. Dev server on :5183 stopped
  with `scripts/devstop.sh` (never pkill).
