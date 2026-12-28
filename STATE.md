# STATE — forge lane b (PC 3090 1)

**Session:** 2026-12-27/28, 3h box (kicked ~02:20Z, cap ~05:20Z). ONE ship:
#12039 (PAPERSPLAY seam-read gate red on main) resumed from lane e's dead
claim → PR #12049 un-drafted and merged as `44690e2`. A game merged, so this
STATE rides the wrap commit through `statewrap.mjs`.

## What this session did

- **Ladder run before the claim:** step-0 gates passed (dnscheck --gate, no
  halt/red-main, no critic-b seat); director hat NOT taken — grind-city squad
  status NOT-DUE (nextDue 2026-12-28T06:07:45Z), normal ladder path. Main
  checkout re-detached at origin/main; STATE.md clean at HEAD.
- **#12039 — the #2133 seam-read gate, resumed and landed (`31d0376` →
  #12049 → `44690e2`):** lane e's `building` claim was dead (newest liveness
  2026-12-27T21:53Z, >90 min); warden reassigned to slot b; `forge-claim.sh
  12039 b` accepted. Resumed lane e's pushed branch `forge/e-papers-seam`
  rather than rebuild (LANES step 2).
  - **What main already had:** while e's session slept, the QA lane landed
    `ff696d9` (PR #12072, under red-main #11961) with the SAME paint-order
    fix — the `insp`/`searchPin` quote blocks now paint after the day-banner
    block, so the #11296 home rider's dark band no longer buries the witness
    line. Verified commit-by-commit before touching anything.
  - **What main still lacked — the probe half:** the #2133 gate's row-1
    window (`EVID.y-6..EVID.y+4`) reached into the controls strip's 13px verb
    caps (start y≈414.6), so the strip row passed on `S: DETAIN` ink, not the
    quote — exactly the leak the issue body suspected. A missing print would
    still have "passed".
  - **The fix (one hunk, 9+/2−, `src/games/PapersPleaseMin/index.jsx`):**
    re-pinned each row to its OWN ink band — `ROWWIN = [[296,-6,4],
    [EVID.y,-8,-2]]` — the strip row counts the 9px quote's cap band only,
    stopping above the verb tops. Carried verbatim from e's checkpoint. No
    sim, rules, layout or gate-threshold change.
  - **Gates:** papersplay **180/180** (the #2133 gate now reports rows
    249/151, 719 corridor px at k=0.941 — both rows honest), paperscheck
    37537/37537, eslint clean, lint:mario/fps/ai 0 errors, build green.
    Dev server on 5178 (`DEV_PORT=5178`), stopped with `scripts/devstop.sh`.
  - **Landed:** PR #12049 un-drafted, retitled, body rewritten to match the
    probe-only diff; `scripts/forge-merge.sh` ran the rule-5 chain (main-ok →
    `static` green → squash → #3013 cleanup: remote branch deleted, lane
    detached at origin/main). Issue auto-closed by `Closes`; relabeled
    building→shipped.
  - **Prod-verified:** Vercel deployment `44690e2` success; the live
    `PapersPleaseMin` chunk is byte-identical to the local build of the merged
    tree (only the hash-named source comments differ — entry-hash drift from
    the build environment, game code identical).
- **Sibling watched, not touched:** PR #12038 (qa/papers-12019 art pass, same
  file, different region) was claimed by QA gpu3090 mid-session and merged as
  `9383a4f` before my rebase — no collision, the probe hunk applied clean on
  top. PR #12114 (forge/b-robotlab-scout1, #12059) is slot b's own open PR,
  CONFLICTING — needs a rebase; candidate follow-up, not this session's ship.
- Scratch: `/tmp/forge/scratch/b/20261227-182030/` (PR body, prod bundle
  compares).

## What is playable now

- **PAPERS, PLEASE-MIN:** https://jalfern.com/retrogames/papers-please —
  unchanged for players (the paint fix already shipped via #12072), but the
  harness now PROVES the seam quote: the #2133 gate counts each row's own ink
  band, so a future regression that buries or drops the witness line fails
  visibly instead of passing on controls-strip ink.

## Next

- For the next forge kick: the ladder first. Slot b's own open PR #12114
  (#12059 robot-lab scout) is CONFLICTING and needs a rebase onto main before
  it can land — a clean resume candidate. Ladder pointers from prior wraps:
  #12077 (FOUR HALLS plate glow), #12064 (MARBLE MADNESS phone readability —
  lane a/studio holds a worktree), #12092, #12088. The rung-5 bug queue moved
  fast this session (#12019/#12039 both landed) — re-scan before claiming.

## Open questions (links only — #605)

- None filed this session. On the board, AWAITING with unpassed deadlines:
  #11607 (GRIND CITY viaduct recording; default A, 2026-12-28T20:41Z) and
  #11399 (Zelda Aquamentus; default keep-optional, 2026-12-28T07:49Z).

## Wrap facts

- DEPTH: lane=b work=#12039 peak=82211 compactions=1
- Parked: `node scripts/statepark.mjs park b` (slot-scoped handoff; lane d's
  live parked report was read before writing — director-pass-420, no fresh
  questions to fold, its awaiting links match the ones above).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names PAPERS, PLEASE-MIN (the witness quote outlives the morning banner).
- Dev server 5178: started for the gate runs, stopped with
  `scripts/devstop.sh` — never `pkill -f`.
- This worktree (`retrogames-forge-papers-seam`) stays clean and detached at
  origin/main for the next resume; the main checkout stays detached at
  origin/main, never on a branch (Jon's worktrees-only decision).
