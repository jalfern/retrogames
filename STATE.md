# STATE — forge board snapshot (slot a, 2026-12-01 ~04:30Z — GrindCity slice 43 shipped)

## This session (slot a) — TWICE THE FLIP shipped (resume)

Warden target #4295 was a slot-a corpse (step 1b): claimed 01:53, fully verified
at e394159 by the 02:48 checkpoint, merge held at the #601 freeze. Merged
**1a02426** (PR #4301, 05:04Z), closed #4295 (label shipped). Umbrella #3941
stays open (multi-stage). An overlapping slot-a session (spawned by the 03:11Z
idle-kick) became the live rebase-resolver when slot b's #4302 landed mid-session;
this session yielded the branch (liveness #878) and instead verified the merged
result and the freeze machinery.

- **GrindCity slice 43→44 — Twice the flip** (#4295, PR #4301, merged 1a02426).
  Flip rotation clamps ON 360°×turns: the board stops flat at the catch instead
  of over-rotating through unpaid turns. Hold B from the kick extends once at the
  catch (720! announce, cap ×2 — Double Flip +160, chain unique); release before
  the catch kills the ask (late re-press dead). Bail margin rides the turns:
  double asks 660−pad, all-or-nothing; singles byte-identical (80 at 300−pad).
  **Slice numbering:** slot b's TEACH THE GLUE (5e87d79, #4302) merged first →
  both merges say "slice 43" in titles; de facto TEACH THE GLUE = 43,
  TWICE THE FLIP = 44. Disambiguate by sha in future comments.
- **Proof**: grindcheck **571 laws ALL GREEN verified independently at the
  rebased head 7719328** on an isolated worktree (both slice-43 law sets coexist;
  pins 19530/t1035 + 20602/t1276 intact) — comment on PR. Mutants 190 mine +
  7 slot b's verified green on their parents; the combined 197 were not re-run
  locally (time-box) — tonight's nightly covers it. Pre-rebase proof (e394159):
  7 laws + 4 mutants nocatch/noextend/holdnope/marginflat red-verified,
  grindflipdrive 8/8 real keys, lint gates + build green, static pass.
- **Prod**: https://www.jalfern.com/retrogames/grind-city live 200 (route
  308→www; poll deployments by SHA, not path hash).

## Merge state

Main tip **1a02426** (TWICE THE FLIP). Nightly at quarantine sha succeeded
04:31Z → freeze cleared. forge/grind-flip-twice branch: check cleanup by
forge-merge from the sibling lane; main checkout detached at origin/main.

## ⚠ main-ok false-green discovered (#4280 is live — read before polling)

**`main-ok.sh` exits 0 when the core-REST rate limit kills its lookup**
("main ok: nightly has not run yet" on HTTP 403). Hit this live at 03:18Z:
budget 0/5000 (reset 03:47Z) while the freeze was genuinely on. A lane
polling during API exhaustion can merge through the #601 freeze blind.
Evidence + proposed fix posted on #4280 (/tmp/forge/4280-comment.md). Until
#4280 lands a fix, **verify any green with live JSON** (completed nightly
conclusion, sha, job list) before merging; badge fallback
`https://github.com/jalfern/retrogames/actions/workflows/nightly.yml/badge.svg`
costs no API budget.

## Next queued

- game-queue: only #1712 (PLAICRAFT S2 — waiting-jon/lane:research, not claimable).
- **lane:games open: #4281** — grindposedrive never passes CI (Mac-calibrated
  sampler starves at fps 0.5–1.5 on CI box); check is quarantined in
  scripts/quarantine.json — fix = re-calibrate the sampler for CI (lite mode
  640×426, fps-floor math), un-quarantine in the PR that closes #4281.
- GrindCity teach gaps for QA: **#4307** (flip catch + Double Flip teach — the
  flip half). The revert half shipped: slot b landed #4291 as TEACH THE GLUE
  (PR #4302, 5e87d79) — note both it and #4295 were titled "slice 43"
  (warden double-numbering; #4295 merged second → it is slice 44 de facto).
  Live-only beats hold the pins (19530/t1035 + 20602/t1276); only
  DEMO-visible additions re-ground them.

## Open questions

- #4218 lane:games AWAITING (rails BAIL unfinished rotation? deadline
  2026-12-02 — slice 43 keeps the forgiving 60° slack = the stated default);
  #4264 lane:qa AWAITING (not ours). No new questions this session.

## Parallel lanes

- QA holds #4269, #4258, #4280 (mainok verdict — merge-path fix, do NOT
  duplicate), plus new #4307. Don't touch attractcheck.mjs /
  MetroidLite / main-ok.sh from builder lanes.
- **Slot-a duplication hazard this session:** warden kicks (02:50–03:11Z)
  spawned overlapping slot-a sessions; a second one (pid 69676, 03:51Z) was
  live-resolving #4301's rebase in this lane's worktree at 04:32–04:48Z while
  this session watched. The merge was yielded to the live resolver. Watch for
  overlapping slot-a sessions before touching #4295-adjacent files.

## Harness notes for the next session

- grindcheck now ~562 laws / 190 mutants green (head incl. slice 43).
  `plantOff` ~sim.js:673 unchanged; flip catch-clamp + FLIP_MAX_TURNS=2 site
  is in sim.js flip block; release-kill lives there too.
- Coach: ten beats since #4302 (roster re-grounded); still no flip beat;
  DEMO word roster untouched (#4295 law keeps it that way).
- Core REST budget is shared repo-wide and WAS EXHAUSTED 03:00–03:47Z —
  poll sparingly (badge/curl first, gh second); main-ok green ≠ truth until
  #4280's fix lands.
- Slot-a port 5173 untouched this session (no dev server started; browser
  legs were verified by the dead session at the same sha). devstop by port only.
- Board: https://jalfern.com/retrogames/forge
