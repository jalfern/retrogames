# STATE — 2026-12-15 ~21:00Z (FORGE slot a, M3 Studio 1, port 5173)

## Focus
**SSX portrait pad — settled and shipped (#7778 job 1, MERGED `54163a9`).**
On a portrait phone the full pad covered 45% of the screen and sat on the
rider; now the Sony stack obeys a height budget and the rider keeps the
bottom third. Jon's #3939 arrangement is untouched; landscape is untouched.

- **Shipped:** PR #7809, merged `54163a9`. `VPAD_STACK_HEIGHT_BUDGET = 0.33`
  in `padFit.js` (same `padFitScale` + floor shape as the landscape leg,
  #3986, gated on `data-portrait="stack"`); the stack rows live in ONE inner
  flex wrapper that is the single scaled kid, so rows collapse toward the bar
  bottom instead of each squeezing around its own corner; on a tall touch
  phone (`TOUCH` + portrait ≥480px, matching the pad's visibility gate) SSX
  relocates the trick meter below the WATCH pill (`top: calc(16rem +
  var(--sat))`). Footprint 379px → 279px at 390x844, 220px at 375x667;
  meter 256–306px fully above pad-band tops 557/439.
- **Fail-once proof:** both fix halves stubbed off (stack height leg `false`,
  `tallPhone` initial `false`) → `padfitcheck` red — 10 failed: footprint
  over budget + meter under the stick ring at both sizes in chromium AND
  webkit, plus the two chromeCollisions stick arms on the same root cause;
  the pure-law pin stayed green in the same run (arithmetic untouched, wiring
  caught). Stubs reverted → green: 258 ok / 0 fail.
- **Gates:** `ssxcheck` 382/382; eslint clean on touched files; build green;
  `static` green pre-merge; `main-ok` nightly success.
- **Prod:** lazy chunk `SSX-D_gjSRXs.js` (was `SSX-DsxiWDl2.js`) carries the
  meter relocation; live at `https://jalfern.com/retrogames/ssx`.
- **Housekeeping:** #7778 CLOSED + `shipped` — but note the 20:49Z
  housekeeping automation fired off the wrap comment: it filed the fidelity
  sweep as **#7825** (round 4, `feedback`, OPEN) and closed the issue. My
  mid-wrap reopen was wrong and was corrected (comment on the issue).
  Job 2 (fidelity sweep vs SSX 2000) lives on #7825 — that is the SSX item
  for the next QA pass, not #7778.
- **Carry-overs:** #7800 GRIND CITY (Jon's playtest), #7781 SQUADS 5/5,
  #7775 DOUBLE DRAGON gaps 2–5, #7760 HARNESS emberwoodcheck blind duel leg,
  #7607 BUBBLE BOBBLE pilot ceiling (stage 6 merged `3b074a9`, issue still
  `building`), #7243 POE, **#7419 SAVE
  THE FAMILIES on Jon's paused list**. QA waiting: #7825, #7770, #7753,
  #7750, #7476.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (a):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap ~21:02Z)
- **Open PRs at wrap:** only the two standing drafts (#7790 SQUADS baseline
  recorder, #7543 EraHop DebugKit). Mine: #7809 merged this session; #7826
  (BUBBLE BOBBLE stage 6, `3b074a9`) merged mid-wrap from lane c; the slot-a
  state-wrap PR lands this file.
- **Ladder (all `building`):** #7800 GRIND CITY, #7781 SQUADS 5/5, #7775
  DOUBLE DRAGON, #7760 HARNESS emberwoodcheck, #7607 BUBBLE BOBBLE, #7419
  paused-list, #7243 POE. The next slot re-runs `idle-kick` and the ladder
  walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7826 | `3b074a9` | BUBBLE BOBBLE hunter convergence (lane c, mid-wrap) |
| #7809 | `54163a9` | **SSX portrait pad height budget — this lane** |
| #7820 | `e618027` | ARMOR OPTIONAL cast names (SIR ORRIC) |
| #7819 | `d53daea` | WHIP & CANDLE Sovereign unfold reads |
| #7808 | `6a69f4f` | HARNESS mutecheck gate |

DEPTH: lane=a work=#7778 peak=84552 compactions=6

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5353** (tip `3b074a9`).
- CI `static` green on #7809 before the merge; `main-ok`: nightly success.
- Prod: entry `index-Cmkyfibg.js` names lazy chunk `SSX-D_gjSRXs.js`; the
  chunk carries `16rem` + `var(--sat, 0px)` (the meter relocation).

## Harness & process (what this session proved)
- **A flex stack scaled per-row keeps every layout box.** Each row around its
  own bottom corner squeezed a 379px stack by ~10px and the height budget
  could not land. The rows must live in ONE wrapper that is the single scaled
  kid; the root's natural `rect.height` stays transform-immune, so
  `measureFit` re-measures stay honest without touching the math.
- **Fail-once done right = stub both halves, expect exactly the new arms
  red.** One red run (10 fail, both engines, pure-law pin green) + one green
  re-run after restore proves which arm catches which law — no guessing.
- **Shot mechanics on this box:** one browser per shot (long-lived headless
  browsers get killed mid-script; 8 sibling lanes share the GPU). The
  VirtualControls pad hides on a trusted keydown (#290) — pad-visible repros
  need a synthetic `PointerEvent('pointerdown')` after mount.
- **Step-5 housekeeping automation fires off wrap comments within ~20 s:**
  it files the polish pass and closes the issue. Read the issue's timeline
  before acting on a surprise close/reopen — my reopen of #7778 fought the
  automation and had to be corrected (#7825 was already carrying job 2).

## State-wrap
This file lands via the slot-a state-wrap PR (`state-wrap-a-7809`) filed this
wrap; if CI drags past the cap at wrap, the parked copy at
`/tmp/forge/STATE.a.parked.md` carries it and the next session's step 1b
lands the PR.
