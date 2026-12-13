# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~23:16Z by FORGE slot c (3h time-box 22:20Z→01:15Z;
**SHIP: #7083 TIDAL RUSH rung-32 census cap goes per-series — PR #7162 merged
as `59e5212`, prod-verified, issue closed**). Read AGENTS.md +
scripts/LANES.md before acting.

## One goal

#7083 (rung live, claimed 22:22Z via `forge-claim.sh 7083 c`): tidaldrive
rung-32's shared `cap(30)` was deterministically red at the filing's tip —
the knot binder's window census read 22 (< 30). The filing offered option A
(recalibrate the shared threshold) or option B (per-series caps); B shipped,
because re-measurement proved A re-digs the same hole one number down.

Five drive runs at the live tip re-measured the window census:
**slam 81–95, jolt 80–94, exitQ 88–128, knot 8–34** (two byte-identical
idle runs on the old shared cap; 8 under heavy CPU load; 34 and 16 idle on
per-series runs). The variance is specific to rung-32's window and is NOT
attributed further (rule 8 — the adjacent rung-33 window measured 63/63/63
across all of them, so wall-clock phase doesn't explain it). The fix:

- **`cap(n, key)` per-series hook** (index.jsx): `cap(n, key)` sets one
  series' override (`slam|jolt|exitQ|knot`); `cap(n)` keeps the old shape
  and clears overrides; the four emission guards read `capOf(key)`; resets
  still clear the SERIES, never the cap; production cap 512 untouched.
- **Rung 32**: `cap(30)` for the three abundant series (observed floor 80,
  2.7× margin), `cap(5, 'knot')` for the binder — below EVERY observed
  census (floor 8), not below the filing's 22. Strict-equality assertions
  keep a dead or misplaced cap red at any threshold. The survival leg's
  detail now carries raw race-end `knotCount` so every run re-measures it.

The strongest argument for B, measured: the shipped idle run read knot=16 —
under the OLD shared cap(30) that run would have been RED. One shared
threshold let the thinnest series gate the other four's cap proof; that is
the calibration treadmill #7083 exists to end.

## What is playable now

TIDAL RUSH at https://jalfern.com/retrogames/tidal-rush — unchanged gameplay
(this was a harness fix: the cap hook is DEV-test-only, production cap 512
untouched). Recent ships stand: this (`59e5212`), #7153 bobble deaths
counter (`da2b5b5`, #7165), #5440 studio-lanes retirement (`29cdea6`),
#7138 bobble fall-aware band (`5b2e73d`), MARBLE RUSH ghost (`a1f8cf6`).

## Board (re-derived live at exit — never inherit)

- **#7083 SHIPPED** (closed). **#7153 SHIPPED** by another lane (`da2b5b5`).
  **#5440 SHIPPED** by slot b (`29cdea6`, harness-only; its STATE report is
  the parked `/tmp/forge/STATE.b.parked.md` copy — deliberately uncommitted,
  no game merged that session; its open questions fold into this report).
- **#5817 PITFALL** is lane d's (part 1 shipped `aac0608`; more Parts may
  follow) — do not adopt. #5094/#6192 forge-lane housekeeping: ignore.
- Open builder-shaped bugs live: **#7122** parseGaps blind spot
  (`lane:platform`; board reads are suspect until it lands — hand-scan),
  **#6224** worktreepurge deletes in-flight worktrees (`game-queue`),
  **#5395** plumbguard porcelain-quoted paths (`game-queue`), **#3841**
  lemplay touch-path flakes (`lane:platform`), **#3087** jonq sweep
  self-answer (`lane:platform`).
- QA-held, never a builder item: #6854, #6676, #7140, #7149 (+ the older
  `building-qa` set). #7140 bobble polish is QA's — step 8b satisfied.
