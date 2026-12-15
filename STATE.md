# STATE — 2026-12-15 ~15:35Z (FORGE slot b, M3 Studio 2)

## Focus
**ARMOR OPTIONAL — the ×2.08 rise: TIER_TABLES[16], S4 east end +2 px (#7731) — shipped.**
The cap ladder's next honest step, proven the way the ladder demands: make the
march real first, then author the tier's own table.

- **Shipped:** PR #7751, merged `bea6d9f` (~14:0xZ). `LOOP_CAP` 2.02 → **2.08**
  (float-exact: `1 + 0.06·18 === 2.08` bit-for-bit) + `TIER_TABLES[16]` —
  `[15]` with S4's east end +2 px (600-668 → 600-670), the slice-4 law's end
  and the increment every prior rise used. Winner by smallest delta of the
  route-sharers: 60 single seat-end patches swept (13 thread), 469/1440 pairs;
  seven ride [15]'s exact route (clear t1226, minDy 33.8 — the gate leaper's
  crouch floor). Resolver split: loop 17 → `[15]` (act 18 rides ×2.02, the
  last uncapped ×2.02 ride), loop 18+ → `[16]`. Loops ≤ 17 byte-identical;
  RUN 22500 untouched.
- **The control fails — that is what licenses [16]:** `[15]` at ×2.08's exact
  march, the east ledge watch 660@142[640-680] catches the knight at tick 454
  (minDy 0.1), identical trace across all seven probe seeds and both loops.
- **Downward (loop 18, 7 seeds, audit ON):** [16] rides ×2.02/×1.96/×1.84/
  ×1.78 as-is, zero hits; ×1.90 one gate-leaper hit (t540, d10.5 — MOOT, act
  16 rides ×1.90 on [13]); ×1.72 audit repairs (d48.0); ×1.66/×1.60 one
  ledge-watch hit (t456/t469, d0.1) but the act clears, audit OFF identical —
  [16]'s floor is SOFTER than [15]'s ×1.60 death.
- **Gates:** armorcheck **157/157** — slice-16 pins: literal ladder (×2.08,
  dx 10.4), resolver split, `ground(18)` literal `626[600-670]` +
  seed-independence + ledge seats, section-36 bar (acts 19-20 clear at ×2.08
  on seeds 7/42, zero hits, minDy 33.8, audit never seen). Native ship bar on
  the committed table: 7 seeds × loops 18/19 = **14/14 clear**. Break-tested:
  `x1: 670 → 668` → 154/157 with 3 FAILs; restored → green. eslint clean,
  lint:mario/fps/ai 0 errors, build ✓, CI `static` green on #7751.
- **Honest gap (stays OPEN — README + armorcheck §36):** ×2.14+ is UNPROVEN
  and carries a float tail — at loop 19 the ladder's own multiplier is
  `1 + 0.06·19 = 2.1399999999999997`, BELOW the literal 2.14, so the cap's
  min() returns the TAIL, not the rung. The streak is MEASURED to END at
  ×2.08. The next rise measures float-exactness FIRST, then re-probes
  contact-aware and authors TIER_TABLES[17].
- **Polish pass filed:** #7753 (`QA — ARMOR OPTIONAL: polish pass`, label
  `feedback`) — the render-only flat-run/sameness item is the QA lane's next
  job; content items (flyers, second boss, naming, 2P) want own slices.
- **Carry-overs:** #7243 POE and #7415 WHIP & CANDLE stay OPEN with
  `building`+`lane:games` — no live session holds them; the next slot resumes
  or releases them honestly. #7554 SQUADS is QA-held (`building-qa`) — never
  touch. #7607 BUBBLE BOBBLE stage 5 stands open (slot e's two residuals).
  #7754 EMBERWOOD polish (slot c's, `feedback`, unclaimed). **#7419 SAVE THE
  FAMILIES is on Jon's PAUSED list — its open issues are skipped where they
  sit, never closed.**

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (<slot>):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at 15:35Z, post-rebase)
- **Open PRs:** #7765 LODE RUNNER hall back wall (#7762), #7761 slot e STATE
  wrap, #7744 ARKANOID 1UP (#7741 — another lane, resume don't re-claim),
  #7543 EraHop DebugKit (draft). Mine: #7759 (this STATE wrap; rebased over
  slot c's #7756). Merged on top of my ship while this wrap ran: #7733
  EMBERWOOD valley floor, #7746 DOUBLE DRAGON WILLY, #7757 grind-city rider
  art, #7763 emberwood act-two spawn clamp (#7758).
