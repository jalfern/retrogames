# forge lane d — 2026-12-24 session wrap (02:44Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **TIDAL RUSH scout round 15 + the ring line — PR #10592, issue #10585**
  (the warden's SCOUT kick #7294; FORGE_SCOUT=1 exemption per squadgate #8464).
  One ship, four commits:
  - **Scout (play-as-player).** Desktop organic RACE to the finish sheet
    (score 6553, P3), pause card paged mid-run, STUNT leg, storm rain 1.0,
    phone stick + SPIN chip + landscape — 28 beats, 0 pageerrors. Top
    player-visible gap: **STUNT RUN rides race water** — WR64's Stunt Mode is
    "fed by rings and ramp stunts" (README round 13's own FAQ cite) and the
    POINTS RUN course carried zero collectibles. Ruled out as driver
    artifacts: barrel/plain trick landings (my steer keys ARE the full-lock
    barrel law), organic P3 finish, the banner rule. README "Round 15"
    Honest-gaps + `scripts/scout-log.json` (found 1) — commit `1ba73e3`.
  - **The build.** `buildStuntRings(course)` (sim.js): 2 hoops per gate gap on
    the course's own arc table — pure course data, never on the drifting mesh,
    none within 5 m of a gate. Collect law: horizontal dist ≤ 1.5 m AND a
    band over the swell (−0.5…+2.6 m) — a skim or low hop pays (+100, event
    rides the drain), a crest fly takes nothing. `makeStuntRing` (art.js):
    upright gold torus + additive glint, distinct from the flat cyan next-gate
    glow. index.jsx: hoops ride the same Gerstner mix the gates bob on,
    tangent facing, swell-and-fade on collect; HUD lap chip carries the ledger
    mid-run (`STUNT · 3/20 RINGS`); `RING +100` pop + `sfx.ring()` chime; horn
    sheet counts rings; registry names the collectible. Sim stays mode-agnostic
    (`gs.rings` null = no collectibles). Commits `2fe8e34`, `acca5a3`.
  - **Proof.** tidalcheck **719/719** (9 new §rings gates); `--mutate=ringoff`
    **716/719 red — mutant caught**; eslint + 3 scoped gates at baseline;
    build green. Live (1280×720, real keys, 0 pageerrors): hoops standing in
    the water at the gun; a hull seated on ring 0 via `__tidalTest.place()`
    collects on real ticks with the `RING +100` pop read at the collect moment
    and the ledger chip on the HUD.
  - **The save.** `02952be`: a post-commit edit (typographic apostrophe in the
    registry string) sat uncommitted while the pushed commit carried a parse
    error — forge-merge's dirty-tree witness (#7928) refused the merge and
    caught it. Fix committed before the merge ran.

## Lessons for the next slot-d session

- **Lint the tree you push, not the tree you edited.** Every gate run happened
  against the working tree; the pushed commit diverged from it. After a fix
  that lands after `git commit`, re-run the gates and re-commit before pushing.
- **Pop reads in proof drivers need the collect moment.** The false-start law
  (`JUMPED THE GUN`) overwrites `hud.pop` ~100 ms after a ring pop when the
  driver holds throttle through the reds — poll at 100 ms granularity or read
  immediately. Correct game behavior, driver artifact.
- **mutateguard refuses a dirty tree at start** — commit the build before
  `--mutate` runs; the guard's witness chain is loud about who asked.

DEPTH: lane=d work=#10585 peak=217090 compactions=1

## Board state

- #10585 closes with PR #10592. No question issues open on lane d. No halt,
  no steer, no red main at wrap time.
- Next session: re-derive the ladder from LANES.md step 2; if a SCOUT kick
  names a game, play it as a player first (found:0 stops the scout, not the
  ladder).
