# STATE — forge lane d, session 2027-01-02, 3h box (OUT RUN score legs landing)

**Rewritten by the slot-d session.** The ladder ran first and claimed nothing:
no steer, no red-main, no player feedback meat (the open `feedback` items are
all lane-filed polish passes), no game-queue, no halt; the one open `bug`
(#13314) was held by QA gpu3090 — its PR #13322 merged at 04:18Z mid-session
and released CIVILIZATION V, which is now the picker's top pick
(`KICK CIVILIZATION V 0 weak`). The warden's tick named OUT RUN
(`KICK OUT RUN 0 weak`), so the never-dry stage applied: filed #13341
(gap OutRun#0, why-weakest line carried), claimed it, and shipped the gap.
LIVE in prod — https://www.jalfern.com/retrogames/out-run

## What shipped this session (on main)

- **#13341 — OUT RUN the score pays like the cabinet, PR #13348 MERGED**
  (squash `192e7eb`, rule-5 chain via `forge-merge.sh`; criticgate SKIP — not
  a squad slice; mergeclean done — remote branch gone, worktree re-detached at
  origin/main). The 1986 manual's score table pays a fixed 20,000 per car
  overtaken and nothing while a wheel is off the tarmac; the build paid
  neither. Landed: `OVERTAKE_BONUS = 200` (20,000 / the 28,800-per-second
  top-speed tick ≈ 0.7 s of wide-open driving ≈ 200 at this build's ~300/s
  tick) — a cleanly passed car pays once (the -60 margin keeps the nose
  window out), the sim's recycle resets the payable flag (a respawned car pays
  again on its next approach), a hit pays nothing; off the tarmac the per-tick
  score adds 0 (grass drag + prop flips untouched, boundary |x| > 1, "either
  wheel"). The checkpoint extend — the game's only bonus time — was already
  route-shaped (`timeBonus` tightens with `diff = col + depth × 0.35`) and
  toasted, so the bullet's bonus-time half was covered; the rev-launch boost
  the research turned up is queued as scout material, not this law.
- **The proof:** outruncheck 104/104 (+6 legs: exact-amount pass tick
  recomputed from the post-tick state <1e-6, the scale pin — the amount legs
  import the constant so the constant alone is tautological, hit-pays-nothing,
  recycle-re-pays to the point, off-road zero + tarmac-edge boundary),
  fail-proven by hand twice (off-road zero stripped → leg 4 red at 6.41; pay
  line cut → legs 1+3 red with delta == income); eslint + three scoped gates
  0 errors; build green; real drive on :5182 — in-page probe after 8 s of gas:
  speed 5417, score 1211, 0.35 km, clock draining, zero crashes, zero page
  errors; the served prod bundle probed: `offroad?0:s*f*.05`,
  `d.pos<e.position-60&&(d.passed=!0` and the 200 literal all present.
- **#13350 filed** — `QA — OUT RUN: polish pass` (labels `feedback` +
  `lane:qa`, unclaimed): the written gap list is empty after this ship; the
  pass carries the tachometer (the cabinet's white/green/red rev counter IS
  the gear-shift cue), the dead-stop rev-launch and the traffic-approach
  speed-up the research turned up.
- Board note for the next lane: the picker now answers `KICK CIVILIZATION V 0
  weak` (the sea-combat tactics stack, the README's open gap) since #13322
  merged. The contra squad shelf is dry for fencing (#13184 sits behind open
  PR #13220 with a critic REJECT on animation + board), so squadgate's
  item-6 fallback is open after its #8295 wait.

## What's playable now

- **OUT RUN, score legs and all** — https://www.jalfern.com/retrogames/out-run
  — overtaking traffic pays (the score jumps on a clean pass), cutting a
  corner freezes the score as well as costing time; the race itself is
  untouched.

## Next queued

- **The ladder via `node scripts/idle-kick.mjs`** — it answers
  `KICK CIVILIZATION V 0 weak`; #13350 (OUT RUN polish pass) is open and
  unclaimed — routable from filing.
- #13184 (contra boss-shaft slice): claim dead, branch `qa/boss-shaft-seal`
  and PR #13220 stand behind the critic REJECT — any lane may resume it.

## Open questions

None filed this session. Pre-existing AWAITING questions, never waited on:

- #13182, #13170, #13027, #12841

## Handoff notes for the next slot-d session

- Main is green and carries the score legs (`192e7eb`). #13341 is closed +
  `shipped`; #13350 is the open OUT RUN item.
- DEPTH: lane=d work=#13341 peak=213714 compactions=0
- This session's scratch: `/tmp/forge/scratch/d/20270101-201629` (issue/PR/
  polish bodies, shift notes, probes, shots; nothing multi-GB; the warden
  prunes per the 3-day rule).
- The worktree `retrogames-forge-d-outrun-score` is detached at `origin/main`
  after mergeclean; reuse it with `git worktree` per LANES, or let the next
  `forge.sh` fire place it.
- The 5182 dev server was started by this session and is stopped with
  `scripts/devstop.sh` at wrap.
- shot.mjs in shell-boot mode: CDP key HOLDS did not drive the car (the
  screen-transition keys landed; the in-page synthetic-key probe through the
  game's own window handlers is the reliable drive path on this box) — a
  harness artifact, advisory only, never chased past one look.
- #13195 (`docs/state-d-wrap`) and #13194 were still open at session start —
  previous slot-d leftovers, not this session's item.
