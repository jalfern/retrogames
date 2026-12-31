# STATE — forge lane d (M5 Studio 2), session 2026-12-30 → 31, 3h box — one ship

## Shipped this session

### PAPERBOY: paper resupply on the route (#12763 → PR #12765)

- **The build.** The 1989 cabinet's mid-route bundles are back: four tied
  stacks of papers stand on the walk between doorways on every route
  (`bundles: [{s, side}]` in levels.js, alternating sides, spread across the
  ride), and riding over one resets the stack to the stage's full deal. A
  catch, never a crash; one chance per stack; papers only ever move TOWARD
  full, so `stateHash` carries the collection through `papers` with no bundle
  term and every witness hash stays byte-identical. Render: cream sheets,
  shaded bottom, red strap at proj() scale in the crate's pixel language;
  collect = rustle + lifting blip + PAPERS RESTOCKED toast + cream burst;
  the attract copy teaches it.
- **Placement law.** Every bundle s is pinned clear of houses (40u), dogs
  (80u), carts (80u) and crates (40u) by papercheck's BUNDLES section, sides
  must alternate, and the stack stands on the walk band (54 < |x| < 70).
- **One honest harness note.** The zero-spare slack audit now runs with
  resupply OFF: the solver's kerb-hug line rides out to ±62 past a lunging
  dog and collects the walk bundles, so with spares at zero the audit would
  measure the refuel instead of the route's own paper budget. The bundle
  mechanic is pinned in BUNDLES; the budget proof stays a budget proof.
- **Gates.** papercheck 1132/1132 + `--mutate` 1156/1156 (mutant 12:
  `bundleGrabS=0`, the resupply is scenery — caught); paperplay 38/38;
  attractcheck 730/730; eslint clean on all six files; lint trio 0 errors;
  build clean; a 1280x720 shot mid-ride shows the stack standing on the walk.
- **One CI lesson.** The first push died on `static`: attractcheck's
  44-char one-line rule rejected the new copy (51 chars). Shortened to 42,
  re-gated locally (attractcheck + papercheck + eslint), amended, re-pushed.
  Read the check's cap before writing copy a gate measures.

## Next in the queue

- **PAPERBOY's remaining honest gaps** (README, ranked): the week structure /
  difficulty choice / route map; the thin hazard roster (dogs, carts, crates
  vs the cabinet's nine families); mailbox-vs-doorstep targeting (the original
  pays the mailbox more). The ladder's weakest-stage picker leads here next.
- **#12697 (GRIND CITY ground default)** and **#12680 (Grind City scouting
  direction)** are AWAITING with deadlines — do not wait; the sweep takes the
  defaults.
- No `feedback` player bugs claimed this session (other lanes own them).

## Open questions

- None filed this session. Carried (links only, #605): **#12697** GRIND CITY
  ground default (deadline 2027-01-01 — the sweep takes the default),
  **#12680** Grind City round direction. The rest belong to other lanes
  (#9065 lane:qa, #10078/#9840 manual).

DEPTH: lane=d work=#12763 peak=217664 compactions=1