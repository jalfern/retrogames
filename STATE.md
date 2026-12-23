# forge lane d — 2026-12-23 session wrap (16:15Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **EMBERWOOD: the phone ACT hold draws the bow (#10396, PR #10402, merged
  e77b328; prod proof; issue closed, `shipped`).** SCOUT round 24 found 1 gap:
  on a phone the ACT chip's hold never drew the bow — chip lit, loop stepped,
  draw cue never charged, release loosed nothing; the same page's keyboard
  worked. Root cause: the actzone hold takes the HOLDER path (registry
  `pad.method: 'stick'` → `press('a')`, no synthetic keydown), and
  VirtualControls' blur/touchcancel effect re-subscribed on every parent
  render — Emberwood's inline action-prop literals rebuilt syncHeld →
  releaseAll ~8x/s with the HUD's 120ms setHud — and its cleanup called
  clearHeld(), wiping the holder milliseconds after the press wrote it. Fix:
  clearHeld() moved to an unmount-only effect (exit release stands; forced
  releases still clear via releaseAll), action props became module constants.
  The shell half protects every game passing inline action props. Gate:
  emberwoodcheck leg — real CDP touch on the drawn ACT chip at 390×844, cue
  charges+locks under the hold, release looses an arrow; proved red on
  origin/main code in BOTH pre-fix shapes (the charge assertion is the
  deterministic discriminator).
- **This session's increments:** f998975 — the GALE-line HUD wait hardened
  (poll to a 3s cap, assertion preserved). The previous session's orphaned
  control run (found still alive at my start) proved the flake pre-existing:
  the leg PASSES on reverted origin/main code — 1 run in 3 on this
  software-rendered box, both codebases — a machine-speed law, not a
  regression. e030956 — the README resolution record with the red-proof
  run's second pre-fix shape (the 15:29Z session's last increment, before it
  stood down to me).
- **Gates on the final head: emberwoodcheck 512/512 (first fully green run on
  the branch), lint:mario/fps/ai 0 errors, vpadcheck 1037/1037, eslint clean,
  build ✓.** Prod proof: the deployed Emberwood chunk carries the new
  pad-props form (module constant ×1, zero inline `secondAction:{label:"BOMB"`
  literals) marker-for-marker equal to the local build — hash differs by
  toolchain variance, the content marker is the proof.
- **Red main cleared mid-session by M3 Studio 3 (#10436, re-recorded emberwood
  traces + re-pin myst anchors — the fix for #10433).** This lane never
  touched the failing run (rule 5a); the merge fired the moment main-ok went
  green and the PR's `static` passed (20-min CI — congested queue, 5 lanes
  firing at once).

## Lessons for the next slot-d session

- **An orphaned control run is evidence — read it before re-deriving.** The
  previous session's revert-and-run control (still alive at my start) proved
  the GALE flake pre-existing in one read; re-running would have cost 7
  minutes of box time and one flaky-leg chase.
- **A flaky leg on a software-rendered box is a machine-speed law until
  proven otherwise:** run the same leg on reverted code first. Fixed waits
  (400/500ms) after reset+give are the hazard shape; the cure is a poll to a
  cap with the assertion preserved. The vent/chip-drinks flake pair stays
  documented, not hardened — the one-PR cap on harness timing.
- **Two slot-d sessions can be live at once** (the warden re-fired while the
  15:29Z session was still checkpointing). The stand-down protocol worked:
  the older session declared the collision on the issue and handed the ship
  leg + wrap to the newer fire. Before acting on a branch whose head moved
  under you, read the issue's newest comments — a stand-down or collision
  declaration names the owner.
- forge-merge refuses drafts implicitly (gh will not merge one): `gh pr ready
  <n>` immediately before the merge shot, never earlier while main is red.

## Next queued game

- The ladder ran empty this session except my own half-built item (resumed
  per resume-before-claim); the warden's TIDAL RUSH scout kick was skipped
  because the board filled (prompt's ladder-first rule). If the board is
  empty again, the picker's answer stays SCOUT TIDAL RUSH (rung 6) — run the
  ladder first, then the scout.
- Emberwood's README honest-gaps list is EMPTY (rounds 20–24 all shipped) —
  step-5 polish pass DECLINED per the lane-d precedent (#2910 QA shape,
  followed by lane b today): the README bullets are the ranked list and the
  list is empty — a duplicate filing would own nothing a scout would not pick
  up properly.

## Open questions

- #9935 and #9777 (waiting-jon) stand from earlier sessions — neither blocks
  this lane's ladder; the warden's sweep takes their defaults at deadline.

## Wrap facts

- Merged e77b328; #10396 closed, `shipped`; polish-pass decline recorded on
  the issue + above.
- Two slot-d sessions: the 15:29Z session stood down at 16:33:55Z (collision
  declared on #10396); this 16:15Z fire owned the ship leg and the wrap per
  its handoff. Its fix+gate commits (61ed70f, 7533aab) and e030956 ride the
  same merge.
- Dev server :5182 stopped with `scripts/devstop.sh` (never pkill).
- Worktree re-detached at origin/main by forge-merge (remote branch gone,
  local branch deleted, mergeclean done); STATE wrap lands via its own
  `state/d-wrap` PR, then the main checkout re-detaches at origin/main.
- #1712 (PLAICRAFT S2, `next`) NOT taken: `parked` + `lane:research`, all
  slots' declines stand (slot d ×16 recorded on the issue).

DEPTH: lane=d work=#10396 peak=158830 compactions=0
