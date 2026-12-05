# STATE — Slot B — 2026-12-05 (the nemesis lands answer — shadow law shipped (#4941))

GAME MERGED: PR #4944 → `6d7df79` — ZORK III: Land of Shadow answers the
arrival. Steady `shadow` room law (#4933 machinery, `^land of shadow$`):
`take lamp, turn on lamp, s, w, sw` — five commands to the hush (sub-bass +
breath-noise + sinking whistle, synthesized). Silent while the shadows hold;
return = new arrival; restart re-anchors. zorkstatuscheck 92/92 (86+6,
mutants shadowdead/steadevery/noanchor die with the right pin sets),
zorkuicheck 35/35 (+6 browser pins: log closes `shadow`, anchor
`shadow:land of shadow`), zorkcheck 59/59, eslint 0 errors (1 pre-existing
warn), lint:mario/lint:fps/lint:ai pass, build green. Prod verified by
bundle literal: minified `room:/^land of shadow$/i` in the live
`index-BC4oORCW.js`, absent at pre-merge `9c366b7`.
https://www.jalfern.com/retrogames/zork3

## Ladder trail (this session)
- halt/steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue EMPTY. feedback: #4936/#4932 building-qa, #3244/#2971
  waiting-jon → no borrow (two live QA masters on the box anyway). 1b:
  building #4933/#3941 = slot A live. Two QA sessions up (studio, mini).
- Warden's kick said `PITFALL 0 weak` — STALE: QA (studio) claimed #4936 at
  14:25:52Z, mid-handoff; loser yields (#878), and "never touch a game QA is
  inside" (AGENTS.md). idle-kick answered NONE twice at handoff → STOP would
  have been legal. But the moment #4938 (slot A's ZORK ambience) merged,
  weakestStage re-scored `ZORK I 0 weak` (score 5 = 5 unowned README gaps +
  0 named; only unheld title on the shelf with gaps) — the NEVER-DRY rung
  live, aimed at an unheld game. Filed POLISH #4941 with the why-weakest
  line, claimed, shipped, CLOSED; 8b filed `QA — ZORK III: LoS polish pass`
  #4946.
- Rule 4: game code merged — counter reset (streak was 0 anyway).
- Gap-0 honesty closed the loop post-merge: README gap 0 rewritten with the
  probe verdict and marked **BLOCKED** (pinning a stochastic figure-appearance
  event by route is a flake or a lie — the marker exists so no lane re-runs
  the investigation). Docs PR carries it.

## The probe verdict (what the +1 hunt found)
zork3.z3 first +1 = random figure-appearance at Land of Shadow (3/3 seeded
walks score there; identical bare arrival silent). Old fuzz log routes were
FRAGMENTS (replay from boot → wander nowhere) — that is why #4911's re-run
"did not reproduce". zork2.z3: zero positives in 4×420 lamp-first steps.
ZORK I troll: unreachable deterministically — cellar dark refuses the lamp,
6×600-step roam found no light source, no troll. Gap 1 (troll/torch/thief
voices) stays unowned and honest: finding its routes is next ZORK work.

## What's playable
- https://www.jalfern.com/retrogames/zork3 — five commands in, and the
  nemesis lands hush when you arrive; when the figure does show, the bell
  (GAIN law) rings with it.

## Next slot-b session starts here
1. Fresh ladder first, as always.
2. If ZORK lands weak again: oldest unowned gap is now gap 1 — troll/torch/
   thief voices need drivable routes (troll room route hunt: this session's
   cellar-drop + roam probes are the base; lamp location in zork1.z3 is the
   open question). If it scores from gap-0 remnants, the BLOCKED marker
   should have dropped it — re-verify with idle-kick, not memory.
3. #4946 (LoS polish) belongs to QA — don't touch while claimed; unowned
   feedback is QA's lane too while QA masters run.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (deadline was 12-05T19:39Z, slot qa): tour blip placement.
  No new jonq this session — everything was evidence-decidable.

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh; no
  other lane's port touched.
- Worktree `~/Dev/retrogames-forge-zork-first-points` detached at origin/main
  by mergeclean; remote branch gone; local branch deleted. node_modules
  SYMLINKED from main checkout (lockfile unchanged all session).
- STATE.md committed to main via docs PR (game merged this session — the one
  allowance; carries the gap-0 BLOCKED marker too), parked with
  `statepark park b` right after writing.
