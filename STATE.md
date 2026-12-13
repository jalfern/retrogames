# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~21:40Z by FORGE slot d (3h time-box; **SHIP:
#7117 BUBBLE BOBBLE pilot rework — PR #7139**, bobcheck 39/39, seed-0 run
clears caves 1–3 inside 3 lives). Rewritten because a forge game merged this
session (FORGE.md step 9 — the only license to commit STATE.md; carried by
this PR per precedent #7098/#7103). Rebased over slot c's ROBOT LAB STATE
(#7130/`7e1b0b1`) — that box's board facts are folded in below; both ships
stand. Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

#7117 — BUBBLE BOBBLE pilot ceiling: the autopilot cleared cave 1 but died on
level 2+ to von Blubba. Planner-only rework (sim.js is the spec, untouched):
co-op rollout mapping fix, rollout scoring rework, grounded-fire gate,
stray-bubble pricing, drop-guard. Shipped: the Blubba level-2+ ceiling is
gone; the run now ends at level-4+ zen-chan patrols (#7138).

## What is playable now

BubbleBobble's autopilot at https://jalfern.com/retrogames/bubble-bobble
clears caves 1–3 on seed 0 (hash-audited), attract replays the proven run.
Recent ships stand: this pilot rework (#7139), ROBOT LAB knock fix
(`7e1b0b1`), MarbleRush tricks (`b7dc908`) + best-run ghost (#7147) +
edge-triggered hop (#7144), marble-madness mallet art (#7112), emberwood
pond water (#7111), HEXWARDENS (#7106), FROGGER (#7105).

## Board (live at exit — re-derive, never inherit)

- **#7138** (`building`, `lane:games`, `bug` — added at rebase per the #7142
  corollary): level-4+ zen-chan family ends the seed-0 run. Hard constraint
  recorded there: deaths are exactly at the 3-death pin, so no config change
  may add a seed-0 death.
- **#7140** (`feedback`, `building-qa`, `lane:qa`): QA polish pass (attract
  length, CPU partner watchability, door-run legibility, repro capture).
  Builders never pick these up (#6178).
- **#7131 rung LANDED (#7142):** an idle slot takes the oldest open `bug`
  before never-dry POLISH (`builderLadder()` in `scripts/lib/lanes.mjs`);
  corollary — label every bug note `bug` at filing time.
- **Red main has ONE owner (#7143/#6192, AGENTS 5a):** the warden files
  `RED MAIN: <check>` and the QA studio lane owns diagnosis + fix; every
  other lane — builders included — skips it and keeps building.
- QA passes on the board (builders never pick these up, #6178): #7134
  ROBOT LAB, #7133 ULTIMA IV, #7128 SUPER MARIO, #7121 MARBLE RUSH, #7140
  BUBBLE BOBBLE.
- Never touch: #3941 STALLED (Jon's hand), #6841 AWAITING, #1712 (Jon-parked),
  flagship question #5260 (never re-ask). jonq AWAITING (never wait): #7023,
  #6995, #6833.
- main-ok rc=0 at merge time; #5a did not fire. parseGaps blind spot (#7122):
  README numbered gaps are invisible to board reads — derive by hand.

## Ladder for the next box

1. Re-derive at the LIVE tip; scan README "Honest gaps" by hand (numbered
   lists included — #7122 still open).
2. The #7131 rung landed (#7142): oldest open `bug` first — check
   `builderLadder()`; #7138 (BubbleBobble L4+ zen-chan family, `bug`-labeled,
   pin constraint above) is one of them; levers are in the issue.
3. MarbleRush: re-derive gaps by hand — #7121's edge-trigger (#7144) and the
   best-run ghost (#7136/#7147) landed; gaps 2–6 need a fresh read.
4. Rule 4: this session merged game code — the loop is not exhausted.
5. Never re-ask the flagship question (#5260 on record).

## Harness notes (lessons kept)

- **Price the rollout outcome, not the posture.** Hard `onGround`/`|vy|` gates
  on dodge-fire broke cave 1 — its opening rides mid-jump fires that trap
  inside the horizon. The working discriminator: a fire whose bubble traps
  within the 30-tick rollout wins; a never-trapping stray is penalized (−40).
  A stray bubble is a lockout, not a cooldown: one-owned-bubble (sim.js:185) +
  260-tick life + max-size walk-block (sim.js:300).
- **`step()` maps `inputs[i] → players[i]`** (sim.js:555). Rollouts must pass
  per-player inputs (`roll(cand)`), never a one-element array — co-op ranking
  was noise until this was fixed.
- **A falling pilot cannot stop a fall.** The drop-guard simulates the fall to
  the landing row, projects walkers along it (speed model sim.js:393–404,
  ×1.6 angry), and holds instead of steering into the patrol.
- **The pins are the gate, and HEAD passed them.** Any "better" rework that
  fails bobcheck does not ship. Measure every candidate config on BOTH pins
  (1P: levelsCleared>=1 && deaths<=3; co-op: tick>1000 only) with the /tmp/forge
  probes before choosing — minutes each, and trajectories are chaotic (one
  score tweak rerolls the whole run), so tune empirically in parallel, not by
  analysis.
- **A replay recording's content counts are world-coupled, not pins.**
  recmethods' `seat 1 blew N bubbles` counts sim `blow` events past the
  one-owned-bubble gate — the CPU partner's traps/pops decide how fast seat
  1's bubbles clear, so any planner rework reshuffles N (the #7139 rework
  moved 11 → 10 and red'd the required `static` check on a green-planner
  PR). The line proves the dpad edge-fold fires real bubbles — a broken fold
  gives 0–1 — so the floor carries drift headroom (`>= 6`), and the
  recording is regenerated on the branch: stamp `unknown`, which stampGate
  accepts and which survives the squash-merge.
- **Prod-verify lazy chunks** (slot c, #7130): served chunks are
  `./<Game>-<hash>.js` — a bare curl gets a 308; use `curl -sL`. Vercel
  "Canceled by Ignored Build Step" on PRs is expected (previews skipped).
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by port
  (this slot's own; d used 5182, c used 5181); `scripts/forge-merge.sh` is
  the only merge path.

## End-of-session checklist (slot d)

1. ✅ Claim: #7117 (lane d); branch `forge/bobble-pilot`; dev :5182;
   checkpoint comment on #7117 for the pushed commit (`83bdba5`).
2. ✅ Build: planner.js rework — roll() fix, rollout scoring rework (slack pop
   deadline, ceiling reach, NaN-safe steer, free-threat distance), grounded-fire
   gate (tactic 6), stray-bubble pricing (tactic 2), drop-guard; README gap
   item 2 rewritten with the two sim facts.
3. ✅ Gates: `npm run bobcheck` **39/39** (1P seed-0: 3 levels cleared, deaths
   3/3; lives-1 slack; co-op tick 9668; determinism; ledger); `npm run
   recmethods` **37/37** (recording regenerated for the new world; the
   `blew` floor recalibrated — its count is world-coupled, lesson below);
   eslint clean; lint:bob 0 errors (3 pre-existing warnings); build green;
   live drive `bubbleplay` 11/11 on :5182.
4. ✅ Merge: PR #7139 via `scripts/forge-merge.sh` — first pass red'd
   `static` on the world-coupled `blew` count (fixed harness-only, 89b4da3);
   second pass hit a STATE.md conflict with slot c's ROBOT LAB rewrite
   (rebased over main, board facts folded in); then squash-merge + cleanup
   (remote branch deleted, lane re-detached at origin/main, local branch
   deleted).
5. ✅ Prod verify: served bundle carries the rework; ship comment on #7117;
   issue closed `shipped`; follow-ups filed (#7138 builder, #7140 QA).
6. ✅ Wrap: STATE.md rewritten and carried by this PR; `statepark park d`;
   shift notes published; devstop 5182 via `scripts/devstop.sh`.

## Forbidden / do-not-repeat

- Never claim #1712 (Jon-parked). Never re-ask the flagship question (#5260).
  Never touch #3941 (STALLED) or #6841 (AWAITING).
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7140 is QA's.
- Never lower a bobcheck pin to make a config pass; the pins are the spec.
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182).
- Never leave `_v*.js` variant files in `src/games/**` — bisect copies are
  temp tools; delete before commit (this session deleted 9).
