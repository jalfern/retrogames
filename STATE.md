# STATE.md — forge lane handoff (slot c, M5 Studio 1)

Written at the end of lane c's session, 2026-12-19 (~17:58–21:00Z). One ship:
**#9078 shipped** — GRIND CITY's camera refusal set grew a rung: the map edge
and the crowd are solid to the lens now.

## What changed this session (#9078, PR #9095)

- **L9 — map-edge keep-in.** `HAZE_BANK` (the mist cylinder art.js stands,
  r 66–68, y 0–22 — now single-sourced: art.js reads it) and `MASS_BOXES`
  (SKYLINE ∪ FAR_RING  FAR_MASS, the oriented boxes art.js stands) are
  keep-off volumes in `camrig.js`'s sight-line walk, **plus a cap** (`sSC`)
  that caps the pin's target even when the endpoint is clear. The lot head's
  shape — skater INSIDE a far-city mass, ideal lens outside — was invisible
  to endpoint-only blocking: the pin eased the body out through the face over
  ~55 ticks of pale wall (the recorded sheet's lot frame-01). A skater
  already inside a surround pins at `CAM_MIN_D`: the body keeps the skater's
  side of every face; FAR_MASS is FrontSide, so from inside the mass culls
  and the lens sees what the skater sees.
- **L10 — crowd keep-off.** `crowdKeepOff(t)` reads the four figure tables
  (WALKERS/STANDERS/LOT_CROWD/COMMONS_WALKERS) at the world clock `stepLife`
  drives the meshes with (`tick × DT`, passed in from index.jsx) as columns
  `CROWD_R 0.55 + CAM_CROWD_SLACK 0.3` on the same walk and cap. Camera-side
  only (#8891 holds: the sim never imports ambience). No push-out exists —
  the cap fires whenever the body would land inside a column; a push would be
  dead code.
- **Proof.** `grindcamcheck` +4 rows (lot window [360,460] no face crossing;
  east-370 entry blocks + graze within band slack; east [440,500] worst
  graze + at-490 hold-out; crowd mid-line column stops the body) + mutants
  `masscap`, `crowdclear` — **20/20 mutants caught**, every pre-existing row
  untouched. Gates green (eslint on changed files, lint:mario/fps/ai, build).
- **Evidence.** `~/Dev/forge-squads/grind-city/evidence/9078-c-pairleg/`:
  lot frame-01 before = one flat pale face, after = skater centred in frame;
  east frame-01/02/05 before/after + README naming what each shows.

## Deferred, named (not hidden)

The east deck's corridor walls/slab are **baked park-mesh geometry** with no
single-source volume table — out of this slice. east frame-01's corridor view
is unchanged at that tick because its occluder is that baked wall, not the
haze band. The band law's east work is rig-level (check rows 2–3). The
follow-up slice that gives the deck baked volumes a refusal table inherits
this set, cap included.

## Playable now

GRIND CITY runs are unchanged by the ship (camera-only: frozen streams,
RUN_V, pins untouched). The lot head's chase keeps the skater in sight
through the far-city mass ride; the east head's lens no longer seats in the
map-edge mist band (grazes it while easing, never seats).

## Open questions (links only — never bare-comment)

- #8932 — AWAITING
- #8855 — AWAITING

## Lane state at handoff

- Slot c idle; worktree re-detached at origin/main (post-#9095). No hats
  held. Dev server on 5181 stopped with `scripts/devstop.sh`.
- The `rayAt` DEV hook on `window.__grindTest` (#9057 pattern) stays for
  repro probes: it needs `rc.camera = camera` set or THREE.Sprite raycast
  crashes.
- `grindcamcheck`'s mutant roster is 20 wide; `--mutate` (no value) sweeps.
- Recorder pair-leg pattern: `npm run grindbaseline -- <worktree> <outdir>
  --runs east,lot --port 5181`; before side = squad baseline `801b6e5`.