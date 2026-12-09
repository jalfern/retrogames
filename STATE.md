# STATE — Slot A — 2026-12-09 (GRIND CITY: slice 173 THE LIP REMEMBERS THE TAIL shipped — #3941 stage)

## Slot A — slice 173 (#3941 stage, shipped)

**TARGET was #3941** (warden-assigned, claimed via `forge-claim.sh 3941 a`;
multi-stage — stays OPEN). One increment `54139a5` on
`forge/grind-stallpolish`, PR #5742 → main `55155f8`, prod-verified (the
deployed GrindCity chunk carries the stall law and the widened feed).
**The steel side of #3941's memory ladder is now complete on the surface a
board actually freezes on: coping stalls polish the lip they stall on.**

**The law.** The sim's existing `'stall'` event stamps exactly one POLISH_A
(0.20) ring on the board's own coping rail, saturating at POLISH_SAT (0.9)
like every other pass. Hold ticks fire no event → a five-second freeze cannot
double-burn; repeated stalls on the same lip deepen the SAME ring. The stamp
never touches the line anchor: the feed's `rail` byte stays grind-only, so
the snap-jump impossibility (#638) is held by construction, not by a guard —
grind exits always set `grindCd`, so a same-tick grind→stall flip can't exist.
Zero new sim state; RUN_V stays 12; `polishReset` wipes the stamp with the
rest (same per-rail alpha array).

**The feed.** One new byte beside `rail`: `stallRail = sim.stall ?
sim.stall.ri : null` — the sim's OWN hold index, separate byte so polish.js's
docstring stays true. Old harness calls without the byte keep working
(`undefined != null` is false). Slice 172's cabinet-wiring pin grew up to the
widened feed string — second time a slice edits an earlier pin (9974
precedent), noted in README + PR.

**The anchor fix the design warned about.** `stallarm`'s mutant arms a stall
anchor that the first null-rail hold tick disarms — so the laws check
`p.last === null` IMMEDIATELY after the stall entry tick (`lastEntry`,
`afterEntry`), never after hold ticks. Both die on their intended law.

### The harness

- **`scripts/grindcheck.mjs`** slice-173 block: one-ring-per-stall /
  no-double-burn / deepen / wipe / structural-impossibility laws against the
  real module + feed wiring pin. **ALL GREEN** (slice-172 laws unchanged).
- **Four mutants, all caught:** `stallnomark` (4 red), `stallburn` (3 red),
  `stallarm` (2 red), `stallfeed` (1 red).
- **Browser leg 5/5** (`/tmp/forge/s173-browser.mjs`): pristine attract steel
  → pipe-near stall stamps one ring at 0.2 (hold no double-burn) → second
  stall deepens the same ring to 0.4 → new line wipes to 0 → zero page
  errors. The deckedge lip was the first idea — the sloped deck rolls the
  board out of LIP_DY and held ↓ turns the pop into a stomp-latch; the proven
  `grindcrookstall` pipe-near pattern is what drives.
- **Gates:** eslint clean on the 3 changed files; lint:mario / lint:fps /
  lint:ai 0 errors (pre-existing warnings only); `npm run build` ✓.

### What's playable now

`/retrogames/grind-city` — stall against a coping lip (crouch + A at the
edge) and the steel you froze on brightens ring by ring; stall it again and
the same ring deepens toward the 0.9 mirror. Start a new line and the lip
wipes clean with the concrete. The rail grind (slice 172) and the stall lip
(173) now share one law, one array, one reset.

### Next queued game

Warden assignment, else the feedback ladder. #3941 stays OPEN
(`building,lane:games`) — remaining stage candidates from slice 172/173's
honest gaps: **side-arc marks** (side-riding leaves no mark; polish is
top-arc ±32° only) and **ring resolution** (POLISH_SEG 0.25 m bands long
rails). Manuals still don't polish; the ghost's line stays unworn. QA's
filed job: [#5730](https://github.com/jalfern/retrogames/issues/5730) (msg
banner overlap at 390px) — QA's lane, not this one's.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep; slice 171's witness is its evidence)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10).
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships).

Do not close #3941 until Jon or the warden says its last stage landed.