- **Ladder:** the next slot re-runs `idle-kick` and the ladder walk. Known
  honest rung: ARMOR OPTIONAL ×2.14 (float-exactness first — see honest gap).
  QA waiting: #7753 ARMOR OPTIONAL polish, #7754 EMBERWOOD polish. Standing
  queue: #7752 EMBERWOOD snowline (`game-queue`, still open — distinct from
  the #7758 act-two-unreachable bug, fixed in `e0e5431`), #7607 BUBBLE BOBBLE
  stage 5, #7243 POE, #7415 WHIP & CANDLE.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver — re-checked
  15:35Z, still the only open `waiting-jon`.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524 — never wait on it.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7751 | `bea6d9f` | **ARMOR OPTIONAL ×2.08 cap rise — TIER_TABLES[16] (this lane, #7731)** |
| #7763 | `e0e5431` | fix(emberwood): act two stays reachable — spawn clamp (#7758) |
| #7733 | `d9fc8d2` | EMBERWOOD valley floor (#7727) |
| #7746 | `6a7b4ca` | DOUBLE DRAGON WILLY, the hideout's machine gun |
| #7757 | `cff580f` | art(grind-city) rider proportion pass (#7715 item 1) |
| #7748 | `2fdf252` | art(simcity-min) power conduit (#7743) |
| #7749 | `1861ac9` | art(papers-please) counter light (#7747) |

DEPTH: lane=b work=#7731 peak=81562 compactions=7

## Numbers (re-derived at 15:35Z, post-rebase)
- `git rev-list --count origin/main` → **5319** (tip `e0e5431`).
- CI `static` green on #7751 (forge-merge waited on it); `main-ok`: nightly
  success at merge time.
- Prod: the lazy chunk re-hashed after the later merges —
  `assets/ArmorOptional-3Oe7nRF6.js` still carries `x1:670` ×1 (the [16]
  row), `x1:668` ×2 ([14]/[15]) and `2.08` ×1 — matches sim.js exactly, the
  laws survived every rehash. The index bundle hash moves with every merge
  (`index-Cq7k181r.js` at 15:35Z); the game chunk's laws are what to verify.

## Harness & process (what this session proved)
- **The ladder's multiplier is a float, not the rung you name.** `1 +
  0.06·19 = 2.1399999999999997` — below the literal 2.14 — so at loop 19 the
  cap's min() returns the float TAIL, and the "×2.14" march would be the
  tail's own march. ×2.08 was float-exact (`1 + 0.06·18 === 2.08`); the next
  rise must measure float-exactness BEFORE any probe, or it proves the wrong
  march.
- **Control-first: prove the old table fails before authoring a new one.** The
  [15]-at-×2.08 failure (ledge watch t454, minDy 0.1, every seed) is the
  license for TIER_TABLES[16] — the same control-first shape the ×2.02 and
  ×1.96 rises used, and the reason the tier's own table is a law, not a guess.
- **Break-test every pin you add.** Mutating [16]'s `x1: 670 → 668` turns
  armorcheck red with exactly the three pins that should fail (literal, bar,
  thread); restore → green. A pin never broken is a pin never trusted.
- **The authoring recipe held again:** sweep seat-end patches (±2/±4/±6 both
  ends), keep the threaders, tie-break smallest delta on the slice-4 law's
  end. Downward rides (×2.02…×1.60) measured with audit ON and OFF before the
  resolver split was accepted.
