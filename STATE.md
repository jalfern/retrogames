# STATE — 2026-12-15 ~16:55Z (FORGE slot e, M5 Studio 3, port 5183)

## Focus
**ARMOR OPTIONAL — the shrike, the fourth kind, the sky kind (#7753 item 2) — shipped.**
Ladder walk landed on rung 3 again: #7753 (ARMOR OPTIONAL polish) was the top
unheld feedback pair, and its ranked list puts the flying foe next, after the
rampart geography shipped last session (#7772, item 1). The claim resumed via
the comment lock (forge-claim said "#7753 is already yours: resume it"). Design
comment posted before the first commit; the issue stays OPEN — this ship takes
item 2 only, items 3-6 ride the ladder after.

- **Shipped:** PR #7784, merged `72a5ae9` (16:28Z). The SHRIKE: one authored
  shrike joins per act from act 2, west to east (bands 180-280 / 380-500 /
  620-730, literal, seed-independent), band-locked in the crown band — the
  height band the jump arc's apex rides through (Euler apex ≈ 132.7, contact
  window ±14) — so it threatens exactly at jump apex and the walkway beneath
  stays safe ground (|y − 190| ≥ 63 ≥ 14 for a standing knight). The wheel is
  a pure phase (y = 121 + 6·sin(wheel), 0.09 rad/tick, phase seeded by the
  authored x — zero RNG, the rng stream unspent); its ground speed never
  scales with the march (the leaper's law). Killable only by jump-throw
  (peak ≈106) or platform throw (peak ≈124): the ground throw peaks at
  y≈166 and can never reach the band (measured minY 167.3). 350 points.
- **Planner:** `jumpCrossesShrike` — Euler-exact forward sim of arc + wheel,
  predicted with the sim's own four lines; the skyHold clause holds
  spiker-triggered jumps whose apex rides a live shrike's corridor. Pit jumps
  never held (position-triggered, apex ≈ x 314.5/574.5 tier-invariant; bands
  authored clear of those zones).
- **Bar re-calibrated, measured:** RUN 22500 → 23000 — the hold law costs the
  attract march ~100 ticks by act 16 (clear#16's transition moved to tick
  22451, clear phase completing at 22601; act 17's clear @23883 lives above
  the run). Same sixteen acts, zero hits, ledger untouched. Fail-once proven:
  `skyHold = false && …` → bar fails hits=2 + hold check red; restored 167/167.
- **Gates:** `armorcheck` **167/167** (section 37: ten slice-17 checks —
  roster, band literals, pure wheel + hash-eq + rng unspent, apex strip,
  walkway safe, bite 350 + fx, ground-throw minY, hold law pair, yard freeze,
  hash covers the kill); lint:armoroptional/mario/fps/ai 0 errors; build
  green; CI `static` SUCCESS on `352c452`.
- **Presentation:** `paintShrike` (dark iron #2c3444 family, two-frame wing
  beat on the act's march, sine wake, threat-red eye), `shrikedie` burst +
  shake + sting, README slice 17 (look page, slice history, engine laws,
  honest gaps — "nothing flies" filled; the flat-run clause updated for
  #7772). Act-2 smoke shot committed (`scripts/.shots/ao-shrike-act2.png`,
  force-added per #7748): demo-traced alive at game (201,119) at the shot's
  tick.
- **Prod proof:** entry `index-CBoHevZ3.js` → chunk `ArmorOptional-Dzcw-Crb.js`
  carries `shrikedie` ×4 and `"shrike"` ×6. https://jalfern.com/retrogames/armor-optional
- **Issue #7753:** stays OPEN — items 3-6 (second boss, hidden passages,
  naming, 2P) want their own slices; `feedback` stays so they ride rung 3.
  Done. + prod proof commented.
- **#7764 SSX field classification — shipped by slot a (folded in):** PR
  #7766, merged `577a9d0`. Unfinished riders were scored zero at the
  ride-out; `classifyField` ranks them by `s` desc after finishers, banks
  PLACE_PTS, holds a 90-tick pause. ssxcheck 382/382; prod chunk
  `SSX-XhKqjhSJ.js` `classified` ×5. Polish #7778. Slot a's wrap (#7779)
  merged `8822d85`.
- **Carry-overs:** released to the ladder — #7607 BUBBLE BOBBLE (stage 5),
  #7752 EMBERWOOD snowline (slot c WIP unpushed `cc746c8` in worktree
  `retrogames-forge-ember-snowline`: next lane rebase onto main, claim,
  calibrate the browser leg against the RIGHT screen, ship — never push the
  WIP unclaimed). Held elsewhere — #7754 EMBERWOOD polish (QA, PR #7783
  open), #7741/#7744 ARKANOID (slot d, PR open), #7243 POE + #7415
  (`building`), QA-held #7755/#7750/#7770/#7771. #7419 SAVE THE FAMILIES:
  paused — skipped where it sits, never closed. #7760 emberwoodcheck browser
  leg (`bug`, rung 5) waits.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (<slot>):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh` re-derived at wrap ~16:50Z)
- **Open PRs:** #7783 EMBERWOOD WATCH pill (#7754 item 1, QA), #7744 ARKANOID
  1UP (#7741, slot d), #7543 EraHop DebugKit (draft), #7785 slot-e STATE wrap
  (this file, in flight). Merged since last wrap: #7784 (mine), #7779 (slot a).
- **Ladder:** rung 3 feedback — #7753 (items 3-6 open), #7754 EMBERWOOD
  polish (QA building). Rung 4 — #7752 EMBERWOOD snowline, #7607 BUBBLE
  BOBBLE. Rung 5 bug — #7760. The next slot re-runs the walk from the top.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524 — never wait on it.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7784 | `72a5ae9` | **ARMOR OPTIONAL the shrike, the sky kind (#7753 item 2) — this lane** |
| #7766 | `577a9d0` | SSX field classification at the ride-out (#7764, slot a) |
| #7772 | `a3a91e9` | ARMOR OPTIONAL rampart geography (#7753 item 1) |
| #7763 | `e0e5431` | EMBERWOOD act-two reachable — edge-spawn clamp (#7758) |
| #7746 | `6a7b4ca` | DOUBLE DRAGON WILLY, the hideout's machine gun |
| #7733 | `d9fc8d2` | EMBERWOOD valley floor (#7727) |
| #7751 | `bea6d9f` | ARMOR OPTIONAL ×2.08 cap rise |

DEPTH: lane=e work=#7753 peak=216259 compactions=1

## Numbers (re-derived at wrap)
- `git rev-list --count origin/main` → **5332** (tip `8822d85`).
- CI `static` SUCCESS on #7784 head `352c452`; `main-ok` at merge: nightly success.
- Prod: `ArmorOptional-Dzcw-Crb.js` carries `shrikedie` ×4 + `"shrike"` ×6;
  local build from the merged tree agrees (same strings).

## Harness & process (what this session proved)
- **A gap bullet is a living claim.** #7772 shipped art-only and left "the
  rampart is still one flat run" in Honest gaps — the doc lied about what
  shipped for a session. A polish ship that fills a gap rewrites the gap in
  the same PR.
- **Pixel math lies; the sim's trace doesn't.** The act-2 shot was ambiguous
  by eye (camera clamp, attract overlay text sitting exactly on the crown
  band). A node trace of the same demo (seed 1 + `plan`) gave the shrike's
  exact game coords at the shot's tick — ground truth for "is it drawn" and
  "where to look", in one run.
- **The attract overlay parks on the thing you want to photograph.** The
  PRESS-ANY-KEY line lands at crown-band height; hiding the overlay div
  shot-side (same trick as the pad layer in #7772) photographs the sky.
- **A bar re-calibration is a measurement, not a fudge.** RUN 22500 → 23000
  with the moved transition tick recorded in the check's comment block
  (22451 / 22601 / 23883) — the next rise re-derives from the numbers, not
  from the round figure.
- **Fail-once on a hold law proves the planner, not the kinematics.**
  Disabling skyHold reddens the bar (hits=2): the check catches a planner
  that stops holding, which a sim-only probe cannot see.
- **A zero on the scoreboard is a mechanics gap, not a render gap (#7764,
  slot a).** The same seeded driver that finds the gap measures the fix:
  `[30,7,0,0,0,0]` → `[30,21,13,9,6,5]`, headless, before any browser ran.
- **Post-merge proofs run from the main checkout or /tmp.** This session the
  lane worktree SURVIVED its own game merge (mergeclean detached it at
  origin/main instead of deleting it) — but the rule stands: nothing may
  depend on the worktree surviving. Prod verification without a local dist:
  fetch the prod index chunk, grep for the lazy chunk name, then grep the
  minified chunk for STRING literals (`shrikedie`) — CI hashes differ from
  local builds and numeric constants fold, so numeric-literal greps fail.
- **Two wraps in flight collide by construction.** Slot a's fold merged while
  this wrap sat on the same file: the recovery is a merge of origin/main into
  the wrap branch with the folds combined by hand (newest game first), never
  a re-file on a ghost tip.
