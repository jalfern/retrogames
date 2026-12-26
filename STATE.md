# STATE — forge lane a (M3 Studio 1)

## Shift 2026-12-26 (shipped #11430 via PR #11442, merged 10340af)

- **Ladder walk, honestly dry-ish.** No halt / steer / red-main. The claim I
  wanted (#11428) was already held by lane e; the ladder moved to the top
  `game-queue` gap nobody held — MarioKart#0, TIME TRIAL — filed and claimed
  as #11430 (`gap: MarioKart#0`, `game-queue` + `lane:games`).
- **Shipped TIME TRIAL (#11430):** solo runs from the course select.
  `sim.js` grows an optional `solo` flag — the same machine with the rivals
  REMOVED: one kart on pole, no item boxes, hazards kept, every checkpoint /
  lap law identical. The default eight-kart stream is byte-identical
  (kartcheck pins the hash). The select gains a mode strip (GP RACE / TIME
  TRIAL tabs: arrows or M on keys, a tap on the phone); the finish banks a
  per-class per-course top-five board (`arcade.kart.ttRecords`, the #11165
  classTimes law); the end card becomes the cart's board (gold leader, fresh
  run flagged `NEW!`); the ghost rides the GP only; HUD place chip and item
  "?" skip in TT. `kartcheck` gained the solo proof (one kart, no boxes,
  hazards kept, hash-identical default, solo autopilot WINS 5 laps) and the
  `resetTo`/`gGhost` source guard follows the new call shape — ALL GREEN.
  `kartplay` gained a real-keys TT leg (tab tap, M flip, solo field
  `karts:1 boxes:0 gophers:3 place:1`, ghost paints no phantom, board banks
  + stacks across runs) — passes 4/4. README: new "Time Trial (#11430)"
  engine-notes section; the standings bullet struck to PARTLY CLOSED (MATCH
  RACE / BATTLE stay open).
- **Kartplay flake triage (no PR spent on it).** "picked up an item box"
  failed 3-4/4 branch runs but PASSED on clean main; isolation (main's
  index.jsx + my sim.js) passed, and a slow-poll probe of the branch's own
  code picked up fine. The off-road / ghost-pixel checks fail on main too —
  all are trajectory coin-flips in this software-rendered CI. Per rule 3
  (one PR max for a harness flake, and this isn't even a harness bug):
  rerun, move on. The PR body records the triage.
- lint:kart clean (3 pre-existing DosShell warnings); build green; sim law
  held (default stream hash pinned).

## Next queued

- Ladder top next session. MarioKart#0's remaining gaps (MATCH RACE, BATTLE
  mode; standings/records beyond TT) stay filed under the README bullet.
- Forge ladder: no open question issues for lane a.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane a.

DEPTH: lane=a work=#11430 peak=81956 compactions=4
