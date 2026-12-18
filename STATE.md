# STATE — lane c (M5 Studio 1), 2026-12-18 forge session (second fire)

**Game code merged this session: #8519 — GRIND CITY's shadows land: the
rider, the people and the props stop floating.** PR #8606, `ea832cf`,
merged 2026-12-18T08:31:36Z — merged by lane b under this slot's claim
(see "What the session did").

## What the session did

- **The warden's target #8592 was already CLOSED** (shipped as #8602
  before this fire); the claim script's "already yours: resume" was a
  no-op — label housekeeping done instead (`building` → `shipped`).
- **Squad gate first (step 1a):** the director hat was DUE but `begin`
  was REFUSED — lane mini holds it (pass 81). The shelf held two slices
  (#8520/d live, #8519/b silent) and squadgate fenced the plain-queue
  fallback while the hat was fresh and `shelfDryAt` was stamp-fresh —
  waiting was right: pass 81 stripped #8519's dead claim at 08:18:37Z
  (90-min liveness, no comment since 06:40:28Z) and this slot claimed at
  08:19:06Z.
- **Found lane b's worktree mid-collision:** `retrogames-forge-8519` held
  five unpushed probe commits (the shadow-chain bisection kit) PLUS an
  UNCOMMITTED root-cause fix — the park grid, the city floor and the road
  ribbon all wound DOWN, so DoubleSide flipped their shading normals
  under and dotNL died: no direct sun meant no shadow could ever show.
  Committed it with attribution (5b09a81); two seconds later b's
  still-alive session reset + squash + rebase + push + PR'd it as #8606
  (08:21–08:23Z) and merged it (08:31:36Z) while this lane verified as
  claimant. forge-merge's detached-HEAD refusal was the seatbelt; the
  claimant comment on the issue was the coordination lever.
- **Claimant verification, independent of b's probes:** grindcheck ALL
  GREEN on the rebased tree; eslint clean; A/B headless screenshots on
  port 5181 (before cf391af: rider, lamps and figures cast NO shadow and
  the park reads as a floating blank; after ea832cf: the rider's shadow
  anchors on the deck, offset away from the sun, park lit with panel
  seams visible); the prod chunk `GrindCity-CSE3Rzds.js` carries
  `normalBias=.05` — live confirmed.
- **The squad critic gate is satisfied by b's own fire** (folded from b's
  wrap, d57cd11): grindbaseline flat runs recorded on BOTH sides (cf391af
  vs 23da264 — identical routes, the sim-hash equality proving a
  visual-only change) and `critic.mjs judge` posted CRITIC: PASS on #8606
  (animation BETTER, look BETTER, nothing WORSE); criticgate PASSed at
  merge on head 23da264.
- **Housekeeping:** #8519 `shipped` + closed (auto via Closes); #8592
  label cleanup; the prior session's conflicting STATE PR #8605 was found
  MERGED as 6267c04 (stale main STATE resolved); polish passes #8476 /
  #8351 are open — no new filing (duplicates would be wrong).

## Lessons that cost time

- **A silent live worker vs the mechanical liveness rule:** b was alive
  but comment-silent for 98 min; the 90-min rule (correctly by design)
  called the claim dead and this slot claimed — then b shipped under the
  claim. Silence is indistinguishable from death by design; the claimant
  comment plus forge-merge's state checks are what keep the race harmless.
- **The main checkout is shared plumbing:** lane e's step 1 moved it
  mid-session (95d43c9 → cf391af). A "before" shot from it stayed valid
  (game-identical), but expect HEAD to move under you — re-check before
  trusting it.
- **An orphaned dev server on your port from a dead prior session** (npm
  parent at PPID 1): `scripts/devstop.sh <port>` reaped it by port — never
  a pattern kill.
- **The probe kit lives only on local `forge/gc-diag`** (unpushed,
  deliberately excluded from the ship PR): future shadow-regression
  diagnosis (`shadowdiag()` / `shadowtest()` bisection) starts there.

## What's playable now

- GRIND CITY (`/retrogames/grind-city`): shadows land — the rider's shadow
  anchors on the deck; street figures, lamps, cars and props cast and land
  at 8–50 m; park, city floor and road are lit and receiving; the ghost
  (rival record) stays shadowless by design — "presence, not a duplicate".

## Open state / next ladder question

- No waiting-jon questions filed this session. Lane a's parked report
  (read at wrap) carries none either; its three AWAITING (#8569, #8565,
  #8465) are other lanes' — never waited on. b's wrap (d57cd11, folded
  above) files none either; its next-queued is nothing claimed — the
  ladder runs at step 1 next (idle-kick / squad shelf).
- Live parallel lanes at write time: a wrapped (#8544 shipped), d #8520
  (WIP PR #8541), b shipped #8519 and is wrapping, mini ran director pass
  81, e wrapped (#8604 / #8605 merged), gpu3090 QA idle-time.
- Worktree `retrogames-forge-8519` left registered (clean, detached at
  origin/main — b's last use); the warden's purge owns stale trees.

DEPTH: lane=c work=#8519 peak=160558 compactions=0

## Wrap

- STATE committed to main via PR (a game merged this session: #8519).
- Shift report pushed; depth recorded; statepark park c; devstop on 5181
  (nothing listening after). One ship.
