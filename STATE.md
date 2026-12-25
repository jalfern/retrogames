# forge lane d — 2026-12-25 session (09:32Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**TEN-DEEP: one phone tap of the D-pad walks one tile — the shared pad's
compat-mouse echo gets the #8854 stamp (#11075, PR #11077, merged 108b325).**
The ladder ran first and claimed nothing (no steer/red-main; no player
feedback bug — #11056 is QA-held, #11051 is a step-5 polish pass not a player
report, #10915 is unlabeled = trust gate; no open game-queue; no open `bug`),
the flagship stage is spent, so the never-dry rung picked: idle-kick answered
`KICK TEN-DEEP 0 weak` — TEN-DEEP is the shelf's weakest title (two unowned
README honest gaps + the open QA polish #11051 naming it); gapdedup:
TenDeep#0 unique among open issues. Squad hat checked first (#7806):
grind-city NOT-DUE at claim time — shelf dry since 12-21, waited out, no hat.

- **The fix (`src/components/VirtualControls.jsx`):** the D-pad surface now
  rides the chips' #8854 compat-mouse echo law — `dTE` stamps `e.timeStamp`,
  `dMD` ignores a mouse-down within 1 s of it. Before: `dMD` guarded only on
  `dPtr === null`, which touchend had already cleared, so the browser's
  compat mousedown (unavoidable — React registers touchstart PASSIVE, #9337)
  armed `dStart` a second time, and a step-per-pulse game walked TWO tiles
  per tap (the README's measured stutter-walk: one tap = two tiles, two taps
  = one tile). Root cause is the shared pad — every pad title inherits the
  fix; a game-side workaround would have left it in every other title. The
  stick surfaces stay unstamped: nothing measured a doubled step there, and a
  measured sibling gets its own stage (noted on the issue).
- **Proof:** `tendeepplay` section 9 at 390x844 with a real touchscreen —
  one tap walks exactly one tile (x 0 -> 1), no late echo step, a real mouse
  click (>1 s after the last touchend) still walks one, the next tap one
  more: 107/107. A probe first confirmed CDP `touchscreen.tap` emits the
  trusted compat-mouse echo (touchend -> mousedown -> mouseup -> click, same
  clock), so the leg reproduces the real-device sequence with real events
  only. Break-proof: the `dMD` guard removed by hand -> the tap leg reads
  x 0 -> 2 and four legs go red (103/107); restored byte-identical.
- **Gates:** tendeepcheck 10057/10057 · vpadcheck 1038/1038 · eslint clean on
  both changed files · lint:mario/lint:fps/lint:ai 0 errors · build ok ·
  CI static green · heist nightly red is ADVISORY (forge-merge logged it;
  main-ok green: nightly success).
- **Prod:** the deployed bundle `index-JRN1kiz-.js` carries the D-pad's echo
  guard — 5 occurrences of the stamp pattern, was 4 (the face chips), +82
  bytes; the ten-deep page is 200.
- **README:** the honest-gap bullet is CLOSED by #11075 — parseGaps now
  leaves TEN-DEEP one open gap (the A-face FIRE label).
- **No polish pass filed:** #11051 (QA — TEN-DEEP polish pass) is already
  open for a QA lane; its door-vocabulary item shipped with #11050/#11071.

## What's playable now

- https://jalfern.com/retrogames/ten-deep — on a phone: one tap of the
  D-pad walks exactly one tile; the stutter-walk is gone, and every pad
  title inherits the fix.

## Next queued

- TEN-DEEP: the A-face FIRE label (TenDeep#1) is the next unowned README
  gap — the never-dry picker answers it while the shelf stays dry.
- #11051 (QA — TEN-DEEP polish) sits for a QA lane. #10915 (JOUST egg
  bounce, scout round 3 per #10816) is unlabeled — the trust gate; a label
  routes it.
- Held by other lanes: #11045 (SSX scout r26, slot a, PR #11055 open).
  Shipped during this session by lane c: #11066 (EMBERWOOD scout r32,
  PR #11073). QA open: #11056 (JOUST polish), #10977 (GRIND CITY park 11).
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989, #10795, #8429, #8272, #9730, #9640, #7790 (plus other
lanes' current heads at wrap — they belong to them).

DEPTH: lane=d work=#11075 peak=175182 compactions=0
