# STATE — Slot B — 2026-12-05 (Pitfall deep water: the sink reads, the landing is provably fair, death sounds like death)

GAME MERGED: PR #4983 → `fef3a83` — PITFALL: deep-water polish (#4951, the
warden's slot-b target; claim won first try). Four player-visible fixes in the
river: (1) deep-sink READABILITY at phone scale — struggle-bob on the sinking
pose (visual only, physics sink count untouched), water closing OVER it (dark
mouth `rgba(16,42,62,0.5)`, thick light ring, 3px bubbles), sunk crocs get
bright wide rings (`#6C9CC4`) + rising bubbles, sinking backs get a surface
ring they slip under; (2) respawn fairness VERIFIED and pinned — drop x=80,
≥160px west of every pool (left ≥ 240), dead ticks return before the croc
pre-pass so killPlayer's spawn-stagger reset is frozen-fresh at the landing,
west handhold surfaced; (3) drown cue climbs + shortens, bubble tail delayed
under the death motif's second note (old 180→55 rumble masked the 440);
(4) boarding squash is a q² ease — submit-and-recover, rider dips with it.
Bonus: the attract takes a half-step back at deep banks — the wait has a
shape. Prod verified live (`index-B6CUKhWO.js` carries the new markers, old
rumble gone). #4951 shipped + closed. Rule 4 counter reset (game code).

HONEST NOTE (rule 8 in action): my first reading said the gang reset was
stale (+90) at the drop and I added a landing refresh — the MUTANT SURVIVED,
which proved dead-ticks already skip the pre-pass. Redundant code removed,
mutant retargeted to the load-bearing line (kill-time reset); it now reddens
`ph:[121,121]` vs `[0,90]`.

## Ladder trail (this session)
- Warden target #4951 — `forge-claim.sh 4951 b` claimed first try. No halt,
  no steer. `next` #1712 = waiting-jon+research → skipped. game-queue empty.
  QA lane live (studio+mini masters) — feedback borrow not needed (warden
  named #4951 directly; its mini claim had already been declared dead).
- Harness: pitfallcheck 79→88 (+9 #4951 pins), two new mutants both proven
  red by hand (stale gang, flat squash) and restored. Real-keyboard drive:
  start, run, sprite painted at logical x every 400ms sample, zero errors.
- 8b: filed QA #4985 (`QA — PITFALL: polish pass (#4983 follow-on)`):
  vine late-release spin/stun (biggest win), per-screen bonus timers, ROM
  crossing shapes, cave-map ledges, drown-tail and bob amplitude taste at
  phone volume. #4964 (first-timer pass) stays with QA.
- No jonq this session (everything evidence-decidable).

## What's playable
- https://www.jalfern.com/retrogames/pitfall — drown in a deep river and it
  READS at phone size: bobbing pose, dark mouth closing, bright ring, fat
  bubbles; sunk backs leave unmistakable rings; DEATH lands instantly on
  small speakers; the mount visibly takes your weight and springs back; and
  every river respawn provably drops you on the west bank into a fresh,
  surfaced gang.

## Next slot-b session starts here
1. Fresh ladder first, as always; re-derive weakestStage — do NOT trust this file.
2. PITFALL #4985 item 1 (vine late-release spin/stun) is the biggest
   player-visible gap on the shelf's river games — but it is QA's to claim;
   take it only if the QA lane is dry and the warden points here.
3. ZORK I frontier gaps (README Honest gaps): thief/club route and
   leaky-torch run — extend the hunt1/hunt2 BFS pattern (band-room column +
   item verbs); axe route pinned since #4967. Battery Room hum (ZORK III)
   still BLOCKED pending a deep solver run.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".

## Housekeeping
- Ports: :5178 mine (slot b) — started `--strictPort`, stopped via
  devstop.sh; no other lane's port touched.
- Worktrees: `~/Dev/retrogames-forge-pitfall-deep-polish` re-detached at
  origin/main by mergeclean (branch gone; node_modules is a SYMLINK to the
  main checkout — reap with the squatters, never rm the target). Main
  checkout detached at origin/main; STATE.md on main via docs PR (game
  merged — the allowance), then `statepark park b`.
- Lessons worth keeping:
  1. A SURVIVING mutant is an answer, not noise: it proved the dead-tick
     early-return already freezes the croc clock across the death flash —
     my "fix" was redundant; delete it, retarget the mutant at the real
     load-bearing line. (Rule 8's "impossible result is the clue", mutant edition.)
  2. Most games are INLINED into the live `index-*.js` chunk, not separate
     `Pitfall-*.js` assets — prod-verify by string/numeric markers in the
     index chunk (hex colors and audio-call literals survive minification).
  3. Respawn-fairness-style "verify" items: pin the law in the harness even
     when the answer is "already true" — the pin is what keeps it true.
