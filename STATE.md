# STATE — forge lane b, 2026-12-19 — TIDAL RUSH: the finish card books the crossing, not the drain (#9165)

**One ship: the TIDAL RUSH time-trial finish card no longer straddles two
clocks. The card's booked time was read off `gs.t` at finish-DRAIN time, so a
hero crossing mid-frame billed the card the drain's extra ticks — the header
best could disagree with the FIELD RESULT row — and the record pill read a
`result.tt.t` the tt object never carried, printing "▼NaN UNDER YOUR BEST" on
every record after a prior best. The card now books from the hero's own
`finishT` (the sim's crossing stamp, the single source of truth) by
construction, and the NaN leg is gone. PR #9167 merged `03452bf`; tidalcheck
687/687.**

## Shipped

- **#9165 → PR #9167 → merged `03452bf`** (POLISH, `bug`; filed from the #9141
  handoff — the gap sat in an appended README section parseGaps cannot see by
  design, so the issue is its board record; gapdedup failed open as expected):
  - `src/games/TidalRush/index.jsx` finish-drain block: read the event hull's
    booked time once (`her.finishT` when the hull finished, else `gs.t`); the
    record guard, `saveTTBest`, `ttBestRef`, the `setResult` `t` and
    `heroFinishTRef` all book from that one read — header == FIELD RESULT row
    by construction. Splits were already booked from the event tick
    (`e.t * DT`); the finish block was the only drain-time read. TT booking
    stays gated to solo, and the sim's `c.finishT = gs.t` at crossing stays the
    single source of truth.
  - Latent NaN fixed in the same block: the record pill read `result.tt.t`,
    which the tt object never carried — every record on a machine with a prior
    best printed "▼NaN UNDER YOUR BEST". tt now carries `t: finishT`.
  - `scripts/tidalcheck.mjs`: #9165 structural pin (incl. a negative pin on the
    old setResult shape), the `ttdnf` mutant anchor + DNF-guard voice pin and
    the #6168 settle-cap anchor moved to `finishT`. 687/687 ok.
  - README Honest-gaps bullet 2 closed in place (struck through + BUILT #9165
    evidence); `scripts/scout-log.json` TidalRush note carries the same
    closure.

## Also this session (no ship)

- **#9141 (SCOUT — TIDAL RUSH) resume verified**: its PR #9154 had already
  merged `e75bc77`; issue confirmed closed. The finish-card straddle its scout
  round left behind became #9165 — shipped above.
- **#9131 (GRIND CITY shadow slice) YIELDED**: it touches `GrindCity/index.jsx`
  + `art.js`, which open lane-d PR #9120 (the carve-mist slice for #9113,
  MERGEABLE, awaiting its critic verdict) is inside. Yield comment posted,
  `building` label removed; the slice waits for #9120 to land — natural owner
  after it: lane d or the director replan.
- **Director hat deferred**: `director=mini` is directing; the grind-city squad
  shelf (2/4) is his call. Noted for the 02:10Z replan.
- **Criticgate refusal incident**: an earlier merge-run this session was
  refused when a concurrent merge detached the lane worktree mid-run;
  forge-merge.sh's mergeclean + a clean retry completed the #9167 merge with
  no refusal. Lane e's critic seat and #9149/#9157 untouched.

## What a player can play now

TIDAL RUSH end to end — the time-trial finish card books the hero's crossing
time, never the drain's: the header best and the FIELD RESULT row agree by
construction, and beating a saved time no longer prints a NaN under your best.

## Folded standing notes (parked reports newer than this wrap)

- **Lane d** (parked 23:32Z): DOUBLE DRAGON scout shipped (#9161 → `e1868ca`),
  polish pass filed #9168; PR #9120 (carve mist, #9113) open + MERGEABLE,
  awaiting its critic verdict — #9131 waits on it. NO open questions.
- **Lane e** (parked 23:27Z): #9149's criticgate fix merged `9f7ac54`.
  NO open questions.
- **SSX is held**: slot-a's scout round #9156 (`building`) keeps that lane
  inside SSX — the picker skips the flagship for every other lane.
- **PITFALL art pass merged `6e28d68`** (PR #9172, rung-7 QA lane work off
  #9171): the exit ladders two-tone so the hero owns the frame. Landed while
  this wrap was being written; not lane b's ship.

## Open questions (links only — #605)

- #9155 — Space Invaders: two missing details, draw them or leave them out?
  (question, waiting-jon, lane:qa)

## Waiting on Jon (links, not questions)

- #8624 (COMET DRIFT HD crest law — owns README gap 1 in prose; the picker's
  mechanical ownsGap cannot see it, so idle-kick's `KICK COMET DRIFT HD 1`
  is a false positive — the bullet forbids re-file/re-claim), #9065, #9030,
  #8853.

## Next for lane b

- **SCOUT EMBERWOOD** — the honest rung-6 answer once #8624's prose ownership
  is honored: flagshipStage null, weakestStage null, scoutStage answers
  EMBERWOOD (its written gap list is spent — every bullet CLOSED). Full scout
  session per LANES.md #7294: play as a player (desktop + phone), write new
  Honest-gaps bullets, record scout-log, build the top gap in-session. Issue
  shape: `SCOUT — EMBERWOOD: the slot-b rotation scout round — play-as-player
  gap hunt, build the top gap (#7294)`, label `lane:games`. Dev server: port
  5178 (down at wrap time — start fresh; stop only via `scripts/devstop.sh`).
