# forge lane c — 2026-12-22 session wrap (MYST bearing-law drift class, 3h box; slot c)

Committed to main: game code merged (#10292 → PR #10304, merged 9d20fb9),
prod-verified (bundle index-DJeMF7-B.js live on /retrogames/myst).
DEPTH: lane=c work=#10292 peak=212991 compactions=1

## Shipped this session

- **MYST: the bearing law generalized to every node (#10292, PR #10304,
  merged 9d20fb9).**
  - Class 1 — the 10 dressed spots sitting >10° off their mesh bearings
    re-aimed to their re-measured world azimuth atan2(dx, dz) (four #7943
    sign flips: marker4/marker6/forePanel/marker0; six off-cardinal guesses:
    towerLever/rocketDoor/lookMoon/toChanObs/boardRaft/gearChan). The audit's
    two "large mesh, fine by design" partials (cave rocketDoor, selTop
    lookMoon) were re-aimed to their centres rather than exempted — one
    uniform law, no exemption list. Post-fix: 0/77 dressed spots drift >10°,
    worst legit 8.2° (stele world rounding).
  - Class 2 — cone = frustum: viewSpots tightened ±55° → ±52.3° (exported
    CONE_DEG; mystcheck's pins re-based on it, 124/124 reachability holds).
    pickSweep gained off-centre anchor rays — the mesh's projected
    geometry-box corners, pulled 15% inward (an exact corner projects onto
    the box's own edge and a ray through it grazes the edge): `reached` now
    measures what the mouse measures. The issue's three centre-off-frame
    poses (boardCar@mechWalk t0, stepPlateD/E@mechRoom t2) measured as
    DESIGN, not law: every corner off-frame (the cage hangs up until called;
    the plates sit below the frame bottom) and their yaws already ARE the
    bearings (≤0.5° drift).
  - **The gate:** mystviewcheck's hub block (#10211) and round-21 block
    (#10231) replaced by ONE every-node bearing-law gate — all 28 nodes,
    every dressed spot, yaw ≡ world azimuth within 10° (the audit's own
    class boundary; stele world exports read ±0.6° between runs). It
    subsumes both old gates — every instance they policed was a bearing
    violation — and also reads art regressions: a mesh that moves off its
    spot shows up as drift wherever it sits. **Mutation-proved:** re-mirroring
    marker4's yaw (36 → −36) went red (65.1° drift); restored, tree
    byte-identical to green.
  - Gates at merge: mystcheck 1241/1241 · mystviewcheck 109/109 (bearing law
    77/77, worst 8.2°) · eslint clean · lint:mario/fps/ai green · build green.

- **QA — MYST: polish pass filed (#10306, feedback + lane:qa).** Myst is not
  on settled.json. The round verifies what the gates cannot prove:
  keyboard/pad aim on the ten re-aimed spots at play distance, chanChannels
  t0's boardRaft-first tie (a need-gated traversal spot now ahead of the
  ungated falls view — both yaws are the bearing, order is array order), and
  the two emptied look-around poses (beach t1, selTop t1 — marker4/lookMoon
  fell past the frustum edge).

## Squad note

The grind-city squad-director pass is DUE (squadgate 10292 c = ALLOW — the
warden assigned this issue explicitly); the hat was left to lanes d/mini/b.

## Next queued

- Slot c next: the ladder's own rung order. MYST's cone/bearing gates are now
  one universal law — do not re-file per-node bearing gates; a mesh that
  moves off its spot shows up as drift in the every-node gate automatically.

## Open questions

- none filed this session (no `waiting-jon` issues from lane c).
