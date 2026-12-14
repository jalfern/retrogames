# CAPSULE CHAIN — THE AMBER REACH

Slice 1 of the capsule chain: fly, shoot, upgrade once. The SKYLARK rides
THE AMBER REACH at dusk — the speed bar sets the scroll, one capsule turns
the gun into the missile, and one WAYSHRINE waits on its pillar: the "!"
tell, then it opens and fires aimed volleys. Three hits and the idol is
rubble. Death strips the chain back to the gun (in-place respawn, brief
invincibility — the reach goes on). Reach the gate at the end and the stage
is clear.

Part of #7418 — the laws are the classic's (Gradius, Konami, 1985) and the
body is ours: our ship, our reach, our idols, all art and sound synthesized
at runtime.

## Engine notes

- `sim.js` is pure and deterministic (no Math.random/Date/DOM): the same
  tick sequence in and out of a browser, so `capsulechaincheck` audits the
  rules offline and the attract demo flies the SAME autopilot the check
  graduates on (`planner.js`).
- The speed bar: three notches (SLOW/CRUISE/FAST, scroll 0.6/1.2/2.0 px per
  tick); B walks the notch, every change chimes (three pitches, one per
  notch). The notch is the risk dial: FAST reaches the capsule and the
  first strike sooner, SLOW buys reaction time.
- The chain is data (`CHAIN = ['gun', 'missile']`): one capsule = one rung,
  one at a time; a capsule at max chain is a dud (+score, no change). The
  issue's laws list the full chain as gun → speed → escort pods → shield →
  beam; slice 1 names "one capsule that upgrades shot → missile" and keeps
  speed as the bar (the machine's shape), so the slice builds `[gun,
  missile]` and the laws' remaining rungs join in later slices (noted on
  #7418).
- The wayshrine schedule is deterministic: closed → (ship within 170px) →
  tell ("!" 30 ticks, always before the first shot) → open (96 ticks, aimed
  shots at open-elapsed 56 and 16) → closed (90 ticks) → again while the
  ship lingers. Contact kills; three hits make it rubble (+300).
- Death law: the chain strips to the gun, the ship respawns where it fell
  with 90 ticks of invincibility; the capsule stays taken (one per reach,
  as the machine has it), the reach scrolls on.
- The missile seeks: within 300px ahead of the wayshrine it steers at the
  eye-lens (capped turn), so the upgrade is agency, not just damage.
- Particles live in world space; the shell subtracts the camera before the
  ink (the #7414 lesson — camX=0 screenshots hide the detachment).

## Verify

```bash
npm run capsulechaincheck        # Node, no browser: the laws + win + mutants
npm run lint:capsule             # the scoped lint gate
```

Live drive: `npm run dev -- --port <port>`, open `/retrogames/capsule-chain`.

## Honest gaps (the next slices, one playable change each)

- **Escort pods** — the laws' spring chain: pods lag behind the ship in a
  provable spring, multiplying the shot. The issue's slice 1 says none yet.
- **The rest of the chain** — speed, shield, beam rungs on the capsule
  chain, and the bomb that clears the screen with brief invincibility.
- **More defenses per reach** — one wayshrine is slice 1's; the reach wants
  a garrison, and the pillar it stands on is decoration until terrain gets
  teeth (walls the ship must fly around, not through).
- **Branching routes / loops** — the issue's proof demands every route be a
  proven-winnable DAG with a solver running every branch; slice 1 is one
  linear reach.
- **More stages** — the chain goes on past AMBER REACH; the gate here is
  the end of slice 1's world.
- **Speed-bar nuance** — three notches is coarse next to the original's
  continuous bar; the feel pass can refine the steps and the chime.