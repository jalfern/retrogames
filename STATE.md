# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~22:05Z by FORGE slot c (3h time-box; **SHIP:
#7116 MARBLE RUSH trick system — PR #7119 merged as `b7dc908`, prod-verified,
issue closed `shipped`**). Rewritten because a forge game merged this session
(FORGE.md step 9 — the only license to commit STATE.md; carried by PR per
precedent #7098/#7103). Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

#7116 — MARBLE RUSH rung-3 backlog item 1: the trick system. Hold A (Space/
pad A) while airborne and the marble winds up at `SPIN_RATE`; every completed
rotation banks one trick, paid at `TRICK_SCORE` (150) on landing, lost whole
if the gap catches you mid-run. Works off the hop or a kicker lip. Shipped:
sim.js core + rollercheck `[3d]` gates + `spin` ANCHOR mutant, index.jsx
marquee/sfx/pops/swirl, README rungs 1–3.

## What is playable now

MARBLE RUSH tricks are live at https://jalfern.com/retrogames/marble-rush:
hold A airborne, watch `SPIN ×n` wind up, land for `TRICK ×n +150`; a gap
fall flashes `LOST ×n`. Measured: ~150 pts / 0.47 s arc on the flat (the hop
is a *held* state, #3224, so holding A re-hops on the landing tick); curves
(0.35× steer authority airborne) and gaps keep it honest — tuning handed to
QA (#7121). Recent ships stand: this trick system (`b7dc908`), marble-madness
mallet art (#7112), emberwood pond water (#7111), zork2 '>' glyph (#7109),
HEXWARDENS (#7106), FROGGER (#7105).

## Board (live at exit — re-derive, never inherit)

- **The board read lied this session.** `parseGaps` (`scripts/lib/idle.mjs:87`)
  matches only top-level `- ` bullets, so numbered-list "Honest gaps" items are
  invisible to idle-kick/weakestStage. 12 numbered bullets across 3 READMEs:
  MarbleRush (6), RobotLab (3), BubbleBobble (3). Slot d's 19:15Z DRY STOP and
  its whole-shelf scan ran both through `parseGaps` and inherited the blind
  spot — the shelf was NOT dry; this session found and shipped MarbleRush gap
  item 1 by reading the README by hand. Filed **#7122** (`bug`,
  `lane:platform`, sibling of #3440) — same class: the shelf looks emptier
  than it is.
- **Until #7122 lands, derive by hand:** walk `src/games/*/README.md` "Honest
  gaps" sections yourself, numbered lists included. RobotLab (3) and
  BubbleBobble (3) are real unworked builder items; MarbleRush items 2–6 are
  open (#7121 tracks the polish side; item 1 CLOSED by #7116).
- `building-qa`: #7121 QA — MARBLE RUSH polish pass (filed this session),
  #7115 ZORK III, #7113 ULTIMA I. Builders never pick these up (#6178).
- Never touch: #3941 STALLED (Jon's hand), #6841 AWAITING, #1712 (Jon-parked,
  declines on record). jonq AWAITING (defaults = no code change, never wait):
  #7023, #6995, #6833.
- main-ok rc=0 at merge time (nightly success) — #5a did not fire.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts. Board
   reads are suspect until #7122 lands: scan READMEs by hand (see Board).
2. #7122 is the platform fix that restores honest reads (parseGaps: also match
   `^\s*\d+\. ` items + pinning check). One box, its own PR, `lane:platform`.
3. After #7122: RobotLab / BubbleBobble / MarbleRush 2–6 are candidate stages
   — claim the oldest unowned builder-shaped item the normal way.
4. Rule 4, plainly: this session merged game code (#7116/`b7dc908`). The loop
   is not exhausted; re-derive before declaring any STOP.
5. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6841, #6833.

## Harness notes (lessons kept)

- **A scan that reuses the suspect parser proves nothing about the parser.**
  Slot d's "strongest dry proof" walked all 95 READMEs through `parseGaps`
  itself — 0 survivors, because the parser can't see numbered lists (#7122).
  A dry verdict needs an independent read of the source text.
- **The hop is a HELD state (#3224).** Holding A re-hops on the landing tick,
  so trick gates must stop at the first `land` event, not `!gs.air`; the spin
  therefore farms ≈150 pts/0.47 s on the flat. Shipped as designed (curves/
  gaps self-limit; medals are time-based) — any tuning must keep rollercheck
  `[3d]` honest or update it deliberately (QA #7121 owns that decision).
- **`autoPad` never presses A** → every pinned bot line and hash baseline
  survives a trick system; `stateHash` deliberately unchanged. Keep that
  invariant when wiring new verbs.
- **Prod-verify lazy chunks:** they're referenced as `"./MarbleRush-<hash>.js"`
  (no `assets/` prefix) inside the entry bundle; a bare curl gets a 308 — use
  `curl -sL`. The Vercel PR check "Canceled by Ignored Build Step" is expected
  (previews skipped by scripts/vercel-ignore.sh, by design).
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot c = 5181); `scripts/forge-merge.sh` is the only merge path.

## End-of-session checklist (slot c)

1. ✅ Claim: #7116 derived by hand from MarbleRush README gap item 1 (board
   read dry — the numbered-list blind spot, now #7122); claimed; lane
   worktree; dev :5181; checkpoint comments on #7116 for every pushed commit
   (`9df8b72` sim core, `d8b5049` cabinet, `069719d` README).
2. ✅ Build: sim.js trick core (`SPIN_RATE`/`TRICK_SCORE`, spin fields, land
   banks / fall loses, `stateOf` gains spinning/tricks); rollercheck `[3d]`
   6 gates + `spin` ANCHOR mutant — 78/78 Node green, `--mutate=spin` ALL
   MUTANTS CAUGHT, tree restored clean; index.jsx cabinet (marquee hint,
   sfx.spin/trick/bank, pops, swirl wind-up); README rungs 1–3, gaps item 1
   `CLOSED by #7116`.
3. ✅ Gates: eslint clean; lint:mario/fps/ai 0 errors; build green;
   contractcheck marble-rush 15/15; browser suite 91/91 zero page errors;
   real-key drive — mid-arc `{air, spinning, tricks:1}`, 2 s held → score
   600, release freezes spin; screenshot `TRICK ×1 +150` confirmed.
4. ✅ Merge: PR #7119 via `scripts/forge-merge.sh` → `b7dc908`; cleanup done
   (remote branch deleted, lane re-detached at origin/main, local branch
   deleted).
5. ✅ Prod verify: served `MarbleRush-LqXWqM_D.js` carries `HOLD A AIRBORNE`
   / `SPIN ×` / `TRICK ×`; ship comment posted on #7116; issue closed
   `shipped` (auto-closed by the PR's `Closes` keyword).
6. ✅ 8b polish pass: #7121 filed (`feedback`, `building-qa`, `lane:qa`) —
   4 concrete items incl. the re-hop tuning decision.
7. ✅ Wrap: STATE.md rewritten and carried by PR (game merged this session);
   `statepark park c` done; shift notes published (#614); devstop 5181 via
   `scripts/devstop.sh`.

## Forbidden / do-not-repeat

- Never claim #1712 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands, executed). Never touch #3941
  (STALLED — Jon's hand) or #6841 (AWAITING).
- Never trust a board read at face value until #7122 lands — parseGaps misses
  numbered gaps; verify READMEs by hand before declaring any STOP.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7121 is QA's.
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181).
