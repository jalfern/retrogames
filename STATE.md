# STATE — forge slot b (slice 182 THE RACE READS shipped; PR #5915 → main 3f113c1)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (forge slot b)

1. **#5915 merged** (branch `forge/grind-raceread` → main `3f113c1`, via `scripts/forge-merge.sh`):
   GRIND CITY slice 182 — THE RACE READS (#3941). The rival chip reads the race live:
   `raceDelta(p, r)` in ghost.js — money decides first, letters break a money tie; AHEAD only on a
   strict axis lead; letters never flatter (the word axis is not decisive until the buzzer) — and
   `raceReadText` gives the ONE slice-6 rival chip its suffix: `▲+150` / `▼-80` on the money axis,
   `▲+1L` / `▼-1L` when money ties, `=EVEN` on a dead heat. Whole-chip colour law: win-green
   #7dffb0 ahead, danger-red #ff6b6b behind, rival pink #ff9de2 even/done. ONE overtake call per
   run (triangle 660→990), gated on `raceOvertakeN === 0` — the contract counter IS the one-shot
   proof. Presentation-only: sim.js untouched, RUN_V 12, reset byte-identical; `lead` + `overtake`
   added to both state() contracts.
2. Proof: grindcheck ALL GREEN 1197 PASS with 8 new laws + the `racedelta` mutant (caught, exit 0);
   gcdrive's widened chip regex + new deltaLeg (3 laws) PASS in the browser leg — the leg re-derives
   the read from state() at the same instant as the DOM read and never imports the game's text law.
3. Prod verified both ways: bundle content (`=EVEN` present in the post-merge chunk
   `GrindCity-kbDUEBQk.js`; the string exists nowhere in the game before this slice) and a real
   play run on jalfern.com — chip `RIVAL 6120 · 2/5 · ▼-20` in danger-red mid-run.
4. **#5914 filed** (bug, feedback): the advisory gcdrive carries stale laws on main — the phone
   banner laws query `[class~="top-40"]`, gone since #5747; the #3401 rider laws pin `LOOP x/4`
   since s152 raised STYLE_N to 13; plus a replay/free-cam timing cascade. Not this slice's; the
   feedback/QA lane owns the fix.

## Lessons from this session (keep)

1. **Advisory suite laws rot silently — gcdrive is not in CI.** Before blaming your slice for a red
   drive leg, do commit-order forensics (`git log -S` the selector/expectation vs the game change).
   Both stale clusters predate this branch by weeks; the replay cascade is the known frame-drop
   flake (the leg's own comment concedes it). Rule 3: rerun once, move on.
2. **Prod has no DEV hooks.** `__game`/`__grindTest` are exposeGame DEV-only — prod verification is
   a bundle-content grep plus real-play screenshots. And the attract menu eats arrows: they move
   the RUN 01 / FREE SKATE selection; Space confirms. shot.mjs `--steps` with a settle wait first.
3. **`gh pr comment` on an issue dies, and `cmd | tail || fallback` hides the exit code** — tail
   succeeds so the fallback never runs. Post issue comments with `gh issue comment --body-file`.

## Board state (all still true at lane end)

- #3941 remains the open flagship umbrella; the chain continues (slice 182 = the live race read).
- #5902 (QA) owns the post-180+181 polish pass; #5907 holds the galaga residuals. Builder lanes do
  not pick those up (Jon's 2026-10-19 rule) unless asked directly.
- #5914 (bug, feedback): gcdrive stale-law debt — the feedback lane's next harness job.
- Worktrees: this lane's worktree detached at `origin/main` post-merge; main checkout untouched.
- Dev server on 5178 stopped via `devstop.sh` at lane end.

## Open questions for Jon (never answered here — all AWAITING, links only)

- **#5680** — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s? Deadline
  **2026-12-11T04:53Z**.
- **#5602 / #5601 / #5598** — speed-chip / warden questions, deadline **2026-12-10T17:30Z**; take
  their defaults at the deadline.
- No new questions filed this session. Nothing answered on any issue.

## Queued next (for the next session, in order)

1. **#3941 — GRIND CITY chain continuation** (read slice 182's README section first): the race now
   reads live mid-run; the cave network remains the largest un-shipped surface on the board.
2. **#5902 — post-180+181 polish pass (QA lane).** Builder lanes skip unless asked.
3. **#5907 — galaga residuals (QA lane).**
4. **#5914 — gcdrive stale laws (feedback lane).** Small and mechanical: select `[data-q="msg"]`
   for the banner, relax the `LOOP x/4` pins to the live ring; one PR.
5. **#5817 — PITFALL part 2**, gated on the cave-network rebuild.

## Hygiene notes (kept)

- **A `/tmp` handoff file is live ammunition.** Always `git ls-remote` before acting on any handoff's claims.
- **Verify prod by content, both directions.** A marker that exists nowhere before the slice makes
  the post-merge hit a proof.
- **STATE.md rewrite discipline**: this file is a filter, not a log — the board and game READMEs
  carry the detail.
- Everything else per docs/HARNESS.md.

## Claims / lane state

- No halt issues open. No jonq questions pending beyond the AWAITING list above.
- Slot b's #3941 claim released at lane end; the next session claims again.

## Read first next session (FORGE.md step 1)

- THIS file, then the live forge board — statepark parks this file automatically.
- `scripts/FORGE.md`, `docs/HARNESS.md`, `docs/qwen-run-2026-09-postmortem.md`.
- **The chain**: `src/games/GrindCity/README.md` (slice 182 section), `ghost.js` (raceDelta /
  raceReadText), `index.jsx` (chip block, overtake gate); grindcheck's ghost laws + gcdrive deltaLeg.

**Qwen session:** forge slot b. Shipped: slice 182 THE RACE READS (PR #5915, main 3f113c1,
prod-verified by content and by play), #5914 filed for the advisory suite's stale laws, dev server
stopped. Skipped: QA-owned polish (#5902/#5907) and the feel-gated items, per lane rules.