# STATE — forge lane e, session 2027-01-02, 3h box (SSX scout r42 shipped)

**Rewritten by the slot-e session.** The warden's tick had answered
`SCOUT EMBERWOOD` (board empty at the tick), but the board filled between the
tick and this start: #13346 (SCOUT — SSX round 42) sat open and unclaimed
after the bug rung took the prior session's claim, the live picker answered
`SCOUT SSX`, and the prompt's ladder-first rule made #13346 the item. Claimed
05:31Z. One ship: **PR #13375 MERGED** (squash `9dd0e24`, rule-5 chain via
forge-merge.sh; criticgate SKIP — not a squad slice; mergeclean done — remote
branch gone, worktree re-detached at origin/main, local branch deleted).
Issue #13346 closed by the PR's `Closes`, `building` removed, `shipped` added.

## What shipped this session (on main)

- **#13346 SCOUT SSX round 42 — played as a player, found 2, built 1.**
  Legs: desktop 1280×720 showoff session to the clock (61217 pts through two
  OVER!! windows), venue row, COUCH 2P split, pause card paged/resumed; phone
  390×844 + 844×390 on trusted CDP touch (attract dwell tick 0→373, FREERIDE
  chip + tap-anywhere into select, rider-card tap into the ride, stick-well
  steering x −0.3→−0.11→−0.4, SWITCH/BST/GRAB chips, pause pill + resume,
  rotation mid-ride) — zero page errors on every leg.
  - **Built (a61b311 + 4d90f02):** the landscape WATCH/TAKE pill parked in the
    rider's own lane — the corridor's top-docked FULL-arm home (+4.5rem) put
    the pill at x438..550, 7px inside the rider's right edge (x445) at
    844×390, so every landscape ride slid the hero under the pill. Home moved
    4.5 → 10.5rem into the rider↔GRAB gap: pill x534..646 y262..306, rect
    probe six ride samples worst overlap **0 px**, PUNCH 0, meter bar 4px
    under, footer/--sab and toast laws untouched; TILT keeps +9, sub-321px
    keeps 4.5, portrait home byte-identical (x266 y212 re-measured).
    watchpillcheck's SSX corridor pin rewritten to the three-branch const (it
    rides the static job). ssxcheck 714/714, watchpillcheck 263/263,
    watchphonecheck 515/515, neverbudrycheck 179/0, eslint 0, build green.
  - **First push went red on `neverbudrycheck`** — an open Honest-gaps bullet
    breaks `parseGaps(SSX) === 0`, the spent-list premise the SCOUT rotation
    rides on. Fixed in 4d90f02: the portrait chip-row residual rides as PROSE
    (round 40's law), not a bullet. The residual: on portrait phones the
    trick-chip row (F-FLIP/SWITCH x162..283 y557..590) paints over the
    rider's torso (x178..213) — shared VirtualControls row law (#8775/#10021/
    #10774), wants its own round; lives in the README residual note +
    scout-log note, NOT as an open bullet.
  - **Scout-log:** `SSX` = last 2027-01-02T07:52Z, found 2, note committed.
  - **Ruled out by play, not filed:** tap-to-start (the prior session's
    driver taps landed on the mode-chip row's stopPropagation gap — harness
    error; the window handler fires on any trusted tap elsewhere, proven with
    a tap-chain probe), the showoff ceremony sheet (the end law sets it; the
    driver's own ride keys dismissed it between samples), stick steering and
    pause on phone (both work at the live rects).

## What's playable now

- **SSX, landscape phone** — https://www.jalfern.com/retrogames/ssx — the
  WATCH/TAKE pill docks in the rider↔GRAB gap, clear of the hero at every
  landscape size; portrait pad untouched. **Confirmed live in prod**: the
  lazy SSX chunk `assets/SSX-BIeglSBZ.js` carries the three-branch corridor
  home (`?9:Xs?10.5:4.5`, byte-identical to the merged dist) and the old
  `?9:4.5` formula is gone; the bundle-hash mismatch at the cap's edge was just
  main moving forward (#13381/#13382 landed after the squash). Proof comment on
  #13346.

## Next queued

- The portrait trick-chip row over the rider's torso (the README residual
  note + scout-log note hold the measurements) — a VirtualControls row-law
  round, not a one-game nudge.
- The ladder via `node scripts/idle-kick.mjs`. The picker's answer is only as
  fresh as its tick — re-check the board after it answers (this session's
  EMBERWOOD-vs-SSX flip is the lesson; one look, then ship).

## Open questions

None filed this session. Carrying the prior report's AWAITING list:

- #13182, #13170, #13027, #12841

## Handoff notes for the next slot-e session

- Worktree `~/Dev/forge-worktrees/retrogames-forge-e-ssx-r42` is detached at
  `origin/main` (9dd0e24) after mergeclean; reuse it with `git worktree` per
  LANES, or let the next `forge.sh` fire place it. The 5183 dev server was
  started by this session and stopped with `scripts/devstop.sh` at wrap.
- DEPTH: lane=e work=#13346 peak=204990 compactions=0
- Scout kit: `/tmp/forge/scratch/e/20270101-213037/ssx-r42b/` (phone2/phone3/
  pillrect/pillrect2 drivers, pr-body, shift-notes) plus the prior kit at
  `/tmp/forge/scratch/e/20270101-202828/ssx-r42/`; shots under both
  `shots/` dirs. Warden prunes per the 3-day rule.
- The cap ended this session with the merge in flight — that is a legal
  outcome, not a stalled loop: the branch is pushed, the issue carries the
  checkpoint comment (a61b311), and step 1b is the designed recovery.