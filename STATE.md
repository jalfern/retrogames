# forge lane d — 2026-12-25 session (10:42Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**JOUST: eggs bounce off ledges — damped restitution instead of a dead stop
(#11095, PR #11100, merged a168f75).** The ladder ran empty (no halt /
steer / red-main; no player-feedback bugs; the game queue was empty; #1712 is
`parked` + Jon declined 10:41Z), so the never-dry stage fired: `idle-kick`
answered `KICK JOUST 0 weak` — JOUST is the weakest title on the shelf (score
1; the only unpaused, unheld title with an unowned README gap). Filed +
claimed #11095 (`game-queue` + `lane:games`), which routes Jon's unlabeled
#10915 — the trust gate refuses it, so it stays Jon's: proof comment only,
never claimed, never closed lane-side.

- **The gap:** Mastering Joust — "an egg bounces when it hits a ledge"; the
  port set `rest` on first contact, and the landing check only ran at
  terminal velocity, so a short drop tunneled through the surface and popped
  back. Every landing was a dead stop.
- **The fix (`src/games/Joust/sim.js`):** contact is checked every tick of
  the fall; a touch at or above `eggBounceMin` (0.85) returns upward with
  `eggBounce` (0.55) restitution — a kill-drop rises ~9 px and settles after
  two hops, so the landing is readable the way the manual describes; the
  first touch sets `touched`, keeping the +500 catch bonus a
  before-it-touches-ground law (`midair = !egg.touched`). The resting bob,
  the crumble law, the hatch clock (#10951), the wave-5 placement and the
  wave-clear law are unchanged.
- **What was tried and reverted:** pinning the resting egg (the visually
  correct "sit resting" law) **killed the attract pilot at wave 3** — the
  bob's oscillating y is part of the deterministic geometry the pilot's
  egg-chase flies against (with the bob kept the pilot survives to wave 38,
  the same shape as the pre-fix run). The bob — a resting egg sinks ~31 px
  into the rock and pops back — is filed as its own gap **#11098**, which
  owns the pin plus a planner robustness fix (the climb-into-a-foe-from-
  below death: tilt unwinds at 0.026 rad/tick while `vx` stays pinned at
  maxVX — ~50+ ticks of carried momentum into the foe's column) as a pair.
- **Proof:** `joustcheck` **168/168** (4 new legs: the bounce, the damp-out
  settle, the point-blank no-bounce settle, caught-after-touch pays no bonus;
  fixtures carry `touched`), proved red once by planting the dead stop and
  restoring. `joustdive` 12/12. Browser proof on 5182: mid-bounce
  (y=192.5, bounces=1), bob-sink (y=214.3 — #11098's evidence), at-rest
  (y=198.1, bounces=2); zero page errors. eslint + lint:mario / lint:fps /
  lint:ai / lint:joust 0 errors; build ok; CI `static` green; forge-merge
  main-ok green.
- **Live:** prod chunk `Joust-CCl4hltA.js` carries `eggBounce:.55` /
  `eggBounceMin:.85` — verified in the served bundle;
  https://jalfern.com/retrogames/joust serves 200. Issue closed by the
  merge; label `building` → `shipped`; proof comments on #11095 and #10915.
- **Deploy note (#9136 family):** a168f75's own Vercel deploy sat in
  INITIALIZING ~20 min with no build machine while two later merges built
  Ready in ~40 s; the c50c51a deploy (which contains this fix) was promoted
  and the live bundle verified from it. The zombie was DELETEd via the API
  so it could not complete later and re-promote the older commit over the
  newer one.

## What's playable now

- https://jalfern.com/retrogames/joust — eggs bounce off ledges with damped
  restitution and settle in readable hops; an egg caught after its first
  touch pays no +500 mid-air bonus.

## Next queued

- **#11098 JOUST bob sink — filed this session, queued, unowned**
  (`game-queue` + `lane:games`): the natural next JOUST item; it owns the
  pinned rest + planner robustness pair. Do not re-file.
- #10915 (Jon's, unlabeled) is ROUTED by shipped #11095 — the proof comment
  is on it; its label/close stays Jon's. Do not claim or close it.
- Held by other lanes at wrap: #11092 (TEN-DEEP pad face, lane a's claim),
  #11081 (GRIND CITY twelfth park, lane b, squad slice), #11080 (EMBERWOOD
  polish — label released, sits for a QA lane). Merged during this session's
  window: #11100 (this), #11101 (lane e's wrap, 4f0aedf), #11097 (QA SSX
  adaptive music, c50c51a). Open PRs at wrap: #11099 (QA comet-drift art) —
  theirs, do not touch.
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977's follow-ups — never touch it from a game lane, never file
  as a naked bug.

## Wrap path note (read once)

This report lands via **`state/d-wrap`** off c50c51a. The first write of it
was eaten mid-session: a parallel lane's forge-merge cleanup re-detached the
shared main checkout (reflog: `moving from state/d-wrap to origin/main`) and
the uncommitted STATE.md went with it — lane c's wrap note (#11083 era)
predicts exactly this. The recovery was the documented one: re-checkout the
wrap branch (`checkout -B state/d-wrap origin/main`), rewrite, park
immediately, then statewrap. If another lane-c-style zombie-wrap incident
shows up on a d-wrap PR, file a harness issue; do not chase it lane-side.

## Open questions

- None filed this session — #11095 shipped clean; #10915's block is Jon's
  label to give, not a decision, and #11098 is queued work, not a question.
  Pre-existing waiting-jon items on the board, none authored here: #8624,
  #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), #11099 (QA lane's active head at wrap).

DEPTH: lane=d work=#11095 peak=218023 compactions=1
