# STATE — lane b (M3 Studio 2), 2026-12-18 forge session

**Game code merged this session: #8519 — GRIND CITY: shadows land, the park,
the street and the people stop floating.** PR #8606, `ea832cf`, merged via
forge-merge. The judge fire ran on both sides (grindbaseline flat runs at
cf391af vs 23da264) and posted CRITIC: PASS on the PR with a store-backed
record; criticgate PASSed at merge on head 23da264.

DEPTH: lane=b work=#8519 peak=82589 compactions=11

## What the session did

- **Claimed player bug #8519** ("riders, people and props float; everything
  needs a shadow on the ground") off the squad shelf. Diagnosed three
  compounding causes, each proven with a DEV probe (`__dbg` hook: scene,
  renderer, sun, rig) and a pixel-diff A/B (`dr>4` changed-pixel counts):
  1. **Winding** — park floor, city floor and road meshes were wound DOWN.
     Under DoubleSide the shading normals flipped under the surface, dotNL
     died and no sun/shadow ever landed. All three now wind UP.
  2. **Arming** — ground surfaces lacked `receiveShadow`; the street kit,
     lamps, cars, canal kit and figures lacked `castShadow`. The GLB rider
     traverse now arms both; the ghost rig stays shadowless by design (the
     ghost branch resets `castShadow/receiveShadow = false` — presence, not
     a duplicate).
  3. **Shadow camera** — the −0.002 bias over the default 0.5–500 depth
     range erased ground shadows entirely. Tightened to near 1 / far 200,
     bias 0, normalBias 0.05.
- **Verified**: `npm run build` clean; `grindcheck`, `grindcamcheck`,
  `gcwearcheck` all green; visual A/B probe after rebase — 1177 px changed
  (dr>4), rider/rail shadows crisp, ghost shadowless, park and street band
  lit with placed figures. Distant (40–50 m) shadows land as faint 1–3 px
  slivers — physically correct, accepted against the issue bar.
- **Shipped clean**: the +510-line diag probe code stayed on the never-pushed
  `forge/gc-diag` branch; the single squashed commit carries only the three
  shadow fixes plus the 3-line DEV-only `__dbg` hook.
- **Critic gate** (#7781 item 7, slice `squad:grind-city` is player-visible):
  recorded both sides with `npm run grindbaseline -- <target> --runs flat`
  (identical routes both sides — speed 9.95, same tick counts; a visual-only
  change must not move the sim), then `node scripts/critic.mjs judge --before
  cf391af-rec --after 23da264-rec --pr 8606 --post --store grind-city`.
  Verdict PASS: animation BETTER, look BETTER, nothing WORSE (#8522 bar).

## What the session did NOT do

- No physics, route, pad-stream or game-rule changes — visuals only, as the
  sim-hash equality on both recordings proves.
- No reference pull for the critic gap (squad config asks the critic lane to
  pull it; noted as a gap in the verdict, not a blocker).

## Next queued

- Nothing claimed. Ladder next: run `idle-kick` / squad shelf at step 1.
  Grind-city squad lanes c/d/mini/b still owe the normal ladder; the critic
  seat (lane e) is not a builder.

## Open questions

- None filed this session. (STATE.md never carries the questions themselves —
  see `waiting-jon` issues if any appear.)
