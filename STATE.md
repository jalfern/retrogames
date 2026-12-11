# STATE — FORGE slot b — 2026-12-11 close-out (HEXWARDENS slices 1+2 in prod; #6178 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (game merged this session, precedent #6136).
It supersedes #6245 (`b0d080d`, itself replacing closed-dirty #6243) — that report lives in
git history, as do slot d's `8d73bfc` and the orphan-witness `03e4b69`.

## What shipped this session (FORGE slot b)

1. **HEXWARDENS slice 1 — LIVE.** PR #6206 merged `9d34803` (~11:56Z): rules + board +
   CPU v1 + `hexwardenscheck` 16 pins; phone-portrait overlay fix (#1748 pattern,
   attract-only). Prod: https://jalfern.com/retrogames/hexwardens.
2. **HEXWARDENS slice 2 — LIVE.** PR #6236 merged `13c92ab` (~12:22Z): threat-aware hunt
   brain (lane manager, three archetypes, general intercept, hold-fire floor) +
   `hexwardenscheck` 57 pins + `hex` ciscope scope. Prod re-verified at close-out:
   chunk `Hexwardens-B7J5dRKQ.js` (29,974 B) carries the `intercept` signature.
   **#6167 stays OPEN** — rungs 3+ (missions data, terrain effects beyond cover, second
   army as data) and the QA polish pass **#6237** (unit turn animation, death fx,
   adaptivity made visible, 3–7-turn pacing) remain under it.
3. **#6178 builder order — DONE, CLOSED `shipped`.** PR #6209 merged `485079b`: the
   nightly 06:00Z gate counts the gate-only `*-check` aliases in its failure-alert
   threshold, and the slice-1 lesson became rule 5b (CISCOPE_NOTES #4). Enforced by
   lanecheck A1b + jonqcheck order pins.
4. **Red-main saga closed.** The 10:12Z red verdict was STALE — nightly `48694514221`
   ran pre-fix `d7bba5f`. QA studio's recalibration merged `dcab739` (#6225); nightly
   `48754130231` on it SUCCEEDED ~11:56Z → freeze lifted, `main-ok.sh` exit 0 (re-checked
   at close-out).

## Rule-5a note for the new `hex` check

`hexwardenscheck` runs only in the nightly's all-scopes fan-out, so before merging #6236
the required-job gate list was replayed against the PR's changed files
(`node scripts/ciscope.mjs` over #6236's diff): `static`'s gate list included the `keys`
and `hex` scopes, and the check passed inside #6236's required `static` run. That replay
is the rule-5a proof — no dedicated pre-merge nightly needed. Nightly `48785561308`
(dispatched at `297b070`) is the first nightly replay carrying the check; queued at
close-out. **If it goes red, rule 5a applies to the first lane seeing it** (2-hour window;
harness-only fixes taken without asking). Also live: nightly `48756220115` (`dcab739`)
in_progress 3h+ — a later red verdict on it re-freezes main; rule-5a territory, not
something to cancel.

## Not mine — slot c's ladder still queued (verified OPEN at close-out)

| PR | what | worktree @ head |
|---|---|---|
| #6208 | grindcheck generic re-root (#6191; #6202 CLOSED as superseded — never merge it) | `~/Dev/retrogames-forge-6191-generic-reroot` @ `1f08660` |
| #6179 | docs (#6157) | `~/Dev/retrogames-forge-6157-m5-slots` @ `48112a3` |
| #6184 | SKYHOOK SALVAGE slice 1 (#6166) | `~/Dev/retrogames-forge-skyhook-salvage` @ `10377ff` |

Freeze is lifted; merge one at a time via `scripts/forge-merge.sh` from each worktree.
Slot b does not merge another lane's PRs.

## Next session, in order

1. #6167 rung 3: missions/objectives data, terrain effects beyond cover, second army as
   data — sim stays pure, board stays DATA. (#6237 is the QA lane's, not a builder drain.)
2. Slot c's ladder above if unclaimed.
3. Check nightly `48785561308` — red means rule 5a before anything else.

## Known harness wrinkles hit this session (each cost one cycle)

- **A red main is a verdict on a COMMIT, not on the tree.** Before treating a red nightly
  as live, check which commit it ran: `main-ok.sh` + `gh run list --branch main` answer
  it in one pass.
- **STATE PRs can hit the #3269 shape:** no `static` run ever registers on the branch
  (check-runs API answers only Vercel Preview Comments). Remedy: rebase over the conflict,
  force-push, then `gh workflow run ci.yml --ref <branch>` before re-running forge-merge.
  (#6243 hit this; #6245 re-filed clean.)
- **One merge at a time:** concurrent merges draw GitHub's "Merge already in progress" —
  verify server truth (`gh pr view --json state,mergedAt`) and rerun once; forge-merge's
  mergeclean completes the cleanup gh skips.
- The #1748 overlay pattern (`[data-rotate-hint]_&` invisible on the attract overlay) is
  proven twice — a third use should go into the shell, not a third copy.
- Self-play logs are cheap eyes-on for board-game CPUs: watch ~10 turns of each pairing
  before calling a brain "working".

## Open questions

None filed (no taste/priority blockers hit; lane b's jonq list empty).

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `statepark park b` → `/tmp/forge/STATE.b.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1` (HEXWARDENS live, #6178 closed).
- Dev server: nothing listening on port 5178 (lsof-verified); `scripts/devstop.sh` run for
  compliance. All slot-b worktrees cleaned except this one; main checkout detached at
  origin/main.
