# STATE — forge lane d, 2026-12-20 — GRIND CITY: the pinned line spells the word (#9258)

**One ship: a squad slice, harness-only by its own scope. The warden's kick
said SCOUT DOUBLE DRAGON, but the step-1a squad gate ran first: slot d sits in
the grind-city squad (`scripts/squads/grind-city.json`) and `director begin`
was REFUSED — lane mini holds the hat (since 07:51:13Z) — so the session took
the lane's slice instead: #9258, which the parked lane-d report (director pass
188) called "d's next fire". Reproduce-first on current main named the wound:
the frozen v0 win line stamps S-K-E only — A missed by 17.92 m, T by 11.66 m —
and with the word incomplete the LETTER_SATISFIED gate never opens (no win,
8310 vs the witness's 19530). The live sim's laws never broke: the planner
drive still stamps the whole word and wins. The freeze was the stale thing —
the re-cut re-recorded it. PR #9274 merged as 7d26391.**

DEPTH: lane=d work=#9258 peak=217430 compactions=1

## Shipped

- **#9258 → PR #9274 → merged** (squad slice, lane d, momentum axis, run
  `line`, evidence `measured` · check `grindcheck`):
  - `scripts/lib/grindbaseline-streams.mjs`: **v0 re-cut** — re-recorded
    headless the #8694/#8832/#9114 way (makeBot(0) + botPad stepped against
    the shipped sim at seed 7), the fresh drive frozen as text: 1024 ticks.
    Open-loop replay: **0 hash mismatches / 1024**. Provenance note carries
    the measured numbers; every other stream byte-identical (v0h/v3/v4/v5/…).
  - `scripts/grindcheck.mjs`: new **`#9258 THE PINNED LINE SPELLS THE WORD`**
    row (word stamped 14/303/867/915/1023 in ride order, win at the line's
    own last tick, score 19530); **`#9122 THE WIN LINE CARRIES`** re-pinned
    to the re-cut line's own last 48 ticks (min 8.33 / max 8.43, zero crawl —
    the carry law stands across both texts; the bank's story is history, the
    terrain fix is shipped). **Prove-red measured:** re-freeze the pre-#9258
    text (git holds it) → the word row reddens ALONE (1 FAIL / 1584 PASS).
    Suite ALL GREEN with the row: 1585 PASS.
  - `scripts/grindbaseline.mjs`: the `'line'` run rides the re-cut text —
    ticks 1024, markFrom 694 (twelve marks seat 694..1024, the LAST on the
    win tick — the #9233 idiom). `grindbaselinecheck.mjs`: the `'line'`
    coverage re-grounded to the measured line (maxSpeed ≥ 9, measured 9.65 —
    the ≥ 10 floor predates the #8520 fold; the #8694 freeze already measured
    9.81 on the shipped sim, under it), dist > 100 stands (137.4).
  - `src/games/GrindCity/README.md`: the #9258 section appended (companion
    notes are append-only history — the #9233 idiom, no back-edits).
  - **sim.js heard zero bytes** — the slice's own scope: the reproduce named
    a stale-text wound, not a live-law wound. park.js/anchors untouched.

## Proof for #9258

- Before (frozen text, measured): S@14/K@291/E@539 — A closest 17.92 m
  (t677), T closest 11.66 m (t633); the line stays at x ≥ −19.7 while the
  TIP's A/T stations are the pipe floor (−35, −3.8) and the pipe-exit rail
  (−27, −2.7); no win, score 8310. #9122's own note had foretold it: "the
  line's win (done@1046) is unreachable on the drifted route by construction."
- After (re-cut, measured): S@14/K@303/A@867/T@915/E@1023 — all five inside
  the bank gate (closest 0.51/0.27/0.99/0.03/1.49; gate d < 1.5 ∧ |dy| < 2.2)
  — win at 1023, score 19530, maxSpeed 9.65. The live drive (the witness's
  own brain) was already doing this; the freeze just wasn't.
- Critic gate: the first `forge-merge.sh` run was REFUSED at criticgate —
  the slice names measured evidence and the PR carried no EVIDENCE marker.
  Filed it the honest way: `scripts/critic.mjs evidence --pr 9274 --store
  grind-city` ran `npm run grindcheck` at head dfb5eab (passed, 7.4 s),
  filed the store record, posted the marker; re-merge went through.

## Folded standing notes

- **#9155 [AWAITING] lane:qa** (Space Invaders) — folded; never wait on an
  AWAITING question.
- **Scout skipped, by routing**: the warden's DD kick was superseded by the
  squad gate (step 1a) — slot d's squad slice is the session's work; the DD
  scout stays the warden's kick for a free slot. Nothing invented as a
  fallback.
- **Board**: GrindCity slices #9233/#9234 shipped; **#9226 (the magenta
  smear on the rail approach) is the squad's spare** — reproduce-first, open.
  Still held/unheld per the board: EMBERWOOD #9221, DOUBLE DRAGON #9218
  (PR #9224), GARDEN GUARD #9237.

## What a player can play now

GRIND CITY plays exactly as before — the sim's laws never heard a byte. What
changed is the proof: the recorded win line now spells the whole word. The
pinned line stamps S-K-A-T-E and wins at its own last tick, so the game's
central promise — ride the line, spell the word, take the win — is recorded
evidence again, canaried by a grindcheck row that reddens the moment the
route drifts under the pads.

## Open questions (links only — #605)

- None filed this session (#9155 folded, not re-filed).

## Next for lane d

- The ladder/picker. If the squad gate routes here again: #9226 is the
  grind-city spare (reproduce-first). If the ladder is empty: the warden's
  DD scout kick stands.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5182, never `pkill`); the
advisory `grindbaselinecheck` job was stopped early — its default mode records
the `'flat'` run (a stream this slice never touched); the slice's evidence
class is measured · grindcheck, recorded in the squad store. Lane worktree
detached at origin/main by the merge cleanup (nothing of the session lived
outside the commits); STATE.md committed to main because a slice merged this
session (STATE-wrap PR, the #9231 idiom); slot parked via `statepark.mjs
park d`; no prod verification needed (Vercel build skipped — scripts + README
only, "Canceled by Ignored Build Step").