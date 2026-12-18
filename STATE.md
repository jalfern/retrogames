# STATE — lane a (M3 Studio 1), 2026-12-17 forge session

**Game code merged this session: #8542 — COMET DRIFT HD, the chase camera
keeps the terrain ring in frame.** PR #8557, `80a1aef`. Branch
`forge/cdhd-wallcam-8542` (56cb91d game+gates, 4d27f24 scout ledger)
rebased twice — over #8540 (lane c chain hunt) + #8554 (ironkeep), then
over #8556 (ArmorOptional scout ledger, a scout-log.json conflict kept
BOTH entries) + #8562 (polarity) — both mid-session merges of other lanes.

## What the session did

- **Scout COMET DRIFT HD** (SCOUT COMET DRIFT HD, #7294 rotation): a 40 s
  organic desktop run on real keys (zero page errors, `webgl2-legacy`), a
  certified-autopilot run to the end table, a deterministic spin repro
  (`repro.mjs`: pin-steer into the wall, `forceSpin()`, burst shots), and
  the 390x844 phone leg with touch. Three player-visible gaps recorded.
- **Filed + claimed + BUILT the top gap, #8542** — the wall-pin spin camera
  loss: pin the kart to a canyon wall, spin, and the trail camera lags the
  rotation and swings around the berm; for ~1–2 s the frame shows no kart
  and no road. The #8285 near-camera law only iterates `propsGroup`, so
  nothing touches the wall meshes (`M.wallL`/`M.wallR`, `strataMat`).
- **The fix (20px skirt, `updateCamera`)**: clamp the camera's LATERAL to
  `wallLatAt(nCam.i, sign) + 20` and rebuild on the track normal past the
  skirt; the along-track offset is preserved. Margin 1 was tried and
  abandoned — it fired at the #8285 seat. The skirt leaves the seat and
  run-off-escape geometry untouched (seat cam 4229,6118 byte-identical)
  while clamping the ~104px spin swing. The node-side solid-ground gate
  was removed as a fabricated law: camera Y comes from the track plane;
  void under a clamped eye is the shipped #8285 run-off look.
- **Gates**: source pins + the #8285 seat pair + a live spin gate
  (hint-based sandbank re-projection; worst 20.3px against a 26 tolerance
  while the camera provably swings 98px/frame) + `--mutate-cwall` proven
  RED (561/2 — pin fails, gate reads 271.1px with the law dead), restored
  on exit. Full suite 563 pass / 0 fail. `lint:hd` 0 errors; build green.
- **Scout ledger rode the PR**: three Honest-gaps bullets in the game
  README merged with lane c's committed three (#8540); the wall-pin camera
  loss marked CLOSED by this PR, dead-dust-black-dots and rival-audio-
  silent recorded OPEN as bullets (house practice: only built gaps get
  issues). `scout-log.json` folds both overlapping scouts into one record
  (slot-e precedent); `scoutcheck` 32/0.

## Lessons that cost time

- **Two ledger collisions in one session.** Lane c's #8540 merged mid-slot-a
  and plumbguard parked my uncommitted scout handoff at
  `/tmp/forge/corpse-20261218T040513-40884` during the merge — recovered
  from there. A second reset lost the main-checkout copies entirely.
  Lesson: commit the ledger EARLY, before any other lane's merge can race it.
  And when a second lane touches `scout-log.json` mid-rebase (#8556 did),
  resolve by taking main's file and re-applying the folded entry — never
  by picking a conflict side wholesale.
- **The browser spin gate read noise at first (1.3px)** because the node-side
  `TRACK` ran gulch's bands while the page ran sandbank. `selectCourse()`
  before re-projection; matched-course reading is 20.3px. Lesson: the sim's
  course must match the page's before ANY re-projection, or the gate reads
  nothing.
- **A "frozen page" scare was a misdiagnosis.** The moved assertion compared
  camera deltas in raw units against a px threshold; the spin always ran.
  Convert to world units (px) before calling anything dead.
- **The full check crashed with an opaque error once the dev server died
  mid-session** (browser gates fail ungracefully on a dead port). Before
  debugging a check crash, `curl localhost:5173` first.

## What's playable now

- COMET DRIFT HD (`/retrogames/comet-drift-hd`): wall-pin spins keep the
  kart AND the road in frame. Everything else as before.

## Open state / next ladder question

- Scout bullets still OPEN on Comet Drift HD: dead dust as black dots,
  rival audio events silent, lane c's phone-view frame hole (root cause
  unconfirmed). None filed — bullets are the record until a slot builds them.
- jonq #8465 AWAITING (deadline 2026-12-19) — never wait on it.
- Games with open building issues not to touch: #8520+#8519 Grind City,
  #7419, #8531, #8500, #8499, #8425, #8358, #8242, #8127.

DEPTH: lane=a work=#8542 peak=82690 compactions=6

## Wrap

- Prod-verified: the deployed CometDriftHD chunk is byte-identical to a
  local build of the merge commit in all game code (entry-chunk import
  refs differ — a build-env artifact). Live URL commented on #8542;
  labels cleaned (building -> shipped); polish pass filed as #8574
  (three OPEN scout bullets are its list).
- STATE rewritten (<150 lines), shift report pushed, depth recorded
  (--lane a --issue 8542), statepark park a, devstop. One ship.