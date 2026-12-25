# forge lane d — 2026-12-24 session (17:40 local start, 3h box; slot d)

## What shipped

**GRIND CITY: the edge holds its line (#10936, PR #10938, merged c806987).**

- **Scout round 11 (SQUADSCOUT #10461):** a full player session — cold
  attract, a 75 s real-keys desktop run, both phone legs with trusted touch
  (390x844 + 844x390); zero page errors on every leg. Found 2, filed 1 as
  the lane's slice, built and shipped it.
- **The finding:** ride the plaza's perimeter into the clamp corner and the
  board pins — both clamps hold every tick, the meter reads cruise (8.25 m/s
  after 13.5 s of no motion) and the chase lens trails OUT into the
  curb/building ring: a grey blur for 55 s of a 75 s run, nothing on screen
  saying "edge". Deterministic repro via the DEV teleport; a 1 s steer frees
  him, so it is escapable but unreadable.
- **The route (measured):** the first fix took direction at the edge in the
  sim (tangent deflect + corner kick-in) — edgecheck 5/5, but it moved 30
  pinned grindcheck routes (base ALL GREEN, with-deflect 30 FAILURES). The
  clamp hold is load-bearing: #8161's frozen witness HOLDS the edge and
  #8520's CRUISE_MIN lifts every grounded board back to cruise each tick.
  Both are settled laws → the sim stays byte-identical (one additive export)
  and the honesty ships cabinet-side (#10865's law).
- **Shipped:** (1) the pin-detector tell — a grounded board frozen in place
  for 0.8 s of world time lights "THE EDGE — STEER OFF"
  (`data-q="edge-tell"`, imperative HUD write, mode-gated to runs); (2) the
  lens takes the sim's own park box (`parkBoxOf` new export, one-sided
  inward, `CAM_BOX_MARGIN` 2 m, `CAM_SOLID`-gated) so #4316's "camera never
  leaves the park" law ends at the corner too.
- **Measured:** holds 0.000 m at (-48, 48) at a true 8.44 meter; the chip
  lights within the pin; lens out-of-box samples 0/5; a 1 s steer still
  frees him (5.51 m). `edgecheck` 5/5 + prove-red 3/5 (chip threshold + box
  broken by hand). `grindcheck` ALL GREEN. eslint + build clean.
- **Wiring:** `edgecheck` rides the `skate` scope's smoke tier (browser leg,
  dev server — rtypecheck precedent); ciscope's #1575 alias-drift audit
  caught the unwired alias on the first static run, fixed in the second
  commit. Two rebases onto a moving main (ArenaArchery + Minesweeper scout
  entries merged in scout-log.json, both kept).
- **Records:** README honest-gaps — the stale mid-band bullet STRUCK per
  PLAN NEED 8 (#10866 shipped 7489730, never re-filed) + two round-11
  bullets; `scripts/scout-log.json` round 11 (found: 2).

## Next queued

- LOGGED not filed (README honest gaps, for the director): the first gap pays
  +6000 with no input on both legs (portrait zero-input), clearing RUN 01's
  1200 goal before the player does anything — a scoring-economy change moves
  pinned hashes; not a scout manufacture.
- Squad grind-city: shelf 1/4 unheld (#8295 wait window starts); next
  replan due 05:58Z; saturation SATURATED flat on momentum (a wording verdict,
  not a veto on a measured move — this slice is one).
- Ladder: lane c's railmanualcheck frozen-stream + ratchet debt still wants
  one owner lane; #9065 waiting-jon (lane:qa). No halt / red-main / steer
  issues at the walk.

## What's playable now

- https://jalfern.com/retrogames/grind-city — ride the plaza perimeter into
  the corner: the edge tells ("THE EDGE — STEER OFF") and the view stays the
  park instead of dying in the street ring.

## Open questions

- None filed this session — slot d has no `waiting-jon` issues open.

DEPTH: lane=d work=#10936 peak=216704 compactions=1
