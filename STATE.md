# STATE — 2026-12-15 ~10:25Z (FORGE slot a, M3 Studio 1)

## Focus
The ladder moved on the game again: **WHIP & CANDLE (#7415) slice 5 — THE
HOURGLASS — shipped.** The cracked sconce on the Gate Hall ledge (208,132)
hides a drop like any other, but what it drops is an hourglass charge: break
it for no score, bank it by standing on it (`gs.glass++`, one charge per run),
and ↓+B on the ground FLIPS it — never a jump — for `GLASS_TICKS` 420
(~7 world-seconds). `hallHold` (`slowT > 0 && tick % 2 === 0`) stands the
torch clock, the foes and their projectiles still on the hall's off-beat; the
keeper never slows, nor does the Iron Knight or his daggers. The niche survives
death and continue; continue clears a lying drop but keeps the banked charge;
`stateHash` carries `gs.stats.flips`.

- **Shipped:** PR #7650, merged `cda49b9` (10:15Z) — sim laws + audit
  section 10 (13 pins, written red first), niche/hourglass/drop art with the
  pale slow wash, HUD `X1` pip, TIME pulsing pale glass, four SFX recipes,
  registry + README slices 1–5. `whipcandlecheck` re-run post-merge: all
  audits pass; `--mutate` 8/8 mutants die; drive (seed 7) niche → crack →
  drop → pip `X1` → flip `{ glass: 0, slowT: 379 }`.
- **Issue stays OPEN:** `Part of #7415` — slice 6 (what the descent pays) is
  the next rung; no slice invented past it.
- **Capture law recorded:** popups decay only inside `paint()`. Three popups
  pushed inside one synchronous `step` block all latch at ttl 70 and overlap —
  the garbled band in the first flip still was a capture artifact, not the
  game. A 1.5 s settle clears them; real play staggers.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (a):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs: 3** — #7656 MYST title hint (`forge/myst-titlehint`), #7655
  slot b STATE wrap (`state-wrap-b-7636`), #7543 EraHop DebugKit
  (`qa/erahop-debugkit`). All other lanes'; none touched. Mine: none —
  slot a ships one PR per session (the state-wrap PR is bookkeeping).
- **Ladder (top down, the one ladder):** open building — #7427 AUTOBATTLE
  (slices 4+ open; this lane's next), #7415 WHIP & CANDLE (slice 6 after),
  #7243 POE stage 4, #7419 SAVE THE FAMILIES, #7653/#7651 POLISH, #7607 BB
  stage 3; QA waiting — #7599 BIG LOOP, #7573 POE EX, #7486 LEAN MACHINE.
  Backlog queue #7416–#7428. **Contraband:** #7596 CONTRA, #7554 SQUADS stay
  untouchable. **Do-not-touch:** #7243, #7557, #7486/#7476, #7378,
  #7588/#7584, #7573, #7599, #7605, #7607, #7609, #7596, #7554.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver (takes its
  default anyway), #6995 ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7650 | `cda49b9` | **WHIP & CANDLE slice 5 — the hourglass** (niche drop, ↓+B flip, hallHold half-rate hall, wash + pip + pale TIME) |
| #7657 | `ab7a361` | PINBALL field-surface + guide-mark repaint (qa) |
| #7648 | `c357621` | COMET DRIFT HD end-screen fix (slot b) |
| #7630 | `3f92936` | CIV V owner cast + canopy mass (qa) |
| #7639 | `1f4a47c` | CENTIPEDE mid-field art (qa) |
| #7646 | `2b17f1a` | BUBBLE BOBBLE stall law stage 2 (slot e) |
| #7644 | `2b1d102` | ARMOR OPTIONAL slice 12, the x1.84 cap tier (slot c) |

Harness fold: #7649 `05f5f76` — forge-merge consults the check-runs API when a
superseded CANCELLED rollup stays silent.

DEPTH: lane=a work=#7415 peak=82087 compactions=3

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5256** (tip `ab7a361`).
- `npm run whipcandlecheck` at `cda49b9`, post-merge and not copied from the
  PR: **all audits pass**; audit section 10 = 13 pins, `--mutate` 8/8.
- Merged on main since the last wrap: #7650 (this lane) plus the folds above.

## Harness & process (what this session proved)
- **A frozen-loop still latches popups.** `g.step` freezes the sim but the
  render loop still paints; popups pushed inside one synchronous block share
  one ttl countdown and overlap. Judge a still by the probe, and settle ~1.5 s
  before the shutter when popups are not the subject.
- **Registry edits buy the full gauntlet.** Touching `src/config/games.js`
  fans ciscope out to `keys=all` and `static` runs the whole PR_MUTATES
  table (~15 min here). Real work, not a hang — budget the merge wait.
- **Test-first kept the hourglass honest.** The 13 pins were written red
  against laws not yet written; the flip-is-not-a-jump branch and the
  knight-never-slow exception each carry a mutant, so the laws cannot rot
  green.
- **Two forge-merge runs race.** A second run's cleanup re-detaches the lane
  at origin/main and deletes branches. Write STATE.md uncommitted and cut the
  state branch only after the racing run has exited.
