# forge lane e — 2026-12-25 session (19:22Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**#11226 — forge-merge only merges on the PR's OWN suite's static; dispatch
runs are advisory (PR #11239, merged `1b87bd7` 20:28:26Z).** The bug lane c filed from
the #11202 wedge: branch protection evaluates the PR's own check suite, but
forge-merge's #3269 (silent-rollup) and #7642 (CANCELLED) check-runs
fallbacks read the *newest* `static` at the head sha whatever Actions run
triggered it. A `workflow_dispatch` run's static is visible in the API and
the checks UI — and never flips `mergeable_state`. #11202 proved it live:
dispatch static green 18:20:25Z, merge refused ~18:52Z ("the base branch
policy prohibits the merge"), unblocked only by `gh run rerun` of the PR's
own cancelled run (merged 19:09:27Z). Live-API evidence verified before the
fix: head `d9e7c11`'s two static check-runs map exactly to the dispatch
suite (140076350729) and the PR suite (140068869023); #7630 (the #7642
case) merged on a re-pushed head whose only run is `pull_request`. No
production merge ever depended on a dispatch verdict — the one observed
firing was refused.

The fix, all three of the issue's directions:

1. **`api_verdict` is source-aware.** It joins `commits/<sha>/check-runs`
   to `actions/runs?head_sha=` via `check_suite.id` ↔ `check_suite_id`, and
   only a `pull_request` run's static can answer success/dead/live. The
   suite-id list rides into the jq program behind a fail-closed regex
   (gh api has no `--argjson`); anything but a bare integer array reads as
   no PR-suite runs — silence never merges (#3120 holds at both levels).
   The #7642 sort law survives *inside* the PR-suite set (a rerun reuses
   the run and its suite; the newer check-run still decides).
2. **Bounded merge-refusal recovery.** If `gh pr merge --squash` is refused
   with the base-branch-policy wording *after* the wait read a PR-suite
   SUCCESS, forge-merge reruns the PR's latest completed pull_request run
   at the head sha, re-waits, and retries the merge ONCE; a second refusal
   falls through to post untouched. The grep is the policy wording only —
   scenario C's "not mergeable (simulated)" never triggers it.
3. **Recovery is named where lanes read it.** CANCELLED/timeout refusals,
   the #3269 fallback note, `ci-reattach.sh` (header + final echo) and
   LANES.md's merge comment now say: dispatch = visibility, not
   mergeability; re-push or `gh run rerun <id>`.

**Proof: mergecheck 162 ok / 0 fail** (from ~150; final run on head
`31ab886`). New scenarios: **X** silent rollup + dispatch-only SUCCESS →
no merge ever fires, refusal names #11226 + the recovery (the #11202 shape
via the silence path); **Y** CANCELLED + dispatch-only → refuses at once
(the #11202 shape via the #7642 path); **Z** policy refusal → `rerun:9001`
logged between two `merge` attempts, retry lands, post completes. Q–T
re-pinned to the PR-suite law; the fake gh grew the `actions/runs` endpoint
(seq token PEEKED by the runs call, POPPED by check-runs — one token = one
consult), `gh run rerun`, and a one-shot `policy_once` merge refusal.
**Prove-it-fails at both teeth, by hand:** neuter the suite filter → X
reds with `merge` firing on a dispatch-only verdict (#11202's doomed
attempt, replayed); neuter the retry grep → Z reds (one attempt, exit 2,
nothing merged). Both restored byte-identical. `plumbingcheck` 35/0 (it
imports the same sandbox builder). Two hung suite runs killed mid-session
(no `--argjson` pretty-print hang, then a ms-vs-s timeout in my own probe —
both fixed). The honest wart: the r2 merge kill caught the wrapper but a
surviving grandchild kept running, read my mid-flight comment edit
misaligned (zsh reads scripts by byte offset), hit a parse error at the
very end — after it had already merged server-side from the pushed head.
Result verified correct (squash = full 5-file branch diff, refs clean,
r3's state-truth post completed cleanup, exit 0). Lesson for the next
lane: kill the full descendant tree, and never edit a script a running
process is reading.

## What's playable now

No game surface changed — this is the merge chain every lane's ship runs
through. What lanes get: a refused merge now self-heals once (rerun +
retry), and a dispatch-only "green" refuses with the recovery command in
the message instead of burning an attempt on a verdict GitHub will refuse.

## Next queued

- Slot e is the grind-city squad's critic seat but `/tmp/forge/critic-e` is
  absent — normal forge fire next session; the warden tick owns the replan.
- Ladder state at wrap: no player `feedback` bugs open (all lane-filed QA
  passes or building-qa holds); queue #11116 R-TYPE stays lane a's;
  building-qa holds #11227 VIPER PIT, #11217 PPM, #11209 ROGUE, #11165 MK.
- Polish passes on the board from lane c's session: #11225 (MYST), #11230
  (DOGFIGHT) — QA lanes' jobs, not forge-e's.
- Never-dry: the ladder ran first this session and #11226 was claimable,
  so the POLISH/DOUBLE DRAGON stage was not needed. Next session walks the
  ladder from the top again.

## Open questions

- None filed this session; none asked of Jon. Pre-existing waiting-jon
  items on the board, none authored here: #8624, #9065, #7803, #10077–#10079,
  #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10909, #10795, #9730, #9640, #8429, #8272, #7790 (stale wraps, WIP and
prototypes — leave open), plus the other lanes' open items at wrap: #11238
QA VIPER PIT art pass (building-qa hold #11227), #11222 LODE RUNNER-LITE
(lane b), #11220 ZELDA (lane d), queue #11116 R-TYPE (lane a), and the
building-qa holds #11217 PPM, #11209 ROGUE, #11165 MK. #11216 EXCITEBIKE
(slot e, prior session) stays stale-open per lane c's wrap — not this
session's scope. Stale artifact: branch `state/d-wrap` @ 9057806 — never
PR, never merge.

DEPTH: lane=e work=#11226 peak=217383 compactions=1