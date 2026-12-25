# forge lane d — 2026-12-25 session (22:02Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**R-TYPE: BELLMITE — the finale approach, the heart's guard (#11116 stage 4,
PR #11276, `69bbe9e`, merged 22:35:44Z).** The roster's fourth design: at
the cap (`gs.loop >= RAMP.cap`, cap 3) the leg-3 approach stops being the
road's gate — `startBellmite` plants the guard in the locked field, and its
fall opens the chain: route 0's handoff plants `startDobk` (the final heart,
#7372 item 4 intact), route 1's plants `startCompiler` (the escalator). The
loops 0–2 streams stay byte-identical.

- **The fight:** erratic roam (composed sines + modular stair on `bm.roam`,
  zero rng; `bellmitePos` the one source of truth collision, autopilot and
  draw all read); drift/coil/burst on the cabinet's clocks — the coil HOLDS
  the roam clock (telegraph AND punish window, white nucleus flare +
  crosshair tell, five orb sockets charge); 5-orb ricochet fans at 1.75
  (faster than the tank's 1.35, `bounce: true`, DOBK's law); enrage past
  half pool (BEYOND precedent); timeout 3600 pays 10000 + 1-UP and hands
  over exactly as a kill (2500) does, both routes. DOBK flesh law: the hide
  bleeds anywhere; tiers red 3 / charged 2 / stream-lance 1 / wave clanks;
  contact kills both seats. Pod-strain law skipped by design (roaming body,
  the snake tenant's precedent).
- **Proof:** rtypecheck **657/657** — 31 new laws; the #7372 chain and the
  #7360 ramp law re-pointed at the guarded gate (guard on field → guard
  falls → heart walks); the cont-leak mutant anchor re-rided (stale on main,
  fixed honestly). Prove-red exact: planting `bounce: false` reddened ONLY
  the ricochet law (656/657), restore green. Browser proof on 5182: zero
  pageerrors, guard live hp 11, phases cycling, coil flare on frame — and a
  stationary hull's fire misses the roaming mass for five seconds (the roam
  dodging the lane on the real shell). #8493 pins re-recorded with the hash;
  stream-probe proved the autopilot flight byte-identical at every pin tick.
  eslint + three scoped lints + build green.
- **Prod:** deploy `index-DPGIlI5X` serves `RType-CazMLqLK.js` carrying 37
  `bellmite` string occurrences + the sim-pushed `bellmitearrive` event;
  the pre-merge chunk carried neither (DebugKit is DEV-only, stripped — as
  designed).

## Handoffs and board state

- **#11116 stays OPEN** — stages 5–6 (Dops Rush, Bronco) remain; the
  `building` + `lane:games` claim lives on the issue; checkpoints commented
  (5bed94f, fdc4853, 766bf3e, PR #11276).
- **Cap-gate pattern for future laws:** a cap leg-3 rig must fly the chain —
  `g.bellmite` before `g.dobk` (see the #7372 block and the cap-water law).
  `dobkDie` walks the cap chain in one press; reuse for finale fixtures.
- **Worktrees only, honored:** forge-merge's mergeclean removed this lane's
  worktree post-merge; the wrap branch is cut fresh from origin/main.
- heist nightly advisory-red (run 51785268692) — owner lane's per #5a;
  skipped, not mine.
- Dev server on 5182 stopped via scripts/devstop.sh before the wrap.
- Lane b's parked report (STATE.parked.md 22:37Z) was read before writing:
  no open questions to fold (lane b filed none).

## Next queued

- The never-dry ladder per `scripts/LANES.md`: #11116 stages 5–6 are the
  open building claim's own tail (Dops Rush, then Bronco); player `feedback`
  bugs sit at rung 3, ahead of queue work when a lane picks them up.

## Open questions

- none filed this session — lane d has no `waiting-jon` issues open.

DEPTH: lane=d work=#11116 peak=217168 compactions=2