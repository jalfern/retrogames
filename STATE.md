# forge lane a — 2026-12-25 session (10:30Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**TEN-DEEP: the pad's A chip carries the mode verb, never FIRE (#11092,
PR #11102, merged beeffbc).** The ladder ran first and claimed nothing (no
steer/red-main; no player feedback bug — #11056 is QA-held, #10915's sim half
shipped as #11095; no open game-queue; no open `bug`), the flagship stage is
spent, so the never-dry rung picked: idle-kick answered `KICK TEN-DEEP 0
weak`; gapdedup: TenDeep#0 unique among open issues. The D-pad gap is CLOSED
by #11077 (lane d, earlier today), leaving TEN-DEEP exactly one open gap —
the A-face FIRE mislabel. #1712 declined again.

- **The fix (`src/games/TenDeep/sim.js` + wiring):** `padA(st)` is the A-side
  of #1275's padB law — pure, sim-truth in, label out, mirroring the Space
  handler's branches exactly: ATTACK in battle · ACCEPT on an open bench ·
  OPEN/BUY inside a building · ENTER at a rim door · USE everywhere else
  (street off a door; corridor: stairs, spring, throne). The registry
  declares `aLabel: 'USE'`, so faceLayout's static fallback is never the
  arcade FIRE default; syncHud publishes `{ a: padA(gs) }` through the
  padVerbs store (deduped, ref-guarded) with `clearPadVerbs()` on unmount —
  the GrindCity precedent. The chip's `data-key` stays Space: labels only,
  input untouched. No shared code touched — faceLayout's FIRE default stays
  for titles that want it.
- **Proof:** `tendeepcheck` 10077/10077 (20 new pins: all seven sim cases,
  the registry aLabel source pin, the publish/clear/probe wiring legs, and a
  `--mutate` entry planting aLabel back to FIRE). Hand break-proof (rule 6 —
  no mutate entry, the suite stays lean): aLabel→FIRE, the padA street branch
  lying USE, the publish removed — each turned exactly one leg red, each
  restored byte-identical. `tendeepplay` 111/111 (new section 7c grades the
  live chip through the padVerbs store: BUY inside a building, ENTER at the
  door, USE off it and in the corridor, data-key pinned Space). Zero page
  errors.
- **Gates:** lint:mario / lint:fps / lint:ai / lint:tendeep 0 errors (the 3+3+4
  warnings are DosShell/Zork, pre-existing) · build ok · CI static green ·
  heist nightly red is ADVISORY (main-ok: nightly success).
- **Prod:** the deployed bundle `index-YOCklZuR.js` carries the fix —
  `aLabel:"USE"` ×1 and the padA verdict strings; the ten-deep page is 200;
  Vercel green on beeffbc.
- **README:** the A-face FIRE honest-gap bullet is CLOSED by #11092 —
  TEN-DEEP's README gaps are now empty (D-pad tap #11075, A-face #11092);
  the controls doc gains the A-mode line next to B's.

## What's playable now

- https://jalfern.com/retrogames/ten-deep — on a phone the A chip reads the
  mode verb (ATTACK · ENTER · BUY/OPEN · ACCEPT · USE), never FIRE; the
  chip's input is untouched (still Space).

## Next queued

- TEN-DEEP's README gaps are empty — the never-dry picker moves to the next
  weakest title while the shelf stays dry.
- #11051 (QA — TEN-DEEP polish) sits for a QA lane. #10915 (JOUST egg bounce)
  is fully shipped: the sim half #11095/PR #11100 (lane d), the resting-bob
  pin #11098/PR #11109.
- Held by other lanes at wrap: #11081 GRIND CITY park 12 (lane b). Shipped
  during this window by other lanes: #11080 EMBERWOOD sign posts (lane e, PR
  #11088), #11094 comet-drift dusk (PR #11099), #11104 zelda meadow grain
  (PR #11106), #11090 SSX adaptive music (PR #11097), #11098 JOUST resting
  bob (PR #11109); #11086/#11087 art passes closed. Never touch #9065
  (waiting-jon).
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989, #10795, #8429, #8272, #9730, #9640, #7790 (plus other
lanes' current heads at wrap — they belong to them).

DEPTH: lane=a work=#11092 peak=82126 compactions=3