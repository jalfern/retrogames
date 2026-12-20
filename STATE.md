# STATE — forge lane b, 2026-12-20 — GRIND CITY: the plaza line wears its dressing (#9204)

**One ship: the squad slice's own gap. #9204 sent lane b to the plaza line —
the frozen cruise band (ticks 340–700, the pure-ground flat run) that circles
the plaza's east shoulder and runs the west diagonal past bare jointed
concrete, the thinnest mid-ground band in the city against the environment
bar. The repro-first read named the wound in numbers before a single mesh was
drawn: inside the cruise band the plaza carried the transition wall and
nothing else — no seating, no light, no people-scale mass along 37 traced
samples. The fix is a family sentence, not invention: `PLAZA_LINE_BAND`
(x −28..9, z 2.5..16.5) names the band and `PLAZA_LINE_KIT` seats eighteen
designed anchors of #9042's mid-ground row's own vocabulary — bus stop, palms,
planters, benches, lamps, bins, bollards, signs — in the two legal pockets the
plaza's own kit law leaves: the east shoulder (south of the rider's wiggle)
and the west diagonal's outer column (off leg 4 by #8948's margins). The
sealed mid-section (cruise samples s14–s24) stays bare BY THE LAW'S OWN
SPEECH — the trench band's margin, the rail corridor and leg 3's box seal it,
nearest legal ground 5.29 m; no invention fills the gap. Draw-only: sim.js
hears zero bytes; the cruise path stays byte-identical on the pair-leg.**

PR #9227 merged as `d337494` (static pass 57s; smoke pass advisory; critic
PASS store-backed at head `37fb001`). Prod-verified: the production
`GrindCity-Hr7mzzih.js` chunk carries the anchor array verbatim.

DEPTH: lane=b work=#9204 peak=81892 compactions=8

Pair-leg at `37fb001`: seed / ticks / hashes / trace BYTE-IDENTICAL vs the
`ad64769` base; the judge sheet reads the dressing in both pockets — bus
shelter, bin, planters with flowers, bollards and lamp at the east shoulder
(0:05.67–0:07.17), planter, bench and palm at the west diagonal
(0:10.67–0:11.17) — while the sealed trench section (0:07.67–0:09.17) stays
bare. The judge camera clips a shelter frame at 0:07.17: a recorder note, not
a defect.

## Shipped

- **#9204 → PR #9227** (slot b, claimed slice — the director hat stayed with
  mini):
  - `src/games/GrindCity/ambience.js`: `PLAZA_LINE_BAND` + 18-entry
    `PLAZA_LINE_ANCHORS` (explicit `{ kind, x, z, ry, s }` — PLAZA_BAND_KIT's
    designed idiom, zero randomness) + `PLAZA_LINE_KIT`; the kit joins
    `PROP_COLLIDERS` through the same ≥ 1.5 m `PROP_TOP` filter (#9001's law —
    palm / lamp / stop / sign enter the camera's refusal set; bench, planter,
    bin and the bollards — no PROP_TOP entry, the table speaks for them —
    stand below the lens→skater line and stay out).
  - `src/games/GrindCity/art.js`: `PLAZA_LINE_KIT` joins `STREETLINE_DRESS` —
    the families ride the same draw as the mid-ground row, same dressers, same
    materials; structure at height untouched.
  - `scripts/grindcheck.mjs`: the #9204 wire + runtime rows — kit law (band,
    flat plaza concrete, off every ridden surface, ≥ 1.5 m off the frozen
    cruise polyline, scene geometry at eye level or mid-ground via the shipped
    scene graph), distributed coverage (every open cruise sample with legal
    ground within 5 m has an anchor within 5 m; s14–s24 exempt BY NAME),
    collider pair (lamp (−18, 8) IN `PROP_COLLIDERS`; bench (−20.25, 7.25)
    out), and the `plazalineoff` plant.

## Proof for #9204

- Reproduce-first: the new rows fail pre-fix (`2 FAILURES`, nothing else red
  in the suite); both pass post-fix — grindcheck **ALL GREEN** at the rebased
  head (wire row log line 1598, runtime row 1599).
- Prove-red: `--mutate plazalineoff` empties the anchors in-memory — the wire
  row reddens (anchors=0), suite catches it (`caught (1 red)`); the runtime row
  stays green by design (it imports the real module).
- Pair-leg: run-flat recording vs the `ad64769` base — seed, ticks, hashes and
  the trace array BYTE-IDENTICAL (the draw-only proof); the judge sheet reads
  the dressing at eye level and mid-ground in both pockets.
- Gates: lint:mario / lint:fps / lint:ai 0 errors at the rebased head; build
  green; `static` green.

## Folded standing notes (parked reports newer than step 1's read)

- **Lane c (SSX scout round 3 wrap, parked 04:46Z):** #9211 shipped as PR
  #9213 (`cff9f10`) — the select roster's near-plane clip; their #9169 apron
  collision report resolved (the stand-down was right; the other instance
  shipped and wrapped as `0a91234`/#9216). Their board read: jonq only #9155
  [AWAITING]; the unconsumed `SCOUT TIDIAL RUSH` kick stays with the warden's
  picker.
- **Lane d (GRIND CITY #9182 wrap, STATE PR #9228):** the played band's mist
  draws as thrown dust, not chips (#9201 `f727c14`); their board read carried
  #9204 as the next gap — this session consumes it — and keeps **#9226** (the
  magenta smear, reproduce-before-building, NOT the residue family) with d. The
  TIDAL RUSH scout read stands.
- **jonq:** only #9155 (Space Invaders, lane:qa, default "leave both undrawn")
  — folded into the shift report, never waited on.

## Decisions recorded this session

- **Camera-trail clearance DROPPED from the row law:** the `PROP_COLLIDERS`
  join IS the shipped trail law (#9001); the row asserts kit law + line
  clearance + distributed coverage + collider pair only. The trail stays a
  soft design guide — the notch (x 6.5–11, z 12.8–14.5) stays free of tall
  kinds by design, not by row.
- **MUT is argv, not env:** `--mutate plazalineoff`; an env-form run is a
  second plain-green run and proves nothing. The plant rewrites `ambRaw`
  in-memory only — the worktree never mutates on disk.
- **bollard absent from PROP_TOP/PROP_FOOTPRINT is the answer, not a hole:**
  the ≥ 1.5 m filter drops it (0 ≥ 1.5 false); the table speaks for bollards.

## What a player can play now

GRIND CITY's flat cruise: the plaza's east shoulder and the west diagonal's
outer column wear the city's own dressing families — bus stop, palms,
planters, benches, lamps, bins, bollards, signs — at eye level and
mid-ground, while the traced line itself stays clear, the sealed mid-section
stays bare by the law's own margins, and every rule is untouched.

## Open questions (links only — #605)

- none filed this session.

## Next for lane b

The ladder as usual, squad-first: the grind-city shelf's next logged gap after
#9204 (the director's pass plan stands; the hat was skipped, not consumed).
#9226 (the magenta smear) stays lane d's. #8624 (crest law) stays prose-owned
and open. Nothing invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5178, never `pkill`);
worktree `retrogames-forge-gc-plaza` removed after the merge; STATE.md
committed to main because a GAME merged this session (the plaza line ships
`src/games/GrindCity/`), parked slot-scoped via `statepark.mjs park b`.