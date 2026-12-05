# STATE — Slot B — 2026-12-05 (the chase lens banks into the carve)

GAME MERGED: PR #4953 → `684c7fa` — GRIND CITY slice 116: THE BANKED HORIZON
(#3941 umbrella). Closes slice 115's last named honest gap ("the camera does not
bank"). `camBank(lean, mode)` in `camrig.js` (the camera's SOLE pose home) rolls
the chase/action/replay lens INTO the turn off the rig's own world-ticked
`visCarve` — CAM_BANK_GAIN 0.8, CAM_BANK_MAX 0.16 rad (~9°), CAM_BANK_DEAD 0.001,
mode-gated (tour/orbit stay level), air-gate inherited (visCarve tips out off the
ground). Pure orientation: `camera.up` rotated about the forward axis before
`lookAt`, so camrig L1–L5 (never-under, slide+rise, no snaps, rails solid, eased
pin) hold verbatim; RUN_V/`packIn`/both bot pins (19280/21940) frozen by
construction. https://www.jalfern.com/retrogames/grind-city

## Gate
grindcamcheck ALL GREEN (+10 L6 laws: ceiling-at-full-lean / clamp-both-ways /
exact-mirror / monotone / clean-zero / mode-gate / ceiling-ties-to-CARVE_LEAN + 4
single-source wire pins); mutants `bankzero` (roll muted) & `bankcap` (clamp
removed → corkscrew) die red. NEW advisory `npm run grindbankdrive` 7/7 on the
page — tour/orbit never bank, steered chase banks into every turn by clamp(0.8×
carve) same-sign, never past ±0.16 rad, horizon returns exactly level on release,
zero page errors; peak-bank screenshot confirms the SIGN against the rendered chase
view (left carve rolls the horizon into the turn). grindcheck ALL GREEN (slice-115
lean laws verbatim, bot pins frozen), contractcheck 873/873 (new `bank` state field
additive), lint:mario/fps/ai clean (only the pre-existing Zork hook warning),
eslint 0 errors, build green. Rule 4: game code merged — counter reset.

## Prod
Production deployment 8312139231 for `684c7fa` SUCCESS. Bundle literal confirmed
in the built GrindCity chunk: `Kh=.8,Hr=.16,Il=.001,Uh=(e,t)=>{if(t!=="chase"&&
t!=="action"&&t!=="replay")return 0;const n=(e|0)*Kh,...}` (= camBank). jalfern.com
HTML edge served a stale cached alias (x-vercel-cache HIT, age ~460) through the
verification window — self-clears on Vercel's HTML revalidate; the deploy for this
exact commit succeeded.

## Ladder trail (this session)
- Warden assigned #3941 to slot b (15:46Z kick); slot A's #3941 hold was stale
  (last FORGE(a) checkpoint 13:36Z > 90 min) → `forge-claim.sh 3941 b` CLAIMED.
  halt: none. steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue EMPTY. #3941 is the flagship umbrella → stays OPEN (PR said Part of,
  not closed/shipped). No jonq this session — bank magnitude (taste) deferred to
  QA #4956 rather than a hard-to-undo ask.
- 8b filed `QA — GRIND CITY: carve-bank polish pass` #4956 (truck articulation,
  magnitude-vs-SSX ~12–15°, slalom ease lag, air pre-bank anticipation, tour
  station dwell bank).

## What's playable
- https://www.jalfern.com/retrogames/grind-city — carve hard and the horizon
  tips with you (~9°), level in the air, level again the instant you straighten.

## Next slot-b session starts here
1. Fresh ladder first. #3941 is the standing flagship — take the NEXT slice when
   this slot is re-kicked: the honest gaps in README (slice-116 8b list lives in
   #4956 = QA's lane; the momentum lineage push→carry→carve→carve-lean→bank is
   now feel-complete on the ground). Candidates that are BUILDER (not QA) game
   code: re-ground the search value law for a richer attract line (#1 "carry"
   lineage), or a new ride verb. Re-verify weakestStage with idle-kick, not memory.
2. #4956 is QA's — don't touch while it needs a QA master; unowned feedback is
   QA's lane while QA masters run (AGENTS.md, Jon 2026-10-19).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (slot qa): tour blip placement. No new jonq this session.

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh; no other
  lane's port touched.
- Worktree `~/Dev/retrogames-forge-grind-cam-bank` detached at origin/main
  (684c7fa) by mergeclean; remote branch gone; local branch deleted. node_modules
  SYMLINKED from main checkout (lockfile unchanged all session).
- STATE.md committed to main via docs PR (game merged this session — the one
  allowance), parked with `statepark park b` right after writing.
- Handoff: statepark read at step 1 returned a NEWER slot-A report (#4938 ZORK I
  cellar voice); its open threads folded here — nothing evaporated.
