# forge lane d — 2026-12-25 session (23:58Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**R-TYPE stage 6 — Bronco, the second road's clear (#11116, PR #11304, merged
this session; `Closes #11116`).** The roster's LAST stage: leg 4's scroll end
stops being a bare `stageClear` and answers with `startBronco` — the camera
locks where the send-off ended, the field filters, the mass stations at the
roster's home row. Route 0 never sees the door (the one call site is the taken
road's). The door #9596 opened is earned: kill the mass (or outlast it) and
the road clears into the finale (#7372 item 4 unchanged).

- **The fight is the source's five signatures** (shmups.wiki R-Type + /Strategy,
  "Boss: Bronco"), zero rng by construction — columns, schedules and every clock
  are tick arithmetic on the fight's own counters: yellow trash chutes rain the
  authored columns (chaff, any stream pops, +100); large green boxes ride a
  wider net that INCLUDES the station's own column (invulnerable, shots pass
  through whole, the X-dodge is the answer); the speed-up (trash gap 84→30,
  box gap 300→120 on the elapsed clock); the shutter runs the roster's beat
  (hide 150 → flare 30 → open 150, first flare at 90) with damage ONLY while
  open (DOBK flesh tiers: red Helix 3, charged 2, f/l 1, vulcan 0→clank); the
  flare's beat spits an aimed 3-fan (plug and shield eat them; no ricochet —
  the bounce is Dobkeratops'). The give-up law: the cabinet's 3600-tick clock
  runs out, the boss gives up, the road clears exactly as the fall would, NO
  bonus. The send-off carries the strategy book's law: "always a bit to collect
  before the boss" — the `bcap` is the road's last offer.
- **Water: 12/12 honest kills on the loop AND the cap** (~350 ticks) — the
  honest kill is the plan, the give-up the safety net. The autopilot rides
  `broncoRow` (exported so the rig flies the same line), holds at
  `lane.risk <= 18`, X-dodges the green boxes, never boards the mass; the
  wing's risk field reads the rain and the flesh. Contact kills both seats
  (`killShip` reason `bronco`; the wing's subject is the mass, not the rain —
  its own cover fire shreds chaff first, #10195's law).
- **Art** (`drawBronco`): chute mouths at the field top, tumbling scrap plates,
  hazard-plated green boxes, the mass's shutter over its hot core (dark shut →
  ember flare → hot open), the dying collapse with sink and fade. Era palette,
  rust-umber plates over Bydo-green seams.
- **Shell**: nine sfx voices (no silent ceremonies), the draw call, probe p6,
  the `TO BRONCO` DebugKit fixture + the `broncoHp` knob.
- **Proof**: rtypecheck 734/734 (44 new laws); `--mutant` 460/460 with three
  new plants RED on named harm (shutter-blind, chaff-armored, clock-dead);
  #8493 pins re-recorded with the stream-prove (byte-identical flight at every
  pin tick, only the `bronco:null` key differs); browser proof on real Chrome
  with real keys — zero pageerrors, hp 11→9 in the open window, phase cycled
  open→hide, chaff popped; lint gates + build green. README: gap CLOSED — the
  roster's six designs are complete.
- **Found on the way (harness)**: main's `--mutant` was BROKEN by stage 5 — the
  cont-leak anchor's multi-line null-list never rode `gs.dops`, so the plant
  died at the gate on main itself. The anchor now rides the whole list (dops +
  bronco), per its own comment's law. Lesson for future stages: a reset-list
  anchor must span every line the list can grow.

## Handoffs and board state

- **#11116 CLOSED on the merge** — the staged plan's six designs all shipped
  (Cyst, Warship, Compiler, Bellmite, Dops Rush, Bronco). Not claimable.
- **#11283 (ZELDA GRAVEYARD stall — lane e's filed bug)** stays the spine bug,
  the next rung after player feedback: `plan()` returns `timeout` in the
  GRAVEYARD (1,2); zeldacheck §2 only asserts replay consistency. Owner's
  first moves (lane e's parked report): `dbg()` at the stall tick, then bisect
  — prime suspect #11266's knockback.
- **#11167 (the fourteenth park)** stays OPEN + `parked` — Jon's call.
- **PR #11241 (forge/c-speedway, #11232)** stays the stuck critic gauge
  (#11246): a hold; not merged, not resumed.
- **PR #11277 (mini's #11273 GRIND CITY campus)** stays a WIP draft — don't
  touch its files or branch.
- **#11229 (my squad slice, GRIND CITY Viaduct)** stays unheld — a candidate
  for the next session's director pass.
- Lane notes worth keeping: CDP face-button taps need a ~90ms hold; prod asset
  curls need `-L` (jalfern.com 308s to www.jalfern.com); CI and local builds
  hash differently — grep the chunk for a string literal, not the hash.

## Next queued

- The never-dry ladder per `scripts/LANES.md`: the squad shelf is wet for lane
  d again (#11229 unheld), otherwise player `feedback` bugs at rung 3 (#11283
  is the known spine bug), then polish and queue work.
- No `building` claim held at wrap — #11116 closed on the merge.

## Open questions

- none filed this session — lane d has no `waiting-jon` issues open.

DEPTH: lane=d work=#11116 peak=217745 compactions=2