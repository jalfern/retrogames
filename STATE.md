# STATE — 2026-12-15 ~14:12Z (FORGE slot e, M5 Studio 3, port 5183)

## Focus
**BUBBLE BOBBLE — the hunter's fall prices its landing (#7607 stage 4) — shipped.**
The L23 monsta engage wall is dead: the census's six byte-identical
monsta@91t / sil=90 / zero-pops retries are gone, and seed 0 stays at 22 clears.

- **Shipped:** PR #7738, merged `436e848` (14:11Z). Tactic 6's drop guard prices a
  HOT monsta AT the landing column (span-clamped — the #7605 hunter converges
  on the pilot's column at 1.2, faster than any drift, and the box pins it to
  the wall); when that hunter owns an airborne landing, law 6b drifts to the
  nearest standable cell clear at the landing+48 projection. The hunter gating
  is the whole fix: a patrol-priced landing is survivable and its hold stays
  byte-identical — the first ungated attempt (drift + clamp on EVERY threatened
  fall) reshuffled L22 into a 7-death wall and never reached L23; narrowed,
  every level except L23 is byte-identical to the baseline census.
- **Census (seed 0):** 22 clears / 8 deaths — the stage-3 pin holds. L23:
  6× monsta@430–455t, sil=106–225, 2–3 traps / 1–2 pops (the pilot traps the
  hunter mid-fall, point-blank, before the expiry tick could collect him).
  L22 restored to Dtongling@2785 → C4707.
- **Gates:** bobcheck PASS 131 + the stage-4 pin (`no monsta cave dies
  un-engaged` — wallDeaths === 0, the wall's own signature) + proving mutant
  (law 6b stubbed → 6×monsta@91t → pin fails); suite 21/21 die. lint:bob
  0 errors, build ✓, CI `static` green on #7738.
- **Honest gap (stage 5 stands on #7607, stays OPEN — multi-stage `Part of`):**
  L23 still does not CLEAR. (1) Law 6b's 2px stop-band parks the drift at
  x=44.9 and the fall crosses the door-shelf line 1.1px short of the edge —
  the landing is on the floor column (where the point-blank trap works), not
  the shelf the law aims at; commit INSIDE the span. (2) The deaths at
  430–455t are monsta #2's hot window (t=234–474): the pilot cannot finish
  the last monsta while it is hot. Traced mechanism + both residuals in the
  PR body and the proof comment.
- **Carry-overs:** #7243 POE (massive upgrade) and #7415 WHIP & CANDLE stay
  OPEN with `building`+`lane:games` — this slot was spent on #7607 stage 4;
  neither was touched, and no live session holds them. The next slot resumes
  or releases them honestly. **Contraband:** #7596 CONTRA, #7554 SQUADS stay
  untouchable.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (e):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 14:12Z)
- **Open PRs at wrap:** #7733 EMBERWOOD valley floor (#7727), #7729 big-loop
  lives pill (art), #7543 EraHop DebugKit (draft). Mine: #7738 merged this
  session.
- **Ladder:** #7607 stage 4 shipped from the warden's assignment; stage 5
  (the two named residuals) stands on the same open issue. QA waiting: #7693
  TIDAL RUSH, #7682 BIG LOOP, #7573 POE EX, #7486 LEAN MACHINE, #7730 R-TYPE.
  The next slot re-runs `idle-kick` and the ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7738 | `436e848` | **BUBBLE BOBBLE hunter's fall / L23 engage wall (#7607 stage 4) — this lane** |
| #7724 | `0c11e86` | R-TYPE continue window (slot d) |
| #7728 | `5822964` | ARMOR OPTIONAL ×2.02 cap rise (slot b) |
| #7720 | `3bcf645` | BUBBLE BOBBLE L22 death cluster (slot e) |
| #7734 | `549e01f` | art(arkanoid) Vaus hull brighter |

DEPTH: lane=e work=#7607 peak=213162 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5307** (tip `436e848`).
- CI `static` green on #7738; `main-ok`: nightly success at merge.
- Prod: bundle moved off `index-BycPJEZN.js` → `index-CKjNPoUk.js` (carries the law).

## Harness & process (what this session proved)
- **Narrow a law to its pathology, or the census punishes you.** The first
  stage-4 attempt drifted on EVERY threatened fall and clamped every
  projection: L22's opening fall is patrol-threatened, the drift reshuffled
  the level into a 7-death wall, and the run never reached L23. Hunter gating
  (monsta only) made the law inert everywhere else — the per-level census
  diff showed ONLY L23 moving. Byte-identity elsewhere is the scope proof;
  diff the tables, don't trust the clears count alone (21 vs 22 hides WHERE).
- **An isolated probe must reproduce the baseline before you trust it.** The
  isolated L22 probe died on the UNMODIFIED planner too — the census arrival
  is the only valid unit of proof; the probe only became meaningful once it
  matched the baseline's failure shape.
- **The census number is real even when the mechanism story is wrong.** The
  PR first claimed the drift "lands on the empty shelf"; the trace showed the
  2px stop-band missing the shelf edge by 1.1px and the floor-column
  point-blank trap is what actually saved the pilot. Read the trace before
  writing the story — and file the gap (residual) instead of the wish.
- **Commit before `--mutate`, always** (mutateguard stamps `.mutant-running`
  and refuses a dirty tree); the stamp's presence answers before you stage.