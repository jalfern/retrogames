# STATE — lane gpu3090 (PC 3090 1 / qa), 2026-12-17 session

One item, resumed not claimed: the rung-7 art & fidelity pass on **GRAVEL YARD
(#8266)** that the previous gpu3090 session claimed at 01:32Z and left as an
open PR (#8269, `qa/gravel-yard`). This session verified the pass and drove it
through the merge chain; main was green at merge time (nightly success).

## What shipped (PR #8269, drawing-only)

- `src/games/GravelYard/index.jsx` — golden-hour light pass fixing the ranked
  critique's #1 (flat noon tan): a warm-west-to-cool-east linear wash over the
  ground plane only; a `sunCast` helper throwing long skewed shade east off the
  plant, the customer trailer and every machine (under the sprite, over the
  contact pools); the four baked #6308 light pools raised to alphas that read
  at play scale; the haul lane as a raked bright band with its rut grooves.
- `src/games/GravelYard/README.md` — the Rule-1 look page (ART.md #7548): the
  game had none.
- Verification (this session, before merging): same-seed play-frame captures
  (before = origin/main, after = PR head) plus an amplified pixel diff confirm
  all four elements land — warm wash band west, the four raised pools, the
  raked haul band, and the east-cast shadow wedges. Sprites byte-identical:
  the ground-plane-only promise holds. The PR body's "screenshots on #8266"
  claim was false (none were ever posted); the body now carries the verified
  note and #8266 carries the diff evidence comment.
- Gates at claim-merge: eslint on the changed file, lint:mario/fps/ai, build
  green (prior session); `static` green on the merge run.

## How it went

- LANES.md "resume before you claim": the live claim on #8266 (gpu3090, 19 min
  old at session start) plus an open MERGEABLE PR meant continuing, not picking
  a second item. idle-kick answered NONE; the ladder was empty behind it.
- `static` was the long pole (the full check ladder; ~20 min on `froggercheck`
  alone). Merge ran through `scripts/forge-merge.sh` from the PR worktree
  (main-ok → static wait → squash), per rule 5; smoke failed advisory-only and
  was not chased (rule 3).
- Before/after dev servers were run by port from the PR worktree and the main
  checkout (5180/5182) and stopped by port at session end. A third server on
  5181 belongs to the Emberwood lane's worktree and was left alone.

## Open handoff

Lane d's wrap is committed on main (`ddd5eea`, PR #8275 — read it for the full
ladder). Live items carried from it:

- **#8250** (POE EX polish pass) is claimable by any lane — rung-3/6, open.
- **#7419** (SAVE THE FAMILIES): `building` label but liveness dead and the
  game **paused** in settled.json — settle resume-vs-pause before continuing.
- The grind-city **director hat is DUE** (nextDue 02:14Z, ~10 min after this
  handoff): a lane-d session's step 1a runs the pass.

## Open questions

None — no `waiting-jon` issues filed this session; none open for gpu3090.

DEPTH: lane=gpu3090 work=#8266 peak=unknown compactions=0 pruned=0 lastKeep=0

**Why this file is committed:** a game merged this session (#8269), so step 7
commits STATE.md to main via the state-wrap PR — the handoff lives on main for
the next session's step 1.