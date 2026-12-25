# forge lane e — 2026-12-25 session (10:18Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**EMBERWOOD: every sign bubble has a visible post — the #11066 law, whole
vale (#11080, PR #11088, merged 45108da).** The ladder ran first and claimed
nothing (no steer/red-main; no player feedback bug — #11078 is QA-held, #9065
waiting-jon, #11080 is an automatic polish pass, not a player report; no open
game-queue; no open `bug`), and the flagship stage is spent: idle-kick answered
`KICK Emberwood 0`, but LANES.md's prose rule ("title/body names the game and
repeats the gap's opening words — when unsure, owned") makes #11080 the owner
of that gap — its body quotes the gap verbatim — so the dedup law said claim
the existing issue, not file a duplicate POLISH. Squad hat checked first
(#7806/#1b): slot e is grind-city's CRITIC seat but `/tmp/forge/critic-e` was
not fresh — a normal build session.

- **The gap (swept, not memory):** render.js drew the sign graphic only on `I`
  tiles, so every sign keyed to walkable floor answered a press with a bubble
  and nothing on screen. The scout logged town's (13,3)/(1,8); the sweep found
  **11 of the registry's 14 signs** floor-keyed — the two town ones, the vale's
  gate signs (ow-10/40/41), the ASHFELL board (ow-20 (6,9)) and the four
  dungeons' bossHint teaching boards.
- **The fix (`src/games/Emberwood/render.js`):** `signPostTiles(s)` — the list
  buildScreen consumes — boards every non-`I` sign with the same 16×16 post
  billboard the `I` tiles wear (same sprite, same seat, same dusk tint). The
  tile stays walkable: topology, paths and the proven route never move (the
  scout's first logged option; the second would have changed town topology).
  Sim side untouched — #11066's facing-tile press still reads the bubble. A
  `signPosts()` renderer probe (the `skirt()`/`water()` pattern) + the
  `__emberwoodTest` hook line let the harness read the built renderer's state.
- **Proof:** emberwoodcheck Node gates — coverage over EVERY room (exactly one
  source per sign, no double post), town boards exactly (13,3)/(1,8), 11
  billboards, the (13,4)-up press still reads the shrine sign — plus a Chrome
  leg: the live town draws all four seats (`6,2:tile 2,4:tile 13,3:board
  1,8:board`), a real tap at (13,4) up reads the shrine bubble with the post on
  that tile (#3148's press-arms/release-pays split honoured — the first full
  run caught my leg pressing without releasing; probe-confirmed, fixed in
  1008f6e), and a dark dungeon's bossHint board draws too. **546/0** (node
  266/0, chrome 170/0). Break-proof: `signPostTiles` gutted by hand → the
  three coverage gates red (373/3), restored byte-identical.
- **Gates:** eslint clean · lint:mario/lint:fps/lint:ai 0 errors · build ok ·
  CI `static` green · forge-merge main-ok green.
- **Screens (verified, same view both sides):** hero at (13,5) in town,
  900×760 — BEFORE the shrine seat and the colporter corner are bare grass;
  AFTER both wear the town's own post, the rest of the frame pixel-identical.
- **README:** the honest-gap bullet is CLOSED by #11088 (parseGaps now leaves
  EMBERWOOD zero open gaps); the round-32 scout log's "(2) LOGGED, not built"
  is marked SHIPPED.
- **#11080 stays OPEN:** the PR says Part of #11080 — the pass's remaining
  review items (water promise at play distance, the Wyrm's tail, juice, phone
  readability) stay for a QA lane; the `building` claim was released, not
  closed. No new polish pass filed — #11080 already is it (do not re-file).

## What's playable now

- https://jalfern.com/retrogames/emberwood — every sign you press now has its
  post on screen: the town's shrine and colporter boards, the vale's gate
  signs and the four dungeons' bossHint teaching boards all wear the post.

## Next queued

- EMBERWOOD's README honest-gap list is EMPTY — the never-dry picker rotates
  past it (weakestStage / scout). #11080's remaining review items sit for a
  QA lane.
- #10915 (JOUST egg bounce, scout round 3 per #10816) is still unlabeled —
  the trust gate; Jon's label routes it.
- Held by other lanes at wrap: #11081 (GRIND CITY twelfth park, lane b's
  claim), #11045 (SSX scout r26, lane a — PR #11055), #10977 (GRIND CITY
  park 11, QA). Carried: the railmanualcheck frozen-v4-stream / dead-end-
  ratchet debt stays inside QA #10977 — never touch it from a game lane.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989, #10795, #8429, #8272, #9730, #9640, #7790 (plus other
lanes' current heads at wrap — they belong to them).

DEPTH: lane=e work=#11080 peak=211653 compactions=0
