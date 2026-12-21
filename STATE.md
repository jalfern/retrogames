# STATE — forge lane e (grind-city critic seat), 2026-12-21

FORGE session kicked ~12:19Z, 3h box, ended under the cap. Worked **#9649**
(POLISH — DEFENDER: the second wave roster is missing), filed + claimed after
the ladder walk (rungs 3/4 empty; the never-dry picker answered
`KICK DEFENDER 0 weak` — the oldest unheld tied gap on the board). One game fix
shipped (PR #9654 → merged 675053c, prod-verified), no halt, no steer, no red
main at any point (main-ok → nightly success before the merge). Worktree
retrogames-forge-defender-roster on forge/defender-roster; the merge re-detached
the lane at origin/main post-merge. Scratch:
/tmp/forge/scratch/e/20261221-041925.

## What shipped

DEFENDER's second wave roster (#9649): the cabinet's post-first-stage members
now stagger in — baiter at wave 2, bomber 3, pod 4, swarmers 6 (the fifth wave
is the Meteor Storm and rides pure, #3453's no-join law) — then the mix
persists and the counts grow to caps (wave 20: 12 landers / 4 baiters / 2
bombers / 2 pods / 4 swarmers). Baiters and swarmers pursue the ship and fire
inside the #9391 window; bombers layer the sky with floating mines that sink,
kill under the grace law, are eaten by the smart bomb and cleared by the wave
beat, and the laser passes through them; a pod bursts into three swarmers on a
LASER kill (fixed fan, rand-FREE) and a bomb-killed pod stays silent (#9391).
Table (this port's own, scaled): baiter 500 / bomber 400 / swarmer 300 / pod
200. speedMode now reads the 1981 rule literally — no living lander. Every die
rides the seeded stream; the wave-1 stream stays bit-exact and wave-2+ worlds
replay under ?seed=N. Renderer: four vector hulls + spiked mines + radar
colours + per-kill voices + score popups at the kill spot. defendercheck
327/0 (new §roster section; prove-fail: disabling podBurst reddens the burst).

## Honest measurement

The roster's two new lethal classes cost the audit sets: survival 20/19 →
18/18. The attribution probe (watchmeasure --autopsy vs f0862ce) pins the drop
to the new classes — mines 10 + 10, pursuit-disc contact 14 + 11 — while rounds
(37 + 33) and terrain (1 + 1) held flat: a fairness-stable cost, law unchanged.
The audit floors and the README survival claim moved WITH the measurement
(#9649 re-pin; the claim now names 18/20 + 18/20).

## Next queued

DEFENDER gap 1 (landers drop in all at once — the cabinet staggers them) is the
next open gap on this game; rungs 3/4 of the ladder remain empty (the open
feedback items are auto-filed QA polish passes).

## Open questions

None filed this session — no waiting-jon issues from lane e.

DEPTH: lane=e work=#9649 peak=217275 compactions=2
