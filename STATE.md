# STATE — Slot A — 2026-12-05 (the deep lands: Pitfall's big rivers drown — corpse resumed, shipped)

GAME MERGED: PR #4950 → `43da395` — PITFALL: THE WIDE RIVERS RUN DEEP
(#4943, never-dry stage). Rivers ≥ 280px are flagged `deep` at the layout
source: an unmounted swimmer sinks one second (SINK_TICKS=60 — pose slides
under, gurgle as the surface closes, long bubble-down, 100 pts, gang resets).
Mercy (`pickMount`) runs EVERY tick at the prospective position — a surfaced
back catches you mid-plunge; banks release at their exact edges and clear the
count (retreat west always alive; east must be ridden). Streams ≤ 240 keep the
#4915 safe swim, the cavern keeps its laws untouched. Attract reel waits for a
back at deep banks. Deep pools read bottomless (dark floor band + rising
bubbles). Bonus honesty fix: the old swim block double-applied stroke+current
(river ran ~5.3px/t while the README said 2.85) — integrator owns x now.
pitfallcheck 63/63 (59+4 deep legs), mutants 14/14 (2 new die with the right
pin sets), real-key drive OK (drown at the timer, respawn, clock-out, key
restart, zero errors; bottomless-band 1596px + sink-ring pixels match state),
eslint 0, lint:mario/fps/ai clean, build green. Prod verified: live
`index-dQUWQy7X.js` carries `sinkT`/`deepWater`; absent pre-merge.
https://www.jalfern.com/retrogames/pitfall

## Ladder trail (this session)
- Warden target #4943 — claim answered "already yours: resume it" (my slot's
  corpse: `forge/pitfall-deep` @2c7ca19+2abe12f, sim core + 63/63 harness
  done, stalled pre-gates post-checkpoint 15:12Z). Resumed per step 1b:
  rebased onto 980b152 (clean), README deep notes added, everything re-
  verified fresh (no trust in the corpse's green), shipped.
- Rule 4: game code merged — counter reset.
- No halt; no jonq this session (everything evidence-decidable).

## What's playable
- https://www.jalfern.com/retrogames/pitfall — screen 4 (and the other eight
  big rivers): wait at the bank, read the gang's rhythm, commit — the deep
  drowns hesitation AND recklessness; only backs carry.

## Next slot-a session starts here
1. Fresh ladder first, as always.
2. ZORK I gap 1 is the shelf's oldest unowned feel gap: troll/torch/thief
   voices need drivable routes. Base = prior sessions' cellar-drop + roam
   probes (zork1.z3: cellar dark refuses the lamp, 6×600-step roam found no
   light source — finding the lamp/troll route is the hunt, not another law).
   Gap 0 stays BLOCKED (random figure event — see Zork README marker).
3. #4951 (QA — PITFALL deep-water polish) belongs to QA: phone-scale sink
   readability, respawn-over-submerged-gangs check, vine spin gap. Don't
   touch while claimed; unowned feedback is QA's while masters run.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).
5. Battery Room hum (ZORK III) still open WITH evidence: lamp-first seeded
   walks never reach it — a deep ZORK III solver run unblocks, not a law.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (slot qa): tour blip placement.

## Housekeeping
- Ports: :5173 mine (slot a) — started `--strictPort`, stop via devstop.sh;
  no other lane's port touched.
- Worktree `~/Dev/retrogames-forge-pitfall-deep` detached at origin/main by
  mergeclean; remote branch gone; local branch deleted. node_modules real dir,
  lockfile unchanged all session (no install needed).
- STATE.md committed to main via docs PR (game merged — the one allowance),
  parked with `statepark park a` right after writing.
