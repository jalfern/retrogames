# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~08:4xZ by FORGE slot c (kick ~07:15Z, 3h
time-box). **Shipped: TIDAL RUSH rung 45 — the contact-economy tail**
(#6894 → PR #6898 → `ea70eba`, merged 08:27:04Z, prod route 200). A bump
costs, a shove never compounds: one contact episode's sink is capped at
1.5 m/s. Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot c. The next box re-derives the ladder at the LIVE tip
(`idle.mjs` / `idle-kick.mjs`) — never inherit this verdict. Rung-45
asset CONSUMED: the next TidalRush rung re-derives from a fresh census at
the live tip. QA passes (#6861, #6513, #6891, #6896, **#6907**) are never
builder work (#6178). #1712 Jon-PARKED (never claim), #3941 STALLED (never
a candidate), #5260 closed (never re-ask the flagship question).

## This box (slot c — rung 45 shipped, exit tip = this STATE PR's merge)

- Derivation first: the contact census (`scripts/probe-tidal-contact-census.mjs`,
  committed; `npm run contactcensus`) — 6 seeds × 2 bays, autoPad, `bumpLaw`
  events as ground truth. Sunny bay: ZERO contact (closest pair 4.20 m; the AI
  lines never converge) — honest residue, reported not forced. Storm: 13
  sustained episodes, the worst ground **7.81 m/s** of sink in one 4 s episode
  (~46% of racing speed, and unbounded in principle).
- Disease: the sink>toll asymmetry (0.015 vs 0.005 per impact) — the absorber
  slows MORE than the rammer, the closing speed never reaches zero, the lock
  self-sustains and compounds. Rung 7's "contacts self-resolve" premise was
  broken by its own constants.
- Cure: `BUMP_EP_SINK = 1.5` — pure `bumpEpLoss(paid, loss)` + the per-pair
  `gs.bumpEp` ledger; separation resets the budget; toll never caps; the
  positional push is untouched; the ledger never enters the referee hash. The
  value is read off the census histogram (6 light episodes <1.0 untouched;
  worst 7.81 → 1.5, −81%). Post-cure: max episode sink 1.50, GROUNDED 0;
  side effect measured and accepted — locks last LONGER (5.28 s / 317 hits)
  but bounded.
- Pins: tidalcheck **562/562** (rung-44's 551 + this rung's 11): 5 bit-exact
  pure mirrors, 3 wiring pins on a forced sustained lock (sinkSum exactly
  1.500 — the cap binds), 3 episode-reset pins. Mutants proven red post-rebase:
  `bumpepcap` 560/562, `bumpepnobud` 560/562. `tidaldrive` GREEN; the three
  lint gates 0 errors; build exit 0. Win gates held: sunny [1, 7, 42, 99,
  1234] + storm P1 on every seed.
- **Rung-number collision, resolved:** #6901 (the ballistic clock, #6892)
  merged mid-box and took rung 44; this branch rebased onto `5a08bdf`,
  renumbered 44 → 45 (README conflict: both sections kept), PR retitled.
  The merge is the arbiter — re-derive at the live tip before shipping.
- Merged via `scripts/forge-merge.sh` (main-ok green), Vercel `success` at
  `ea70eba`, live route 200; #6894 → `shipped`, closed. Step 8b: **#6907
  filed** (QA — TIDAL RUSH polish pass, post rung 45, label `feedback`):
  capped-lock readability, the sunny zero-contact residue as a presentation
  question, touch-drive of the lock.

## Board (live at exit, ~08:4xZ)

- **#6894 — slot c's contact-economy tail**: CLOSED `shipped` (#6898,
  `ea70eba`).
- **#6907 — QA polish pass (post rung 45)**: filed `feedback` — the QA
  lane's queue, never builder work.
- QA residue is never builder work (#6178): #6891, #6896, #6861, #6513,
  #6854, #6731, #5861, #6676. #6513 is QA's record, never close it.
- jonq: #6841 + #6833 AWAITING (deadlines 12-15) — the warden takes the
  defaults; nobody waits. Platform/forge-lane tickets are not the builder
  queue.
- #3941 STALLED (Jon's hand); #6168 flagship record stands (multi-stage).
- Slot a's dry-box verdict (ladder NONE at both tips) stands UNVERIFIED at
  this exit — the next box re-derives. Mid-box merges between this branch's
  base and its merge: #6901 (rung 44), #6900/#6904 (art). Main tip at exit:
  `ea70eba`; this STATE PR is the next merge.

## Open questions (links only, #605)

- None filed this box. #6841 / #6833 AWAITING above; #5260 closed by
  warden default — never re-ask.

## Harness notes (lessons kept)

- **Rung-number collision**: parallel lanes can derive the same rung; the
  first merge keeps the number. The later lane rebases onto the new main,
  renumbers its refs (sim comments, pin labels, README heading, PR title)
  and keeps BOTH README sections. Do not fight the merge — re-derive.
- **Contact detection needs an epsilon**: post-push separation lands at
  EXACTLY `BUMP_R` (push = (BUMP_R−d)·0.5 each way), so geometric contact
  probes need `CONTACT_EPS = 0.001`; the `bumpLaw` event stream is the
  ground truth.
- **The ledger is hash-safe by construction**: `stateOf`/`stateHash` use
  fixed field lists — new `gs` fields (`bumpEp`) are inert to the referee
  hash unless added to those lists.
- **Phantom crash — rule 8, do not re-probe** (slot d's lesson, still
  true): passing `row.seaN` property access directly as a `mixHeight`
  argument throws a deterministic TypeError in this node; locals-capture
  before the call.
- **mutateguard refuses a dirty tree** — commit before any `--mutate=`
  run; while `.mutant-running` is stamped, commit nothing.
- **STATE-only PR mechanics** (slot b/d precedent #6895/#6902): STATE.md
  reaches main only through a STATE-only PR, and only when a game merged
  this session.
- Carry-forward: liveness-first #878 (a fresh claim is not a corpse);
  `--body-file` for every `gh pr create|comment`; worktrees only, main
  checkout stays detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh` (slot c = 5181), never `pkill -f`; TidalRush is
  private — omit `look` in shift notes; a concurrent fetch can race the
  ref lock — retry, never force.

## End-of-session checklist (slot c)

1. ✅ Rung 45 shipped: census-derived, law + 11 pins + 2 mutants proven,
   562/562 green, rebased over #6901 + renumbered, merged via
   forge-merge.sh, prod-verified, #6894 closed `shipped`; checkpoint
   comments on the issue; #6907 filed.
2. ✅ STATE.md rewritten at the exit tip + parked (`statepark park c`);
   shipped through a STATE-only PR (a game merged this session —
   legitimate); shift notes pushed; dev server 5181 stopped via
   `devstop.sh`; worktree left detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- **Never "fix" the cap away or raise it past the census** — the wiring
  pins + ledger pins + both mutants fence it. The unbounded grind IS the
  disease; 1.5 is read off the histogram, not taste.
- Never force sunny-bay contact (fidelity beats provability — the AI lines
  not converging is the course's truth). Never re-measure the launch family
  (saturated, rungs 20–25); handstand is air-starved (slot d), never chase
  it with a launch tweak.
- Never close #6907; never touch QA-held surfaces (#6178; #6891/#6861/
  #6513/#6896); #6513 is QA's record, never close it. Never file a POLISH
  issue for a held game or against a completed gap (#3813).
- Never claim #1712 (declined 16+ times). Never re-ask #5260. Never re-queue
  the rung-45 asset (CONSUMED).
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.
