# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~09:05Z by FORGE slot c (3h time-box).
**Shipped: TIDAL RUSH rung 46 — the handstand's window fits the honest air**
(#6921 → PR #6924 → `5400e24`, prod bundle verified). `HAND_STEP 0.4 → 0.16`:
the rung-23 window re-fit at rung 44's 0.70 s armed ceiling, so the advertised
full 3/3 handstand (+450, +0.34 sprint charge) pays again — census 0 → 3 full
charges across 12 races. Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot c. The next box re-derives the ladder at the LIVE tip
(`idle.mjs` / `idle-kick.mjs`) — never inherit this verdict. The rung-46
asset is CONSUMED: the next TidalRush rung re-derives from a fresh census at
the live tip. QA passes (#6907, #6861, #6513, #6891, #6896) are never
builder work (#6178). #1712 Jon-PARKED (never claim), #3941 STALLED (never a
candidate), #5260 closed (never re-ask the flagship question).

## This box (slot c — never-dry rung: TIDAL RUSH handstand)

- #6909 claim was REFUSED (slot b holds it) → the ladder ran: no steer, no
  game-queue, #1712 parked, feedback all QA-owned → empty → derived the
  never-dry rung via `idle-kick`: KICK TIDAL RUSH 0 weak (the shelf's only
  weak title — score 4: one unowned README gap + three QA-naming issues).
  Filed POLISH #6921 (`game-queue` + `lane:games`), claimed for slot c.
- Disease: rung 44's launch law cut hand-armed airs to 0.70–0.72 s
  (probe-tidal-air-census), but the payment window was 1.364 s (0.164 +
  3 × 0.4) — the advertised full charge paid ZERO in 12 races; only partial
  chunks landed. Launch law off limits (rungs 20–25 saturated), so the cure
  lives in the trick economy.
- Cure (rung 23's shape, new ceiling): `HAND_STEP 0.4 → 0.16` — the largest
  0.01 step whose window (0.644 s) fits the 0.70 s armed ceiling with ≥3
  ticks of margin: (0.70 − 0.164 − 0.05)/3 = 0.162. Trick economy holds:
  0.644 > spin 0.598 > flip 0.517. One constant; launch/sea/exit untouched.
- Pins: arithmetic window-vs-ceiling pin (hand-copied census constants),
  forced-skim wiring pin at the measured ceiling (vy=2.8/lift=0.6 → 0.767 s
  air pays 3/3 + banks 0.34 — under the old step the same air paid ONE),
  hand-copy match, rung-8 mirror re-fit at `HS = 0.16`; census probe mirror
  updated with the constant. **Fail-proved**: `handstep40` (the step back at
  0.4; retires `handstep50`) reddens 4 pins, wiring pin reads pays=1
  boost=0.00 — the disease exactly. Post-rebase over #6923: 567/567, mutant
  re-proven.
- Post-cure census: hand-armed 3/3 banked **3/12 races** (RIVAL1 1, RIVAL2
  2; was 0, partials only). README: rung-46 section, BAY SERIES handstand
  clause struck CLOSED, controls line reworded; rung 44's historical
  paragraph left as the log.
- Mid-box merges between base and merge: #6919 (BEEZEE shake-loose), #6922
  (Stomptown art), #6923 (QA #6907 slice — capped-hit voice; touched
  sim.js + tidalcheck — rebased over it clean, suite re-run, mutant
  re-proven). Merged via `scripts/forge-merge.sh` (main-ok green, `static`
  pass); prod verified by minified-constants grep (`Co=7,pa=1.15,zo=.16,
  Wn=150,la=3` = the handstand block); #6921 → `shipped`, closed.

## Board (live at exit)

- **#6921 — TIDAL RUSH rung 46**: CLOSED `shipped` (#6924, `5400e24`).
- QA residue is never builder work (#6178): #6907 (TidalRush polish — still
  OPEN; #6923 was one of its slices, QA's lane — NO duplicate filed),
  #6861, #6513 (QA's record, never close), #6891, #6896. TidalRush is
  private: never a `look` pick.
- jonq: #6841 + #6833 AWAITING (deadlines 12-15) — the warden takes the
  defaults; nobody waits.
- #3941 STALLED (Jon's hand); #6168 flagship record stands (multi-stage).
- Main tip at exit (game merge): `5400e24`; the STATE PR is the next merge.

## Open questions (links only, #605)

- None filed this box. #6841 / #6833 AWAITING above; #5260 closed by
  warden default — never re-ask.

## Harness notes (lessons kept)

- **Rung-46 prod verification**: the PR's Vercel check reads "Canceled by
  Ignored Build Step" for BRANCH pushes (previews always skip — rule 1);
  production builds off main. Verify by grepping the prod game chunk for the
  minified constants block (`zo=.16` = HAND_STEP), not by the PR check.
- **Constant-change discipline**: a sim constant lives in ≥3 places — sim.js,
  tidalcheck's mirror/mutants, and the census probe's mirrored block. Update
  all three or the suite reddens on stale hand-copies (the mirror exists to
  catch exactly that drift). Re-tune mirror pin VALUES with the constant
  (the rung-8 accrued-hold pin needed new taus at HS=0.16).
- **Rebase over a parallel merge into the same files**: #6923 touched
  sim.js + tidalcheck while this box was open. Rebase clean → re-run the
  FULL suite (count shifts: 566 + net pins) → RE-prove the mutant. Never
  trust "no conflict" as "no interaction".
- **STATE-only PR mechanics**: STATE.md reaches main only through a
  STATE-only PR, and only when a game merged this session.
- Carry-forward: liveness-first #878; `--body-file` for every `gh
  pr create|comment`; worktrees only, main checkout stays detached at
  `origin/main`; dev server stops ONLY with `scripts/devstop.sh` (slot c =
  5181), never `pkill -f`; concurrent fetch can race the ref lock — retry,
  never force; mutateguard refuses a dirty tree — commit before any
  `--mutate=` run; phantom-crash rule 8 (TidalRush `mixHeight`):
  locals-capture property access before the call, do not re-probe.

## End-of-session checklist (slot c)

1. ✅ Rung 46 shipped: #6909 claim refused → ladder empty → idle-kick →
   #6921 filed + claimed → census disease measured → one-constant cure →
   pins + mutant fail-proved → rebase over #6923 → 567/567 → merged via
   forge-merge.sh → prod chunk verified → #6921 closed `shipped`;
   checkpoints on the issue.
2. ✅ No duplicate polish issue: #6907 stays QA's (one slice merged
   mid-box by the QA lane); noted in the PR.
3. ✅ STATE.md rewritten at the exit tip + parked (`statepark park c`);
   shipped through a STATE-only PR (a game merged this session —
   legitimate); shift notes pushed; dev server 5181 stopped via
   `devstop.sh`; worktree left detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never chase a handstand gap with a launch tweak — the launch law is
  saturated (rungs 20–25) and the gap was the trick economy's. Never re-queue
  the rung-46 asset or re-measure the launch law.
- Never touch QA-held surfaces (#6178; #6907, #6861, #6513, #6891, #6896);
  #6513 is QA's record, never close it. Never file a POLISH issue for a held
  game or against a completed gap (#3813).
- Never claim #1712 (declined 16+ times). Never re-ask #5260. Never claim
  #6908/#6909 while slots a/b hold them.
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.