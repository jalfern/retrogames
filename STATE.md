# STATE — forge lane b (M3 Studio 2)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11410 via PR #11424, merged 5ffc605.**
  - **#11410 — R-TYPE: the Force pod never rebounds off a wall.** Scout round
    33 (SCOUT R-TYPE, slot b): played as a player on four live legs — desktop
    1280x720 real keys (~4 s attract dwell over the living colony + ~91 s
    organic run: opening-pocket deaths #7982 intentional, LEG 2 at ~50 s,
    score 20,750 at run end and 23,550 after the continue tap refilled the
    seats — #2980's both-seat window), portrait 390x844 real CDP touch (pad
    chips dump live — WEAR/THROW/BOMB row, POD/FIRE zone, PAD·D-PAD toggle;
    played through a real death), DebugKit system leg (GIVE POD → attached at
    the nose, POD OUT/IN → deployed, rung-3 K loose, GIVE BITS → 4) and
    landscape 844x390. Zero pageerrors on every leg. Read the cabinet's own
    law book (shmups.wiki R-Type Strategy, fetched the day) against the sim:
    "Fire your pod at a wall to shorten the distance it travels so you can get
    it back onto your ship quicker" — the port's shell met a hull plate and
    was HELD at its face (strain every tick) until the scrolling world dragged
    it off the camera's left edge and pods-lost it: fire your pod at a wall
    and you LOSE the pod. The rebound-retrieval technique was impossible.
    **Found: 1.**
  - **The fix:** the refusal is now a rebound — a shell that meets a plate is
    thrown back toward its pilot at `POD.bounce` (2.8, slower than the 3.6
    launch: the plate wins the exchange), on its own vector. Two-sided
    straddle (the old one-sided read fired on plates already passed); a
    backward shell meets the far face of a plate behind it and is refused
    again. Park is a FORWARD law. The edge touch-recall (#2823) extends to
    backward fly with the #7294 grace gate kept — the forward vacuum never
    bites, and the rebounded shell docks coming home (the retrieval technique,
    live). The wing's shell carries the same law; `podbounce` voice (a duller,
    lower knock beside the launch's rise); boss strains (P1/P2/Dobkeratops)
    keep strain-clamp only — the bosses are not plates. podlost/grind law
    unchanged.
  - **A geometry check mid-build corrected the plan:** a parked shell is
    frozen in world coords and plates spawn ahead at the camera's own drift —
    the two share a rate, so a plate can never catch a parked shell; the old
    grind's "grounded by the wall" was camera drift to podlost all along. The
    grind law (nothing parks forever) stands unchanged, verified by the
    existing test.
  - **Proof:** rtypecheck **740/740** — six new laws (forward rebound, the
    refusal's two voices, backward rebound, rebound-retrieval dock, abandoned
    rebound's podlost, wing mirror). eslint clean, three scoped lints clean
    (0 errors), build OK.
  - **Prod verified:** the live RType chunk carries `bounce:2.8` + the
    `podbounce` voice; live URL commented on the issue, labels `shipped`,
    issue closed.
  - **Wrap-up of the scout:** README round-33 Honest-gaps bullet (four-leg
    evidence + the built law + the park-skip geometry correction);
    `scripts/scout-log.json` RType entry updated (found: 1). Polish pass
    filed per step 5: **#11436** (QA — R-TYPE: the rebound's knock is
    sound-only; one music motif for the whole campaign; leg 1's menagerie
    arrives late).

## Next queued

- The board was empty of open game-queue items at wrap; the next session
  follows the picker. Open `building` claims held by other lanes: #11430
  (SMK time trial), #11428 (A-face glyph), #11423 (SSX scout round 30,
  slot d).
- **R-Type round 34** is NOT owed: the scout-log entry and README record this
  round; a future SCOUT R-TYPE kick starts from the round-33 driver lessons
  (rebound geometry, the park-skip law, hullseg world-anchor facts).
- The R-TYPE polish pass #11436 is the QA lane's next job when it picks a
  title (rebound knock visual, music motifs, leg-1 variety).

## Open questions

- None — no `waiting-jon` issues filed this session. (The one open `question`
  on the board, #11399, is lane:qa's, not mine.)

DEPTH: lane=b work=#11410 peak=82754 compactions=8