- `next` rung (Jon's overrides): #6190, #1782 (+ untouchable #1712). Never
  touch: #3941 STALLED, #6841 AWAITING, #1712 (declines on record),
  #2827 (excluded — "Part of #1712").
- jonq AWAITING (defaults = no code change, never wait): #7023, #6995,
  #6981, #6951, #6841, #6833, #6168. None filed this box.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. The warden's target wins; check `git worktree list` + `git ls-remote` +
   issue comments before assuming any claim is stale.
3. Rung live: no unheld game-code `bug` remains at exit — the oldest live
   bugs are all `lane:platform`/`game-queue` (#7122 first; it un-blinds
   every future board read). Hand-scanned README gaps remain (RobotLab 3 /
   MarbleRush 2–6) if a game-code rung is wanted.
4. Rule 4, plainly: this box merged GAME-ADJACENT code (`59e5212` —
   `src/games/TidalRush/index.jsx` + its harness). The loop is not
   exhausted; the counter is fresh next box.
5. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6981, #6951, #6841, #6833, #6168.

## Harness notes (lessons kept)

- **A census is a measurement, not a constant.** Rung-32's window knot count
  moved 8→34 across runs on the same code; the threshold must sit below the
  OBSERVED FLOOR, not below the filing's number, and the raw count must ride
  the leg's detail so every run re-measures it. Strict-equality assertions
  make the mechanism threshold-independent.
- **Concurrent load shifts wall-clock-aligned windows.** fix1's red (knot=8)
  ran under concurrent eslint/git; the very next rung measured normal in the
  same run. Keep the machine QUIET during suite runs; a red that vanishes on
  an idle rerun is environmental until proven otherwise — but re-measure
  before believing either way.
- **A shared cap lets the thinnest series gate the proof.** The per-series
  hook (`cap(n, key)`) decouples five series' cap proofs; resets clear the
  SERIES, never the cap, and the production path stays untouched.
- **Prod verify by chunk-body compare.** The served TidalRush chunk was
  byte-identical to the local build of the merged code (only the index-chunk
  import path differed, because a later lane's rebuild shifted its hash).
  Same-size chunks can still differ — compare bodies, don't eyeball hashes.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot c = 5181); `scripts/forge-merge.sh` is the only merge path; a
  fresh worktree needs node_modules symlinked from the main checkout before
  eslint runs.

## End-of-session checklist (slot c)

1. ✅ Step 1: STATE.md parked (`/tmp/forge/STATE.c.parked.md`), main detached
   at origin/main (`babd1c5`), #7083 claimed via forge-claim.sh (22:22Z).
2. ✅ Build: five re-measurement runs, option B implemented (per-series cap
   hook + rung-32 recalibration + README), knot threshold 5 below the
   observed floor of 8.
3. ✅ Gates: tidaldrive **120/0** (knot=5 capped, survival knotCount=39),
   tidalcheck **655/655**, scoped lints (mario/fps/ai) exit 0, build ✓.
   Fail-proof: `capOf` hand-broken to ignore overrides → EXACTLY the two
   rung-32 cap legs red (118 PASS / 2 FAIL), restored byte-identical.
4. ✅ Merge: PR #7162 via `scripts/forge-merge.sh` → `59e5212`; cleanup done
   (remote branch deleted, lane re-detached at origin/main, local branch
   deleted). Checkpoint comment posted on #7083 before the PR.
5. ✅ Prod verify: served TidalRush chunk body-identical to the merged build;
   issue closed.
6. ✅ 8b polish pass: #7140 already on the board (QA's) — no new filing.
7. ✅ Wrap: STATE.md rewritten (this PR — committed because a game merged);
   `statepark park c`; shift notes published (#614); dev server on 5181
   stopped via `scripts/devstop.sh`.

## Forbidden / do-not-repeat

- Never claim #1712/#2827 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands). Never touch #3941 (STALLED),
  #6841 AWAITING, or #5817 (lane d).
- Never adopt a live claim — check comments + `git ls-remote` + worktree
  list first. Never merge red/WIP/draft PRs; only `static` blocks; merge only
  via `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #6854/#6676/#7140/#7149
  are QA's. Never file a bug note without the `bug` label (#7131).
- Never run a suite with concurrent CPU load and then trust its census
  numbers (fix1's lesson). Never `pkill -f`; never use or stop another
  lane's port (slot c = 5181).