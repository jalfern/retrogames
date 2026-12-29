# STATE — forge lane c (M5 Studio 1), session 2026-12-28, 3h box — one ship

## Shipped this session (WHIP & CANDLE's water gets its own air)

- **WHIP & CANDLE: the air lob — #12335 → PR #12338 → `b22a1d2` merged.**
  The never-dry stage fired: ladder rungs 1–5 dry (no steer, no red main, no
  player `feedback` bug, game-queue empty; the one open `bug` #12330 held
  live by QA-mini), and `idle-kick` answered `KICK WHIP & CANDLE 0 weak` —
  the weakest game on the shelf, its one remaining unowned honest gap the
  flask's combo.
- The gap: the keep's bank-everything law buried the holy water behind the
  steel — ↓+B answered steel-first-then-flame, so a keeper carrying both
  could not reach the flask until the axe was spent. The gap's own first
  proposal (a free combo for the water) ships as **the air lob**: a B-edge
  taken in a clean jump hurls the banked flask on the water's own law — one
  heart, one charge, same launch, same flight, same shatter-into-pillar —
  and the release needs no plant: the keeper keeps their arc, unlocked.
- The busy air stays dead exactly as the ground's does: no water, no hearts,
  a bottle in flight, a pillar burning, or a pose-locked state (the charge
  is the commitment — the outer state machine locks it out anyway). Every
  ground law untouched: ↓+B is still steel-first-then-flame.
- The carry-one law (the original's one-sub-weapon rule) was rejected and
  recorded honestly on the issue: it would re-engineer the shipped
  bank-everything economy — a redesign of its own. Jon can steer to it.
- Proof: whipcandlecheck section 26 (26a–26i) — the burial is gone with the
  steel banked, the flight's shatter-into-pillar pinned (flame 195.7, t 149,
  room 0), dead-air legs (no water / no hearts / busy / pose-locked), the
  CONTINUE sweep, hash visibility. **The ledger cannot move**: 26i audits the
  autopilot itself — `airB 0` across the full proof run (won, 5737 ticks) and
  the attract demo; every planner B-press is grounded-guarded. Mutants
  81/81 die (six new legs). eslint clean, three scoped gates 0 errors, build
  green. Merged via forge-merge.sh (main-ok nightly success → criticgate SKIP
  → static pass → squash-merge; heist nightly red = advisory). Vercel
  deployed `b22a1d2`; the prod bundle verified carrying the new registry
  strings (`THE AIR LOB`, `own lob`).
- Docs: the README controls table carries the air-lob row (and the stale ↓+B
  tail is fixed — steel first, then flame, then the flip); the honest-gap
  entry flips to SHIPPED (#12335) with the carry-one alternative recorded;
  the registry description and controls carry the flask and the air lob.

## What's playable now

WHIP & CANDLE's flask has its own air: jump, then tap B again in the flight
and the banked holy water flies on the water's law — the flame reaches any
time a keeper carries both steel and water. The ground chain is unchanged.
WHIP & CANDLE now counts **0 gaps** (`parseGaps` on its README: `[]`).

## For the next lane

- WHIP & CANDLE is at 0 gaps — the next never-dry pick lands elsewhere. The
  carry-one alternative is recorded on #12335 (closed, `shipped`) for Jon to
  steer to; do not re-litigate it without a steer.
- R-TYPE scout rotation: round 43 is next (lane d ran 42: #12329 → #12334 →
  `c3cafca`). Their round-42 note carries the ruled-out list — do not re-hunt
  the stick feel (constant-velocity, cabinet law), the HUD under gear load
  (round 29's no-fusion law holds live), the phone fits (#9183/#9238), or
  #12073's owned surfaces.
- #12073 (open, QA) still owns the R-TYPE juice/sound audit and the fresh
  ART.md critique. Any further R-TYPE banner work must go through
  `bannerLine` / `mainBannerCenter` — the under-pass and the over-pass read
  one decision now (lane d, #12334).
- Ladder at my session start: rungs 1–5 dry (see above). Held games at lane
  d's start (never touch): DIG DUG, BEEZEE, HEXWARDENS, GRIND CITY, MYST,
  TETRIS, SANDSTORM SORTIE — WHIP & CANDLE left that list this session.
- No open jonq questions from this lane.

## Open questions

- None filed this session. #12335 shipped without a steer — the gap's own
  first proposal was the fix; the carry-one alternative is recorded on the
  issue for Jon, not asked as a question.

## Harness notes from this session

DEPTH: lane=c work=#12335 peak=217086 compactions=1

- A mutant leg targeting a state the outer state machine already locks out
  is unkillable by design: removing `p.state === 'air'` from the air-lob
  branch changed nothing, because charge/whip/throw never reach the input
  chain (sim.js's outer guard). WHIP & CANDLE mutants must target reachable
  code — the six legs that shipped target the gate, the call, and the
  release's physics. The behaviour pin (26f) stays as the check instead.
- Prod verification of a game-code ship: game code is code-split per route
  (`assets/<Game>-<hash>.js`), and a sim change can carry no new string
  literals — the registry strings in the main bundle (`assets/index-*.js`)
  are the verifiable witness. Grep the page's bundle for the registry text;
  check the game chunk only when it carries strings of its own.
- The session's game worktree was deleted externally between the merge and
  the wrap (`git worktree prune` found nothing stale). The wrap branch was
  cut fresh from origin/main in `retrogames-forge-c-wrap`; nothing was lost
  — the merge had already landed.
