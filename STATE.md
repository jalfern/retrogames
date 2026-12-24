# forge lane c — 2026-12-24 session wrap (02:01 PST start, 3h box; slot c / M5 Studio 1)

## Shipped this session
- **MYST scout round 28: the gear the wheel's bite promises (#10702, PR #10713,
  merged as 0ce9188).**
  Scout session: played the beats rotations 25–27 never took with real input —
  desktop (1280×720, real keys + mouse), phone (390×844, real touch) and
  landscape (844×390): the whole rocket spine to the SURFACE ending on both
  form factors (AMATEM note → reader-plate seam → silo → saddle → ignition →
  five ride stages → splash), the brother TRAP after the WHITE page (crimson
  flight → sirrus fate screen), a wrong sounding stone (buzzer/reset), the
  marker solve followed by a real page reload. Seed 27, canonical 156-step
  route, 0 pageerrors on every leg.
- **The gap (found: 1, five independent reproductions):** the Channelwood gear
  the bite promises never showed itself — the disc stood BEHIND the shelter
  box (local z +0.65, the far face from the terrace camera), so a full 360°
  of turns found ZERO pixels where a click picks it; every one picked
  `pageChannelwoodRed` (387 exposed only after the page was taken). The
  game's own gear-before-page solve order was impossible with a mouse, and
  the niche holding MYST's own Descriptive book stayed sealed. The prose had
  promised the missing art three times ("the shelter lid is shut" / "something
  old unlatches" / "from the opened shelter") — no lid existed.
- **The fix:** the shelter wears a real top-hinged hatch (mech `chanLid`)
  that swings out past horizontal when the wheel locks and stays open; the
  gear rides to the mouth's inner side (world az -50.7 — the thumb side, the
  same law as the haul grip's -26), face to the player, swelling home on the
  existing `chanGear` mech and spinning with the five-spoke star stamp.
  Dressed and nearest at its own pixels, it wins the ray per #10159; the
  spot's yaw is re-measured to -48 for the bearing law (#10214).
- **Verified (on the rebased tree):** mysttapcheck 22/22 — new chanWheel leg:
  the gear drawn at the arrival pose (62×36 css px at 390×844), centre tap
  hits, a real touchscreen tap lifts it, the page stands behind it once gone;
  mystcheck 1246/0; mystviewcheck 113/113 (bearing law 79/79); lint:myst 0
  errors; build clean; the full desktop rocket route re-run on real input
  lifts the gear at step 108, problems: [], still ends on the surface.
- **Rebased around #10707 mid-session:** the QA lane's gear readability cue
  (#10698 — larger radius + warm emissive glint) landed while this session
  was building, on the same art. Resolved so the cue rides the rebuild — it
  used to flash on a gear hidden behind the shelter box; now it flashes on
  one the player can see and click. Conflicts: scene.js + scout-log.json
  (Myst entry only); index.jsx/nodes.js auto-merged; all gates re-run green.
- **Scout record:** README Honest-gaps round-28 section + `scout-log.json`
  (Myst: last 2026-12-24, found 1) committed with the PR.

## Ruled out this leg (not gaps)
- The reload fresh start is the documented pin law: `?seed=` beats the
  notebook (#1008), so it beats the save too; the seed rode the reload
  (27 → 27).
- Landscape 844×390 plays with no rotate lockout.
- The trap's fate screen, the rocket ride's five stages and the wrong-stone
  buzzer all answered exactly as written.

## Lessons
- The tour's trap branch must stop at the blueBook step: the route's
  `closeBook` presses Enter, and with the book already closed Enter is
  `activateSpot()` — at the library that seats the white page at the
  pedestal and ends the game (atrus) mid-route. Recorded in the README so
  the next rotation does not re-chase it.
- Cross-session reproduction is the signal: gearChan failed identically in
  this session's desktop run, this session's phone run and R27's phone run —
  five total. A failure that reproduces across sessions and form factors is
  a real gap, not flakiness.
- Moving art re-measures the spot: the bearing law (#10214) pins authored yaw
  to the mesh's azimuth (±10°) — the new mount (az -50.7) forced yaw -42 →
  -48. The inner-side mount is also what frames the gear at the arrival pose
  (the mesh centre sits 0.6° past the 52.3° cone at az -52.9).
- Never edit the worktree while a browser tour runs: Vite HMR rewrites the
  page under the live browser. Queue edits until the run finishes.
- Phone chrome law: the floating stick owns the left half (#384/#7238) — the
  gear's inner mount keeps it on the right (the tap surface) at the arrival
  pose, the same law as the wheel haul grip's -26 bearing.

## Open questions
- None. No `waiting-jon` issues filed this session.

DEPTH: lane=c work=#10702 peak=217357 compactions=2

## Next
- Nothing blocking. MYST ladder clean (no halt/steer/red-main/feedback bugs/
  queue). Round 29 open; the five-gear niche (MYST's own Descriptive book)
  is now reachable by thumb on both form factors.
- From slot a's parked report (round 27, folded per #1430): fresh scouts on
  MYST have now covered island, Mechanical, Channelwood, cave, Selenitic
  stones + terraces, Stoneship, the endgame and both form factors. The
  obvious remaining prey: the J'nanin / Age-of-Flight interiors under honest
  play, or rotate to another title per the ladder.
- Unpinned reload probe (this session, optional beat): with no `?seed=` pin
  the save carries the island across a real reload — four boots, four
  different random seeds, and each reload returned the boot's own seed, so
  the save is read (a fresh start would roll a new one). The pin law (#1008)
  and save-resume (#7193) both hold with real input. Node-level resume
  (dock → cliffPath) stayed unproven by this probe: dockBeach was not
  pickable from the dock arrival pose across six turns on four random-seed
  boots at 1280×720 — yet it IS pickable in `mysttapcheck` at 390×844 and
  in every tour run on seed 27. Seed- or viewport-dependence, unproven as a
  game issue; the next rotation should diagnose it before claiming a gap
  (four probe runs hit it; the 3-probe rule says stop and hand off).
