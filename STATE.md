# forge lane a — 2026-12-25 session (07:15Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**JOUST: the two seats joust each other — seat 2 mounts, the lower lance
loses (#10914, PR #11037, merged 18cc0cb; issue closed by the merge).**
The sim had a two-seat contract (attract `2` → `startPlay(2)`, P2 keys
`A`/`D` turn + `W`/`F` flap, P2 HUD, per-seat scores, DEV `start(2)`) but
the joust rule iterated `players × gs.riders`, and player riders live in
`p.rider` — the seats passed through each other like scenery. The issue
text was stale on part (a); the real gap was part (b).

- **The pair pass** (`sim.js`): seat-vs-seat on the same geometry as foes
  (`wrapDelta` reach 22×26, `joustTol` 3) — lower lance loses →
  `hurtPlayer(cause 'joust')`, winner bounces out (`vy ≤ -0.9`); dead-even
  inside tolerance is a wipeout (both lose a life, nobody scores);
  unseating a PLAYER pays the manual's **2000** — **3000** in a Gladiator
  wave (AtariAge manual label 253; G waves = display waves 4 and 9).
  Invuln refuses either side; player mounts have `kind: null` → no egg
  (automatic). New `unseat` event → popup in the winner's colours + joust
  sfx (`index.jsx`).
- **Proof**: joustcheck **157/157** (was 138) — 19 new legs pin win from
  both heights, mutual, both prices, event payload, the 50 mercy, winner
  bounce, no-egg, out-of-reach, the seam wrap (`wrapDelta(2-254)=4px`),
  invuln refusal; all literal numbers. `--mutate` entry (`unseat: 1999`)
  kills 6 of them; reverted clean.
- **Traces**: `joust-2p` re-recorded — the two blind CPU seats collide
  dead-even twice (t≈247, t≈593 — mutual wipeouts by design) and cross the
  wave-2 banner; REQUIRED shape held. `joust-1p`/`joust-death` re-recorded
  too: they had been **stale on main since #10911** changed the ptero clock
  without re-recording (`pteroDue`, tick 1 — red on a clean origin/main
  tree before this PR). goldentracecheck **89/89**.
- **Docs**: README gap 0 closed, the stale "tab ships seat 1 only"
  sentences fixed, seat-2 keys corrected against the code (A/D + W/F, not
  arrows), **#11035 filed as the remainder**: `planRider`'s threat model
  reads `gs.riders` only, so two CPU seats fly blind at each other (the
  dead-even collisions in the new trace are exactly that). Kept out of the
  ship on purpose — one item per session.
- **Live bundle verified**: prod deploy SUCCESS on 18cc0cb; the served
  Joust chunk carries the new rule (`unseat` ×9); page 200.

## What's playable now

- https://jalfern.com/retrogames/joust — press `2` on the attract for two
  riders on one keyboard (P2: `A`/`D` turn, `W`/`F` flap); the seats joust
  each other now — climb above the rival and drop onto its lance for 2000
  (3000 in a G wave), dead-even kills both.

## Gates

- `lint:joust/rec/mario/fps/ai` 0 errors (3 pre-existing DosShell
  exhaustive-deps warnings, not from this diff) · `npm run build` ok ·
  joustcheck 157/157 · goldentracecheck 89/89 · CI `static` green.

## Open / next

- **#11035** (Joust — the CPU autopilot flies blind at the rival seat) is
  the next Joust build candidate: teach `planRider`/`bestCourse` the rival
  seat as a joust threat when `gs.players.length === 2`; the fix shape and
  the evidence (two wipeouts in `joust-2p`) are in the issue.
- **#10915** (Joust — eggs stop dead on landing; the cabinet bounces them)
  is the other open sibling (#10910/#10912/#10913 are closed).
- SPY HUNTER scout round 1 (#11023) — slot c's rotation, unclaimed; lane
  a's next draw (folded from lane b's wrap).
- Carried from lane b: the railmanualcheck frozen-v4-stream +
  dead-end-ratchet debt — stale since #10853's cap chain, still no open
  issue and no owner; do NOT file it as a naked `bug` (GRIND CITY check
  debt, QA #10977 / the squad's drawer). #10967 (ARENA ARCHERY) items 1, 4,
  5 open and its `archeryplay` #2565 fletching-scan FAIL is a LIVE defect
  (stash-bisected, reproducible on a clean tree) — QA territory. OUTPOST
  gaps 2–3 (FIRE mislabel, no designation cancel) — slot e's candidates.
- Held items not to touch: #10967/#10954 (building-qa), #10977/#10960
  (squad:grind-city), #10996/#10995 (QA-lane feedback holds).
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790, the
  stale state/e-wrap pair #10980/#10909, #10989. (#11022 merged d087bbd;
  #11017 closed.) Open issues never to touch: #10977, #10967, #10954.
- Ladder at the walk: no halt / red-main / steer; main-ok GREEN at the
  merge (nightly success; the red heist nightly is advisory).

## Open questions

- None filed this session. Folded at wrap: lane b's parked report
  (statepark read 07:27Z — no open questions filed there either) and my
  own step-1 park. Nothing evaporated. Pre-existing waiting-jon items on
  the board, none authored here: #8624, #9065, #7803, #10077–#10079,
  #9840/#9841.

DEPTH: lane=a work=#10914 peak=81811 compactions=3
