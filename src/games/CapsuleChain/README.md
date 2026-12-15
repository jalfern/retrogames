# CAPSULE CHAIN — THE AMBER REACH

Slice 3 of the capsule chain: the full chain. The SKYLARK rides THE AMBER
REACH at dusk — the speed bar sets the scroll, the four capsules carry the
chain its full length (missile → pods → shield → beam), and the SHIELD rung
bubbles the ship: one hit pops it (the chain steps back one rung, the ship
lives). The BEAM is two parallel piercing bolts — faster, and each bolt
lands one hit per target and keeps flying. Two BOMBS ride a fixed loadout
(no pickups): C (or the BOMB pad) wipes every shot on screen, spends a
bomb, and buys 120 ticks of invincibility. One WAYSHRINE waits on its
pillar: the "!" tell, then it opens and fires aimed volleys. Three hits and
the idol is rubble. Death strips the chain — the gun, the pods and the
shield go with it (in-place respawn, brief invincibility — the reach goes
on). Reach the gate at the end and the stage is clear, the train intact.

Part of #7418 — the laws are the classic's (Gradius, Konami, 1985) and the
body is ours: our ship, our reach, our idols, our pods, all art and sound
synthesized at runtime.

## Engine notes

- `sim.js` is pure and deterministic (no Math.random/Date/DOM): the same
  tick sequence in and out of a browser, so `capsulechaincheck` audits the
  rules offline and the attract demo flies the SAME autopilot the check
  graduates on (`planner.js`).
- The chain is data (`CHAIN = ['gun', 'missile', 'pods', 'shield', 'beam']`):
  one capsule = one rung, one at a time, in grab order; a capsule at max
  chain is a dud (+score, no change). `WEAPON = ['gun', 'missile',
  'missile', 'missile', 'beam']` — the pods rung still flies the missile:
  the pods MULTIPLY the weapon, they don't replace it. The shield rung is
  pure defense (the train still flies the missile); the beam is two parallel
  bolts (y±3) per muzzle, `BEAM_SPEED 9`, piercing — one hit each, then
  through.
- **The spring chain (the provable core):** each pod is a critically damped
  spring (K=0.12, D=2√K, 14px links) chasing the link in front of it — pod0
  at the ship's trail, pod1 at pod0. Probed in Node before pinning, now
  literal in the check:
  - rest formation — pod0 settles within 0.5px first, pod1 ALWAYS answers
    later (the chain, not two twin springs); the formation is exact
    (−14.000 / −28.002px), zero overshoot;
  - cruise law — at steady scroll v the train trails by exactly
    v·(D−K)/K px per link: 19.7282px at CRUISE, so the SPEED BAR physically
    stretches the chain (FAST ~23.5px, SLOW ~16.9px per link);
  - the wander battery — 2000 ticks of hard direction changes: no pod ever
    passes the ship or the link ahead of it.
- **The multiplication:** the pods ride the ship's trigger (FIRE_CD
  unchanged) — one volley is three seeking missiles, each muzzle its own
  pod. 24 ticks of held fire fly 9 bolts; the check counts them.
- The death law, extended: death strips the chain AT THE MOMENT OF DEATH —
  the pods and the shield go with it (the death event carries the lost
  rung, so the shell can say "THE PODS ARE LOST" / "THE BUBBLE IS LOST"), the ship respawns where
  it fell with 90 ticks of invincibility; the capsules stay taken (one per
  reach, as the machine has it), the reach scrolls on. The bombs never
  restock — two is the whole loadout, death included.
- The capsules: four, at x896 y120 (the missile), x2304 y150 (the pods),
  x2560 y120 (the shield) and x2816 y150 (the beam) — past the wayshrine,
  in reach order. The wayshrine schedule is unchanged: closed →
  (ship within 170px) → tell ("!" 30 ticks) → open (96 ticks, aimed shots
  at open-elapsed 56/16) → closed (90) → again while the ship lingers.
- The missile seeks: within 300px ahead of the wayshrine it steers at the
  eye-lens (capped turn) — the pod bolts seek too; they are the same weapon.
- The bombs: a fixed loadout of two (`BOMB_START`), by design — no pickups,
  no restock, not even across death. C (KeyC, the BOMB pad) is an edge
  latch: one spend per press. The tap wipes every enemy shot, buys 120
  ticks of invincibility (`BOMB_INVULN`) and flashes the screen for 20.
- The feel: the pods' 110Hz hum is a bed under the fight (never a hit),
  the attach chime says ESCORT PODS ONLINE, the HUD chip gains its PODS
  rung with two amber pips, every volley sparks at every pod muzzle.
- Particles live in world space; the shell subtracts the camera before the
  ink (the #7414 lesson — camX=0 screenshots hide the detachment).

## Verify

```bash
npm run capsulechaincheck        # Node, no browser: the laws + win + mutants
npm run lint:capsule             # the scoped lint gate
```

Live drive: `npm run dev -- --port <port>`, open `/retrogames/capsule-chain`.

## Honest gaps (the next slices, one playable change each)

- **More defenses per reach** — one wayshrine is slice 1's; the reach wants
  a garrison, and the pillar it stands on is decoration until terrain gets
  teeth (walls the ship must fly around, not through).
- **Branching routes / loops** — the issue's proof demands every route be a
  proven-winnable DAG with a solver running every branch; this is one
  linear reach.
- **More stages** — the chain goes on past AMBER REACH; the gate here is
  the end of this slice's world.
- **Speed-bar nuance** — three notches is coarse next to the original's
  continuous bar; the feel pass can refine the steps and the chime (the
  spring law would then read the live scroll rate, not the notch table).
