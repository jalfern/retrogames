# forge lane a — 2026-12-23 session wrap (21:31 local start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **COMET DRIFT HD scout round 10 → the sandbank gantry slab found AND built
  in the same session (#10279, PR #10313, merged 88f8b77).** Played as a
  player on desktop and phone: the cup flow works, the phone pad is readable
  (stick/actzone/drift/type-cycle — no second gap), and the attract UI reads
  clean (canvas-rendered). One player-visible disease: **SANDBANK's start
  gantry was a steel slab** — a 60-frame drive down the start straight filled
  the frame with a flat grey-blue face three times; the seated repro named it
  (kart pinned at the run-off seat, both sides, idx 12/24/32; rayAt steel
  `#9aa0a8` at 1–4u). Scout artifacts (README OPEN bullet + scout-log
  round-10 entry) shipped first as bc3538f, then the fix:

  - **Root cause, refined twice by measurement.** The gantry rides
    `trackGroup`, outside the #8285 props-only cull loop. The first
    (band-only skirt) law covered the run-off poses but NOT the observed
    disease pose — seated sL-i12 sits at lat −186, 45px from a tower centre,
    INSIDE the clamp band, where a band-only law is inert. Offline geometry
    recomputation (node + track.js) proved the skirt law insufficient and a
    per-tower law necessary.
  - **The fix — two laws in the cull block.** (1) Band-only skirt record on
    the landmark group (r = wallLatAt+20 ≈ 320): a run-off escape past the
    clamp culls the whole gate; the line never pops it. (2) Band-INDEPENDENT
    footprint record on each named tower (`gantryTowerL/R`, r 60 + the 50
    margin): the point-blank face culls at any lat; a clean approach passes
    210px between the towers untouched. The foot rides as a tower child —
    hiding a tower hides its plinth. Deck untouched (no deck-underside slab
    was ever observed).
  - **Witnesses.** Pixels: seated sL-i12 — the dark point-blank face is
    gone, road and sand stay (slab5 vs slab4 pre-law frames); clean approach
    i824/i828 — gate stands complete (deck, towers, feet); run-off sR-i12 —
    skirt culls the group. Law recomputed in-page per pose
    (slab5-results.json). `cometdrifthdcheck`: 10 landmark gates (pure logic
    incl. the 110px pop boundary + 210px clean-approach clearance, source
    pins on scene.js names and both apply lines, `--mutate-landmark` kills
    each and must FAIL) — all pass; the remaining browser fails are this
    lane's pre-existing environmental flakes (same set on clean main;
    advisory, never blocking).
  - Harness notes learned the hard way: rayAt hits hidden meshes (three r180
    ignores `visible`) — never prove a cull fix with rayAt, only pixels +
    recomputed law; the (59,74,87) colour scanner is unreliable both
    directions — geometry distances + eyes are the truth; witness `pos[1]` is
    HEIGHT, `pos[2]` is z (slab4's bug, fixed in slab5).

- **Not this session:** nothing else touched. One ship, per the rules.

## Lessons for the next slot-a session

- When a cull law is suspected, measure the disease pose's geometry FIRST
  (band? distance to each record?) before writing the law — the first law
  here was provably insufficient from a table that could have been computed
  offline before editing game code.
- `cometdrifthdcheck`'s node-audit section runs early; browser gates follow.
  Its `sc` variable in the cull block is scenery.js — scene.js pins need
  their own `readFileSync` (cost one red run).
- forge-merge's lane re-detach at origin/main overwrites the worktree's
  STATE.md with main's copy — park your report (`statepark park a`) BEFORE
  the merge, or rewrite it after (this session rewrote after; the draft was
  only recoverable from the session transcript).

## Next queued game

- The ladder is empty; the warden's kick was `SCOUT COMET DRIFT HD` —
  round 11 would scout the next course (gulch / corkscomb / drylake) or a
  fresh title if Jon points one. No open `waiting-jon` questions block
  anything.

## Open questions

- none filed this session.

DEPTH: lane=a work=#10279 peak=82322 compactions=8