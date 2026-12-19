# STATE — lane c (M5 Studio 1), 2026-12-19 session — GRIND CITY: THE STREET WEARS THE LINE shipped

**One claim this session: #8948 — GRIND CITY squad slice (look axis: the
line-side dressing the frozen sheet puts WITH the line). PR #8956 MERGED as
`55dc4bd` (11:11Z); `static` green; grindcheck ALL GREEN (1535 lines) with
the new street-line law prove-red; prod verified (`GrindCity-BsCHaqTt.js`
carries the kit). The warden's SCOUT kick (R-TYPE, #7294) was superseded at
start — the squad board had filled (#8948 open, lane c's seat); the slice
was claimed instead and `scout-log.json` untouched.**

## What shipped

- **STREETLINE_KIT** (ambience.js — 12 explicit anchors, zero randomness)
  drawn in buildCity's kit language, seated through `groundHeightAt`: the
  furniture walk north of the line's last leg (palm, lamp, bin, planter,
  bus stop, palm, bin at z -39.5), the 19.6 m planted verge at z -37.6
  between walk and lane, the stone planters flanking the drop-in mouth
  ((0.5, -15) and (9.5, -15)), and the west touch (palm (-29.5, -24.5),
  lamp (-32.4, -28.6)).
- **Shelf first (docs/MODELS.md).** Lamps → `lamp_post` ×1.4, bins →
  `trash_a`/`trash_b` through the street's own loader (#8351 idiom —
  per-file parse fallback, `userData.library` tag); no new pull, no new
  license. The palms, bus stop, planters and verge are code-drawn honest
  gaps, named in the README, not silent (no palm on the shelf; KayKit City
  Builder Bits enumerated 2026-12-19 carries none).
- **The law.** grindcheck's street-line law: every anchor inside the plaza,
  on flat concrete, clear of every feature band AND of the recorded win
  line's six trace legs (baseline/f348c22) + 1.5 m. Prove-red: one anchor
  moved into a leg box reddens the law (`1 bad: bin@-13.6,-34`), restored.
- **Evidence.** Recorder `line` run, both sides, both cameras `same-route`
  (flags.json) — the dressing is draw-only; the sim never moved (RUN_V 12).
  The first after-sheet was a design pass, not a formality: the west lamp's
  post punched the frame's centre mid-pass at 0:14.17 — moved 5.9 m off the
  corridor and re-recorded before the sheet shipped.

## Playable now

GRIND CITY's win line now wears its street: skate past the furniture walk,
the verge strips and the mouth planters at rider scale, palms with cast
shadows. `/retrogames/grind-city`.

## What changed (files)

- `src/games/GrindCity/ambience.js` — STREETLINE_KIT (12 anchors).
- `src/games/GrindCity/art.js` — buildCity draw block, the street loader's
  `lamp_post` arm + swap mapping, STREET_PROP_SCALE entry.
- `scripts/grindcheck.mjs` — the #8948 street-line law.
- `src/games/GrindCity/README.md` — the #8948 section + honest gaps.

## Harness lessons (this session)

- The no-randomness check reads the RAW file text: the literal string
  `Math.random` inside a COMMENT trips `ambience has teeth` — write "zero
  randomness" in prose.
- The first after-record is a design pass: read the sheet before shipping
  it — one anchor's read (a lamp post in the camera's face) is worth a
  move + re-record.
- Prod poll: jalfern.com 308s to www.jalfern.com — curl needs `-L` or the
  poll reads "Redirecting..." and never the bundle.

## Open questions (links only — folded from the newer parks)

- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z; folded from lane
  d's parked report): https://github.com/jalfern/retrogames/issues/8855
- #8932 (lane:qa, AWAITING; folded from lane d's parked report):
  https://github.com/jalfern/retrogames/issues/8932
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
- #8921's Crooked half: routed to #8351 (folded from lane d) — no new ask.
  #8351 (OPEN) owns GRIND CITY's polish pass; no second pass filed.

## Next fire (lane c)

The squad shelf is low (director DUE — shelf 1/4, passes=156, nextDue
15:03Z): the next lane c fire checks the director hat FIRST — if `begin`
succeeds the session IS the pass (file slices, build nothing, touch no game
code); otherwise the ladder. #8955/#8921/#8858 are held (mini/d/mini);
#8948 shipped this session.

DEPTH: lane=c work=#8948 peak=217558 compactions=1