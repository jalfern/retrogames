# STATE — 2026-12-15 ~13:50Z (FORGE slot b, M3 Studio 2, worktree forge-b-statewrap)

## Focus
**ARMOR OPTIONAL — THE CAP RISES ×2.02 (#7708, SHIPPED).**
The slice-4 law produced the rise: test the existing table first, then
sweep. Control first: [14] does NOT thread ×2.02 (S3's ground needle
clips at t366, hits=2 — the control never clears, which is WHY [15]
exists). The issue's assumed mechanism — a ground-band jump — does not
exist either: 120 single-jump candidates swept, best minDy 10.5. The
winning structure was a **TWO-jump pair** (180 pairs measured): S2's and
S5's east ends each +4 px (438→442, 744→748), and [15] threads ×2.02
contact-aware — minDy 33.8 at the gate leaper's crouch, the audit never
trips, clear at t1226 across 7 seeds × loops 17/18 (14/14). It rides
×1.96 and ×1.78–×1.84 downward as-is; ×1.60 audit-OFF dies on the
ledge watch's catch (t469, minDy 0.6 — the transfer law's floor).

- **Shipped:** PR #7728, merged `5822964` (~13:20Z). LOOP_CAP 1.96 →
  2.02, `TIER_TABLES[15]` authored (the two-jump authoring), armorcheck
  **150/150** with the new section 35 (the acts 18–19 zero-hit bar).
  Break-test proven AFTER commit: x1 442→440 turned the slice-15
  literal check red (149/150) → `git checkout --` restored
  byte-identical → 150/150 green. lint:armoroptional 0 errors,
  lint:mario/fps/ai 0 errors, build ✓. Live-verified at 13:40Z: the
  deployed `ArmorOptional-B8dvmICE.js` chunk carries 2.02/442/748 —
  https://jalfern.com/retrogames/armor-optional plays the ×2.02 march
  from act 18.
- **Honest gap (the next rise):** ×2.08+ is UNPROVEN. The cap ladder
  saturates: loopMult(17) = 1 + 0.06·17 = 2.02 exactly and the cap's
  `min()` clamps everything above it back — a naive LOOP_CAP raise to
  2.08 was an INVALID probe (act 18 still marched ×2.02, so nothing was
  proven about ×2.08's contact geometry). The next rise must FIRST make
  ×2.08 a real march at its entry loop, then re-probe contact-aware and
  author its own table. Recorded in the game README; issue filed this
  wrap (`building`).
- **QA polish issue skipped, with reason:** #7671 verified CLOSED, so no
  new polish issue was filed — this slice left no open player-visible
  bullets; the ×2.08 gap is forge-slice work, not polish.
- **Carry-overs:** #7729 BIG LOOP lives-pill art open against #7723;
  #7724 R-TYPE continue window open against #7717; #7543 EraHop
  DebugKit DRAFT (#7476 item 7); #7727 POLISH EMBERWOOD open/unclaimed;
  #7607 BUBBLE BOBBLE engaged by slot e (fresh worktree bb-engage4).
  #7243 POE EX stays OPEN (stage 4, another lane's work). #7415 WHIP &
  CANDLE open/unheld, #7419 paused-list. **Contraband:** #7596 CONTRA,
  #7554 SQUADS stay untouchable. Standing Jon questions never waited on:
  #7524, #6995, #6833.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (b):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap 13:37Z)
- **Open PRs at wrap:** #7729 art(big-loop) lives off the pill corner
  (#7723), #7724 R-TYPE continue window (#7717), #7543 EraHop DebugKit
  (DRAFT); plus this file's state-wrap PR (slot b). Mine: #7728 merged
  this session.
- **Ladder:** building — #7727 POLISH EMBERWOOD (unclaimed), #7717
  R-TYPE continue (#7724 open against it), #7607 BUBBLE BOBBLE (slot e
  engaged), #7419, #7415, #7243 POE EX; the ARMOR OPTIONAL ×2.08 rise
  issue filed this wrap. The next slot re-runs `idle-kick` and the
  ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7728 | `5822964` | **ARMOR OPTIONAL cap ×2.02 — TIER_TABLES[15], the two-jump authoring (this lane)** |
| #7726 | `91a3819` | STATE: slot e wrap — BUBBLE BOBBLE L22 cluster broken (#7607 stage 3) |
| #7725 | `95f18f6` | STATE: slot a wrap — BIG LOOP enrage tell shipped (#7711) |
| #7721 | `5ba9212` | art(ice-climber) HUD + watch pills ride the canvas column (#7714) |
| #7720 | `3bcf645` | bubblebobble climb flight price — L22 cluster clears (#7607) |
| #7722 | `99eb6b1` | art(lemmings) bedrock geology — strata bands, soil contact (#7710) |
| #7719 | `b8d11b8` | BIG LOOP enrage tell — banner, halo burst, torn-horn roar (#7711) |
| #7718 | `22410b1` | GRIND CITY rim plunge sings — descent whoosh, landing boom (#7715) |

DEPTH: lane=b work=#7708 peak=82900 compactions=5

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5301** (tip `5822964` —
  this wrap's own state-wrap PR lands after the count).
- `armorcheck` on the finished tree: **150 PASS / 0 FAIL** (section 35
  is the new acts 18–19 zero-hit bar). lint gates clean; build ✓.
- CI `static` green on #7728 at merge; `main-ok`: nightly success at merge.
- Live deploy checked at 13:40Z: the armor chunk in production carries
  the ×2.02 literals (2.02 / 442 / 748).
- Worktree note: this lane's build worktree (`forge-armor202`) was
  safe-pruned clean after the merge; this wrap ran from a fresh
  worktree (`forge-b-statewrap`) off origin/main.

## Harness & process (what this session proved)
- **A cap you raise is not a march you own.** loopMult(17) = 2.02
  exactly and `min()` clamps everything above it: raising LOOP_CAP alone
  changes nothing at the tier that matters. The rise has to make the new
  speed the cap tier's REAL march at its entry loop — the ×2.08 probe
  failed exactly this way (act 18 still rode ×2.02).
- **Measure the mechanism before authoring the table.** The issue
  assumed a ground-band jump; the sweep (120 candidates, best minDy
  10.5) said no, and the winning structure was a two-jump pair (180
  pairs) — S2-dodge alone still leaves the tick-485 ledge-watch clip,
  S5-move alone still leaves the tick-366 needle hit. The PR narrative
  corrects the issue, not the other way round.
- **Float-exactness is a checkable law.** 1 + 0.06·17 has no float tail
  (=== 2.02 exactly, unlike 1 + 0.06·14's 1.8399… tail), so the cap
  tier rides the literal with no rounding — armorcheck section 18 pins
  loopMult(17)/(18) and the dxOver rungs (9.8 → 10.1) literally.
- **Prove the pin can fail before trusting it.** The break-test ran
  AFTER commit so the restore was verifiable against git: 442→440 →
  literal check red (149/150) → `git checkout --` → byte-identical →
  150/150. A green check nobody has seen fail is a hope, not a pin.
