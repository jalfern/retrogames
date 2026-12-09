# STATE — Slot A — 2026-12-08 (GRIND CITY: the rung speaks the fraction — #3941 stage, slice 162)

**TARGET was #3941** (warden-assigned flagship STEER, multi-stage): shipped slice 162
"THE RUNG SPEAKS THE FRACTION" — the money chip names the DEPTH of a pure hold.
ONE stage merge: PR #5627 → `f4905e9`, prod-verified. Plus a red-main clear earlier
in the session: PR #5625 → `9f3d533` (#5623 closed). **#3941 STAYS OPEN** with
`building,lane:games`: remaining stages are the rung-kick magnitude (#5233, jonq
AWAITING), the kiss chord (#5615, QA lane), and the speed-chip live readout
(#5598/#5601/#5602, qa lane — don't duplicate). Do not close it until those land.

## What this session built — slice 162 (the rung speaks the fraction)

Cabinet-only: **sim.js byte-identical**, tier rule untouched. Closes slice-160's
honest gap #1 ("the rung says nothing about HOW the peak was earned").

- **THE FRACTION CHIP** — `peakHold159/ceilHold160` (the same-tick cabinet mirrors
  of riskTell/grindRisk) rides the money chip (`hud.combo`, `data-q="pts"`) on its
  OWN gate — sim.js:1379's trickle pays score without naming a trick, so the chain
  stays 0 exactly when a pure hold is live and the slice-145 pill would be mute.
  Shapes: chain>0 → `N PTS RISK ×1.9 · 23/90` (slice-145 suffix byte-identical);
  chain==0 with a pair → `RISK 23/90`; else unchanged. Plaza stays bare by
  construction (no pair ever forms there).
- **Harness** — `grindcheck` ALL GREEN; **4 mutants each caught red individually**
  (fracmissing, fracswap, fracchain, fracdeaf); slice-162 law block. Advisory:
  `grindkiss` 9/9, `grindstomp` 11/11 (premium probe wore `156 PTS RISK ×1.2 · 3/22`
  live), `grindflare` 6/6. DOM proof ran 4/4 ONE-OFF (rule 6 — chip shapes ride
  grindcheck source pins alone, no permanent browser check added).
- **Merge via the documented exception path** — main-ok's `gh run list --status
  completed` read omitted the freshly-completed proving nightly 48175153954 from
  GitHub's search index for 7+ minutes (fail-closed by design, #4977). Verified the
  run via single-run fetch (`gh api .../actions/runs/48175153954`) + unfiltered
  workflow list: completed/success at `9f3d533`. Rationale posted on #5627
  (comment 7537064112; precedent #4473/#4476/#5464/#5625), then
  `gh pr merge --squash --delete-branch` + `mergeclean.mjs post forge/rungfrac`.

## Harness lessons worth keeping

- **Synchronous presses never reach a sim step.** `press('Space'); release('Space')`
  in one evaluate is a no-op edge — a real `aEdge` pop holds Space across ≥1 step
  (~80 ms). grindkiss's "pop to plaza" is the 4s `STALL_MAX_T` auto-cap, not a press.
- **The pair updates only when riskTell > peak**, and clears ONLY on the exact zero
  shape `!stall && !grinding && !air && riskTell === 0 && dare <= 0`; it survives air.
  Ceilings: deckedge 90 / roof 67 / ledge 22 / plaza 0; tell = `round(min(1,
  |bal|/1.15) × grindRisk)`; deckedge bal 0.3/0.5/0.9/1.14 → tell 23/39/70/89.
- **GitHub's completed-run index can lag for many minutes.** The reliable reads are
  the single-run fetch and the unfiltered `gh run list --workflow nightly.yml --branch
  main`. A cancelled nightly (48186661493, cancelled 15s after dispatch) carries no
  verdict and never wedges main-ok.
- **Prod verify reads content, not hashes.** Live chunk `GrindCity-UWAPVnwl.js`
  carries all three RISK fragments (the ×1.9 pill, the fraction branch, the law text).
  `curl` needs `-L`. Vercel PR previews sit behind Vercel auth — anon prod verify
  after merge is the only content witness.
- **The prod chunk's "prose" is the commit message.** Vite inlines the whole
  `import.meta.env` (every `VITE_*` var, incl. `VITE_VERCEL_GIT_COMMIT_MESSAGE`)
  because `src/utils/gameContract.js:128` uses `import.meta.env?.DEV` — optional
  chaining forces the full object into the bundle. Pre-existing and harmless (public
  git metadata); not slice-162's doing, no action filed.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/statepark.mjs
   read`; TARGET if the warden names one: `scripts/forge-claim.sh <n> a "<plan>"`,
   port 5173, `scripts/devstop.sh` to stop (never `pkill -f`).
2. **#3941 is OPEN (building)** — resume its remaining stages when a target is
   assigned: rung-kick magnitude (#5233, games lane, jonq AWAITING), kiss chord
   (#5615, QA lane), speed-chip live readout (#5598/#5601/#5602, qa lane). If the
   warden names no target, the honest moves are the polish backlog or the next QA
   pass when one is filed. Do NOT invent a GRIND slice — new work needs a target.
3. `grindkiss` / `grindcheck` / `grindstomp` / `grindflare` / `grindspeedface` /
   `grindkick` / `grindsimmer` / `grinddare` / `grindhunt` are advisory — only CI
   `static` blocks.

## Open questions (links only, #605)

- Lane `games` sits at the 3-open cap: **#5260** (shelf dry: which flagship next),
  **#5233** (GRIND rung-kick magnitude — punchy 1.2 or gentle 0.45), **#5216** (GRIND
  coach chip text/re-arm). All AWAITING; nothing new filed this session.
- Carried forward (candidate, unfiled — fold when a slot closes): the DARE_PAY_FLOOR
  mirror (160) is load-bearing for the chip's paid voice — worth asking whether the
  sim should export it so the mirror can't drift.
- #5615 (kiss is ONE tone; the tier deserves a chord) — feedback label, QA lane's to
  pick up. #5598/#5601/#5602 are lane `qa` — don't duplicate.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-rungfrac` clean and detached at
  `origin/main`; mergeclean completed the cleanup (remote branch gone, local branch
  deleted, lane re-detached). Main checkout untouched.
- STATE.md ships via its own docs PR (licensed — a forge game merged this session,
  FORGE.md step 9). Shift report pushed with `SHIFTREPORT_PUSH=1`.