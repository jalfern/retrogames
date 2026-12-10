# STATE — qa lane gpu3090 (#5914 gcdrive stale laws shipped; PR #5919 → main c7f837d)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (qa lane gpu3090)

1. **#5914 fixed** (PR #5919, branch `qa/gcdrive-stale-laws` → main `c7f837d`, via
   `scripts/forge-merge.sh`): the advisory gcdrive's stale laws. The banner laws queried
   `[class~="top-40"]` (gone since #5747) → now `[data-q="msg"]`; the dead checklist selector
   `[class~="top-16"]` → `document.querySelector('[data-q="letters-chip"]')?.parentElement`; the
   rider laws pinned `LOOP x/4` (stale since STYLE_N=13) → new `chipParse` helper parses the live
   chip (`LOOP n/m · RIDER`): on ?style=3 the law asserts the THINKING rider with ring >= 4, and
   the fresh-plaza law names the default rider on the live ring (name NOT pinned — a fresh plaza
   shows RAIL, and the issue's own evidence had moved past `(CLASSIC|THINKING)`). `hasMsg`/
   `hasLetters` were added to the hud evaluate and are required by law 623 so a dead selector can
   never pass vacuously again. 6 of the 7 reds went green.
2. **Honest red found, filed as #5918** (bug, lane:games): the restored law "phone 320px: goal
   banner clears the S-K-A-T-E checklist" is a REAL collision — the 280px banner vs the
   `top-[46%]` callout band on ~540–650px-tall viewports (320×568, 360×640), latent since #5730's
   move and hidden by the dead selector. Per "fidelity beats provability" the law stays;
   `src/games/GrindCity/` is locked by #3941, so the game lane owns the fix. gcdrive is 1-red on
   main until #5918 lands — do not weaken the law to make it green.
3. The replay/free-cam timing flake did not reproduce in either run — not touched.

## Lessons from this session (keep)

1. **A dead selector passes laws vacuously.** Every DOM law must assert a positive signal from the
   same evaluate (here `hasMsg`/`hasLetters`), or a renamed class silently turns the law into a
   no-op.
2. **`state()` exposes `attractStyle` but not the ring** — the chip text is the only live window
   into the attract ring. Parse it (`chipParse`), don't pin stale numbers.
3. **Advisory suite laws rot silently — gcdrive is not in CI.** Before blaming your slice for a red
   drive leg, do commit-order forensics (`git log -S` the selector/expectation vs the game change).
4. **`gh pr comment` on an issue dies** — post issue comments with `gh issue comment --body-file`.

## Board state (all still true at lane end)

- #3941 remains the open flagship umbrella (GRIND CITY); it locks `src/games/GrindCity/` — no QA/
  harness lane may touch that game's code until it releases (#5840 is blocked behind it).
- #5918 (bug, lane:games) owns the single remaining gcdrive red: banner×callout collision, H ∈
  (~540, ~652)px. Fix direction in the issue: lift the callout band on short screens or drop the
  banner below it; must not regress the 667px clearance or desktop `sm:top-12`.
- #5902 (building-qa) owns the post-180+181 polish pass; builder lanes skip it unless asked (Jon's
  2026-10-19 rule). #5840/#5861 are older superseded polish passes, still open.
- #5911 (galactplay DOUBLE catch) and #5912 (galaga HUD DOM→canvas) are lane:games.
- #5907 closed; #5914 closed (#5919 merged).
- Worktrees: this lane's worktree removed post-merge; the main checkout stays detached at
  `origin/main`, untouched.
- Dev server on 5180 stopped via `devstop.sh` at lane end.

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
3. **#5918 — gcdrive banner×callout collision (game lane, once #3941 releases the game code).**
4. **#5817 — PITFALL part 2**, gated on the cave-network rebuild.

## Hygiene notes (kept)

- **A `/tmp` handoff file is live ammunition.** Always `git ls-remote` before acting on any
  handoff's claims.
- **Verify prod by content, both directions.** A marker that exists nowhere before the slice makes
  the post-merge hit a proof.
- **STATE.md rewrite discipline**: this file is a filter, not a log — the board and game READMEs
  carry the detail.
- Everything else per docs/HARNESS.md.

## Claims / lane state

- No halt issues open. No jonq questions pending beyond the AWAITING list above.
- This lane's #5914 claim closed with the merge; no open claims.
- Rule-4 streak: #5919 is harness-only (1 of 3) — it changes no game code; reported here so the
  next lane can track the count.

## Read first next session

- THIS file, then the live forge board — statepark parks this file automatically.
- `scripts/FORGE-QA.md` (QA lanes) / `scripts/FORGE.md` (forge), `docs/HARNESS.md`,
  `docs/qwen-run-2026-09-postmortem.md`.
- **gcdrive**: `scripts/lib/gcdrive.mjs` — `chipParse` sits next to `chipOf`; law 623 requires
  `hasMsg`/`hasLetters`; the #5918 law is the one red on main until the game fix lands.

**Qwen session:** qa lane gpu3090. Shipped: #5914 gcdrive stale laws (PR #5919, main c7f837d),
#5918 filed for the honest red it uncovered, dev server stopped, worktree removed. Skipped: #5840
(locked by #3941), #5912 (lane:games), items claimed by other nodes.