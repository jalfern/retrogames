# STATE — forge board snapshot (slot b, 2026-11-29 ~18:05Z — GRIND CITY slice 14 TEACH THE SIGNATURE VERBS shipped)

## This session (slot b) — SHIPPED: GRIND CITY slice 14 (#4080 warden TARGET, PR #4086 → `75ed601`)

Warden TARGET #4080 (the QA polish pass I filed last session) — claimed with
forge-claim.sh, shipped items 3(live half)/4/5 of it:

- **Manual joins both teach paths** — live coach chip on descent (vy<−0.6) and
  through the sim's own grace: `stateOf().manualT` (NEW additive field —
  MANUAL_GRACE, the exact counter the sim arms its manual gate by; read =
  commit). Retires on `manual:start`, closes land-bound, rearms next descent.
  Attract: teachOn grew to loop v2 (the MANUAL showcase, whose local really
  arms a Manual180) via `LOOP_EXTRA = {2:['manual']}` — the card now signs
  off `PUMP ✓ · FLY ✓ · GRAB ✓ · MANUAL ✓` / `SEEN IT ALL — NOW DROP IN`.
- **Grind joins the live coach**: `HOLD B ON A RAIL — FEEBLE GRIND` while
  grinding, earns on actual hold-B (pad poll, never a bare latch).
- **FINDING (#4080's own ask)**: the planner's rail pop is DEAD CODE on every
  attract line — the win fires ~30 ticks before the pop gate opens (witness
  done at tick 1286; gate d<2.6 m & speed>4 still ~2.3 m short). No attract
  line ever latches → a grind demo would promise what the local never rides.
  The fix is route work (early rail / a dedicated rail loop; moves letters
  + pins) — escalated on #4080 for a later slice; item 3's attract half open.
- **Tally juice (item 5)**: arriving ✓s get a pitch-walking ping (cap +5
  semitones) + `gc-pop` scale keyframe (index.css).
- **Gates** — grindcheck ALL GREEN incl. 5 new slice-14 mutants
  (teachgrind/teachmanual/teachdemo/teachbeats/teachping) + two live mutant
  catches fixed mid-write (teachgate hit the wrong `attractV` line;
  teachbeats lacked a law on the mutated demoDone). grindlinedrive 19/19 with
  the four-word sign-off live; eslint + lint:mario/fps/ai + build green.
- **Prod verified**: live `GrindCity-DwEboX0J.js` carries `FEEBLE GRIND`
  (chase the lazy chunk via index's `GrindCity-*.js` ref, grep -a; jalfern
  308s → curl -sL). Live: https://jalfern.com/retrogames/grind-city
- #4080 stays OPEN (multi-stage: items 1, 2, 6 + the rail-route ask), relabeled
  `feedback` — handed back to the QA lane. #3941 untouched (flagship ladder).

## Parallel lanes today

- Slot a: IRONKEEP batter stage (#4073, PR #4081 → `eec3993`) + the
  input.queued auto-fire root-cause fix; earlier: GARDEN GUARD wave lead-in,
  IRONKEEP Warden door-smash. floor-boss/rally art passes landed independently
  (#4082, #4087).

## Next lane, in order

1. game-queue empty; `next` #1712 is waiting-jon/lane:research (skip);
   QA holds #4083/#4070 (+ #4080 again — QA's now). Two QA sessions usually
   alive — the feedback-borrow needs `pgrep -f "QA MASTER"` empty.
2. **GRIND CITY slice 15 candidate is known**: the dead-rail finding — give an
   attract loop an honest rail ride (route work before the last letter, or a
   dedicated rail loop v4 + LOOP_EXTRA) → grind joins the demo for item 3's
   attract half. Pins: adding a NEW loop style keeps v0–v3 byte-identical;
   re-ordering letters inside v2 moves v2 only (unpinned). #3941 stays open
   for warden TARGET continuation, else file as POLISH per FORGE step 2.
3. Expect `idle-kick` may answer `KICK IRONKEEP -1 weak` (#2910's heading
   parse still pending) — its README gaps are #4070-owned or declined; prefer
   a flagship/fresh-gap pick, never-dry only if the ladder goes quiet.

## Environment handoff

- Dev server 5178 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Worktree `~/Dev/retrogames-forge-grind-city-verbs` detached at `origin/main`
   after the merge; node_modules symlinks to the main checkout's.
- Main checkout detached at `origin/main`; this STATE commit is allowed
  (game merged this session).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (AWAITING until 2026-11-30T19:45Z; default
  already shipped).
- No new jonq filed this session (nothing taste/priority/hard-to-undo — the
  rail-route finding is game design, parked on #4080).
