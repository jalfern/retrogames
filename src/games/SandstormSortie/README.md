# SANDSTORM SORTIE

A helicopter mission sim in the style of **Desert Strike (EA, 1992)** — rebuilt
mechanic-for-mechanic, but the content is ours: the Zeref Basin, HORIZON BASE,
SANDSTORM 1-1, our own cast and lines. Queue item **#7428**; this is
**slice 2 — the SAM pickets and the radar warning receiver**.

## The laws (slice 2)

1. **The helicopter has inertia and hover** — it accelerates, drifts and
   settles (accel 0.095, drag 0.958, cap 2.15 px/tick). The sprite faces its
   velocity; the cannon fires along the face. Every shot costs from the rack:
   18 shells, one per shot, 9-tick held cadence, an empty rack is a dry click.
2. **Fuel drains and depots refill it; run dry and you crash** — 0.15/tick
   while alive; DEPOT F1 refuels 0.75/tick inside a 38 px radius; fuel at zero
   starts the 96-tick spin-down, then MISSION FAILED. The start tank (54)
   deliberately CANNOT reach the mast direct — the depot is the mission.
3. **The SAM pickets** — two sites (PICKET-1 on the depot→mast corridor,
   PICKET-2 on the eastern approach) with a 100 px engagement envelope: inside
   it the site locks; 60 ticks of lock launches one missile. The missile flies
   2.0 px/tick (under the ship's 2.15 cap), turns at 0.05 rad/tick, burns 200
   ticks then coasts, 14 px fuse, 340-tick life — **a ship at full throttle
   out-runs one astern**; hovering inside the envelope is death. A hit is the
   crash spin-down with the tank untouched — the death is unmistakably the
   missile's. Sites are cannon targets: 5 hits, +150, and a dead site's
   envelope is dead. The RWR (HUD lamp + repeating beep + the dashed paint
   ring on a locked site) lights on any lock or any missile within 300 px.
   The objective: the relay mast — 9 hits, 500 + fuel-conservation bonus.

The map's dilemma is arithmetic: the rack holds 18 shells, the mast costs 9, a
picket 5 — **kill-one-slip-one**, and the fuel decides which. The planner's
doctrine is *refuel first, negotiate later*: the insertion leg has 5.1 fuel of
slack, so a kill orbit there is shopping on an empty tank — it slips PICKET-2
by waypoint and spends the post-refuel surplus killing PICKET-1 from outside
its envelope (measured: zero launches, margin 46.75).

The proof: `sandstormcheck` (46 checks) pins the envelope BY BEHAVIOR (RWR
lights at 99 px, dark at 101, on both sites), the 60-tick lock→launch cadence
and the rearm, the hover-discipline death (fuel > 50 at the crash), the
break-away escape (min gap 84 px, no fuse), the 5-shell site kill (+275 pinned,
dead envelope stays dark), the planner's rule-0 missile break-away, and all the
slice-1 laws — including the untouched direct-route fuel crash (the pickets
never even light the RWR on that lane) and the planner route's pinned margin.
The attract demo IS the planner's proof run (seed 1).

## Engine notes

- `sim.js` — the pure simulation: no React, no DOM, no `Math.random`. Pad-
  deterministic by construction. The map (720×1600) is `MAP`: south insertion,
  west-middle depot, north-east mast, two pickets. `step()` order: lock →
  launch → rearm, missile guidance + fuse, shell hits (mast, then sites),
  fuel, crash. Missile-hit crash: same spin-down as fuel crash, `fuel > 0` —
  checks distinguish the deaths. Launch/fuse are guarded by `phase === 'play'`
  against a same-tick fuel-crash double-kill.
- `planner.js` — the autopilot, three stateless threat rules: (0) a missile
  within 300 px — break away hard down the away-vector, no firing; (1) a live
  picket covering the leg ahead (`(s−h)·(target−h) ≥ 0` AND segDist ≤ envelope
  + 20 — the ahead test kills a limit-cycle on the re-block boundary); kill
  from the radial dance iff `!toDepot && rack ≥ hp + 9`, else bypass on the
  +90° waypoint. The dance (close-in 140 / break-off 220 / fire aligned at
  70..240) is shared by mast and site — orbits stay outside the envelope, so
  the clean route never earns a launch.
- `art.js` — the Zeref Basin, drawn in code. The pickets: sandbag ring on a
  concrete pad, fixed launcher rails, a radar dish that never stops turning —
  until it does (ruin: blown pad, twisted rail, a hot center still breathing).
  A locked site paints its envelope: dashed red ring, blinking tracking
  diamond. Missiles: darts with a burn glow and three smoke ghosts; after
  burnout the glow dies — the ship out-flew the motor. HUD: the RWR lamp
  blinks while painted. Corner clearance: the HUD lives in the bottom strip;
  the top corners stay clear for the ARCADE/PAUSE pins.
- `sounds.js` / `attract.js` — synthesized voices: `rwr` (the repeating tick),
  `samlaunch`, `samkill`, `missilehit`; chatter keyed by the sim's events
  (`samlock`, `missile`, `samkill`, `missilehit`).
- `index.jsx` — the shell: fixed timestep (1000/60), 320×224 pixel canvas,
  attract → play → over, `?` pause, VirtualControls (SPACE = FIRE), the
  contract (`exposeGame`, snapshot/restore — the sim is plain JSON), the DEV
  hook `window.__sandstormTest` (`probe` carries rwr/sams/missiles; `warp
  'sam'` puts you inside PICKET-1's envelope), DebugKit (F1: dry tank, refill,
  warps incl. PICKET-1, planner ×60).

## Verify

```bash
npm run sandstormcheck          # the laws + the budget proof + the SAM laws (Node-only)
npm run lint:sandstormsortie    # the scoped lint gate
CONTRACT_ONLY=sandstorm-sortie npm run contractcheck   # the contract drive
npm run dev -- --port 5183      # then /retrogames/sandstorm-sortie
```

## Honest gaps (the remaining laws — one playable slice each)

1. **The branching objective graph** (law 3): a mission map with several
   targets finishable in more than one order, secondary bonus objectives, and
   the solver proving EACH mission completable with its fuel budget — the
   slice-1 proof generalizes per mission.
2. **The weapon rack's variety** (law 1): rockets, bombs, guided stores —
   "weapons you ration" plural; each with its own economy and its own check.
3. **The mission-briefing intel screens**: the typed brief between missions,
   the task-force script behind the chatter (today the chatter is event-driven
   only), and the after-action report.
4. **Further missions**: the basin is one map; the sortie is plural — new
   theaters, escalating task forces, the campaign the title promises.
5. **Feel debt**: no engine-noise model yet (fuel burn is flat), no winch /
   rescue verb, no weather — the sandstorm of the title is still atmosphere.
