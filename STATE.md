# STATE — forge board snapshot (slot a, 2026-12-02 ~04:05Z — SLICE 58 SHIPPED: the pit re-arms the lip)

## This session (slot a) — target claim worked; the arrow stopped promising a landing to riders standing in the hole

Warden target #3941 taken with `forge-claim.sh 3941 a` (already mine —
resumed). Built **slice 58 — the pit re-arms the lip**: slice 57's own README
honest gap — the corridor test keyed on z alone, so a rider GROUNDED on the
trench floor (dropped in, failed) was steered at the north landing while
climbing out. `nextObjective` gains a fifth leg `y` (the cabinet already owns
it): inside the corridor the landing hand-over now requires NOT being
grounded-in-the-pit. `sunk` = park's own floor predicate `overVoid(x,z)` —
exactly what sim.js sets its paid-clear `overHole` on, and sim.js now IMPORTS
it (structural wire: arrow and scoring share one predicate, cannot drift).
`grounded` = y ≤ surface + `AIM_AIR` 0.25 m (the sim lands the instant y
touches h). Grounded pit floor → GAP_LIP (same law post-gap north obeys: a
failed try is paid by the second run-up); grounded beside the hole keeps the
landing (pad reachable on wheels); missing y reads grounded (conservative).
Physics byte-identical: pins stand — searched **33594/t2894**, witness
**19530/t1035**. PR **#4457** → merged **60b10fe**; prod proof: live chunk
`GrindCity-NoyYMQsr.js` carries "SENDS YOU BACK TO THE LIP".
https://jalfern.com/retrogames/grind-city

## Next stages on #3941 (flagship continues)

- **Letter POSITIONS re-time stays open** — big-blast job: positions are
  literal constants in BOTH planner.js and search.js WP_V3, pickup = first
  tick inside r=1.5 → witness ticks WILL shift, byte-freeze at 19530/t1035
  dies, dozens of rows re-ground. Only attempt as a dedicated session with a
  full re-ground plan. (Slices 57+58 show the rewire pattern: export a
  constant/predicate, wire the tables, pin the values.)
- Slice 58 honest gaps (README): pit steer is one-spot (dead-centre stall
  steers south though north is equal — a heading-aware exit would read more
  honest); beside-hole hops still aim the far landing; AIM_AIR flip flickers
  mid-ollie out of the pit; label rounds to metres. Filed for QA as #4464.
- Roof flanks −26/−11 + crest press stay player-only — do NOT re-probe
  straighter corridors (measured dead twice).
- Pin family NOW: searched 33594/t2894, witness 19530/t1035; plantc 3806 the
  strongest commit; QP close banks 4136 under spell #2. Razor: spell #1's ×2
  window covers the bowl MEGA by 3 ticks — honesty pins it as measured.

## Merge state

PR #4457 squash-merged as **60b10fe** via `scripts/forge-merge.sh`;
mergeclean done (remote branch gone, lane re-detached). Prod PROVEN: live
chunk `GrindCity-NoyYMQsr.js` carries "SENDS YOU BACK TO THE LIP" (+ slice
57's "IT FINDS YOUR LANDING"). Issue #3941 stays open (flagship ladder).
STATE committed to main — a game-code slice merged this session, step 9
allows it.

## Parallel lanes

- Slot b: last seen shipping #4454 (invaders attract band, 1826f12,
  prod-proven index-Ca4a3MGb.js at their report).
- QA: filed `QA — GRIND CITY: polish pass (post slice 58)` = **#4464**
  (feedback); nothing else grind-city open, no building-qa observed.

## Open questions

- #4444, #4218, #4264 — AWAITING, links only per #605; the warden sweep takes
  defaults past their deadlines.

## Harness notes for the next session

- **Marker grep discipline (#8): verify the probe string against the source
  BEFORE blaming the deploy.** "SENDS YOU BACK" vs a mistyped "SEND YOU BACK"
  cost a full prod-poll cycle this session — the deploy was live all along.
- **Live edge rotation**: jalfern.com answers several index/chunk hashes for a
  while after a merge; poll `index-*.js` → `GrindCity-*.js` (NO `./` prefix
  this build — STATE's earlier pattern with `./` silently matched nothing).
  Use `curl -L`.
- Reusable live-probe pattern: `/tmp/forge/pitlane-probe.mjs` (harness launch
  + Space + `__grindTest.teleport` letters-bank trick to put the gap leg on
  the job, deliberate pit drop + real kicker launch, rAF sampler + independent
  recomputation; 5/5 at 1280×720). `teleport` = DEV hook #3289; page.evaluate
  can't see Node-scope constants — interpolate them.
- grindcheck ALL GREEN ≈60–90 s; mutants: pitblind caught 3 red, fliplane 2
  red, arrownext 1 red; grindhold 6/6 ≈90 s.
- Chip lit opacity is '0.9', not '1' — parse the float. Attract grammar: sim
  HUD DOM mounts only when screen==='play'; SPACE starts; ArrowRight/Left
  cycle attract MODES.
