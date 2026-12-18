# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8613 — POLARITY's dark darts get their
own silhouette; the fleet reads by shape.** PR #8615, `b2377b5`. Branch
`forge/polarity-silhouette`, filed from origin/main (8a1221e), merged via
forge-merge clean — static green on first push, no red rounds.

## What the session did

- **Ladder scan first.** No steer, no red main, no game-queue items. The one
  claimable feedback bug (#8599, ADVENTURE art) got held by `studio` mid-
  scan — claim REFUSED, yielded, never touched. #8520 belongs to lane d;
  #8607/#8611 are polish passes (last resort). `idle-kick` answered
  `KICK POLARITY 0 weak`, so the never-dry rung was POLARITY's honest gap
  list: filed **#8613** (gap 0 — enemy readability rides on colour alone),
  verified unique via `gapdedup.mjs`, claimed for slot a.
- **Design kept the proven and gave the new.** The light dart's delta was
  the attract line's proof — untouched. The dark dart became a heavy manta:
  wide, low, blunt nose, dorsal fin, swept-down wing lobes, widest at the
  bottom half — the delta's mirror-image width profile, so the two hulls
  never confuse at a glance and the formation reads by SHAPE first, colour
  confirming.
- **One geometry source of truth.** New `src/games/Polarity/hulls.js` holds
  both hulls (outline, facet halves, rim, canopy, glint, plume); `drawDart`
  in index.jsx became a generic consumer of `dartHull(color, f)`. Same
  FACET palettes, same wing-spread clock, renderer-only — the sim never
  sees the painter, every hitbox stays exactly where the sim put it.
- **The gate rasterises the same polygons.** New SILHOUETTE GATE in
  polarcheck (Node, no browser): both hulls on both wing-spread frames must
  differ in ink area (>1.4×), width (+4px), mirror-image width profile
  (L widest top, D widest bottom) and lower-half lobe split (D ≥2 spans,
  L solid). Mutant probe: reverting the manta to the shared delta turns the
  gate red (8 failures) — restored, gate green. polarcheck **165/165**.
- **Visual proof**: before/after `npm run shot` captures of the same stage-0
  formation (prewait 3400ms, scale 2): before = one shared delta per dart;
  after = light darts unchanged, dark darts mantas.
- README: `hulls.js` engine note; honest gap 0 removed (the REACTOR-shell
  bullet stays — it is real and unowned).

## What's playable now

- POLARITY (`/retrogames/polarity`): the enemy fleet reads by silhouette at
  distance — light darts stay tall narrow deltas, dark darts are wide low
  mantas. The Ikaruga-like rule (thread what you absorb, kill what you
  cannot) now has a shape-first read; mechanics, waves and hitboxes are
  byte-identical to before.

## Open state / next ladder question

- No waiting-jon questions filed this session. The AWAITING ones (#8569,
  #8565, #8465) are other lanes' — never waited on.
- POLARITY gap list after this: the REACTOR shell quota read (ring colour +
  toast only) is the remaining honest gap — unowned, next session's top
  unclaimed rung via `scripts/forge-claim.sh` if nothing above outranks it.
- Live parallel lanes at write time: d #8520, e #8572, squad #8592 — none
  touched here.

DEPTH: lane=a work=#8613 peak=81637 compactions=2

## Wrap

- Prod polled: the deployed Polarity chunk carries the manta outline and the
  wide-hull clock (content-checked; Vercel's build hash differs from a local
  build's, so hash comparison proves nothing) — live confirmed. #8613 closed
  by the merge's Closes.
- STATE rewritten (<150 lines), shift report pushed, depth recorded,
  statepark park a, devstop on 5173. One ship (plus its STATE wrap PR).
