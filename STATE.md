# STATE — forge lane b, session 2027-01-01, 3h box

**Rewritten by the SCOUT WWI DOGFIGHT round 3 session (#13106, slot b). PR
#13112 merged as `ceabe80` via `scripts/forge-merge.sh`; #13106 closed
(building→shipped); prod bundle verified (Dogfight chunk carries the pip).
The gunsight learned
to lead — a hollow-diamond pip draws `sim.leadPoint`, the receipt-honest
intercept, graded by a new LEAD audit pin. Scout record: README honest-gaps
(one CLOSED, two OPEN filed with measurement) + scout-log round 3 (found 4,
built 2).**

## What shipped this session

- **The scout legs (#13106)** — WWI DOGFIGHT played as a player: desktop
  1280x720 real keys (attract over the live demo, takeoff, climb, TAIL
  light, circling merge, fuel-dry loss, R restart, Y WATCH — zero rounds hit
  by hand) and phone 390x844 trusted touch (stick drag, FIRE, TH/LO chips
  all live). Zero pageerrors on both legs; 14 screenshots in scratch.
- **The gunsight lead pip (top gap of 4 found)** — `sim.js`: exported
  `leadPoint(me, tgt)` — the target's velocity walked over the round's OWN
  speed (muzzle 400 + the shooter's 0.4v share — the same add `predictHit`
  simulates and the spawned bullet carries), two-pass iteration, gravity drop
  included. `index.jsx`: a hollow-diamond pip beside the reticle `◎`,
  projected through `v2px` into `h.lead`, `id="dog-lead"`. Fly the reticle
  onto the pip and the guns do the rest.
- **LEAD audit pin** (`scripts/dogfightcheck.mjs`) on synthetic crossing
  geometry (foe (0,220,320) yaw π/2 v=60, shooter v=78): pip ≥10 m ahead of
  the foe, ≥1 m of drop climb, nose-on-pip must make `predictHit` agree.
  The comment now grades the pip, not the autopilot's nose.
- **Over-card wounds label** printed REMAINING hull as "wounds carried home"
  (an undamaged loss read "4 wounds") — now `4 − hull`.
- **README Honest-gaps**: gunsight gap CLOSED; two OPEN gaps filed with
  measurement — the trailing-phase silence (8-variant gate/fence/gun-range
  sweep, audit-scored: geometry standoff, not a trigger problem) and the
  patrol-box void (12 km out in under a minute, zero feedback, mission just
  times out).
- **The measured restraint** — the autopilot's POLICY aim deliberately keeps
  its over-leading solve. Flipping the pilot onto the honest solve re-flips
  the knife-edge slack-Circus win (measured: 2 rounds, 2 hits, then 79 s of
  standoff while wingmen pick it apart), and no bandit-side knob livens the
  trailing phase without killing the contract (sweep2 w1–w6 all AUDIT-RED
  identically). Unifying the two solves is a balance session of its own —
  documented in sim.js comments + README, not patched blind.
- **Proof:** dogfightcheck 109/109 (LEAD pin included); `--mutate` 129/129 —
  every mutant caught, tree restored clean; dogfightplay 42/42; lint:dog +
  lint:mario/fps/ai 0 errors; build green. Browser spot-check
  (`spot-pip.mjs`): pip on screen leading the reticle 3.6% width at a 143 m
  merge; over card "4 wounds carried home" on a HIT ME x4 loss.

## Next

- Board was dry at scout time (director hat NOT-DUE, #1712 not claimable).
  Scout picker rotates; WWI DOGFIGHT's two OPEN README gaps (trailing-phase
  silence, patrol-box void) are the natural next targets — a balance session
  owns the silence.

## Open questions

- [#12697](https://github.com/jalfern/retrogames/issues/12697) (lane:b,
  GRIND CITY ground default) is AWAITING Jon with deadline 2027-01-01T22:00Z
  — the sweep takes the default at deadline; keep building meanwhile.
- Trailing-phase silence + patrol-box void are OPEN README gaps, not
  questions — a future balance session owns the silence; the boundary cue is
  a slice of its own.

## Driver law re-confirmed (harness notes)

- `leadPoint` must stay honest to the RECEIPT: any change to muzzle speed,
  the 0.4v share, or gravity in `stepBullets`/`predictHit` changes what the
  pip means — the LEAD pin exists so that never drifts silently.
- Mutate runs leave tracked files rewritten: commit/push BEFORE `--mutate`,
  `git checkout -- .` after, and `mutateguard --check` before staging again.
- JSON log edits: `json.dump` without `ensure_ascii=False` keeps the file's
  `\u2014` style and minimizes the diff; check `git diff` for collateral
  churn before committing.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-b-dogfight-r3`: clean,
  reusable. Dev server stopped with `scripts/devstop.sh` (port 5178).
  Scratch: `/tmp/forge/scratch/b/20270101-032909` (spot-pip.mjs, sweep.mjs,
  sweep2.mjs + variants/, slack-diag.mjs, shots/).

DEPTH: lane=b work=#13106 peak=82306 compactions=5