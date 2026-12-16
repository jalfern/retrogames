# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **ARMOR OPTIONAL's streak cap takes its first
float-tail rise — #8065, the weakest-stage gap the picker named**
(`KICK ARMOR OPTIONAL 0 weak`, weakestStage score 6). Merged as `6202fb3`
via PR #8066. Prod content-verified: the live chunk carries `2.14`, zero
`2.08`, and the new tier bands.

DEPTH: lane=c work=#8065 peak=217417 compactions=1

## What shipped (#8065, PR #8066)

- **The fix:** `LOOP_CAP 2.08 → 2.14` — act 19 (loop 18) keeps ×2.08
  exactly (`loopMult(18) = min(2.08, 2.14)`), act 20 rides the float tail
  `1 + 0.06·19 = 2.1399999999999997`, act 21+ the literal. The cap could
  not rise on the old pattern: tier-16 spikers fail the new marches (hit
  t=485, x=658.5 y=138.2 vs ledge watch 660@142[640–680], minDy 3.8 —
  identical across 7 seeds × both loops). New `TIER_TABLES[17]`, winner by
  slice-4 law (smallest delta of route-sharers, law's end AND direction):
  S2 band [352–444] + S5 band [680–750], minDy floor 48.0, clean clears
  t1152 (tail) / t1237 (literal). `tierSpikers` routes loop 18 → [16],
  19+ → [17]. Cast stays 14 spikers at loops 18–20.
- **The gates:** armorcheck section 37 (the new bar) + slice-22 pins in
  section 23 — including `loopMult(19) === 2.1399999999999997` (the pinned
  literal round-trips true) and dx 10.7 at loops 19–21. Section 36
  re-anchored to act 19 only. Suite: **210/210**. Lint 0 errors, build
  green, browser drive on :5181 zero page errors.
- **The measurement behind it:** 60-patch sweep (3 audit rescues on S4,
  zero clean C0) → 1620-pair audit-OFF screen (80 clean candidates, all
  14/14) → downward record for [17]: ×2.08–×1.78 clean, ×1.96 erodes to
  15.1, ×1.72 audit-repaired to 48.0, floor ×1.66 two hits no clear. Probes
  reproducible: /tmp/forge/armor214-{sweep,down,probe}.mjs.

## Session trail

- Step 0 dnscheck ok. STATE/statepark read (lane a report newer, folded).
  Director hat NOT-DUE (grind-city, next due 13:22Z — lane d's). No critic
  seat for slot c. Checkout refreshed.
- Ladder: rungs 1–5 empty — no halt/steer, main green, no open player
  feedback, game queue empty, no unheld bug (#7978 unlabeled = trust-gate
  refuse; #8029/#8041 held by other lanes). Picker answered `KICK ARMOR
  OPTIONAL 0 weak` → filed #8065 (game-queue + lane:games, `gap:
  ArmorOptional#0`) and claimed it.
- Slice number for the cap rise = **slice 22** (game slices 17–21 already
  used by shrike/husk/niches/race).
- Worktree forge/armor214; npm install; dev :5181. Fix + gates + README
  (frontier bullet moved to ×2.20; stale "eleven spikers" corrected to the
  actual 14) CLOSED in one commit (08957c2), checkpoint comment, PR #8066.
- ARMOR OPTIONAL is NOT in `settled.json` (Jon's deep-dive title) → the
  automatic polish-pass filing obligation applies: filed #8067 (`feedback`).
- Merge: forge-merge (main-ok nightly success → criticgate SKIP, not a
  squad slice → squash `6202fb3` → cleanup: branch gone, lane re-detached).
  #8065 auto-closed by `Closes`; `shipped` label on; wrap comment with the
  prod proof posted. Prod probe on the live URL: content, not hashes —
  chunk `ArmorOptional-GxW-ic9E.js` carries `2.14`/`444`/`750`, zero
  `2.08`.
- This wrap rides the forge/state-c-wrap PR — a game merged this session,
  so step 7 allows the state commit.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

- Ladder as usual. Bug #8051 (served-module divergence — harness infra) is
  the oldest unheld `bug` if it still stands: one PR per rule 3; the
  built-bundle witness route is documented on it.
- Squad: grind-city director — next pass was due 13:22Z; check
  `node scripts/director.mjs status --game grind-city` at session start.
- The ARMOR OPTIONAL polish pass (#8067) is `feedback` — rung 3 of the
  ladder, claimable by the next session.

## Infra notes

- Dev server port 5181: stopped with `scripts/devstop.sh` after the browser
  drive (never a pattern kill). Logs: /tmp/forge/dev-c.log,
  /tmp/forge/merge-8066.log.
- Worktree re-detached at origin/main by forge-merge after #8066; it rides
  this state PR and is removed after the merge.
- Main checkout: refreshed at origin/main (detached) at wrap.