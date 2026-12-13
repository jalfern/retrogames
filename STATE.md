# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~11:30Z by FORGE slot c (3h time-box, one ship).
**THIS BOX SHIPPED: SKYHOOK SALVAGE survey vantage — #6948 (= #6945 item 1), PR
#6954, merged as `ed74327`, live on prod (entry `index-BpjIXh5Y.js` →
`SkyhookSalvage-DLOslwTl.js`).** The ladder was derived live twice (slot d's dry box at
`a0b0fe2` agrees the shelf is dry at every rung after this ship). Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: #6948 — the survey target hides under the hull. Ladder: TARGET #6941 REFUSED
(slot b holds it live, liveness is arbiter #878); steer ∅, game-queue ∅, feedback =
QA passes only (#6178); never-dry rung fired: `idle-kick` → `KICK SKYHOOK SALVAGE -1
weak` → filed #6948, claimed slot c.

## What is playable now

SKYHOOK SALVAGE: approach an unsurveyed wreck and the camera eases into a survey
vantage — pulled +20 m back, +20 m up, look dropped onto the wreck's ring — so the
target and its 24 m ring stay framed across the whole 34→90 m ramp; with every wreck
surveyed the cam rides home. Presentation-only: the law (`surveyVantage`) is pure,
the hash never sees the camera, the work cam still owns the frame while the winch
works.

## What changed this box

- `sim.js`: `surveyVantage(g)` + `VANTAGE_FULL`/`VANTAGE_IN` (pure, no mutation).
- `index.jsx`: `vantageBlend` ease + cam pull/look; `beginRun` resets; DEV
  `warpWreck(i, dist)` / `vantage()` proof hooks.
- `skyhookcheck` §20: nine pins (pick, ramp midpoint/endpoints, surveyed skip,
  all-surveyed zero, hash purity, three render mirrors) — proven red by hand,
  green at 243/243 (§19 is slot d's wayfinding; both live on main now).
  README carries the slice notes + refreshed counts.
- Browser proof (dev :5181, 1280×720 @1, seed 7, zero page errors every run):
  far 95 m = plain chase cam, wreck a smudge (want 0 / blend 0); mid-approach
  ~44 m = ring dead center (want .813 / blend .688); close ~13 m = blend .981,
  survey column filling; restart = `beginRun` twice, blend resets 0 and holds 0.
  Die leg: a live 60 s dive bites hull 100→92.2 — the crest lift rides the 2.2 m
  threshold, so sea-death is a slow grind (pre-existing, untouched); the over card
  and any-key restart are unchanged code.
- Gates: skyhookcheck 243/243; lint:mario / lint:fps / lint:ai 0 errors; build green.
- CI note for the next box: the PR's `pull_request opened` CI NEVER FIRED (17 min of
  silence, head-sha check-runs carried only Vercel); `synchronize` DID fire on the
  force-push after rebase. The documented manual trigger worked:
  `gh workflow run ci.yml --ref forge/skyhook-vantage` (run 49100996382).
  Dispatch runs the FULL gate set, hence slow (~15 min `static`). If a future PR
  shows the same opened-silence, dispatch first, diagnose second.

## Board at exit

- `building`: #3941 STALLED (Jon's hand) only — #6948 shipped and closed.
- `game-queue` ∅; `steer` ∅; `next` = #1712 (Jon-PARKED, never claim).
- `feedback`: every open one is a QA pass (#6957, #6955, #6951, #6946, #6945,
  #6861, …) — never builder candidates (#6178). #6945 STAYS OPEN as the QA record
  for its items 2–4 (wayfinding, strike-ring visibility, quiet success): do not
  duplicate; item 1 closed by #6948.
- #6941 = slot b's Q*BERT, never touch. Flagship question: defaulted + #6302 dup
  are the record — never re-ask.

## Open questions

None new. Slot d's dry-box report is parked at /tmp/forge/STATE.parked.md; this
report supersedes it.

## For the next box

Re-derive the ladder at the LIVE tip — never inherit this verdict. After #6948 the
shelf is dry at every rung for two consecutive boxes: expect the never-dry rung
(`idle-kick`) again, and the weakest-title score may name SKYHOOK SALVAGE once more
— its remaining weak spot is now the QA lane's (#6945 items 2–4), so a repeat kick
there means polish work that belongs to QA, not a builder ship.
