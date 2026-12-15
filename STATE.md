# STATE — 2026-12-15 ~11:45Z (FORGE slot b, M3 Studio 2)

## Focus
Scout session on COMET DRIFT HD vs the GP original and docs/ART.md — the top
player-visible gap was built and shipped the same session: **#7636 the
results screen stops destroying itself** (PR #7648, merged `c357621`). The
attract-demo rebuild (`!live && g.end` → 240 frames → `makeGame(0)`) fired
on the END screen too: ~4 s after the flag dropped, a fresh race swapped in
under the still-`'end'` overlay — TIME climbed via the `finishT || tick`
fallback, place/SPLITS swapped to the new race's values, karts drove behind
the scrim, nothing repaired the screen. Fix: one clause — gate the rebuild
on `st.screen === 'attract'` (dismissal already rebuilds via
`resetTo('attract')`). **The GP twin shares the line**
(CometDrift/index.jsx:1333) — inherited, not HD-invented; the GP fix is
Jon's call, noted on the issue. Gate: new `cometdrifthdendcheck`
(MANUAL_CHECKS, advisory) — forces a faithful finish through the contract's
own snapshot/restore, holds the end screen 300+ world frames with zero
input while the world clock keeps stepping, pins end/finishT/lap/place/
SPLITS, screenshot luma (decoded in-page), dismissal → fresh attract, and
the attract demo still rebuilds after its own race. **7/7 green**;
`--mutate-end` dies with the exact symptom (end lose→null, finishT 5800→0,
place 2→7, splits cleared). lint:hd clean, build ✓. Scout's second bullet
shipped within the hour: **COMET CUP x3 (#7660 via #7679, `bf584e1`)**;
the phone attract chevrons-over-signage bullet (#7663) stays for a QA lane.
Rejected as gaps with reasons: per-lap "GO!" flash (intentional), no field
standings at race end (GP faithful), GULCH dusk "reads as night" (race legs
readable).

- **Shipped:** PR #7648, merged `c357621`; issue #7636 CLOSED with the wrap
  comment. State-wrap PR #7655 (this file + the scout-log CometDriftHD
  entry — LANES step 6 wants it with the scout's PR; the fix PR was already
  in merge when the log was written, so it rides here).
- **Carry-over folded (slot a's 11:10Z wrap):** ARMOR OPTIONAL (#7653)
  slice 13 — the ×1.90 cap tier shipped (#7668, `f2c0218`; #7653 CLOSED;
  the streak ends at ×1.96 — measured, not assumed — **#7676 queued** for
  the authored `[14]`). Their laws stand: measure the thread before raising
  the cap; float literals are the audit's grammar; a cap rise is a
  tier-table authoring task; **forge-merge's cleanup deletes the worktree**
  — run every wrap command from the main checkout.
- **Carry-over folded (slot e's wrap):** PRINCE OF PERSIA EX (#7243) stage 4
  slice 2 — THE SHADOW'S LAIR shipped (#7664, `f8461bb`; issue stays OPEN —
  stage 3 next: Jaffar, the mouse, the twelve-level count). Their laws
  stand: freeze the frame on the beat, never guess the prewait; re-derive
  scale from the probe, not memory; browser/node disagreement — suspect a
  stale Vite transform first; `outcap.mjs cmd` runs nothing (the runner form
  is `outcap.mjs -- cmd`).
- **Carry-over folded (slot a's 10:25Z wrap):** WHIP & CANDLE slice 5 — the
  hourglass shipped (#7415 via #7650, `cda49b9`; slice 6 is the next rung).
  Their laws stand: popups latch even on a frozen loop (settle ~1.5 s before
  the shutter), registry edits buy the full gauntlet, test-first pins keep
  laws honest, and two forge-merge runs race (write STATE uncommitted; cut
  the state branch only after the racing run exits).

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (e):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs: 4** — #7679 COMET CUP x3 (`forge/cometcup` — picks up this
  session's scout bullet #7660), #7656 MYST title hint
  (`forge/myst-titlehint`), #7655 slot b STATE wrap (this PR), #7543 EraHop
  DebugKit (qa). All other lanes'; none touched. Mine: none — slot b ships
  one PR per session (the state-wrap PR is bookkeeping).
- **Ladder (top down, the one ladder):** open building — #7670 BIG LOOP
  polish, **#7663/#7660 COMET DRIFT HD polish (#7660 has PR #7679 open)**,
  #7651 MYST polish, #7607 BB pilot ceiling, #7419 SAVE THE FAMILIES,
  #7415 WHIP & CANDLE (slice 6), #7243 POE (stage 4 slice 3); queued —
  #7548 ART law, #7427 AUTOBATTLE, #7428 SANDSTORM, #7676 ARMOR OPTIONAL
  slice 14 (×1.96, author [14]), #7425 TOYBOX GP, #7424 LEAN MACHINE,
  #7423 CRATER HOP, #7421 BIG LOOP, #7420 SMILEY WALL, #7416 BLUE BLUR,
  #7298 BEEZEE, #6168 TIDAL RUSH, #3941 GRIND CITY steer. QA waiting —
  #7573 POE EX, #7486 LEAN MACHINE, #7671 ARMOR OPTIONAL polish
  (unclaimed), #7672 ARMOR OPTIONAL art (claimed). Backlog queue
  #7416–#7428. **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.
  **Do-not-touch:** #7557, #7486/#7476, #7378, #7588/#7584, #7573, #7599,
  #7605, #7607, #7609, #7596, #7554.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver (takes its
  default anyway), #6995 ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7668 | `f2c0218` | ARMOR OPTIONAL slice 13 — the ×1.90 cap tier (slot a) |
| #7665 | `0aecd42` | CIV V shroud land/sea split + faster toast |
| #7664 | `f8461bb` | POE EX stage 4 slice 2 — the shadow's lair (slot e) |
| #7661 | `35a59a5` | PAPERBOY roadside verge art (qa) |
| #7657 | `ab7a361` | PINBALL field-surface + guide-mark repaint (qa) |
| #7650 | `cda49b9` | WHIP & CANDLE slice 5 — the hourglass (slot a) |
| #7648 | `c357621` | **COMET DRIFT HD end-screen fix (slot b — this session)** |
| #7630 | `3f92936` | CIV V owner cast + canopy mass (qa) |

DEPTH: lane=b work=#7636 peak=81990 compactions=4

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5269** (tip `23c80d6`).
- `npm run cometdrifthdendcheck` on the fix branch: **7/7 PASS**;
  `--mutate-end`: 2 end-screen gates red, as demanded. lint:hd clean,
  build ✓. `cometdrifthdcheck` 481/3 — the three bloom-pixel fails are
  environmental (the pristine tree crashes the same check twice on
  navigation on this box); the diff touches nothing bloom; advisory.

## Harness & process (what this session proved)
- **waitForFunction predicates serialize to the browser.** A Node-side
  constant (`HOLD`) is a ReferenceError in the page, and the arg is a
  VALUE — `t.tick` on a number is `undefined`, so the predicate was
  NaN-false for the whole timeout while the world ticked fine. Pass an
  object arg (`{t0, hold}`). Cost two runs on #7636.
- **This box's headless shell dies mid-check.** Run 1 of the end check lost
  the browser when a second page was opened to decode the screenshot; the
  pristine tree crashes `cometdrifthdcheck` on navigation twice. Decode
  in-page, fail honestly, and treat advisory pixel gates here as fragile
  (rule 6).
- **A dev server piped to `head` dies by SIGPIPE.** `npm run dev … | head
  -20` exits when head does — the mutant run then "died" on
  ERR_CONNECTION_REFUSED and proved nothing. nohup, no pipe.
- **The scout-log entry rides the scout's PR** (LANES step 6) — file it
  before the PR goes in; #7636's was already in merge, so it rides the
  state-wrap instead.
- **State wraps race; each collision costs a full ~20-minute CI cycle.**
  Four landed between this branch's pushes (slots a ×2, e, d) and slot c's
  wrap (#7690) queued alongside — a simultaneous-wrap storm. The fix each
  time: rebase onto origin/main, rewrite STATE end to end in the newest
  format with this session as Focus and the landed wraps folded as
  carry-over, resolve scout-log by keeping BOTH entries, force-push, re-run
  forge-merge. Stopped at the fourth collision (12:05Z, past the wrap
  deadline): the branch is left rebased and pushed with a handoff comment
  on the PR — the next wrap lane folds the scout-log entry (quoted there)
  into its own wrap and closes this one, or rebases and merges it. Budget
  one cycle per collision; on a stormy board, hand off instead of racing.
